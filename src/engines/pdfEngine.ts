import { zipSync } from 'fflate';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PDFDocument } from 'pdf-lib';
import { ConversionOptions, DeviceProfile, FormatId } from '../types';
import { convertImageFile } from './imageEngine';

let pdfWorkerConfigured = false;

async function getPdfJs() {
  const pdfjs = await import('pdfjs-dist');
  if (!pdfWorkerConfigured) {
    pdfjs.GlobalWorkerOptions.workerSrc = '/pdf/pdf.worker.min.mjs';
    pdfWorkerConfigured = true;
  }
  return pdfjs;
}

function replaceExtension(filename: string, ext: string): string {
  const idx = filename.lastIndexOf('.');
  const base = idx > 0 ? filename.slice(0, idx) : filename;
  return `${base}.${ext}`;
}

export async function renderTextToPdfBlob(
  text: string,
  title: string
): Promise<Blob> {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(title, margin, margin);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);

  const lines = doc.splitTextToSize(text.replace(/\r\n/g, '\n'), maxWidth) as string[];
  let cursorY = margin + 24;
  const lineHeight = 14.5;

  for (const line of lines) {
    if (cursorY + lineHeight > pageHeight - margin) {
      doc.addPage();
      cursorY = margin;
    }
    doc.text(line, margin, cursorY);
    cursorY += lineHeight;
  }

  return doc.output('blob');
}

export async function renderTableToPdfBlob(
  headers: string[],
  rows: string[][],
  title: string
): Promise<Blob> {
  const orientation = headers.length > 6 ? 'landscape' : 'portrait';
  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(title, 36, 36);

  autoTable(doc, {
    startY: 50,
    head: headers.length > 0 ? [headers] : undefined,
    body: rows,
    styles: {
      fontSize: 8.5,
      cellPadding: 4,
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [24, 26, 31],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [247, 246, 242],
    },
    margin: { left: 32, right: 32, top: 36, bottom: 32 },
  });

  return doc.output('blob');
}

export async function imageFileToPdf(
  file: File,
  sourceFormat: FormatId,
  options: ConversionOptions,
  profile: DeviceProfile,
  onProgress: (progress: number, stage: string) => void
): Promise<{ blob: Blob; filename: string }> {
  onProgress(20, 'Preparing image for PDF page…');
  let imgBytes: ArrayBuffer;
  let isPng = false;

  if (sourceFormat === 'jpg') {
    imgBytes = await file.arrayBuffer();
  } else if (sourceFormat === 'png') {
    imgBytes = await file.arrayBuffer();
    isPng = true;
  } else {
    const encoded = await convertImageFile(
      file,
      sourceFormat,
      sourceFormat === 'svg' || sourceFormat === 'ico' ? 'png' : 'jpg',
      options,
      profile,
      (p, s) => onProgress(20 + p * 0.45, s)
    );
    imgBytes = await encoded.blob.arrayBuffer();
    isPng = encoded.blob.type === 'image/png';
  }

  onProgress(75, 'Embedding page into PDF document…');
  const pdfDoc = await PDFDocument.create();
  const embedded = isPng
    ? await pdfDoc.embedPng(imgBytes)
    : await pdfDoc.embedJpg(imgBytes);

  const page = pdfDoc.addPage([embedded.width, embedded.height]);
  page.drawImage(embedded, {
    x: 0,
    y: 0,
    width: embedded.width,
    height: embedded.height,
  });

  const saved = await pdfDoc.save({ useObjectStreams: true });
  onProgress(96, 'PDF ready');
  return {
    blob: new Blob([saved.slice()], { type: 'application/pdf' }),
    filename: replaceExtension(file.name, 'pdf'),
  };
}

export async function compressPdf(
  file: File,
  options: ConversionOptions,
  profile: DeviceProfile,
  onProgress: (progress: number, stage: string) => void
): Promise<{ blob: Blob; filename: string }> {
  const inputBytes = await file.arrayBuffer();
  onProgress(20, 'Optimizing PDF object streams…');

  const srcDoc = await PDFDocument.load(inputBytes, { ignoreEncryption: true });
  if (options.stripMetadata) {
    srcDoc.setTitle('');
    srcDoc.setAuthor('');
    srcDoc.setSubject('');
    srcDoc.setKeywords([]);
    srcDoc.setProducer('ConCom Local Engine');
    srcDoc.setCreator('ConCom');
  }
  const streamSaved = await srcDoc.save({ useObjectStreams: true });
  let bestBytes = streamSaved;

  // For balanced / max presets, test JPEG page re-compression and keep whichever is smaller
  if (options.preset !== 'light') {
    try {
      const pdfjs = await getPdfJs();
      const loadingTask = pdfjs.getDocument({ data: new Uint8Array(inputBytes.slice(0)) });
      const pdf = await loadingTask.promise;

      // Guard page count on Phone Eco so mobile tabs don't run out of canvas RAM
      const maxPagesForRaster =
        profile.effectiveTier === 'phone-eco' && !profile.guardrailsUnlocked ? 25 : 80;

      if (pdf.numPages <= maxPagesForRaster) {
        const rebuilt = await PDFDocument.create();
        const scale = Math.max(1, Math.min(2.2, options.pdfDpi / 72));
        const jpgQuality = Math.max(0.45, Math.min(0.88, options.imageQuality));

        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          onProgress(
            25 + Math.round((pageNum / pdf.numPages) * 65),
            `Recompressing PDF page ${pageNum}/${pdf.numPages}…`
          );
          const page = await pdf.getPage(pageNum);
          const origViewport = page.getViewport({ scale: 1 });
          const renderViewport = page.getViewport({ scale });

          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(renderViewport.width));
          canvas.height = Math.max(1, Math.round(renderViewport.height));
          await page.render({ canvas, viewport: renderViewport }).promise;

          const jpgBlob = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(
              (b) => (b ? resolve(b) : reject(new Error('Canvas JPEG encode failed'))),
              'image/jpeg',
              jpgQuality
            );
          });
          canvas.width = 0;
          canvas.height = 0;

          const embedded = await rebuilt.embedJpg(await jpgBlob.arrayBuffer());
          const outPage = rebuilt.addPage([origViewport.width, origViewport.height]);
          outPage.drawImage(embedded, {
            x: 0,
            y: 0,
            width: origViewport.width,
            height: origViewport.height,
          });
        }

        const rasterSaved = await rebuilt.save({ useObjectStreams: true });
        if (rasterSaved.byteLength < bestBytes.byteLength) {
          bestBytes = rasterSaved;
        }
      }
      await pdf.cleanup();
      await loadingTask.destroy();
    } catch {
      // Keep structural stream optimization if raster pass fails
    }
  }

  onProgress(96, 'Compressed PDF ready');
  return {
    blob: new Blob([bestBytes.slice()], { type: 'application/pdf' }),
    filename: replaceExtension(file.name, 'pdf'),
  };
}

export async function pdfToImages(
  file: File,
  targetFormat: 'png' | 'jpg' | 'webp',
  options: ConversionOptions,
  profile: DeviceProfile,
  onProgress: (progress: number, stage: string) => void
): Promise<{ blob: Blob; filename: string }> {
  const pdfjs = await getPdfJs();
  const data = new Uint8Array(await file.arrayBuffer());
  onProgress(15, 'Loading PDF pages locally…');
  const loadingTask = pdfjs.getDocument({ data });
  const pdf = await loadingTask.promise;

  const scale =
    profile.effectiveTier === 'phone-eco'
      ? Math.min(1.6, options.pdfDpi / 72)
      : Math.min(2.8, options.pdfDpi / 72);
  const mimeType =
    targetFormat === 'jpg'
      ? 'image/jpeg'
      : targetFormat === 'webp'
        ? 'image/webp'
        : 'image/png';

  const renderedEntries: Record<string, Uint8Array> = {};
  let singleBlob: Blob | null = null;

  try {
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      onProgress(
        18 + Math.round((pageNum / pdf.numPages) * 74),
        `Rendering page ${pageNum}/${pdf.numPages} to ${targetFormat.toUpperCase()}…`
      );
      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));

      if (targetFormat === 'jpg') {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
      }

      await page.render({ canvas, viewport }).promise;

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error(`Failed to encode ${targetFormat}`))),
          mimeType,
          options.imageQuality
        );
      });
      canvas.width = 0;
      canvas.height = 0;

      if (pdf.numPages === 1) {
        singleBlob = blob;
      } else {
        const padded = String(pageNum).padStart(3, '0');
        renderedEntries[`page-${padded}.${targetFormat}`] = new Uint8Array(
          await blob.arrayBuffer()
        );
      }
    }
  } finally {
    await pdf.cleanup();
    await loadingTask.destroy();
  }

  if (singleBlob) {
    onProgress(98, 'Rendered single PDF page');
    return {
      blob: singleBlob,
      filename: replaceExtension(file.name, targetFormat),
    };
  }

  onProgress(94, `Bundling ${pdf.numPages} rendered pages into ZIP…`);
  const zipped = zipSync(renderedEntries, { level: 6 });
  const base = file.name.replace(/\.[^.]+$/, '');
  return {
    blob: new Blob([zipped.slice()], { type: 'application/zip' }),
    filename: `${base}-${targetFormat}-pages.zip`,
  };
}

export interface ExtractedPdfPage {
  page: number;
  text: string;
}

export async function extractPdfPagesText(
  file: File,
  onProgress: (progress: number, stage: string) => void
): Promise<ExtractedPdfPage[]> {
  const pdfjs = await getPdfJs();
  const data = new Uint8Array(await file.arrayBuffer());
  onProgress(15, 'Reading PDF text layer…');
  const loadingTask = pdfjs.getDocument({ data });
  const pdf = await loadingTask.promise;
  const pages: ExtractedPdfPage[] = [];

  try {
    for (let i = 1; i <= pdf.numPages; i++) {
      onProgress(18 + Math.round((i / pdf.numPages) * 70), `Extracting page ${i}/${pdf.numPages}…`);
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();

      let lastY: number | null = null;
      const lines: string[] = [];
      let currentLine = '';

      for (const item of textContent.items) {
        if (!('str' in item)) continue;
        const y = Array.isArray(item.transform) ? item.transform[5] : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
          if (currentLine.trim()) lines.push(currentLine.trim());
          currentLine = item.str;
        } else {
          currentLine += (currentLine && item.str && !currentLine.endsWith(' ') ? ' ' : '') + item.str;
        }
        if (y !== null) lastY = y;
      }
      if (currentLine.trim()) lines.push(currentLine.trim());

      pages.push({ page: i, text: lines.join('\n') });
    }
  } finally {
    await pdf.cleanup();
    await loadingTask.destroy();
  }

  return pages;
}

export async function pdfToPptx(
  file: File,
  options: ConversionOptions,
  profile: DeviceProfile,
  onProgress: (progress: number, stage: string) => void
): Promise<{ blob: Blob; filename: string }> {
  const pdfjs = await getPdfJs();
  const PptxGenJS = (await import('pptxgenjs')).default;
  const data = new Uint8Array(await file.arrayBuffer());
  onProgress(12, 'Loading PDF for slide deck generation…');
  const loadingTask = pdfjs.getDocument({ data });
  const pdf = await loadingTask.promise;

  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';

  const scale =
    profile.effectiveTier === 'phone-eco'
      ? Math.min(1.4, options.pdfDpi / 72)
      : Math.min(2.0, options.pdfDpi / 72);

  try {
    for (let i = 1; i <= pdf.numPages; i++) {
      onProgress(
        15 + Math.round((i / pdf.numPages) * 72),
        `Rendering slide ${i}/${pdf.numPages}…`
      );
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      await page.render({ canvas, viewport }).promise;
      const dataUrl = canvas.toDataURL('image/jpeg', Math.max(0.65, options.imageQuality));
      canvas.width = 0;
      canvas.height = 0;

      const slide = pptx.addSlide();
      slide.addImage({
        data: dataUrl,
        x: 0.25,
        y: 0.2,
        w: 9.5,
        h: 5.2,
        sizing: { type: 'contain', w: 9.5, h: 5.2 },
      });
    }
  } finally {
    await pdf.cleanup();
    await loadingTask.destroy();
  }

  onProgress(92, 'Packing PPTX presentation…');
  const out = (await pptx.write({ outputType: 'blob' })) as Blob;
  return {
    blob: out,
    filename: replaceExtension(file.name, 'pptx'),
  };
}

export async function mergePdfFiles(
  files: File[],
  onProgress?: (progress: number, stage: string) => void
): Promise<Blob> {
  const merged = await PDFDocument.create();
  for (let i = 0; i < files.length; i++) {
    onProgress?.(Math.round(((i + 1) / files.length) * 90), `Merging ${files[i].name}…`);
    const bytes = await files[i].arrayBuffer();
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const copied = await merged.copyPages(doc, doc.getPageIndices());
    copied.forEach((p) => merged.addPage(p));
  }
  const saved = await merged.save({ useObjectStreams: true });
  return new Blob([saved.slice()], { type: 'application/pdf' });
}

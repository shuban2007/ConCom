import DOMPurify from 'dompurify';
import {
  Document as DocxDocument,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import * as yaml from 'js-yaml';
import mammoth from 'mammoth';
import { marked } from 'marked';
import Papa from 'papaparse';
import PptxGenJS from 'pptxgenjs';
import * as XLSX from 'xlsx';
import { ConversionOptions, DeviceProfile, FormatId } from '../types';
import { getMimeTypeForFormat } from '../core/formatRegistry';
import {
  extractTabularRowsFromData,
  htmlToMarkdown,
  markdownToHtml,
  parseStructuredData,
  rowsToHtmlTable,
  rowsToMarkdownTable,
  serializeStructuredData,
  stripHtmlToText,
} from './dataEngine';
import { convertImageFile } from './imageEngine';
import { renderTableToPdfBlob, renderTextToPdfBlob } from './pdfEngine';

function replaceExtension(filename: string, ext: string): string {
  const idx = filename.lastIndexOf('.');
  const base = idx > 0 ? filename.slice(0, idx) : filename;
  return `${base}.${ext}`;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function textOrMarkdownToDocxBlob(
  content: string,
  title: string,
  isMarkdown = false
): Promise<Blob> {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const paragraphs: Paragraph[] = [
    new Paragraph({
      text: title,
      heading: HeadingLevel.TITLE,
    }),
  ];

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    if (!line.trim()) {
      paragraphs.push(new Paragraph({ text: '' }));
      continue;
    }
    if (isMarkdown && line.startsWith('### ')) {
      paragraphs.push(new Paragraph({ text: line.slice(4), heading: HeadingLevel.HEADING_3 }));
    } else if (isMarkdown && line.startsWith('## ')) {
      paragraphs.push(new Paragraph({ text: line.slice(3), heading: HeadingLevel.HEADING_2 }));
    } else if (isMarkdown && line.startsWith('# ')) {
      paragraphs.push(new Paragraph({ text: line.slice(2), heading: HeadingLevel.HEADING_1 }));
    } else if (isMarkdown && (line.startsWith('- ') || line.startsWith('* '))) {
      paragraphs.push(
        new Paragraph({
          text: line.slice(2),
          bullet: { level: 0 },
        })
      );
    } else {
      paragraphs.push(
        new Paragraph({
          children: [new TextRun(line)],
        })
      );
    }
  }

  const doc = new DocxDocument({
    sections: [{ children: paragraphs }],
  });
  return Packer.toBlob(doc);
}

export async function tableToDocxBlob(
  headers: string[],
  rows: string[][],
  title: string
): Promise<Blob> {
  const limitedRows = rows.slice(0, 600);
  const tableRows: TableRow[] = [];

  if (headers.length > 0) {
    tableRows.push(
      new TableRow({
        tableHeader: true,
        children: headers.map(
          (h) =>
            new TableCell({
              children: [new Paragraph({ children: [new TextRun({ text: h, bold: true })] })],
            })
        ),
      })
    );
  }

  for (const r of limitedRows) {
    tableRows.push(
      new TableRow({
        children: headers.map(
          (_, idx) =>
            new TableCell({
              children: [new Paragraph({ text: r[idx] ?? '' })],
            })
        ),
      })
    );
  }

  const doc = new DocxDocument({
    sections: [
      {
        children: [
          new Paragraph({ text: title, heading: HeadingLevel.HEADING_1 }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: tableRows,
          }),
        ],
      },
    ],
  });
  return Packer.toBlob(doc);
}

function parseRtfToPlainText(rtf: string): string {
  // Strip RTF header destinations and control words cleanly
  let output = rtf
    .replace(/\{\\\*\\[^}]+\}/g, '')
    .replace(/\{\\(?:fonttbl|colortbl|stylesheet|info|pict|object)[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g, '')
    .replace(/\\par[d]?/g, '\n')
    .replace(/\\line/g, '\n')
    .replace(/\\tab/g, '\t')
    .replace(/\\'([0-9a-fA-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\u(-?\d+)\??/g, (_, code) => {
      const n = parseInt(code, 10);
      return String.fromCharCode(n < 0 ? n + 65536 : n);
    })
    .replace(/\\[a-zA-Z]+-?\d* ?/g, '')
    .replace(/[{}]/g, '');

  return output.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

function buildRtfFromText(text: string): string {
  const escaped = text
    .replace(/\r\n/g, '\n')
    .replace(/\\/g, '\\\\')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/[^\x00-\x7f]/g, (ch) => `\\u${ch.charCodeAt(0)}?`)
    .split('\n')
    .map((line) => `${line}\\par`)
    .join('\n');

  return `{\\rtf1\\ansi\\deff0\n{\\fonttbl{\\f0 Helvetica;}}\n\\f0\\fs22\n${escaped}\n}`;
}

function buildOdtBlob(text: string, title: string, zipLevel: number): Blob {
  const paragraphs = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => `<text:p text:style-name="Standard">${escapeXml(line)}</text:p>`)
    .join('\n      ');

  const contentXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" office:version="1.2">
  <office:body>
    <office:text>
      <text:h text:outline-level="1">${escapeXml(title)}</text:h>
      ${paragraphs}
    </office:text>
  </office:body>
</office:document-content>`;

  const manifestXml = `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">
  <manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.text"/>
  <manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>
</manifest:manifest>`;

  const level = Math.max(1, Math.min(9, zipLevel)) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  const zipped = zipSync(
    {
      mimetype: [strToU8('application/vnd.oasis.opendocument.text'), { level: 0 }],
      'content.xml': [strToU8(contentXml), { level }],
      'META-INF/manifest.xml': [strToU8(manifestXml), { level }],
    },
    { level }
  );

  return new Blob([zipped.slice()], {
    type: 'application/vnd.oasis.opendocument.text',
  });
}

function parseOdtToHtmlAndText(buffer: ArrayBuffer): { html: string; text: string } {
  const entries = unzipSync(new Uint8Array(buffer));
  const contentEntry = entries['content.xml'];
  if (!contentEntry) {
    throw new Error('Invalid ODT file: missing content.xml');
  }
  const xmlText = strFromU8(contentEntry);
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  const nodes = Array.from(doc.querySelectorAll('h, p, list-item'));
  const lines: string[] = [];
  const htmlParts: string[] = [];

  for (const node of nodes) {
    const t = (node.textContent ?? '').trim();
    if (!t) continue;
    lines.push(t);
    if (node.localName === 'h') {
      htmlParts.push(`<h2>${escapeXml(t)}</h2>`);
    } else {
      htmlParts.push(`<p>${escapeXml(t)}</p>`);
    }
  }

  return {
    text: lines.join('\n\n'),
    html: `<!DOCTYPE html><html><head><meta charset="utf-8"/></head><body>${htmlParts.join('\n')}</body></html>`,
  };
}

function buildEpubBlob(htmlBody: string, title: string, zipLevel: number): Blob {
  const safeBody = DOMPurify.sanitize(htmlBody);
  const containerXml = `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`;

  const contentOpf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="uid">concom-${Date.now()}</dc:identifier>
    <dc:title>${escapeXml(title)}</dc:title>
    <dc:language>en</dc:language>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="chap1" href="chapter1.xhtml" media-type="application/xhtml+xml"/>
  </manifest>
  <spine>
    <itemref idref="chap1"/>
  </spine>
</package>`;

  const navXhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<head><title>${escapeXml(title)}</title></head>
<body><nav epub:type="toc"><ol><li><a href="chapter1.xhtml">${escapeXml(title)}</a></li></ol></nav></body>
</html>`;

  const chapterXhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>${escapeXml(title)}</title></head>
<body>
<h1>${escapeXml(title)}</h1>
${safeBody}
</body>
</html>`;

  const level = Math.max(1, Math.min(9, zipLevel)) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  const zipped = zipSync(
    {
      mimetype: [strToU8('application/epub+zip'), { level: 0 }],
      'META-INF/container.xml': [strToU8(containerXml), { level }],
      'OEBPS/content.opf': [strToU8(contentOpf), { level }],
      'OEBPS/nav.xhtml': [strToU8(navXhtml), { level }],
      'OEBPS/chapter1.xhtml': [strToU8(chapterXhtml), { level }],
    },
    { level }
  );

  return new Blob([zipped.slice()], { type: 'application/epub+zip' });
}

function parseEpubToHtmlAndText(buffer: ArrayBuffer): { html: string; text: string } {
  const entries = unzipSync(new Uint8Array(buffer));
  const chapterKeys = Object.keys(entries)
    .filter((k) => /\.(xhtml|html|htm)$/i.test(k) && !/nav\.xhtml$/i.test(k))
    .sort();

  const htmlFragments: string[] = [];
  const textFragments: string[] = [];

  for (const key of chapterKeys) {
    const raw = strFromU8(entries[key]);
    const doc = new DOMParser().parseFromString(raw, 'text/html');
    const bodyHtml = DOMPurify.sanitize(doc.body?.innerHTML ?? '');
    const text = (doc.body?.textContent ?? '').trim();
    if (bodyHtml) htmlFragments.push(`<section>${bodyHtml}</section>`);
    if (text) textFragments.push(text);
  }

  if (textFragments.length === 0) {
    throw new Error('No readable XHTML chapters found inside EPUB');
  }

  return {
    html: `<!DOCTYPE html><html><head><meta charset="utf-8"/></head><body>${htmlFragments.join('\n<hr/>\n')}</body></html>`,
    text: textFragments.join('\n\n---\n\n'),
  };
}

export async function buildPptxFromText(
  text: string,
  title: string
): Promise<Blob> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';

  const titleSlide = pptx.addSlide();
  titleSlide.addText(title, {
    x: 0.8,
    y: 2.0,
    w: 8.4,
    h: 1.2,
    fontSize: 28,
    bold: true,
    color: '181A1F',
  });

  const blocks = text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = '';
  for (const block of blocks) {
    if ((current + '\n\n' + block).length > 750 && current) {
      chunks.push(current);
      current = block;
    } else {
      current = current ? `${current}\n\n${block}` : block;
    }
  }
  if (current) chunks.push(current);

  for (let i = 0; i < Math.max(1, chunks.length); i++) {
    const slide = pptx.addSlide();
    slide.addText(`${title} — Slide ${i + 1}`, {
      x: 0.6,
      y: 0.4,
      w: 8.8,
      h: 0.5,
      fontSize: 16,
      bold: true,
      color: '0B6E8C',
    });
    slide.addText(chunks[i] ?? '', {
      x: 0.6,
      y: 1.1,
      w: 8.8,
      h: 4.1,
      fontSize: 13,
      color: '181A1F',
      valign: 'top',
    });
  }

  return (await pptx.write({ outputType: 'blob' })) as Blob;
}

export async function imageFileToPptx(
  file: File,
  sourceFormat: FormatId,
  options: ConversionOptions,
  profile: DeviceProfile,
  onProgress: (progress: number, stage: string) => void
): Promise<{ blob: Blob; filename: string }> {
  onProgress(20, 'Preparing image for PowerPoint slide…');
  let imgBlob: Blob = file;
  if (!['jpg', 'png'].includes(sourceFormat)) {
    const res = await convertImageFile(
      file,
      sourceFormat,
      'png',
      options,
      profile,
      (p, s) => onProgress(20 + p * 0.4, s)
    );
    imgBlob = res.blob;
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image for PPTX'));
    reader.readAsDataURL(imgBlob);
  });

  onProgress(75, 'Building PPTX slide deck…');
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  const slide = pptx.addSlide();
  slide.addImage({
    data: dataUrl,
    x: 0.35,
    y: 0.25,
    w: 9.3,
    h: 5.1,
    sizing: { type: 'contain', w: 9.3, h: 5.1 },
  });

  const out = (await pptx.write({ outputType: 'blob' })) as Blob;
  return {
    blob: out,
    filename: replaceExtension(file.name, 'pptx'),
  };
}

function extractPptxSlides(buffer: ArrayBuffer): Array<{ slide: number; lines: string[] }> {
  const entries = unzipSync(new Uint8Array(buffer));
  const slideFiles = Object.keys(entries)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const na = parseInt(a.match(/slide(\d+)\.xml/i)?.[1] ?? '0', 10);
      const nb = parseInt(b.match(/slide(\d+)\.xml/i)?.[1] ?? '0', 10);
      return na - nb;
    });

  if (slideFiles.length === 0) {
    throw new Error('No slides found inside PPTX archive');
  }

  const parser = new DOMParser();
  return slideFiles.map((filePath, idx) => {
    const xmlStr = strFromU8(entries[filePath]);
    const xmlDoc = parser.parseFromString(xmlStr, 'application/xml');
    const paragraphs = Array.from(xmlDoc.getElementsByTagName('a:p'));
    const lines: string[] = [];

    for (const p of paragraphs) {
      const runs = Array.from(p.getElementsByTagName('a:t'));
      const text = runs.map((r) => r.textContent ?? '').join('').trim();
      if (text) lines.push(text);
    }

    return { slide: idx + 1, lines };
  });
}

export async function convertDocumentFile(
  file: File,
  sourceFormat: FormatId,
  targetFormat: FormatId,
  options: ConversionOptions,
  onProgress: (progress: number, stage: string) => void
): Promise<{ blob: Blob; filename: string }> {
  const baseTitle = file.name.replace(/\.[^.]+$/, '');
  onProgress(20, `Reading ${sourceFormat.toUpperCase()} document…`);

  // Extract intermediate { html, md, text } from source document
  let html = '';
  let md = '';
  let text = '';

  if (sourceFormat === 'docx') {
    const arrayBuffer = await file.arrayBuffer();
    if (targetFormat === 'docx') {
      // Clean re-pack via Mammoth -> DOCX or zip recompression
      const entries = unzipSync(new Uint8Array(arrayBuffer));
      const level = Math.max(1, Math.min(9, options.zipLevel)) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
      const repacked = zipSync(entries, { level });
      return {
        blob: new Blob([repacked.slice()], { type: getMimeTypeForFormat('docx') }),
        filename: replaceExtension(file.name, 'docx'),
      };
    }
    const result = await mammoth.convertToHtml({ arrayBuffer });
    html = `<!DOCTYPE html><html><head><meta charset="utf-8"/></head><body>${DOMPurify.sanitize(
      result.value
    )}</body></html>`;
    md = htmlToMarkdown(result.value);
    const rawRes = await mammoth.extractRawText({ arrayBuffer });
    text = rawRes.value.trim();
  } else if (sourceFormat === 'rtf') {
    const raw = await file.text();
    text = parseRtfToPlainText(raw);
    md = text;
    html = markdownToHtml(text, baseTitle);
  } else if (sourceFormat === 'odt') {
    const arrayBuffer = await file.arrayBuffer();
    if (targetFormat === 'odt') {
      const entries = unzipSync(new Uint8Array(arrayBuffer));
      const level = Math.max(1, Math.min(9, options.zipLevel)) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
      const repacked = zipSync(entries, { level });
      return {
        blob: new Blob([repacked.slice()], { type: getMimeTypeForFormat('odt') }),
        filename: replaceExtension(file.name, 'odt'),
      };
    }
    const parsed = parseOdtToHtmlAndText(arrayBuffer);
    html = parsed.html;
    text = parsed.text;
    md = htmlToMarkdown(parsed.html);
  } else if (sourceFormat === 'epub') {
    const parsed = parseEpubToHtmlAndText(await file.arrayBuffer());
    html = parsed.html;
    text = parsed.text;
    md = htmlToMarkdown(parsed.html);
  } else if (sourceFormat === 'pptx') {
    const slides = extractPptxSlides(await file.arrayBuffer());
    if (targetFormat === 'json') {
      const json = JSON.stringify({ title: baseTitle, slideCount: slides.length, slides }, null, 2);
      return {
        blob: new Blob([json], { type: 'application/json' }),
        filename: replaceExtension(file.name, 'json'),
      };
    }
    md = slides.map((s) => `## Slide ${s.slide}\n\n${s.lines.join('\n')}`).join('\n\n');
    text = slides.map((s) => `[Slide ${s.slide}]\n${s.lines.join('\n')}`).join('\n\n');
    html = markdownToHtml(md, baseTitle);
  } else if (sourceFormat === 'md') {
    md = await file.text();
    html = markdownToHtml(md, baseTitle);
    text = stripHtmlToText(marked.parse(md, { async: false }) as string);
  } else if (sourceFormat === 'html') {
    html = DOMPurify.sanitize(await file.text(), { WHOLE_DOCUMENT: true });
    md = htmlToMarkdown(html);
    text = stripHtmlToText(html);
  } else if (sourceFormat === 'txt') {
    text = await file.text();
    md = text;
    html = markdownToHtml(text, baseTitle);
  }

  onProgress(65, `Building ${targetFormat.toUpperCase()} output…`);

  switch (targetFormat) {
    case 'txt':
      return {
        blob: new Blob([text], { type: 'text/plain' }),
        filename: replaceExtension(file.name, 'txt'),
      };
    case 'md':
      return {
        blob: new Blob([md], { type: 'text/markdown' }),
        filename: replaceExtension(file.name, 'md'),
      };
    case 'html':
      return {
        blob: new Blob([html], { type: 'text/html' }),
        filename: replaceExtension(file.name, 'html'),
      };
    case 'rtf':
      return {
        blob: new Blob([buildRtfFromText(text)], { type: 'application/rtf' }),
        filename: replaceExtension(file.name, 'rtf'),
      };
    case 'odt':
      return {
        blob: buildOdtBlob(text, baseTitle, options.zipLevel),
        filename: replaceExtension(file.name, 'odt'),
      };
    case 'epub':
      return {
        blob: buildEpubBlob(html, baseTitle, options.zipLevel),
        filename: replaceExtension(file.name, 'epub'),
      };
    case 'docx':
      return {
        blob: await textOrMarkdownToDocxBlob(md || text, baseTitle, Boolean(md)),
        filename: replaceExtension(file.name, 'docx'),
      };
    case 'pdf':
      return {
        blob: await renderTextToPdfBlob(text, baseTitle),
        filename: replaceExtension(file.name, 'pdf'),
      };
    case 'pptx':
      return {
        blob: await buildPptxFromText(md || text, baseTitle),
        filename: replaceExtension(file.name, 'pptx'),
      };
    default:
      throw new Error(`Document conversion ${sourceFormat} → ${targetFormat} is unsupported`);
  }
}

export async function convertSpreadsheetOrDataToOffice(
  file: File,
  sourceFormat: FormatId,
  targetFormat: FormatId,
  options: ConversionOptions,
  onProgress: (progress: number, stage: string) => void
): Promise<{ blob: Blob; filename: string }> {
  const baseTitle = file.name.replace(/\.[^.]+$/, '');
  onProgress(20, `Parsing ${sourceFormat.toUpperCase()} workbook…`);

  let workbook: XLSX.WorkBook;

  if (['json', 'yaml', 'xml', 'toml'].includes(sourceFormat)) {
    const parsed = parseStructuredData(await file.text(), sourceFormat);
    const { records } = extractTabularRowsFromData(parsed);
    const sheet = XLSX.utils.json_to_sheet(records);
    workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'Data');
  } else if (sourceFormat === 'csv' || sourceFormat === 'tsv') {
    const text = await file.text();
    const parsed = Papa.parse<string[]>(text, {
      delimiter: sourceFormat === 'tsv' ? '\t' : undefined,
      skipEmptyLines: true,
    });
    const sheet = XLSX.utils.aoa_to_sheet(parsed.data);
    workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'Sheet1');
  } else {
    const buffer = await file.arrayBuffer();
    workbook = XLSX.read(buffer, { type: 'array' });
  }

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('Spreadsheet contains no sheets');
  }
  const sheet = workbook.Sheets[firstSheetName];
  const aoa = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1 });
  const headers = (aoa[0] ?? []).map((cell) => String(cell ?? ''));
  const bodyRows = aoa.slice(1).map((row) =>
    headers.map((_, idx) => {
      const val = row[idx];
      return val === null || val === undefined ? '' : String(val);
    })
  );
  const records = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

  onProgress(65, `Exporting ${targetFormat.toUpperCase()}…`);

  const compact = options.preset === 'max' || options.preset === 'balanced';

  switch (targetFormat) {
    case 'xlsx':
    case 'xls':
    case 'ods': {
      const bookType: XLSX.BookType =
        targetFormat === 'xls' ? 'biff8' : targetFormat === 'ods' ? 'ods' : 'xlsx';
      const out = XLSX.write(workbook, {
        bookType,
        type: 'array',
        compression: compact,
      }) as ArrayBuffer;
      return {
        blob: new Blob([out], { type: getMimeTypeForFormat(targetFormat) }),
        filename: replaceExtension(file.name, targetFormat),
      };
    }

    case 'csv':
    case 'tsv': {
      const out = Papa.unparse(aoa, {
        delimiter: targetFormat === 'tsv' ? '\t' : ',',
      });
      return {
        blob: new Blob([out], { type: getMimeTypeForFormat(targetFormat) }),
        filename: replaceExtension(file.name, targetFormat),
      };
    }

    case 'json':
    case 'yaml':
    case 'xml': {
      const payload = serializeStructuredData(records, targetFormat, compact);
      return {
        blob: new Blob([payload], { type: getMimeTypeForFormat(targetFormat) }),
        filename: replaceExtension(file.name, targetFormat),
      };
    }

    case 'html': {
      const html = rowsToHtmlTable(headers, bodyRows, baseTitle);
      return {
        blob: new Blob([html], { type: 'text/html' }),
        filename: replaceExtension(file.name, 'html'),
      };
    }

    case 'md': {
      const md = `# ${baseTitle}\n\n${rowsToMarkdownTable(headers, bodyRows)}`;
      return {
        blob: new Blob([md], { type: 'text/markdown' }),
        filename: replaceExtension(file.name, 'md'),
      };
    }

    case 'txt': {
      const txt = aoa.map((r) => r.map((c) => String(c ?? '')).join('\t')).join('\n');
      return {
        blob: new Blob([txt], { type: 'text/plain' }),
        filename: replaceExtension(file.name, 'txt'),
      };
    }

    case 'pdf': {
      const pdfBlob = await renderTableToPdfBlob(headers, bodyRows, baseTitle);
      return {
        blob: pdfBlob,
        filename: replaceExtension(file.name, 'pdf'),
      };
    }

    case 'docx': {
      const docxBlob =
        headers.length > 0
          ? await tableToDocxBlob(headers, bodyRows, baseTitle)
          : await textOrMarkdownToDocxBlob(yaml.dump(records), baseTitle, false);
      return {
        blob: docxBlob,
        filename: replaceExtension(file.name, 'docx'),
      };
    }

    default:
      throw new Error(`Spreadsheet conversion ${sourceFormat} → ${targetFormat} unsupported`);
  }
}

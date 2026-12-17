import { BatchJob, ConversionOptions, DeviceProfile, EngineId } from '../types';
import { FORMAT_REGISTRY } from '../core/formatRegistry';
import { getRoute } from '../core/filtrationEngine';

function replaceExtension(filename: string, ext: string): string {
  const idx = filename.lastIndexOf('.');
  const base = idx > 0 ? filename.slice(0, idx) : filename;
  return `${base}.${ext}`;
}

export async function executeConversionJob(
  job: BatchJob,
  options: ConversionOptions,
  profile: DeviceProfile,
  onProgress: (progress: number, stage: string) => void,
  signal: AbortSignal
): Promise<{ blob: Blob; filename: string; engineUsed: EngineId; note?: string }> {
  if (!job.detectedFormat || !job.targetFormat) {
    throw new Error('Source or target format could not be identified');
  }

  const source = job.detectedFormat;
  const target = job.targetFormat;
  const file = job.file;
  const baseTitle = file.name.replace(/\.[^.]+$/, '');

  // Keep Original + No Compression pass-through (used when user only wants Zip/7z or skips a file)
  if (source === target && options.preset === 'none') {
    onProgress(100, 'Kept original file untouched');
    return {
      blob: file,
      filename: file.name,
      engineUsed: 'Browser-Codec',
      note: 'Original quality preserved',
    };
  }

  const route = getRoute(source, target);

  // If user chose "Keep Original" + Compression on a format that has no same-format lossy compressor (e.g. BMP, WAV, TXT), keep original cleanly
  if (source === target && !route) {
    onProgress(100, 'Format already lossless / uncompressed');
    return {
      blob: file,
      filename: file.name,
      engineUsed: 'Browser-Codec',
      note: 'Kept original (convert format or enable archive to shrink)',
    };
  }

  if (!route) {
    throw new Error(`No local route supports ${source.toUpperCase()} → ${target.toUpperCase()}`);
  }

  const runPipeline = async (): Promise<{ blob: Blob; filename: string; engineUsed: EngineId }> => {
    // 1. Archive Targets or Archive Sources (ZIP, 7z, RAR, TAR, GZ)
    if (
      ['zip', '7z', 'tar', 'gz'].includes(target) ||
      ['zip', '7z', 'rar', 'tar', 'gz'].includes(source)
    ) {
      const { compressOrConvertArchive } = await import('./archiveEngine');
      const res = await compressOrConvertArchive(file, source, target, options, onProgress);
      return { ...res, engineUsed: route.engine };
    }

    // 2. Animated GIF -> Video or Video/Audio -> Media/GIF/WebP
    const srcCategory = FORMAT_REGISTRY[source].category;
    if (
      srcCategory === 'video' ||
      srcCategory === 'audio' ||
      (source === 'gif' && (target === 'mp4' || target === 'webm'))
    ) {
      const { convertMediaFile } = await import('./mediaEngine');
      const res = await convertMediaFile(file, source, target, options, profile, onProgress, signal);
      return { ...res, engineUsed: route.engine };
    }

    // 3. Images
    if (srcCategory === 'image') {
      if (target === 'pdf') {
        const { imageFileToPdf } = await import('./pdfEngine');
        const res = await imageFileToPdf(file, source, options, profile, onProgress);
        return { ...res, engineUsed: route.engine };
      }
      if (target === 'pptx') {
        const { imageFileToPptx } = await import('./officeEngine');
        const res = await imageFileToPptx(file, source, options, profile, onProgress);
        return { ...res, engineUsed: route.engine };
      }
      const { convertImageFile } = await import('./imageEngine');
      const res = await convertImageFile(file, source, target, options, profile, onProgress);
      return { ...res, engineUsed: route.engine };
    }

    // 4. PDF source
    if (source === 'pdf') {
      const pdfEngine = await import('./pdfEngine');
      if (target === 'pdf') {
        const res = await pdfEngine.compressPdf(file, options, profile, onProgress);
        return { ...res, engineUsed: route.engine };
      }
      if (target === 'png' || target === 'jpg' || target === 'webp') {
        const res = await pdfEngine.pdfToImages(file, target, options, profile, onProgress);
        return { ...res, engineUsed: route.engine };
      }
      if (target === 'pptx') {
        const res = await pdfEngine.pdfToPptx(file, options, profile, onProgress);
        return { ...res, engineUsed: route.engine };
      }

      const pages = await pdfEngine.extractPdfPagesText(file, onProgress);
      onProgress(90, `Formatting extracted text to ${target.toUpperCase()}…`);

      if (target === 'json') {
        const json = JSON.stringify({ title: baseTitle, pageCount: pages.length, pages }, null, 2);
        return {
          blob: new Blob([json], { type: 'application/json' }),
          filename: replaceExtension(file.name, 'json'),
          engineUsed: route.engine,
        };
      }

      if (target === 'md') {
        const md = pages.map((p) => `## Page ${p.page}\n\n${p.text}`).join('\n\n---\n\n');
        return {
          blob: new Blob([md], { type: 'text/markdown' }),
          filename: replaceExtension(file.name, 'md'),
          engineUsed: route.engine,
        };
      }

      if (target === 'html') {
        const { markdownToHtml } = await import('./dataEngine');
        const md = pages.map((p) => `## Page ${p.page}\n\n${p.text}`).join('\n\n---\n\n');
        const html = markdownToHtml(md, baseTitle);
        return {
          blob: new Blob([html], { type: 'text/html' }),
          filename: replaceExtension(file.name, 'html'),
          engineUsed: route.engine,
        };
      }

      if (target === 'docx') {
        const { textOrMarkdownToDocxBlob } = await import('./officeEngine');
        const md = pages.map((p) => `## Page ${p.page}\n\n${p.text}`).join('\n\n');
        const blob = await textOrMarkdownToDocxBlob(md, baseTitle, true);
        return {
          blob,
          filename: replaceExtension(file.name, 'docx'),
          engineUsed: route.engine,
        };
      }

      const txt = pages.map((p) => `=== Page ${p.page} ===\n${p.text}`).join('\n\n');
      return {
        blob: new Blob([txt], { type: 'text/plain' }),
        filename: replaceExtension(file.name, 'txt'),
        engineUsed: route.engine,
      };
    }

    // 5. Spreadsheets
    if (srcCategory === 'spreadsheet') {
      const { convertSpreadsheetOrDataToOffice } = await import('./officeEngine');
      const res = await convertSpreadsheetOrDataToOffice(file, source, target, options, onProgress);
      return { ...res, engineUsed: route.engine };
    }

    // 6. Structured Data
    if (srcCategory === 'data') {
      if (target === 'xlsx') {
        const { convertSpreadsheetOrDataToOffice } = await import('./officeEngine');
        const res = await convertSpreadsheetOrDataToOffice(file, source, target, options, onProgress);
        return { ...res, engineUsed: route.engine };
      }
      if (target === 'docx') {
        onProgress(35, `Parsing ${source.toUpperCase()} for Word export…`);
        const { extractTabularRowsFromData, parseStructuredData } = await import('./dataEngine');
        const { tableToDocxBlob, textOrMarkdownToDocxBlob } = await import('./officeEngine');
        const parsed = parseStructuredData(await file.text(), source);
        const { headers, rows } = extractTabularRowsFromData(parsed);
        const blob =
          headers.length > 0 && headers.length <= 8
            ? await tableToDocxBlob(headers, rows, baseTitle)
            : await textOrMarkdownToDocxBlob(JSON.stringify(parsed, null, 2), baseTitle, false);
        return {
          blob,
          filename: replaceExtension(file.name, 'docx'),
          engineUsed: route.engine,
        };
      }
      const { convertTextOrDataFile } = await import('./dataEngine');
      const res = await convertTextOrDataFile(file, source, target, options, onProgress);
      return { ...res, engineUsed: route.engine };
    }

    // 7. Documents & Presentations
    if (
      (source === 'txt' && (target === 'json' || target === 'csv')) ||
      (source === 'html' && target === 'html')
    ) {
      const { convertTextOrDataFile } = await import('./dataEngine');
      const res = await convertTextOrDataFile(file, source, target, options, onProgress);
      return { ...res, engineUsed: route.engine };
    }

    const { convertDocumentFile } = await import('./officeEngine');
    const res = await convertDocumentFile(file, source, target, options, onProgress);
    return { ...res, engineUsed: route.engine };
  };

  const result = await runPipeline();

  // Prevent same-format compression from ever making an already-optimized file larger!
  if (source === target && result.blob.size >= file.size) {
    return {
      blob: file,
      filename: file.name,
      engineUsed: result.engineUsed,
      note: 'Already optimized — kept smaller original',
    };
  }

  return result;
}

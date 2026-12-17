import { gzipSync, unzipSync, zipSync } from 'fflate';
import type { SevenZipModule } from '7z-wasm';
import { ArchiveFormat, ConversionOptions, FormatId } from '../types';
import { getMimeTypeForFormat } from '../core/formatRegistry';

function replaceExtension(filename: string, ext: string): string {
  if (filename.toLowerCase().endsWith('.tar.gz')) {
    return `${filename.slice(0, -7)}.${ext}`;
  }
  const idx = filename.lastIndexOf('.');
  const base = idx > 0 ? filename.slice(0, idx) : filename;
  return `${base}.${ext}`;
}

function sanitizeArchiveName(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, '_').trim() || 'file';
}

function deduplicateNames(items: Array<{ filename: string; bytes: Uint8Array }>): Record<string, Uint8Array> {
  const filesMap: Record<string, Uint8Array> = {};
  const usedNames = new Set<string>();

  for (const item of items) {
    const cleanName = sanitizeArchiveName(item.filename);
    let candidate = cleanName;
    let counter = 2;
    while (usedNames.has(candidate)) {
      const dotIdx = cleanName.lastIndexOf('.');
      if (dotIdx > 0) {
        candidate = `${cleanName.slice(0, dotIdx)} (${counter})${cleanName.slice(dotIdx)}`;
      } else {
        candidate = `${cleanName} (${counter})`;
      }
      counter++;
    }
    usedNames.add(candidate);
    filesMap[candidate] = item.bytes;
  }

  return filesMap;
}

async function createSevenZipSession() {
  const SevenZip = (await import('7z-wasm')).default;
  const stdoutLines: string[] = [];
  const stderrLines: string[] = [];

  const isBrowser = typeof window !== 'undefined' && !import.meta.env?.VITEST;

  const sz = await SevenZip({
    noExitRuntime: true,
    locateFile: (file: string) => {
      if (!file.endsWith('.wasm')) return file;
      return isBrowser ? '/7z/7zz.wasm' : 'public/7z/7zz.wasm';
    },
    print: (line: string) => stdoutLines.push(line),
    printErr: (line: string) => stderrLines.push(line),
  });

  return { sz, stdoutLines, stderrLines };
}

function safeCallMain(sz: SevenZipModule, args: string[]): number {
  const result = sz.callMain(args) as unknown;
  return typeof result === 'number' ? result : 0;
}

function removeDirRecursive(sz: SevenZipModule, dirPath: string): void {
  try {
    const entries = sz.FS.readdir(dirPath);
    for (const entry of entries) {
      if (entry === '.' || entry === '..') continue;
      const full = `${dirPath}/${entry}`;
      const stat = sz.FS.stat(full);
      if (sz.FS.isDir(stat.mode)) {
        removeDirRecursive(sz, full);
      } else {
        sz.FS.unlink(full);
      }
    }
    sz.FS.rmdir(dirPath);
  } catch {
    // ignore cleanup failure
  }
}

function collectFilesRecursive(
  sz: SevenZipModule,
  baseDir: string,
  relPrefix = ''
): Array<{ path: string; bytes: Uint8Array }> {
  const results: Array<{ path: string; bytes: Uint8Array }> = [];
  const entries = sz.FS.readdir(baseDir);

  for (const entry of entries) {
    if (entry === '.' || entry === '..') continue;
    const full = `${baseDir}/${entry}`;
    const rel = relPrefix ? `${relPrefix}/${entry}` : entry;
    const stat = sz.FS.stat(full);
    if (sz.FS.isDir(stat.mode)) {
      results.push(...collectFilesRecursive(sz, full, rel));
    } else {
      const bytes = sz.FS.readFile(full);
      results.push({ path: rel, bytes: new Uint8Array(bytes) });
    }
  }

  return results;
}

function resolveCompressionLevel(options: ConversionOptions): 0 | 1 | 3 | 5 | 6 | 9 {
  if (options.preset === 'none') return 0;
  if (options.preset === 'light') return 3;
  if (options.preset === 'max') return 9;
  const clamped = Math.max(0, Math.min(9, options.zipLevel));
  if (clamped === 0) return 0;
  if (clamped <= 2) return 1;
  if (clamped <= 4) return 3;
  if (clamped === 5) return 5;
  if (clamped <= 7) return 6;
  return 9;
}

export async function testArchiveIntegrity(
  file: File
): Promise<{ valid: boolean; reason?: string }> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { sz, stderrLines, stdoutLines } = await createSevenZipSession();
  const token = Math.random().toString(36).slice(2, 8);
  const workDir = `/test_${token}`;
  const fileName = sanitizeArchiveName(file.name);
  const filePath = `${workDir}/${fileName}`;

  try {
    sz.FS.mkdir(workDir);
    sz.FS.writeFile(filePath, bytes);
    const code = safeCallMain(sz, ['t', '-p', filePath]);
    const combined = [...stderrLines, ...stdoutLines].join('\n');
    if (code !== 0 || /Can't open as archive|CRC Failed|Headers Error|Wrong password/i.test(combined)) {
      if (/Wrong password|encrypted/i.test(combined)) {
        return { valid: false, reason: 'Archive is password-protected or encrypted.' };
      }
      return { valid: false, reason: 'Archive failed CRC/header integrity check (file may be damaged).' };
    }
    return { valid: true };
  } catch (err) {
    return {
      valid: false,
      reason: err instanceof Error ? err.message : 'Unable to read archive structure.',
    };
  } finally {
    removeDirRecursive(sz, workDir);
  }
}

export async function compressOrConvertArchive(
  file: File,
  sourceFormat: FormatId,
  targetFormat: FormatId,
  options: ConversionOptions,
  onProgress: (progress: number, stage: string) => void
): Promise<{ blob: Blob; filename: string }> {
  const level = resolveCompressionLevel(options);
  onProgress(20, 'Reading bytes into local archive engine…');
  const rawBytes = new Uint8Array(await file.arrayBuffer());

  // Fast pure-JS ZIP path for ZIP -> ZIP, ZIP -> manifest, or single-file -> ZIP
  if (sourceFormat === 'zip' && targetFormat === 'zip') {
    onProgress(55, `Re-packing ZIP entries (Deflate level ${level})…`);
    const extracted = unzipSync(rawBytes);
    const repacked = zipSync(extracted, { level });
    onProgress(95, 'ZIP ready');
    return {
      blob: new Blob([repacked.slice()], { type: 'application/zip' }),
      filename: replaceExtension(file.name, 'zip'),
    };
  }

  if (
    targetFormat === 'zip' &&
    !['7z', 'rar', 'tar', 'gz'].includes(sourceFormat)
  ) {
    onProgress(65, `Packing ${file.name} into ZIP…`);
    const zipped = zipSync({ [file.name]: rawBytes }, { level });
    onProgress(95, 'ZIP ready');
    return {
      blob: new Blob([zipped.slice()], { type: 'application/zip' }),
      filename: `${file.name}.zip`,
    };
  }

  // Use 7z-wasm for .7z, .rar extraction, .tar, .tar.gz, and archive manifest exports
  onProgress(28, 'Starting 7-Zip WebAssembly engine…');
  const { sz, stderrLines, stdoutLines } = await createSevenZipSession();
  const token = Math.random().toString(36).slice(2, 8);
  const workDir = `/job_${token}`;
  const extractDir = `${workDir}/extracted`;
  const inputFileName = sanitizeArchiveName(file.name);
  const inputPath = `${workDir}/${inputFileName}`;

  try {
    sz.FS.mkdir(workDir);
    sz.FS.mkdir(extractDir);
    sz.FS.writeFile(inputPath, rawBytes);

    const isArchiveSource = ['zip', '7z', 'rar', 'tar', 'gz'].includes(sourceFormat);

    if (isArchiveSource) {
      onProgress(45, `Verifying & extracting ${sourceFormat.toUpperCase()} archive…`);
      const extractCode = safeCallMain(sz, ['x', '-y', '-p', `-o${extractDir}`, inputPath]);
      const logs = [...stderrLines, ...stdoutLines].join('\n');
      if (extractCode !== 0 && /Wrong password/i.test(logs)) {
        throw new Error('Archive is password-protected; unlock it before converting.');
      }
      if (extractCode !== 0 && collectFilesRecursive(sz, extractDir).length === 0) {
        throw new Error(`Could not extract ${sourceFormat.toUpperCase()} archive (file may be corrupted).`);
      }

      const extractedFiles = collectFilesRecursive(sz, extractDir);

      // Handle double-wrapped .tar.gz -> extract inner .tar automatically if single .tar inside
      if (
        sourceFormat === 'gz' &&
        extractedFiles.length === 1 &&
        extractedFiles[0].path.toLowerCase().endsWith('.tar') &&
        targetFormat !== 'tar'
      ) {
        const tarPath = `${workDir}/inner.tar`;
        sz.FS.writeFile(tarPath, extractedFiles[0].bytes);
        removeDirRecursive(sz, extractDir);
        sz.FS.mkdir(extractDir);
        safeCallMain(sz, ['x', '-y', `-o${extractDir}`, tarPath]);
      }

      const finalEntries = collectFilesRecursive(sz, extractDir);
      if (finalEntries.length === 0) {
        throw new Error('Archive contained no extractable files.');
      }

      if (targetFormat === 'json' || targetFormat === 'txt' || targetFormat === 'csv') {
        const manifest = finalEntries.map((item) => ({
          path: item.path,
          bytes: item.bytes.byteLength,
        }));
        if (targetFormat === 'json') {
          return {
            blob: new Blob(
              [JSON.stringify({ archive: file.name, fileCount: manifest.length, files: manifest }, null, 2)],
              { type: 'application/json' }
            ),
            filename: replaceExtension(file.name, 'json'),
          };
        }
        if (targetFormat === 'csv') {
          const rows = ['path,bytes', ...manifest.map((m) => `"${m.path.replace(/"/g, '""')}",${m.bytes}`)];
          return {
            blob: new Blob([rows.join('\n')], { type: 'text/csv' }),
            filename: replaceExtension(file.name, 'csv'),
          };
        }
        return {
          blob: new Blob(
            [manifest.map((m) => `${m.path} (${m.bytes} bytes)`).join('\n')],
            { type: 'text/plain' }
          ),
          filename: replaceExtension(file.name, 'txt'),
        };
      }

      if (targetFormat === 'zip') {
        onProgress(78, 'Packing extracted contents into standard ZIP…');
        const map: Record<string, Uint8Array> = {};
        for (const entry of finalEntries) {
          map[entry.path] = entry.bytes;
        }
        const zipped = zipSync(map, { level });
        return {
          blob: new Blob([zipped.slice()], { type: 'application/zip' }),
          filename: replaceExtension(file.name, 'zip'),
        };
      }

      if (targetFormat === '7z' || targetFormat === 'tar' || targetFormat === 'gz') {
        onProgress(78, `Packing into ${targetFormat.toUpperCase()}…`);
        const prevCwd = sz.FS.cwd();
        sz.FS.chdir(extractDir);
        try {
          if (targetFormat === 'tar') {
            const outTar = `${workDir}/out.tar`;
            safeCallMain(sz, ['a', '-ttar', outTar, '.']);
            const buf = sz.FS.readFile(outTar);
            return {
              blob: new Blob([new Uint8Array(buf)], { type: 'application/x-tar' }),
              filename: replaceExtension(file.name, 'tar'),
            };
          }
          if (targetFormat === 'gz') {
            const outTar = `${workDir}/out.tar`;
            safeCallMain(sz, ['a', '-ttar', outTar, '.']);
            const tarBuf = sz.FS.readFile(outTar);
            const gzBuf = gzipSync(new Uint8Array(tarBuf), { level: Math.max(1, level) as 1 | 3 | 5 | 6 | 9 });
            return {
              blob: new Blob([gzBuf.slice()], { type: 'application/gzip' }),
              filename: replaceExtension(file.name, 'tar.gz'),
            };
          }
          const out7z = `${workDir}/out.7z`;
          safeCallMain(sz, ['a', '-t7z', `-mx=${level}`, out7z, '.']);
          const buf = sz.FS.readFile(out7z);
          return {
            blob: new Blob([new Uint8Array(buf)], { type: getMimeTypeForFormat('7z') }),
            filename: replaceExtension(file.name, '7z'),
          };
        } finally {
          sz.FS.chdir(prevCwd);
        }
      }
    }

    // Non-archive single file -> .7z or .tar.gz
    const prevCwd = sz.FS.cwd();
    sz.FS.chdir(workDir);
    try {
      if (targetFormat === 'gz') {
        onProgress(72, `Packing ${file.name} into TAR.GZ…`);
        const outTar = `${workDir}/bundle.tar`;
        safeCallMain(sz, ['a', '-ttar', outTar, inputFileName]);
        const tarBuf = sz.FS.readFile(outTar);
        const gzBuf = gzipSync(new Uint8Array(tarBuf), { level: Math.max(1, level) as 1 | 3 | 5 | 6 | 9 });
        return {
          blob: new Blob([gzBuf.slice()], { type: 'application/gzip' }),
          filename: `${file.name}.tar.gz`,
        };
      }

      onProgress(72, `Compressing ${file.name} into 7-Zip (LZMA2 mx=${level})…`);
      const out7z = `${workDir}/output.7z`;
      const code = safeCallMain(sz, ['a', '-t7z', `-mx=${level}`, out7z, inputFileName]);
      if (code !== 0) {
        throw new Error('7-Zip compression failed.');
      }
      const outBuf = sz.FS.readFile(out7z);
      onProgress(96, '7-Zip archive ready');
      return {
        blob: new Blob([new Uint8Array(outBuf)], { type: getMimeTypeForFormat('7z') }),
        filename: `${file.name}.7z`,
      };
    } finally {
      sz.FS.chdir(prevCwd);
    }
  } finally {
    removeDirRecursive(sz, workDir);
  }
}

export async function bundleFilesToArchive(
  items: Array<{ filename: string; blob: Blob }>,
  format: Exclude<ArchiveFormat, 'off'>,
  options: ConversionOptions
): Promise<{ blob: Blob; filename: string }> {
  const level = resolveCompressionLevel(options);
  const loaded = await Promise.all(
    items.map(async (item) => ({
      filename: item.filename,
      bytes: new Uint8Array(await item.blob.arrayBuffer()),
    }))
  );
  const filesMap = deduplicateNames(loaded);
  const count = items.length;

  if (format === 'zip') {
    const zipped = zipSync(filesMap, { level });
    return {
      blob: new Blob([zipped.slice()], { type: 'application/zip' }),
      filename: `concom-${count}-files.zip`,
    };
  }

  const { sz } = await createSevenZipSession();
  const token = Math.random().toString(36).slice(2, 8);
  const workDir = `/bundle_${token}`;
  const stageDir = `${workDir}/files`;

  try {
    sz.FS.mkdir(workDir);
    sz.FS.mkdir(stageDir);
    for (const [name, bytes] of Object.entries(filesMap)) {
      sz.FS.writeFile(`${stageDir}/${name}`, bytes);
    }

    const prevCwd = sz.FS.cwd();
    sz.FS.chdir(stageDir);
    try {
      if (format === 'tar.gz') {
        const outTar = `${workDir}/bundle.tar`;
        safeCallMain(sz, ['a', '-ttar', outTar, '.']);
        const tarBytes = sz.FS.readFile(outTar);
        const gz = gzipSync(new Uint8Array(tarBytes), {
          level: Math.max(1, level) as 1 | 3 | 5 | 6 | 9,
        });
        return {
          blob: new Blob([gz.slice()], { type: 'application/gzip' }),
          filename: `concom-${count}-files.tar.gz`,
        };
      }

      const out7z = `${workDir}/bundle.7z`;
      const code = safeCallMain(sz, ['a', '-t7z', `-mx=${level}`, out7z, '.']);
      if (code !== 0) {
        throw new Error('7-Zip bundling failed.');
      }
      const bytes7z = sz.FS.readFile(out7z);
      return {
        blob: new Blob([new Uint8Array(bytes7z)], { type: 'application/x-7z-compressed' }),
        filename: `concom-${count}-files.7z`,
      };
    } finally {
      sz.FS.chdir(prevCwd);
    }
  } finally {
    removeDirRecursive(sz, workDir);
  }
}

export async function bundleCompletedFilesToZip(
  items: Array<{ filename: string; blob: Blob }>,
  level = 6
): Promise<Blob> {
  const res = await bundleFilesToArchive(items, 'zip', {
    preset: 'custom',
    imageQuality: 0.76,
    imageMaxDimension: null,
    videoCrf: 26,
    videoMaxHeight: null,
    audioBitrateKbps: 160,
    pdfDpi: 120,
    zipLevel: level,
    stripMetadata: false,
  });
  return res.blob;
}

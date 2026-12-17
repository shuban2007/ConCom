import { fileTypeFromBlob } from 'file-type';
import { FileHealthReport, FormatId } from '../types';
import { detectFormatFromFile, FORMAT_REGISTRY } from './formatRegistry';

const EXT_ALIAS_TO_FORMAT: Record<string, FormatId> = {
  jpg: 'jpg',
  jpeg: 'jpg',
  png: 'png',
  webp: 'webp',
  avif: 'avif',
  gif: 'gif',
  bmp: 'bmp',
  tif: 'tiff',
  tiff: 'tiff',
  ico: 'ico',
  heic: 'heic',
  heif: 'heic',
  mp4: 'mp4',
  m4v: 'mp4',
  webm: 'webm',
  mov: 'mov',
  mkv: 'mkv',
  avi: 'avi',
  mp3: 'mp3',
  wav: 'wav',
  aac: 'aac',
  m4a: 'm4a',
  ogg: 'ogg',
  oga: 'ogg',
  flac: 'flac',
  opus: 'opus',
  pdf: 'pdf',
  docx: 'docx',
  rtf: 'rtf',
  odt: 'odt',
  epub: 'epub',
  xlsx: 'xlsx',
  xls: 'xls',
  ods: 'ods',
  pptx: 'pptx',
  xml: 'xml',
  zip: 'zip',
  '7z': '7z',
  rar: 'rar',
  tar: 'tar',
  gz: 'gz',
};

const BINARY_FORMATS = new Set<FormatId>([
  'jpg',
  'png',
  'webp',
  'avif',
  'gif',
  'bmp',
  'tiff',
  'ico',
  'heic',
  'mp4',
  'webm',
  'mov',
  'mkv',
  'avi',
  'mp3',
  'wav',
  'aac',
  'm4a',
  'ogg',
  'flac',
  'opus',
  'pdf',
  'docx',
  'odt',
  'epub',
  'xlsx',
  'xls',
  'ods',
  'pptx',
  'zip',
  '7z',
  'rar',
  'tar',
  'gz',
]);

async function readHeadText(file: File, maxBytes = 4096): Promise<string> {
  const slice = file.slice(0, Math.min(file.size, maxBytes));
  return new TextDecoder('utf-8', { fatal: false }).decode(await slice.arrayBuffer());
}

async function readTailBytes(file: File, bytes = 65560): Promise<Uint8Array> {
  const start = Math.max(0, file.size - bytes);
  const slice = file.slice(start, file.size);
  return new Uint8Array(await slice.arrayBuffer());
}

function containsBytes(haystack: Uint8Array, needle: number[]): boolean {
  outer: for (let i = 0; i <= haystack.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return true;
  }
  return false;
}

/**
 * Inspects file headers, magic bytes, EOF trailers, encryption markers,
 * and structured syntax locally before conversion to catch corrupted,
 * empty, truncated, encrypted, or extension-mismatched files immediately.
 */
export async function inspectFileHealth(file: File): Promise<FileHealthReport> {
  const declaredFormat = detectFormatFromFile(file);

  if (file.size === 0) {
    return {
      status: 'corrupted',
      message: 'File is 0 bytes (empty) and cannot be read or converted.',
      detectedFormat: declaredFormat,
      declaredFormat,
    };
  }

  let magicFormat: FormatId | null = null;
  try {
    const headerSlice = file.slice(0, Math.min(file.size, 8192));
    const detected = await fileTypeFromBlob(headerSlice);
    if (detected?.ext) {
      magicFormat = EXT_ALIAS_TO_FORMAT[detected.ext] ?? null;
    }
  } catch {
    // fallback to header probes below
  }

  // Fallback header checks for formats file-type may miss or text-based XML/PDF/RTF
  const headBytes = new Uint8Array(
    await file.slice(0, Math.min(file.size, 2048)).arrayBuffer()
  );
  const headText = new TextDecoder('utf-8', { fatal: false }).decode(headBytes).trimStart();

  if (!magicFormat) {
    if (headText.startsWith('%PDF-')) {
      magicFormat = 'pdf';
    } else if (headText.startsWith('{\\rtf')) {
      magicFormat = 'rtf';
    } else if (headText.startsWith('<svg') || (headText.startsWith('<?xml') && headText.includes('<svg'))) {
      magicFormat = 'svg';
    }
  }

  // Detect HTML error pages / broken downloads saved with binary extensions
  const looksLikeHtml =
    /^<!doctype html|^<html/i.test(headText) ||
    headText.slice(0, 120).toLowerCase().includes('<html');

  if (declaredFormat && BINARY_FORMATS.has(declaredFormat) && looksLikeHtml) {
    return {
      status: 'corrupted',
      message: `Damaged ${declaredFormat.toUpperCase()} file — contains an HTML webpage instead of valid binary data.`,
      detectedFormat: null,
      declaredFormat,
    };
  }

  // Resolve effective format (trust magic bytes when declared format differs on binary files)
  let effectiveFormat = declaredFormat;
  let extensionRepaired = false;

  // OOXML/ODF formats (docx/xlsx/pptx/odt/epub) share the ZIP PK header
  const isZipContainerFormat = (fmt: FormatId | null) =>
    fmt !== null && ['zip', 'docx', 'xlsx', 'pptx', 'odt', 'epub'].includes(fmt);

  // MP4/MOV/M4A/HEIC share ISO BMFF boxes
  const isIsoBmffGroup = (fmt: FormatId | null) =>
    fmt !== null && ['mp4', 'mov', 'm4a', 'heic', 'avif'].includes(fmt);

  if (magicFormat && declaredFormat && magicFormat !== declaredFormat) {
    if (isZipContainerFormat(declaredFormat) && magicFormat === 'zip') {
      effectiveFormat = declaredFormat;
    } else if (isIsoBmffGroup(declaredFormat) && isIsoBmffGroup(magicFormat)) {
      effectiveFormat = declaredFormat;
    } else if (declaredFormat === 'mkv' && magicFormat === 'webm') {
      effectiveFormat = declaredFormat;
    } else {
      effectiveFormat = magicFormat;
      extensionRepaired = true;
    }
  } else if (!declaredFormat && magicFormat) {
    effectiveFormat = magicFormat;
    extensionRepaired = true;
  }

  if (!effectiveFormat) {
    return {
      status: 'corrupted',
      message: `Unrecognized or unsupported format (".${file.name.split('.').pop() ?? 'unknown'}").`,
      detectedFormat: null,
      declaredFormat,
    };
  }

  // Format-specific structural corruption checks
  if (effectiveFormat === 'pdf') {
    if (!headText.includes('%PDF-')) {
      return {
        status: 'corrupted',
        message: 'Corrupted PDF: missing %PDF- header signature.',
        detectedFormat: effectiveFormat,
        declaredFormat,
      };
    }

    const tail = await readTailBytes(file, 4096);
    const tailText = new TextDecoder('utf-8', { fatal: false }).decode(tail);
    if (!tailText.includes('%%EOF') && file.size > 1024) {
      return {
        status: 'warning',
        message: 'PDF may be truncated (missing %%EOF trailer), attempting safe recovery.',
        detectedFormat: effectiveFormat,
        declaredFormat,
      };
    }

    // Quick encryption / password check on lightweight header+tail
    if (headText.includes('/Encrypt') || tailText.includes('/Encrypt')) {
      return {
        status: 'corrupted',
        message: 'Password-protected PDF detected. Remove password protection before converting.',
        detectedFormat: effectiveFormat,
        declaredFormat,
        isEncrypted: true,
      };
    }
  }

  if (effectiveFormat === 'jpg') {
    if (headBytes.length < 4 || headBytes[0] !== 0xff || headBytes[1] !== 0xd8) {
      return {
        status: 'corrupted',
        message: 'Corrupted JPEG: missing JPEG SOI header.',
        detectedFormat: effectiveFormat,
        declaredFormat,
      };
    }
    const tail = await readTailBytes(file, 64);
    if (!containsBytes(tail, [0xff, 0xd9])) {
      return {
        status: 'warning',
        message: 'Truncated JPEG (missing end marker); ConCom will attempt browser decode.',
        detectedFormat: effectiveFormat,
        declaredFormat,
      };
    }
  }

  if (effectiveFormat === 'png') {
    const pngSig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    if (!containsBytes(headBytes.slice(0, 16), pngSig)) {
      return {
        status: 'corrupted',
        message: 'Corrupted PNG: invalid PNG signature.',
        detectedFormat: effectiveFormat,
        declaredFormat,
      };
    }
    const tail = await readTailBytes(file, 64);
    if (!containsBytes(tail, [0x49, 0x45, 0x4e, 0x44])) {
      return {
        status: 'warning',
        message: 'PNG appears incomplete (missing IEND chunk); decode may clip.',
        detectedFormat: effectiveFormat,
        declaredFormat,
      };
    }
  }

  if (isZipContainerFormat(effectiveFormat)) {
    if (headBytes.length < 4 || headBytes[0] !== 0x50 || headBytes[1] !== 0x4b) {
      return {
        status: 'corrupted',
        message: `Corrupted ${effectiveFormat.toUpperCase()} archive: missing ZIP PK header.`,
        detectedFormat: effectiveFormat,
        declaredFormat,
      };
    }
    const tail = await readTailBytes(file, 65560);
    if (!containsBytes(tail, [0x50, 0x4b, 0x05, 0x06])) {
      return {
        status: 'corrupted',
        message: `Incomplete ${effectiveFormat.toUpperCase()} file: missing central directory end marker.`,
        detectedFormat: effectiveFormat,
        declaredFormat,
      };
    }
  }

  if (effectiveFormat === '7z') {
    const sig7z = [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c];
    if (!containsBytes(headBytes.slice(0, 12), sig7z)) {
      return {
        status: 'corrupted',
        message: 'Corrupted 7-Zip archive: invalid 7z signature.',
        detectedFormat: effectiveFormat,
        declaredFormat,
      };
    }
  }

  if (effectiveFormat === 'rar') {
    const sigRar = [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07];
    if (!containsBytes(headBytes.slice(0, 12), sigRar)) {
      return {
        status: 'corrupted',
        message: 'Corrupted RAR archive: invalid Rar! header.',
        detectedFormat: effectiveFormat,
        declaredFormat,
      };
    }
  }

  if (effectiveFormat === 'json' && file.size < 8 * 1024 * 1024) {
    try {
      JSON.parse(await file.text());
    } catch {
      return {
        status: 'corrupted',
        message: 'Invalid JSON syntax — fix malformed brackets or quotes before converting.',
        detectedFormat: effectiveFormat,
        declaredFormat,
      };
    }
  }

  if (
    (effectiveFormat === 'svg' || effectiveFormat === 'xml') &&
    file.size < 8 * 1024 * 1024 &&
    typeof DOMParser !== 'undefined'
  ) {
    const xmlText = await readHeadText(file, file.size);
    const parsed = new DOMParser().parseFromString(
      xmlText,
      effectiveFormat === 'svg' ? 'image/svg+xml' : 'application/xml'
    );
    if (parsed.querySelector('parsererror')) {
      return {
        status: 'corrupted',
        message: `Malformed ${effectiveFormat.toUpperCase()} markup detected.`,
        detectedFormat: effectiveFormat,
        declaredFormat,
      };
    }
  }

  // Quick browser decode check for standard images (< 25 MB)
  if (
    typeof createImageBitmap === 'function' &&
    ['jpg', 'png', 'webp', 'gif', 'bmp'].includes(effectiveFormat) &&
    file.size < 25 * 1024 * 1024
  ) {
    try {
      const bmp = await createImageBitmap(file);
      bmp.close();
    } catch {
      return {
        status: 'corrupted',
        message: `Corrupted ${effectiveFormat.toUpperCase()} image stream — browser could not decode pixel data.`,
        detectedFormat: effectiveFormat,
        declaredFormat,
      };
    }
  }

  if (extensionRepaired) {
    const label = FORMAT_REGISTRY[effectiveFormat]?.label ?? effectiveFormat.toUpperCase();
    return {
      status: 'repaired_extension',
      message: `Extension mismatch fixed: file contents are ${label}.`,
      detectedFormat: effectiveFormat,
      declaredFormat,
    };
  }

  return {
    status: 'healthy',
    message: 'Header & integrity verified locally.',
    detectedFormat: effectiveFormat,
    declaredFormat,
  };
}

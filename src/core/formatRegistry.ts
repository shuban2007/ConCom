import { FormatDefinition, FormatId, MediaCategory } from '../types';

export const CATEGORY_META: Record<
  MediaCategory,
  { label: string; shortLabel: string; description: string }
> = {
  image: {
    label: 'Photos & Vector',
    shortLabel: 'Photos',
    description: 'JPG, PNG, WebP, AVIF, HEIC, TIFF, GIF, BMP, SVG & ICO',
  },
  video: {
    label: 'Video',
    shortLabel: 'Video',
    description: 'MP4, WebM, MOV, MKV, AVI & animated GIF/WebP',
  },
  audio: {
    label: 'Audio',
    shortLabel: 'Audio',
    description: 'MP3, WAV, AAC, M4A, OGG, FLAC & Opus',
  },
  document: {
    label: 'PDF & Documents',
    shortLabel: 'Docs & PDF',
    description: 'PDF, DOCX, ODT, RTF, EPUB, Markdown, HTML & TXT',
  },
  spreadsheet: {
    label: 'Spreadsheets',
    shortLabel: 'Sheets',
    description: 'XLSX, XLS, ODS, CSV & TSV',
  },
  presentation: {
    label: 'Presentations',
    shortLabel: 'Slides',
    description: 'PPTX slide decks',
  },
  data: {
    label: 'Structured Data',
    shortLabel: 'Data',
    description: 'JSON, YAML, XML & TOML',
  },
  archive: {
    label: 'Archives',
    shortLabel: 'ZIP / 7z / RAR',
    description: 'Pack ZIP, 7z & TAR.GZ; inspect & extract RAR, 7z, ZIP, TAR & GZ',
  },
};

export const FORMAT_REGISTRY: Record<FormatId, FormatDefinition> = {
  // Images
  jpg: {
    id: 'jpg',
    label: 'JPEG',
    extensions: ['jpg', 'jpeg', 'jpe', 'jfif'],
    mimeTypes: ['image/jpeg', 'image/jpg'],
    category: 'image',
    supportsCompression: true,
    description: 'Standard photo format with adjustable lossy compression',
  },
  png: {
    id: 'png',
    label: 'PNG',
    extensions: ['png'],
    mimeTypes: ['image/png'],
    category: 'image',
    supportsCompression: true,
    description: 'Lossless or quantized transparent raster image',
  },
  webp: {
    id: 'webp',
    label: 'WebP',
    extensions: ['webp'],
    mimeTypes: ['image/webp'],
    category: 'image',
    supportsCompression: true,
    description: 'Modern web image format with strong size savings',
  },
  avif: {
    id: 'avif',
    label: 'AVIF',
    extensions: ['avif'],
    mimeTypes: ['image/avif'],
    category: 'image',
    supportsCompression: true,
    description: 'Next-gen AV1 image codec with smallest photo size',
  },
  gif: {
    id: 'gif',
    label: 'GIF',
    extensions: ['gif'],
    mimeTypes: ['image/gif'],
    category: 'image',
    supportsCompression: true,
    description: 'Animated or 256-color image',
  },
  bmp: {
    id: 'bmp',
    label: 'BMP',
    extensions: ['bmp', 'dib'],
    mimeTypes: ['image/bmp', 'image/x-ms-bmp'],
    category: 'image',
    supportsCompression: false,
    description: 'Uncompressed bitmap image',
  },
  tiff: {
    id: 'tiff',
    label: 'TIFF',
    extensions: ['tif', 'tiff'],
    mimeTypes: ['image/tiff', 'image/x-tiff'],
    category: 'image',
    supportsCompression: true,
    description: 'High-bit archival raster image',
  },
  svg: {
    id: 'svg',
    label: 'SVG',
    extensions: ['svg', 'svgz'],
    mimeTypes: ['image/svg+xml'],
    category: 'image',
    supportsCompression: true,
    description: 'Scalable vector graphics',
  },
  ico: {
    id: 'ico',
    label: 'ICO',
    extensions: ['ico'],
    mimeTypes: ['image/x-icon', 'image/vnd.microsoft.icon'],
    category: 'image',
    supportsCompression: false,
    description: 'Multi-size desktop & browser favicon',
  },
  heic: {
    id: 'heic',
    label: 'HEIC',
    extensions: ['heic', 'heif'],
    mimeTypes: ['image/heic', 'image/heif', 'image/heic-sequence', 'image/heif-sequence'],
    category: 'image',
    supportsCompression: false,
    description: 'iPhone / Apple HEIC photo converted locally',
  },

  // Video
  mp4: {
    id: 'mp4',
    label: 'MP4',
    extensions: ['mp4', 'm4v'],
    mimeTypes: ['video/mp4'],
    category: 'video',
    supportsCompression: true,
    description: 'Universal H.264/AAC video',
  },
  webm: {
    id: 'webm',
    label: 'WebM',
    extensions: ['webm'],
    mimeTypes: ['video/webm'],
    category: 'video',
    supportsCompression: true,
    description: 'Open web video format',
  },
  mov: {
    id: 'mov',
    label: 'MOV',
    extensions: ['mov', 'qt'],
    mimeTypes: ['video/quicktime'],
    category: 'video',
    supportsCompression: true,
    description: 'Apple QuickTime video',
  },
  mkv: {
    id: 'mkv',
    label: 'MKV',
    extensions: ['mkv'],
    mimeTypes: ['video/x-matroska', 'video/matroska'],
    category: 'video',
    supportsCompression: true,
    description: 'Matroska multimedia container',
  },
  avi: {
    id: 'avi',
    label: 'AVI',
    extensions: ['avi'],
    mimeTypes: ['video/x-msvideo', 'video/avi'],
    category: 'video',
    supportsCompression: true,
    description: 'Classic Audio Video Interleave',
  },

  // Audio
  mp3: {
    id: 'mp3',
    label: 'MP3',
    extensions: ['mp3'],
    mimeTypes: ['audio/mpeg', 'audio/mp3'],
    category: 'audio',
    supportsCompression: true,
    description: 'Universal compressed audio',
  },
  wav: {
    id: 'wav',
    label: 'WAV',
    extensions: ['wav', 'wave'],
    mimeTypes: ['audio/wav', 'audio/x-wav', 'audio/wave'],
    category: 'audio',
    supportsCompression: false,
    description: 'Uncompressed PCM waveform audio',
  },
  aac: {
    id: 'aac',
    label: 'AAC',
    extensions: ['aac'],
    mimeTypes: ['audio/aac', 'audio/x-aac'],
    category: 'audio',
    supportsCompression: true,
    description: 'Advanced Audio Coding stream',
  },
  m4a: {
    id: 'm4a',
    label: 'M4A',
    extensions: ['m4a'],
    mimeTypes: ['audio/mp4', 'audio/x-m4a'],
    category: 'audio',
    supportsCompression: true,
    description: 'MPEG-4 AAC audio',
  },
  ogg: {
    id: 'ogg',
    label: 'OGG',
    extensions: ['ogg', 'oga'],
    mimeTypes: ['audio/ogg', 'application/ogg'],
    category: 'audio',
    supportsCompression: true,
    description: 'Ogg Vorbis open audio',
  },
  flac: {
    id: 'flac',
    label: 'FLAC',
    extensions: ['flac'],
    mimeTypes: ['audio/flac', 'audio/x-flac'],
    category: 'audio',
    supportsCompression: true,
    description: 'Lossless compressed audio',
  },
  opus: {
    id: 'opus',
    label: 'OPUS',
    extensions: ['opus'],
    mimeTypes: ['audio/opus'],
    category: 'audio',
    supportsCompression: true,
    description: 'High-efficiency speech & music audio',
  },

  // Documents
  pdf: {
    id: 'pdf',
    label: 'PDF',
    extensions: ['pdf'],
    mimeTypes: ['application/pdf'],
    category: 'document',
    supportsCompression: true,
    description: 'Portable Document Format',
  },
  docx: {
    id: 'docx',
    label: 'DOCX',
    extensions: ['docx'],
    mimeTypes: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    category: 'document',
    supportsCompression: true,
    description: 'Microsoft Word document',
  },
  txt: {
    id: 'txt',
    label: 'TXT',
    extensions: ['txt', 'log', 'text'],
    mimeTypes: ['text/plain'],
    category: 'document',
    supportsCompression: false,
    description: 'Plain UTF-8 text',
  },
  md: {
    id: 'md',
    label: 'Markdown',
    extensions: ['md', 'markdown', 'mdx'],
    mimeTypes: ['text/markdown', 'text/x-markdown'],
    category: 'document',
    supportsCompression: false,
    description: 'Markdown formatted text',
  },
  html: {
    id: 'html',
    label: 'HTML',
    extensions: ['html', 'htm', 'xhtml'],
    mimeTypes: ['text/html', 'application/xhtml+xml'],
    category: 'document',
    supportsCompression: true,
    description: 'Web HTML document',
  },
  rtf: {
    id: 'rtf',
    label: 'RTF',
    extensions: ['rtf'],
    mimeTypes: ['application/rtf', 'text/rtf'],
    category: 'document',
    supportsCompression: false,
    description: 'Rich Text Format document',
  },
  odt: {
    id: 'odt',
    label: 'ODT',
    extensions: ['odt'],
    mimeTypes: ['application/vnd.oasis.opendocument.text'],
    category: 'document',
    supportsCompression: true,
    description: 'OpenDocument text file',
  },
  epub: {
    id: 'epub',
    label: 'EPUB',
    extensions: ['epub'],
    mimeTypes: ['application/epub+zip'],
    category: 'document',
    supportsCompression: true,
    description: 'Reflowable e-book format',
  },

  // Spreadsheets
  xlsx: {
    id: 'xlsx',
    label: 'XLSX',
    extensions: ['xlsx'],
    mimeTypes: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    category: 'spreadsheet',
    supportsCompression: true,
    description: 'Microsoft Excel workbook',
  },
  xls: {
    id: 'xls',
    label: 'XLS',
    extensions: ['xls'],
    mimeTypes: ['application/vnd.ms-excel'],
    category: 'spreadsheet',
    supportsCompression: false,
    description: 'Legacy Excel 97–2003 workbook',
  },
  ods: {
    id: 'ods',
    label: 'ODS',
    extensions: ['ods'],
    mimeTypes: ['application/vnd.oasis.opendocument.spreadsheet'],
    category: 'spreadsheet',
    supportsCompression: true,
    description: 'OpenDocument spreadsheet',
  },
  csv: {
    id: 'csv',
    label: 'CSV',
    extensions: ['csv'],
    mimeTypes: ['text/csv', 'application/csv'],
    category: 'spreadsheet',
    supportsCompression: false,
    description: 'Comma-separated table',
  },
  tsv: {
    id: 'tsv',
    label: 'TSV',
    extensions: ['tsv', 'tab'],
    mimeTypes: ['text/tab-separated-values'],
    category: 'spreadsheet',
    supportsCompression: false,
    description: 'Tab-separated table',
  },

  // Presentations
  pptx: {
    id: 'pptx',
    label: 'PPTX',
    extensions: ['pptx'],
    mimeTypes: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
    category: 'presentation',
    supportsCompression: true,
    description: 'PowerPoint slide deck',
  },

  // Data
  json: {
    id: 'json',
    label: 'JSON',
    extensions: ['json', 'geojson'],
    mimeTypes: ['application/json', 'text/json'],
    category: 'data',
    supportsCompression: true,
    description: 'Structured JSON data',
  },
  yaml: {
    id: 'yaml',
    label: 'YAML',
    extensions: ['yaml', 'yml'],
    mimeTypes: ['application/yaml', 'text/yaml', 'application/x-yaml', 'text/x-yaml'],
    category: 'data',
    supportsCompression: false,
    description: 'YAML configuration or data',
  },
  xml: {
    id: 'xml',
    label: 'XML',
    extensions: ['xml'],
    mimeTypes: ['application/xml', 'text/xml'],
    category: 'data',
    supportsCompression: true,
    description: 'XML structured markup',
  },
  toml: {
    id: 'toml',
    label: 'TOML',
    extensions: ['toml'],
    mimeTypes: ['application/toml', 'text/toml'],
    category: 'data',
    supportsCompression: false,
    description: 'TOML configuration file',
  },

  // Archives
  zip: {
    id: 'zip',
    label: 'ZIP',
    extensions: ['zip'],
    mimeTypes: ['application/zip', 'application/x-zip-compressed'],
    category: 'archive',
    supportsCompression: true,
    description: 'Standard universal ZIP archive',
  },
  '7z': {
    id: '7z',
    label: '7-Zip',
    extensions: ['7z'],
    mimeTypes: ['application/x-7z-compressed'],
    category: 'archive',
    supportsCompression: true,
    description: 'High-ratio LZMA2 7-Zip archive',
  },
  rar: {
    id: 'rar',
    label: 'RAR',
    extensions: ['rar', 'r00'],
    mimeTypes: ['application/vnd.rar', 'application/x-rar-compressed', 'application/x-rar'],
    category: 'archive',
    supportsCompression: false,
    description: 'RAR compressed archive (verify integrity, unpack or repack)',
  },
  tar: {
    id: 'tar',
    label: 'TAR',
    extensions: ['tar'],
    mimeTypes: ['application/x-tar'],
    category: 'archive',
    supportsCompression: false,
    description: 'POSIX Tape Archive',
  },
  gz: {
    id: 'gz',
    label: 'GZIP',
    extensions: ['gz', 'tgz'],
    mimeTypes: ['application/gzip', 'application/x-gzip'],
    category: 'archive',
    supportsCompression: true,
    description: 'Gzip / TAR.GZ compressed archive',
  },
};

export const ALL_FORMATS: FormatDefinition[] = Object.values(FORMAT_REGISTRY);

export function getMimeTypeForFormat(format: FormatId): string {
  return FORMAT_REGISTRY[format]?.mimeTypes[0] ?? 'application/octet-stream';
}

export function getFileExtension(filename: string): string {
  const clean = filename.trim().toLowerCase();
  if (clean.endsWith('.tar.gz')) return 'gz';
  const lastDot = clean.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === clean.length - 1) return '';
  return clean.slice(lastDot + 1);
}

export function detectFormatFromFile(file: { name: string; type?: string }): FormatId | null {
  const ext = getFileExtension(file.name);
  if (ext) {
    for (const def of ALL_FORMATS) {
      if (def.extensions.includes(ext)) {
        return def.id;
      }
    }
  }

  const mime = (file.type || '').toLowerCase().split(';')[0].trim();
  if (mime) {
    for (const def of ALL_FORMATS) {
      if (def.mimeTypes.includes(mime)) {
        return def.id;
      }
    }
  }

  return null;
}

export const ACCEPT_ATTRIBUTE = ALL_FORMATS.flatMap((f) => [
  ...f.extensions.map((ext) => `.${ext}`),
  ...f.mimeTypes,
]).join(',');

import {
  ConversionRoute,
  EngineId,
  FidelityTier,
  FormatDefinition,
  FormatId,
  MediaCategory,
} from '../types';
import { ALL_FORMATS, FORMAT_REGISTRY } from './formatRegistry';

const RASTER_IMAGE_SOURCES: FormatId[] = [
  'jpg',
  'png',
  'webp',
  'avif',
  'gif',
  'bmp',
  'tiff',
  'svg',
  'ico',
  'heic',
];

const RASTER_IMAGE_TARGETS: FormatId[] = [
  'jpg',
  'png',
  'webp',
  'avif',
  'bmp',
  'tiff',
  'gif',
  'ico',
];

const VIDEO_FORMATS: FormatId[] = ['mp4', 'webm', 'mov', 'mkv', 'avi'];
const AUDIO_FORMATS: FormatId[] = ['mp3', 'wav', 'aac', 'm4a', 'ogg', 'flac', 'opus'];
const SPREADSHEET_FORMATS: FormatId[] = ['xlsx', 'xls', 'ods', 'csv', 'tsv'];
const DATA_FORMATS: FormatId[] = ['json', 'yaml', 'xml', 'toml'];
const ARCHIVE_SOURCES: FormatId[] = ['zip', '7z', 'rar', 'tar', 'gz'];

function resolveImageEngine(source: FormatId, target: FormatId): EngineId {
  if (source === 'heic') return 'HEIC-Decoder';
  if (source === 'tiff' || target === 'tiff') return 'UTIF-Codec';
  if (target === 'gif') return 'GIF-Encoder';
  if (target === 'jpg' || target === 'png' || target === 'webp' || target === 'avif') {
    return 'jSquash-WASM';
  }
  return 'Browser-Codec';
}

function buildConversionGraph(): ConversionRoute[] {
  const routes: ConversionRoute[] = [];
  const seen = new Set<string>();

  const pushRoute = (route: ConversionRoute) => {
    const key = `${route.source}->${route.target}`;
    if (seen.has(key)) return;
    seen.add(key);
    routes.push(route);
  };

  // 1. Images -> Images, PDF, PPTX
  for (const src of RASTER_IMAGE_SOURCES) {
    for (const tgt of RASTER_IMAGE_TARGETS) {
      if (src === tgt && !FORMAT_REGISTRY[src].supportsCompression) continue;
      if (src === 'heic' && tgt === 'heic') continue;
      pushRoute({
        source: src,
        target: tgt,
        engine: resolveImageEngine(src, tgt),
        fidelity: tgt === 'png' || tgt === 'bmp' || tgt === 'tiff' ? 'lossless' : 'faithful',
        isCompressionSameFormat: src === tgt,
        heavyCompute: tgt === 'avif' || src === 'heic',
        note: src === tgt ? `Re-encode & compress ${src.toUpperCase()}` : undefined,
      });
    }

    if (src === 'svg') {
      pushRoute({
        source: 'svg',
        target: 'svg',
        engine: 'Browser-Codec',
        fidelity: 'lossless',
        isCompressionSameFormat: true,
        heavyCompute: false,
        note: 'Sanitize & minify SVG markup',
      });
    }

    pushRoute({
      source: src,
      target: 'pdf',
      engine: 'PDF-Lib',
      fidelity: 'faithful',
      isCompressionSameFormat: false,
      heavyCompute: false,
      note: 'Embed image onto sized PDF page',
    });
    pushRoute({
      source: src,
      target: 'pptx',
      engine: 'PptxGenJS',
      fidelity: 'faithful',
      isCompressionSameFormat: false,
      heavyCompute: false,
      note: 'Generate PowerPoint slide containing image',
    });
  }

  for (const tgt of ['mp4', 'webm'] as FormatId[]) {
    pushRoute({
      source: 'gif',
      target: tgt,
      engine: 'FFmpeg-WASM',
      fidelity: 'faithful',
      isCompressionSameFormat: false,
      heavyCompute: true,
      note: 'Convert GIF frames into compressed video stream',
    });
  }

  // 2. Video -> Video, GIF, WebP, Audio extraction
  for (const src of VIDEO_FORMATS) {
    for (const tgt of VIDEO_FORMATS) {
      pushRoute({
        source: src,
        target: tgt,
        engine: 'FFmpeg-WASM',
        fidelity: 'faithful',
        isCompressionSameFormat: src === tgt,
        heavyCompute: true,
        note: src === tgt ? `Compress ${src.toUpperCase()} video` : undefined,
      });
    }
    pushRoute({
      source: src,
      target: 'gif',
      engine: 'FFmpeg-WASM',
      fidelity: 'faithful',
      isCompressionSameFormat: false,
      heavyCompute: true,
      note: 'Convert video to animated GIF',
    });
    pushRoute({
      source: src,
      target: 'webp',
      engine: 'FFmpeg-WASM',
      fidelity: 'faithful',
      isCompressionSameFormat: false,
      heavyCompute: true,
      note: 'Encode animated WebP clip',
    });
    for (const audioTgt of AUDIO_FORMATS) {
      pushRoute({
        source: src,
        target: audioTgt,
        engine: 'FFmpeg-WASM',
        fidelity: 'extract',
        isCompressionSameFormat: false,
        heavyCompute: true,
        note: `Extract audio track to ${audioTgt.toUpperCase()}`,
      });
    }
  }

  // 3. Audio -> Audio
  for (const src of AUDIO_FORMATS) {
    for (const tgt of AUDIO_FORMATS) {
      if (src === tgt && !FORMAT_REGISTRY[src].supportsCompression) continue;
      pushRoute({
        source: src,
        target: tgt,
        engine: 'FFmpeg-WASM',
        fidelity: tgt === 'wav' || tgt === 'flac' ? 'lossless' : 'faithful',
        isCompressionSameFormat: src === tgt,
        heavyCompute: true,
        note: src === tgt ? `Compress ${src.toUpperCase()} bitrate` : undefined,
      });
    }
  }

  // 4. PDF Routes
  pushRoute({
    source: 'pdf',
    target: 'pdf',
    engine: 'PDF-Lib',
    fidelity: 'faithful',
    isCompressionSameFormat: true,
    heavyCompute: true,
    note: 'Strip metadata & recompress PDF streams',
  });
  for (const imgTgt of ['png', 'jpg', 'webp'] as FormatId[]) {
    pushRoute({
      source: 'pdf',
      target: imgTgt,
      engine: 'PDF.js',
      fidelity: 'faithful',
      isCompressionSameFormat: false,
      heavyCompute: true,
      note: 'Render PDF pages (multi-page packed as ZIP)',
    });
  }
  pushRoute({
    source: 'pdf',
    target: 'pptx',
    engine: 'PptxGenJS',
    fidelity: 'faithful',
    isCompressionSameFormat: false,
    heavyCompute: true,
    note: 'Render each PDF page onto a PowerPoint slide',
  });
  for (const textTgt of ['txt', 'md', 'html', 'json', 'docx'] as FormatId[]) {
    pushRoute({
      source: 'pdf',
      target: textTgt,
      engine: textTgt === 'docx' ? 'DOCX-Builder' : 'PDF.js',
      fidelity: 'extract',
      isCompressionSameFormat: false,
      heavyCompute: false,
      note: 'Extract text structure from PDF pages',
    });
  }

  // 5. Text / Rich Document Routes
  const docPairs: Array<{ src: FormatId; targets: FormatId[] }> = [
    { src: 'docx', targets: ['docx', 'pdf', 'html', 'md', 'txt', 'rtf', 'odt', 'epub', 'pptx'] },
    { src: 'txt', targets: ['pdf', 'docx', 'html', 'md', 'rtf', 'odt', 'epub', 'pptx', 'json', 'csv'] },
    { src: 'md', targets: ['html', 'pdf', 'docx', 'txt', 'rtf', 'odt', 'epub', 'pptx'] },
    { src: 'html', targets: ['html', 'md', 'txt', 'pdf', 'docx', 'rtf', 'odt', 'epub'] },
    { src: 'rtf', targets: ['txt', 'html', 'md', 'docx', 'pdf', 'odt'] },
    { src: 'odt', targets: ['odt', 'txt', 'html', 'md', 'docx', 'pdf', 'rtf', 'epub'] },
    { src: 'epub', targets: ['html', 'md', 'txt', 'pdf', 'docx'] },
  ];

  for (const { src, targets } of docPairs) {
    for (const tgt of targets) {
      let engine: EngineId = 'Structured-Data';
      if (src === 'docx' && tgt !== 'docx') engine = 'Mammoth-DOCX';
      if (tgt === 'docx') engine = 'DOCX-Builder';
      else if (tgt === 'pdf') engine = 'jsPDF';
      else if (tgt === 'pptx') engine = 'PptxGenJS';
      else if (tgt === 'odt' || tgt === 'epub' || src === 'odt' || src === 'epub') {
        engine = 'FFlate-ZIP';
      }

      pushRoute({
        source: src,
        target: tgt,
        engine,
        fidelity: src === tgt ? 'lossless' : 'structured',
        isCompressionSameFormat: src === tgt,
        heavyCompute: tgt === 'pdf' && (src === 'epub' || src === 'docx'),
        note: src === tgt ? `Clean & recompress ${src.toUpperCase()}` : undefined,
      });
    }
  }

  // 6. Spreadsheets
  for (const src of SPREADSHEET_FORMATS) {
    for (const tgt of SPREADSHEET_FORMATS) {
      if (src === tgt && !FORMAT_REGISTRY[src].supportsCompression) continue;
      const usesPapa = (src === 'csv' || src === 'tsv') && (tgt === 'csv' || tgt === 'tsv');
      pushRoute({
        source: src,
        target: tgt,
        engine: usesPapa ? 'PapaParse' : 'SheetJS-XLSX',
        fidelity: src === tgt || (tgt !== 'csv' && tgt !== 'tsv') ? 'faithful' : 'structured',
        isCompressionSameFormat: src === tgt,
        heavyCompute: false,
      });
    }
    for (const extra of ['json', 'yaml', 'xml', 'html', 'md', 'txt', 'pdf', 'docx'] as FormatId[]) {
      let engine: EngineId = 'SheetJS-XLSX';
      if (extra === 'pdf') engine = 'jsPDF';
      else if (extra === 'docx') engine = 'DOCX-Builder';
      pushRoute({
        source: src,
        target: extra,
        engine,
        fidelity: 'structured',
        isCompressionSameFormat: false,
        heavyCompute: false,
      });
    }
  }

  // 7. Presentations
  for (const tgt of ['txt', 'md', 'html', 'json', 'pdf', 'docx'] as FormatId[]) {
    pushRoute({
      source: 'pptx',
      target: tgt,
      engine: tgt === 'pdf' ? 'jsPDF' : tgt === 'docx' ? 'DOCX-Builder' : 'PptxGenJS',
      fidelity: 'extract',
      isCompressionSameFormat: false,
      heavyCompute: false,
      note: 'Extract slide text & structure',
    });
  }

  // 8. Structured Data
  for (const src of DATA_FORMATS) {
    for (const tgt of DATA_FORMATS) {
      if (src === tgt && !FORMAT_REGISTRY[src].supportsCompression) continue;
      pushRoute({
        source: src,
        target: tgt,
        engine: 'Structured-Data',
        fidelity: 'lossless',
        isCompressionSameFormat: src === tgt,
        heavyCompute: false,
        note: src === tgt ? `Minify & compact ${src.toUpperCase()}` : undefined,
      });
    }
    for (const exportTgt of ['csv', 'tsv', 'xlsx', 'html', 'md', 'txt', 'pdf', 'docx'] as FormatId[]) {
      let engine: EngineId = 'Structured-Data';
      if (exportTgt === 'xlsx') engine = 'SheetJS-XLSX';
      else if (exportTgt === 'pdf') engine = 'jsPDF';
      else if (exportTgt === 'docx') engine = 'DOCX-Builder';
      pushRoute({
        source: src,
        target: exportTgt,
        engine,
        fidelity: 'structured',
        isCompressionSameFormat: false,
        heavyCompute: false,
      });
    }
  }

  // 9. Universal Archive Packing: every non-archive format -> ZIP, 7z, TAR, GZ
  for (const def of ALL_FORMATS) {
    if (def.category === 'archive') continue;
    pushRoute({
      source: def.id,
      target: 'zip',
      engine: 'FFlate-ZIP',
      fidelity: 'lossless',
      isCompressionSameFormat: false,
      heavyCompute: false,
      note: 'Pack into standard ZIP archive',
    });
    pushRoute({
      source: def.id,
      target: '7z',
      engine: 'SevenZip-WASM',
      fidelity: 'lossless',
      isCompressionSameFormat: false,
      heavyCompute: true,
      note: 'Pack into ultra-compressed 7-Zip (.7z)',
    });
    pushRoute({
      source: def.id,
      target: 'gz',
      engine: 'SevenZip-WASM',
      fidelity: 'lossless',
      isCompressionSameFormat: false,
      heavyCompute: false,
      note: 'Pack into TAR.GZ archive',
    });
  }

  // 10. Archive Sources (ZIP, 7z, RAR, TAR, GZ) -> Extract/Repack + Manifest
  for (const src of ARCHIVE_SOURCES) {
    pushRoute({
      source: src,
      target: 'zip',
      engine: src === 'zip' ? 'FFlate-ZIP' : 'SevenZip-WASM',
      fidelity: 'lossless',
      isCompressionSameFormat: src === 'zip',
      heavyCompute: src !== 'zip',
      note:
        src === 'zip'
          ? 'Re-pack ZIP entries cleanly'
          : `Extract ${src.toUpperCase()} & repack as universal ZIP`,
    });
    pushRoute({
      source: src,
      target: '7z',
      engine: 'SevenZip-WASM',
      fidelity: 'lossless',
      isCompressionSameFormat: src === '7z',
      heavyCompute: true,
      note:
        src === '7z'
          ? 'Recompress 7-Zip archive with LZMA2'
          : `Convert ${src.toUpperCase()} archive to 7-Zip (.7z)`,
    });
    pushRoute({
      source: src,
      target: 'gz',
      engine: 'SevenZip-WASM',
      fidelity: 'lossless',
      isCompressionSameFormat: src === 'gz',
      heavyCompute: true,
      note: `Convert ${src.toUpperCase()} archive to TAR.GZ`,
    });
    pushRoute({
      source: src,
      target: 'tar',
      engine: 'SevenZip-WASM',
      fidelity: 'lossless',
      isCompressionSameFormat: false,
      heavyCompute: false,
      note: `Unpack ${src.toUpperCase()} into uncompressed TAR`,
    });
    for (const manifestTgt of ['json', 'txt', 'csv'] as FormatId[]) {
      pushRoute({
        source: src,
        target: manifestTgt,
        engine: src === 'zip' ? 'FFlate-ZIP' : 'SevenZip-WASM',
        fidelity: 'extract',
        isCompressionSameFormat: false,
        heavyCompute: false,
        note: 'Inspect file list & sizes inside archive',
      });
    }
  }

  return routes;
}

export const ALL_CONVERSION_ROUTES: ConversionRoute[] = buildConversionGraph();

const ROUTES_BY_SOURCE = new Map<FormatId, ConversionRoute[]>();
const ROUTE_LOOKUP = new Map<string, ConversionRoute>();

for (const route of ALL_CONVERSION_ROUTES) {
  const existing = ROUTES_BY_SOURCE.get(route.source) ?? [];
  existing.push(route);
  ROUTES_BY_SOURCE.set(route.source, existing);
  ROUTE_LOOKUP.set(`${route.source}->${route.target}`, route);
}

export function getRoutesForSource(source: FormatId): ConversionRoute[] {
  return ROUTES_BY_SOURCE.get(source) ?? [];
}

export function getRoute(source: FormatId, target: FormatId): ConversionRoute | null {
  return ROUTE_LOOKUP.get(`${source}->${target}`) ?? null;
}

export function getTargetsForSource(source: FormatId): FormatId[] {
  return getRoutesForSource(source).map((r) => r.target);
}

export function getSourcesForTarget(target: FormatId): FormatId[] {
  return ALL_CONVERSION_ROUTES.filter((r) => r.target === target).map((r) => r.source);
}

export interface FiltrationCriteria {
  query?: string;
  category?: MediaCategory | 'all';
  source?: FormatId | 'all';
  target?: FormatId | 'all';
  fidelity?: FidelityTier | 'all';
  onlyCompression?: boolean;
}

export function filterRoutes(criteria: FiltrationCriteria): ConversionRoute[] {
  const q = (criteria.query ?? '').trim().toLowerCase();

  return ALL_CONVERSION_ROUTES.filter((route) => {
    const srcDef = FORMAT_REGISTRY[route.source];
    const tgtDef = FORMAT_REGISTRY[route.target];

    if (criteria.category && criteria.category !== 'all') {
      if (srcDef.category !== criteria.category && tgtDef.category !== criteria.category) {
        return false;
      }
    }
    if (criteria.source && criteria.source !== 'all' && route.source !== criteria.source) {
      return false;
    }
    if (criteria.target && criteria.target !== 'all' && route.target !== criteria.target) {
      return false;
    }
    if (criteria.fidelity && criteria.fidelity !== 'all' && route.fidelity !== criteria.fidelity) {
      return false;
    }
    if (criteria.onlyCompression && !route.isCompressionSameFormat) {
      return false;
    }
    if (q) {
      const haystack = `${route.source} ${srcDef.label} ${route.target} ${tgtDef.label} ${route.engine} ${route.note ?? ''}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function filterFormats(
  query: string,
  category: MediaCategory | 'all' = 'all'
): FormatDefinition[] {
  const q = query.trim().toLowerCase();
  return ALL_FORMATS.filter((fmt) => {
    if (category !== 'all' && fmt.category !== category) return false;
    if (!q) return true;
    const searchable = `${fmt.id} ${fmt.label} ${fmt.extensions.join(' ')} ${fmt.description}`.toLowerCase();
    return searchable.includes(q);
  });
}

export interface BatchTargetCompatibility {
  format: FormatId;
  compatibleCount: number;
  totalCount: number;
  isUniversalForBatch: boolean;
}

export function getBatchCompatibleTargets(
  sources: Array<FormatId | null>
): BatchTargetCompatibility[] {
  const validSources = sources.filter((s): s is FormatId => s !== null);
  const totalCount = validSources.length;
  if (totalCount === 0) return [];

  const counts = new Map<FormatId, number>();
  for (const src of validSources) {
    const uniqueTargets = new Set(getTargetsForSource(src));
    for (const tgt of uniqueTargets) {
      counts.set(tgt, (counts.get(tgt) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([format, compatibleCount]) => ({
      format,
      compatibleCount,
      totalCount,
      isUniversalForBatch: compatibleCount === totalCount,
    }))
    .sort((a, b) => {
      if (a.isUniversalForBatch !== b.isUniversalForBatch) {
        return a.isUniversalForBatch ? -1 : 1;
      }
      if (b.compatibleCount !== a.compatibleCount) {
        return b.compatibleCount - a.compatibleCount;
      }
      return a.format.localeCompare(b.format);
    });
}

const SMART_DEFAULT_TARGETS: Partial<Record<FormatId, FormatId>> = {
  heic: 'jpg',
  bmp: 'png',
  tiff: 'webp',
  ico: 'png',
  svg: 'png',
  jpg: 'webp',
  png: 'webp',
  webp: 'webp',
  avif: 'webp',
  gif: 'mp4',
  mov: 'mp4',
  mkv: 'mp4',
  avi: 'mp4',
  mp4: 'mp4',
  webm: 'mp4',
  wav: 'mp3',
  flac: 'mp3',
  aac: 'mp3',
  m4a: 'mp3',
  ogg: 'mp3',
  opus: 'mp3',
  mp3: 'mp3',
  docx: 'pdf',
  rtf: 'pdf',
  odt: 'pdf',
  epub: 'pdf',
  md: 'html',
  html: 'pdf',
  txt: 'pdf',
  pdf: 'pdf',
  xlsx: 'csv',
  xls: 'xlsx',
  ods: 'xlsx',
  csv: 'xlsx',
  tsv: 'csv',
  pptx: 'pdf',
  yaml: 'json',
  xml: 'json',
  toml: 'json',
  json: 'yaml',
  zip: 'zip',
  '7z': 'zip',
  rar: 'zip',
  tar: 'zip',
  gz: 'zip',
};

export function pickDefaultTarget(source: FormatId): FormatId | null {
  const preferred = SMART_DEFAULT_TARGETS[source];
  if (preferred && getRoute(source, preferred)) {
    return preferred;
  }
  const available = getTargetsForSource(source);
  return available[0] ?? null;
}

export type MediaCategory =
  | 'image'
  | 'video'
  | 'audio'
  | 'document'
  | 'spreadsheet'
  | 'presentation'
  | 'data'
  | 'archive';

export type FormatId =
  // Images
  | 'jpg'
  | 'png'
  | 'webp'
  | 'avif'
  | 'gif'
  | 'bmp'
  | 'tiff'
  | 'svg'
  | 'ico'
  | 'heic'
  // Video
  | 'mp4'
  | 'webm'
  | 'mov'
  | 'mkv'
  | 'avi'
  // Audio
  | 'mp3'
  | 'wav'
  | 'aac'
  | 'm4a'
  | 'ogg'
  | 'flac'
  | 'opus'
  // Documents
  | 'pdf'
  | 'docx'
  | 'txt'
  | 'md'
  | 'html'
  | 'rtf'
  | 'odt'
  | 'epub'
  // Spreadsheets
  | 'xlsx'
  | 'xls'
  | 'ods'
  | 'csv'
  | 'tsv'
  // Presentations
  | 'pptx'
  // Structured Data
  | 'json'
  | 'yaml'
  | 'xml'
  | 'toml'
  // Archives
  | 'zip'
  | '7z'
  | 'rar'
  | 'tar'
  | 'gz';

export type EngineId =
  | 'jSquash-WASM'
  | 'Browser-Codec'
  | 'HEIC-Decoder'
  | 'UTIF-Codec'
  | 'GIF-Encoder'
  | 'FFmpeg-WASM'
  | 'PDF-Lib'
  | 'PDF.js'
  | 'jsPDF'
  | 'Mammoth-DOCX'
  | 'DOCX-Builder'
  | 'SheetJS-XLSX'
  | 'PapaParse'
  | 'PptxGenJS'
  | 'Structured-Data'
  | 'FFlate-ZIP'
  | 'SevenZip-WASM';

export type FidelityTier = 'lossless' | 'faithful' | 'structured' | 'extract';

export interface FormatDefinition {
  id: FormatId;
  label: string;
  extensions: string[];
  mimeTypes: string[];
  category: MediaCategory;
  supportsCompression: boolean;
  description: string;
}

export interface ConversionRoute {
  source: FormatId;
  target: FormatId;
  engine: EngineId;
  fidelity: FidelityTier;
  isCompressionSameFormat: boolean;
  heavyCompute: boolean;
  note?: string;
}

export type ThrottleProfile = 'auto' | 'phone-eco' | 'balanced' | 'laptop-turbo';
export type EffectiveThrottleTier = 'phone-eco' | 'balanced' | 'laptop-turbo';

export interface DeviceHardwareFacts {
  cores: number;
  memoryGb: number | null;
  isMobile: boolean;
  isLowMemoryPhone: boolean;
  crossOriginIsolated: boolean;
  sharedArrayBufferSupported: boolean;
  webCodecsSupported: boolean;
  offscreenCanvasSupported: boolean;
  saveDataEnabled: boolean;
  userAgentSummary: string;
}

export interface DeviceProfile extends DeviceHardwareFacts {
  selectedProfile: ThrottleProfile;
  recommendedTier: EffectiveThrottleTier;
  effectiveTier: EffectiveThrottleTier;
  maxConcurrentJobs: number;
  ffmpegThreads: number;
  videoMaxDimension: number | null;
  mobileGuardrailMediaBytes: number;
  mobileGuardrailGeneralBytes: number;
  cooldownDelayMs: number;
  guardrailsUnlocked: boolean;
}

export type CompressionPreset = 'none' | 'light' | 'balanced' | 'max' | 'custom';
export type ArchiveFormat = 'off' | 'zip' | '7z' | 'tar.gz';
export type ArchiveGrouping = 'single' | 'per-file';

export interface ConversionOptions {
  preset: CompressionPreset;
  imageQuality: number; // 0.1 - 1.0
  imageMaxDimension: number | null;
  videoCrf: number; // 18 - 38
  videoMaxHeight: number | null;
  audioBitrateKbps: number; // 64 - 320
  pdfDpi: number; // 72 - 200
  zipLevel: number; // 0 - 9
  stripMetadata: boolean;
}

export type FileHealthStatus =
  | 'checking'
  | 'healthy'
  | 'repaired_extension'
  | 'warning'
  | 'corrupted';

export interface FileHealthReport {
  status: FileHealthStatus;
  message: string;
  detectedFormat: FormatId | null;
  declaredFormat: FormatId | null;
  isEncrypted?: boolean;
}

export enum JobStatus {
  PENDING = 'PENDING',
  QUEUED = 'QUEUED',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  ERROR = 'ERROR',
  BLOCKED_GUARDRAIL = 'BLOCKED_GUARDRAIL',
}

export interface BatchJob {
  id: string;
  file: File;
  originalName: string;
  originalSize: number;
  originalMime: string;
  detectedFormat: FormatId | null;
  category: MediaCategory | null;
  targetFormat: FormatId | null;
  healthStatus: FileHealthStatus;
  healthMessage?: string;
  status: JobStatus;
  progress: number;
  stageLabel?: string;
  engineUsed?: EngineId;
  guardrailReason?: string;
  guardrailBypassed?: boolean;
  resultBlob?: Blob;
  resultUrl?: string;
  resultSize?: number;
  resultFilename?: string;
  durationMs?: number;
  errorMessage?: string;
}

export interface EngineStatus {
  ffmpegLoaded: boolean;
  ffmpegLoading: boolean;
  ffmpegMode: 'multi-thread' | 'single-thread' | 'unloaded';
  ffmpegError: string | null;
}

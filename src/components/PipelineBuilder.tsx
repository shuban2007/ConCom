import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowRightLeft,
  ChevronDown,
  ChevronUp,
  Combine,
  Minimize2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { FORMAT_REGISTRY } from '../core/formatRegistry';
import { getBatchCompatibleTargets } from '../core/filtrationEngine';
import {
  ArchiveFormat,
  ArchiveGrouping,
  BatchJob,
  CompressionPreset,
  ConversionOptions,
  DeviceProfile,
  FormatId,
  MediaCategory,
} from '../types';
import InfoTip from './InfoTip';

interface PipelineBuilderProps {
  jobs: BatchJob[];
  profile: DeviceProfile;
  convertEnabled: boolean;
  onConvertEnabledChange: (enabled: boolean) => void;
  selectedBatchTarget: FormatId | '';
  onBatchTargetChange: (target: FormatId) => void;
  options: ConversionOptions;
  onPresetChange: (preset: CompressionPreset) => void;
  onOptionsPatch: (patch: Partial<ConversionOptions>) => void;
  archiveFormat: ArchiveFormat;
  onArchiveFormatChange: (fmt: ArchiveFormat) => void;
  archiveGrouping: ArchiveGrouping;
  onArchiveGroupingChange: (grouping: ArchiveGrouping) => void;
  onRemoveCorrupted: () => void;
  onMergePdfs: () => void;
  isProcessing: boolean;
  isMergingPdf: boolean;
}

const COMPRESSION_LEVELS: Array<{
  id: Exclude<CompressionPreset, 'custom'>;
  label: string;
  desc: string;
}> = [
  { id: 'none', label: 'None', desc: 'Keep original quality & metadata untouched.' },
  { id: 'light', label: 'Light', desc: 'Subtle size trim with near-identical visual/audio quality.' },
  { id: 'balanced', label: 'Balanced', desc: 'Recommended: sharp quality with major size savings.' },
  { id: 'max', label: 'Maximum', desc: 'Smallest file footprint; optimizes & strips metadata.' },
];

const ARCHIVE_OPTIONS: Array<{ id: ArchiveFormat; label: string; desc: string }> = [
  { id: 'off', label: 'Off', desc: 'Save processed files directly without wrapping.' },
  { id: 'zip', label: 'Normal ZIP', desc: 'Fast universal .zip compatible with every phone & PC.' },
  { id: '7z', label: '7-Zip (.7z)', desc: 'Ultra LZMA2 compression ratio via local 7-Zip engine.' },
  { id: 'tar.gz', label: 'TAR.GZ', desc: 'Standard compressed Linux/macOS .tar.gz bundle.' },
];

const PipelineBuilder: React.FC<PipelineBuilderProps> = ({
  jobs,
  profile,
  convertEnabled,
  onConvertEnabledChange,
  selectedBatchTarget,
  onBatchTargetChange,
  options,
  onPresetChange,
  onOptionsPatch,
  archiveFormat,
  onArchiveFormatChange,
  archiveGrouping,
  onArchiveGroupingChange,
  onRemoveCorrupted,
  onMergePdfs,
  isProcessing,
  isMergingPdf,
}) => {
  const [showFineTune, setShowFineTune] = useState(false);

  const healthyJobs = useMemo(
    () => jobs.filter((j) => j.healthStatus !== 'corrupted' && j.detectedFormat !== null),
    [jobs]
  );
  const corruptedCount = useMemo(
    () => jobs.filter((j) => j.healthStatus === 'corrupted').length,
    [jobs]
  );
  const pdfCount = useMemo(
    () => healthyJobs.filter((j) => j.detectedFormat === 'pdf').length,
    [healthyJobs]
  );

  // Compatible output formats filtered strictly against healthy uploaded files (exclude raw archive targets here since Option 3 owns archiving unless source itself is an archive)
  const compatibleTargets = useMemo(() => {
    const sources = healthyJobs.map((j) => j.detectedFormat);
    const hasArchiveSource = healthyJobs.some((j) => j.category === 'archive');
    return getBatchCompatibleTargets(sources).filter((item) => {
      if (hasArchiveSource) return true;
      return !['zip', '7z', 'tar', 'gz'].includes(item.format);
    });
  }, [healthyJobs]);

  const categoriesPresent = useMemo(() => {
    const set = new Set<MediaCategory>();
    for (const j of healthyJobs) {
      if (j.category) set.add(j.category);
    }
    return set;
  }, [healthyJobs]);

  const hasImageOrPdf = categoriesPresent.has('image') || categoriesPresent.has('document');
  const hasVideo = categoriesPresent.has('video');
  const hasAudio = categoriesPresent.has('audio') || categoriesPresent.has('video');
  const activeCompressionMeta =
    COMPRESSION_LEVELS.find((c) => c.id === options.preset) ?? COMPRESSION_LEVELS[2];

  return (
    <section aria-label="Choose what to do with your files" className="space-y-3">
      {/* Compact Batch Health & Device Readiness Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-rule)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs shadow-[var(--shadow-sheet)]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
            <ShieldCheck className="h-4 w-4 text-[var(--state-emerald)]" />
            <span>
              <span className="font-data">{healthyJobs.length}</span> ready
              {corruptedCount > 0 ? (
                <span className="ml-1.5 text-[var(--state-crimson)]">
                  · <span className="font-data">{corruptedCount}</span> corrupted
                </span>
              ) : null}
            </span>
          </span>

          <span className="hidden h-3.5 w-px bg-[var(--border-rule)] sm:inline-block" />

          <span className="text-[var(--ink-secondary)]">
            {profile.isLowMemoryPhone
              ? 'Phone memory protection active'
              : `Device capacity OK (${profile.cores} cores · ${profile.maxConcurrentJobs}x batch)`}
          </span>

          <InfoTip title="Automatic File Check & Device Power">
            <p>
              ConCom inspects file headers right on your device to catch empty, truncated, or password-locked files before converting.
            </p>
            <p>
              Batch concurrency and memory caps adapt automatically to your {profile.userAgentSummary} hardware so tabs never freeze.
            </p>
          </InfoTip>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {corruptedCount > 0 && (
            <button
              type="button"
              disabled={isProcessing}
              onClick={onRemoveCorrupted}
              className="inline-flex items-center gap-1 rounded border border-[var(--state-crimson)]/40 bg-[var(--state-crimson-tint)] px-2.5 py-1 text-xs font-semibold text-[var(--state-crimson)] hover:opacity-85 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Remove Broken ({corruptedCount})</span>
            </button>
          )}

          {pdfCount >= 2 && (
            <button
              type="button"
              disabled={isProcessing || isMergingPdf}
              onClick={onMergePdfs}
              className="inline-flex items-center gap-1 rounded border border-[var(--accent-teal)] bg-[var(--accent-teal-tint)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-teal)] hover:bg-[var(--accent-teal-fill)] hover:text-white disabled:opacity-50"
            >
              <Combine className="h-3.5 w-3.5" />
              <span>{isMergingPdf ? 'Merging…' : `Merge ${pdfCount} PDFs`}</span>
            </button>
          )}
        </div>
      </div>

      {/* 3 Clear Mix-and-Match Action Cards */}
      <div className="grid gap-3 md:grid-cols-3">
        {/* 1. Convert Format */}
        <div className="flex flex-col justify-between rounded-lg border border-[var(--border-rule)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-sheet)]">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <ArrowRightLeft className="h-4 w-4 text-[var(--accent-teal)]" />
                <h2 className="text-sm font-bold text-[var(--ink-primary)]">1. Convert Format</h2>
              </div>
              <InfoTip title="Format Conversion">
                <p>
                  Choose <strong>Convert To</strong> to change file formats, or <strong>Keep Original</strong> to only compress or zip without converting.
                </p>
                <p>
                  Only formats compatible with your uploaded files appear below. Mixed file types can also be customized per row.
                </p>
              </InfoTip>
            </div>

            <div
              role="group"
              aria-label="Format conversion mode"
              className="grid grid-cols-2 rounded-md border border-[var(--border-rule)] bg-[var(--bg-band)] p-0.5 text-xs"
            >
              <button
                type="button"
                disabled={isProcessing}
                aria-pressed={!convertEnabled}
                onClick={() => onConvertEnabledChange(false)}
                className={`rounded px-2.5 py-1.5 font-semibold transition-colors ${
                  !convertEnabled
                    ? 'bg-[var(--bg-header)] text-white shadow-xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                Keep Original
              </button>
              <button
                type="button"
                disabled={isProcessing}
                aria-pressed={convertEnabled}
                onClick={() => onConvertEnabledChange(true)}
                className={`rounded px-2.5 py-1.5 font-semibold transition-colors ${
                  convertEnabled
                    ? 'bg-[var(--accent-teal-fill)] text-white shadow-xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                Convert To
              </button>
            </div>

            {convertEnabled ? (
              <div className="space-y-2">
                <label className="block text-[11px] font-medium text-[var(--ink-secondary)]">
                  Compatible output formats for your batch:
                </label>
                <select
                  aria-label="Batch target output format"
                  disabled={isProcessing || compatibleTargets.length === 0}
                  value={selectedBatchTarget}
                  onChange={(e) => onBatchTargetChange(e.target.value as FormatId)}
                  className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)]"
                >
                  <option value="">Per-file smart choice (adjust rows below)</option>
                  {compatibleTargets.map((item) => {
                    const def = FORMAT_REGISTRY[item.format];
                    return (
                      <option key={item.format} value={item.format}>
                        {item.format.toUpperCase()} — {def.label} (
                        {item.isUniversalForBatch
                          ? `All ${item.totalCount} files`
                          : `${item.compatibleCount}/${item.totalCount} files`}
                        )
                      </option>
                    );
                  })}
                </select>

                {compatibleTargets.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {compatibleTargets.slice(0, 6).map((item) => {
                      const active = selectedBatchTarget === item.format;
                      return (
                        <button
                          key={item.format}
                          type="button"
                          disabled={isProcessing}
                          onClick={() => onBatchTargetChange(item.format)}
                          className={`rounded border px-2 py-0.5 font-data text-[11px] font-semibold uppercase transition-colors ${
                            active
                              ? 'border-[var(--accent-teal-fill)] bg-[var(--accent-teal-fill)] text-white'
                              : item.isUniversalForBatch
                                ? 'border-[var(--accent-teal)]/40 bg-[var(--accent-teal-tint)] text-[var(--accent-teal)] hover:border-[var(--accent-teal)]'
                                : 'border-[var(--border-rule)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                          }`}
                        >
                          {item.format}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                Files keep their original extensions. Pair with Compression or Archive options next door.
              </p>
            )}
          </div>
        </div>

        {/* 2. Compress Files */}
        <div className="flex flex-col justify-between rounded-lg border border-[var(--border-rule)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-sheet)]">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Minimize2 className="h-4 w-4 text-[var(--accent-signal-stroke)]" />
                <h2 className="text-sm font-bold text-[var(--ink-primary)]">2. Compress Files</h2>
              </div>
              <InfoTip title="Compression Presets">
                <p>
                  <strong>None:</strong> Leaves quality, bitrate, and metadata untouched.
                </p>
                <p>
                  <strong>Light / Balanced / Maximum:</strong> Adjusts photo quality, video CRF, audio kbps, PDF DPI, and archive Deflate/LZMA2 compression level automatically.
                </p>
              </InfoTip>
            </div>

            <div
              role="group"
              aria-label="Compression level"
              className="grid grid-cols-2 gap-1 rounded-md border border-[var(--border-rule)] bg-[var(--bg-band)] p-0.5 text-xs sm:grid-cols-4"
            >
              {COMPRESSION_LEVELS.map((lvl) => {
                const active = options.preset === lvl.id;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    disabled={isProcessing}
                    aria-pressed={active}
                    onClick={() => onPresetChange(lvl.id)}
                    className={`rounded px-2 py-1.5 font-semibold transition-colors ${
                      active
                        ? 'bg-[var(--accent-signal)] text-white shadow-xs'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {lvl.label}
                  </button>
                );
              })}
            </div>

            <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
              {options.preset === 'custom'
                ? 'Custom fine-tuned compression settings applied.'
                : activeCompressionMeta.desc}
            </p>
          </div>

          <div className="mt-3 border-t border-[var(--border-rule)] pt-2">
            <button
              type="button"
              onClick={() => setShowFineTune((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-teal)] hover:underline"
            >
              <span>{showFineTune ? 'Hide fine-tuning' : 'Fine-tune quality & metadata'}</span>
              {showFineTune ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {/* 3. Zip & Archive */}
        <div className="flex flex-col justify-between rounded-lg border border-[var(--border-rule)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-sheet)]">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Archive className="h-4 w-4 text-[var(--state-emerald)]" />
                <h2 className="text-sm font-bold text-[var(--ink-primary)]">3. Zip &amp; Archive</h2>
              </div>
              <InfoTip title="Archive & RAR Support">
                <p>
                  <strong>Normal ZIP (.zip):</strong> Universal format opening natively on every OS and phone.
                </p>
                <p>
                  <strong>7-Zip (.7z):</strong> Uses LZMA2 for noticeably smaller archives than ZIP.
                </p>
                <p>
                  <strong>RAR (.rar):</strong> ConCom inspects and extracts <code>.rar</code> files locally (convert them into ZIP or 7z). Creating new <code>.rar</code> files is proprietary to WinRAR, so choose <strong>7-Zip</strong> when you need maximum compression.
                </p>
              </InfoTip>
            </div>

            <div
              role="group"
              aria-label="Archive format"
              className="grid grid-cols-2 gap-1 rounded-md border border-[var(--border-rule)] bg-[var(--bg-band)] p-0.5 text-xs"
            >
              {ARCHIVE_OPTIONS.map((opt) => {
                const active = archiveFormat === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isProcessing}
                    aria-pressed={active}
                    onClick={() => onArchiveFormatChange(opt.id)}
                    className={`rounded px-2 py-1.5 font-semibold transition-colors ${
                      active
                        ? 'bg-[var(--state-emerald-fill)] text-white shadow-xs'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {archiveFormat !== 'off' ? (
              <div className="space-y-1.5">
                <div
                  role="group"
                  aria-label="Archive grouping"
                  className="grid grid-cols-2 gap-1 rounded-md border border-[var(--border-rule)] bg-[var(--bg-canvas)] p-0.5 text-[11px]"
                >
                  <button
                    type="button"
                    disabled={isProcessing}
                    aria-pressed={archiveGrouping === 'single'}
                    onClick={() => onArchiveGroupingChange('single')}
                    className={`rounded px-2 py-1 font-semibold transition-colors ${
                      archiveGrouping === 'single'
                        ? 'bg-[var(--bg-header)] text-white'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    One Bundle
                  </button>
                  <button
                    type="button"
                    disabled={isProcessing}
                    aria-pressed={archiveGrouping === 'per-file'}
                    onClick={() => onArchiveGroupingChange('per-file')}
                    className={`rounded px-2 py-1 font-semibold transition-colors ${
                      archiveGrouping === 'per-file'
                        ? 'bg-[var(--bg-header)] text-white'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    Zip Each File
                  </button>
                </div>
                <p className="text-[11px] text-[var(--ink-secondary)]">
                  {ARCHIVE_OPTIONS.find((a) => a.id === archiveFormat)?.desc}
                </p>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
                <span>Outputs save directly as individual files.</span>
                <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[var(--border-rule)] bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[11px]">
                  <ShieldAlert className="h-3 w-3 text-[var(--accent-teal)]" />
                  <span>RAR read-only</span>
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Collapsible Fine-Tuning Panel (hidden by default to keep UI clean) */}
      {showFineTune && (
        <div className="grid gap-4 rounded-lg border border-[var(--border-rule)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-sheet)] sm:grid-cols-2 lg:grid-cols-4">
          {hasImageOrPdf && (
            <label className="space-y-1 text-xs">
              <div className="flex justify-between font-medium text-[var(--ink-primary)]">
                <span>Image Quality</span>
                <span className="font-data">{Math.round(options.imageQuality * 100)}%</span>
              </div>
              <input
                type="range"
                min={20}
                max={100}
                step={2}
                disabled={isProcessing}
                value={Math.round(options.imageQuality * 100)}
                onChange={(e) =>
                  onOptionsPatch({
                    preset: 'custom',
                    imageQuality: Number(e.target.value) / 100,
                  })
                }
                className="w-full accent-[var(--accent-signal)]"
              />
            </label>
          )}

          {categoriesPresent.has('image') && (
            <label className="space-y-1 text-xs">
              <div className="flex justify-between font-medium text-[var(--ink-primary)]">
                <span>Max Image Size</span>
                <span>
                  {options.imageMaxDimension ? (
                    <span className="font-data">{options.imageMaxDimension}px</span>
                  ) : (
                    'Original'
                  )}
                </span>
              </div>
              <select
                disabled={isProcessing}
                value={options.imageMaxDimension ?? ''}
                onChange={(e) =>
                  onOptionsPatch({
                    preset: 'custom',
                    imageMaxDimension: e.target.value ? Number(e.target.value) : null,
                  })
                }
                className="w-full rounded border border-[var(--border-rule)] bg-[var(--bg-canvas)] px-2 py-1 text-xs text-[var(--ink-primary)]"
              >
                <option value="">Original Dimensions</option>
                <option value="3840">3840px (4K Cap)</option>
                <option value="2560">2560px (QHD)</option>
                <option value="1920">1920px (Full HD)</option>
                <option value="1280">1280px (Web / Mobile)</option>
              </select>
            </label>
          )}

          {hasVideo && (
            <label className="space-y-1 text-xs">
              <div className="flex justify-between font-medium text-[var(--ink-primary)]">
                <span>Video Compression (CRF)</span>
                <span className="font-data">{options.videoCrf}</span>
              </div>
              <input
                type="range"
                min={18}
                max={38}
                step={1}
                disabled={isProcessing}
                value={options.videoCrf}
                onChange={(e) =>
                  onOptionsPatch({
                    preset: 'custom',
                    videoCrf: Number(e.target.value),
                  })
                }
                className="w-full accent-[var(--accent-signal)]"
              />
            </label>
          )}

          {hasAudio && (
            <label className="space-y-1 text-xs">
              <div className="flex justify-between font-medium text-[var(--ink-primary)]">
                <span>Audio Bitrate</span>
                <span className="font-data">{options.audioBitrateKbps} kbps</span>
              </div>
              <select
                disabled={isProcessing}
                value={options.audioBitrateKbps}
                onChange={(e) =>
                  onOptionsPatch({
                    preset: 'custom',
                    audioBitrateKbps: Number(e.target.value),
                  })
                }
                className="w-full rounded border border-[var(--border-rule)] bg-[var(--bg-canvas)] px-2 py-1 text-xs text-[var(--ink-primary)]"
              >
                <option value={64}>64 kbps (Voice / Compact)</option>
                <option value={96}>96 kbps (Eco)</option>
                <option value={128}>128 kbps (Standard)</option>
                <option value={160}>160 kbps (Balanced)</option>
                <option value={256}>256 kbps (High)</option>
                <option value={320}>320 kbps (Studio)</option>
              </select>
            </label>
          )}

          <label className="flex items-center gap-2 self-end rounded border border-[var(--border-rule)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--ink-primary)]">
            <input
              type="checkbox"
              disabled={isProcessing}
              checked={options.stripMetadata}
              onChange={(e) =>
                onOptionsPatch({
                  preset: 'custom',
                  stripMetadata: e.target.checked,
                })
              }
              className="h-3.5 w-3.5 accent-[var(--accent-signal)]"
            />
            <span>Strip EXIF &amp; Author Metadata</span>
          </label>
        </div>
      )}
    </section>
  );
};

export default PipelineBuilder;

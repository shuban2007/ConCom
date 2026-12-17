import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileArchive,
  FileAudio,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Loader2,
  LockOpen,
  Presentation,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { FORMAT_REGISTRY } from '../core/formatRegistry';
import { getRoutesForSource } from '../core/filtrationEngine';
import {
  ArchiveFormat,
  ArchiveGrouping,
  BatchJob,
  CompressionPreset,
  FidelityTier,
  FormatId,
  JobStatus,
  MediaCategory,
} from '../types';
import { formatBytes, formatDeltaPercent } from '../utils/formatBytes';

interface BatchQueueProps {
  jobs: BatchJob[];
  convertEnabled: boolean;
  compressionPreset: CompressionPreset;
  archiveFormat: ArchiveFormat;
  archiveGrouping: ArchiveGrouping;
  isProcessing: boolean;
  onTargetChange: (jobId: string, target: FormatId) => void;
  onBypassGuardrail: (jobId: string) => void;
  onRetryJob: (jobId: string) => void;
  onRemoveJob: (jobId: string) => void;
}

const FIDELITY_GROUP_LABELS: Record<FidelityTier, string> = {
  lossless: 'Lossless / Exact',
  faithful: 'High-Fidelity Format',
  structured: 'Document & Data Export',
  extract: 'Extract Content',
};

function renderCategoryIcon(category: MediaCategory | null) {
  switch (category) {
    case 'image':
      return <FileImage className="h-4 w-4" />;
    case 'video':
      return <FileVideo className="h-4 w-4" />;
    case 'audio':
      return <FileAudio className="h-4 w-4" />;
    case 'spreadsheet':
      return <FileSpreadsheet className="h-4 w-4" />;
    case 'presentation':
      return <Presentation className="h-4 w-4" />;
    case 'data':
      return <FileCode2 className="h-4 w-4" />;
    case 'archive':
      return <FileArchive className="h-4 w-4" />;
    default:
      return <FileText className="h-4 w-4" />;
  }
}

const BatchQueue: React.FC<BatchQueueProps> = ({
  jobs,
  convertEnabled,
  compressionPreset,
  archiveFormat,
  archiveGrouping,
  isProcessing,
  onTargetChange,
  onBypassGuardrail,
  onRetryJob,
  onRemoveJob,
}) => {
  return (
    <section aria-label="Uploaded files queue" className="space-y-2.5">
      {jobs.map((job) => {
        const routes = job.detectedFormat ? getRoutesForSource(job.detectedFormat) : [];
        const hasArchiveSource = job.category === 'archive';
        const filteredRoutes = routes.filter((r) =>
          hasArchiveSource ? true : !['zip', '7z', 'tar', 'gz'].includes(r.target)
        );

        const groupedRoutes = (['lossless', 'faithful', 'structured', 'extract'] as FidelityTier[])
          .map((tier) => ({
            tier,
            label: FIDELITY_GROUP_LABELS[tier],
            items: filteredRoutes.filter((r) => r.fidelity === tier),
          }))
          .filter((g) => g.items.length > 0);

        const delta =
          job.status === JobStatus.COMPLETED && typeof job.resultSize === 'number'
            ? formatDeltaPercent(job.originalSize, job.resultSize)
            : null;

        const isCorrupted = job.healthStatus === 'corrupted';

        return (
          <article
            key={job.id}
            className={`rounded-lg border p-3.5 shadow-[var(--shadow-sheet)] transition-colors ${
              isCorrupted
                ? 'border-[var(--state-crimson)]/50 bg-[var(--bg-surface)]'
                : 'border-[var(--border-rule)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
            }`}
          >
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              {/* File identity + health status */}
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md border ${
                    isCorrupted
                      ? 'border-[var(--state-crimson)]/40 bg-[var(--state-crimson-tint)] text-[var(--state-crimson)]'
                      : 'border-[var(--border-rule)] bg-[var(--bg-band)] text-[var(--ink-primary)]'
                  }`}
                >
                  {renderCategoryIcon(job.category)}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                      {job.originalName}
                    </h3>
                    <span className="rounded border border-[var(--border-rule)] bg-[var(--bg-canvas)] px-1.5 py-0.5 font-data text-[11px] font-semibold uppercase text-[var(--ink-primary)]">
                      {job.detectedFormat ?? 'UNKNOWN'}
                    </span>

                    {job.healthStatus === 'healthy' && (
                      <span className="inline-flex items-center gap-1 rounded border border-[var(--state-emerald)]/35 bg-[var(--state-emerald-tint)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--state-emerald)]">
                        <ShieldCheck className="h-3 w-3" />
                        Verified
                      </span>
                    )}

                    {job.healthStatus === 'repaired_extension' && (
                      <span className="inline-flex items-center gap-1 rounded border border-[var(--accent-teal)]/40 bg-[var(--accent-teal-tint)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--accent-teal)]">
                        <CheckCircle2 className="h-3 w-3" />
                        Format Auto-Fixed
                      </span>
                    )}

                    {job.healthStatus === 'warning' && (
                      <span className="inline-flex items-center gap-1 rounded border border-[var(--state-amber)]/40 bg-[var(--state-amber-tint)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--state-amber)]">
                        <AlertTriangle className="h-3 w-3" />
                        Partial Header
                      </span>
                    )}

                    {isCorrupted && (
                      <span className="inline-flex items-center gap-1 rounded border border-[var(--state-crimson)]/40 bg-[var(--state-crimson-tint)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--state-crimson)]">
                        <ShieldAlert className="h-3 w-3" />
                        Corrupted / Unreadable
                      </span>
                    )}
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--ink-secondary)]">
                    <span className="font-data">{formatBytes(job.originalSize)}</span>
                    {!isCorrupted && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          Compression:{' '}
                          <strong className="capitalize text-[var(--ink-primary)]">
                            {compressionPreset}
                          </strong>
                        </span>
                        {archiveFormat !== 'off' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-[var(--state-emerald)]">
                              {archiveGrouping === 'single'
                                ? `Bundle → .${archiveFormat}`
                                : `Zip → .${archiveFormat}`}
                            </span>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Target Format Control + Status / Download */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 lg:justify-end">
                {!isCorrupted && job.detectedFormat && (
                  convertEnabled ? (
                    <div className="flex items-center gap-2 rounded-md border border-[var(--border-rule)] bg-[var(--bg-canvas)] px-2.5 py-1">
                      <span className="font-data text-[11px] font-semibold uppercase text-[var(--ink-muted)]">
                        {job.detectedFormat}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-[var(--accent-signal-stroke)]" />
                      <select
                        aria-label={`Target format for ${job.originalName}`}
                        disabled={isProcessing || job.status === JobStatus.PROCESSING}
                        value={job.targetFormat ?? job.detectedFormat}
                        onChange={(e) => onTargetChange(job.id, e.target.value as FormatId)}
                        className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 font-data text-xs font-bold text-[var(--ink-primary)] disabled:opacity-60"
                      >
                        <option value={job.detectedFormat}>
                          {job.detectedFormat.toUpperCase()} — Keep Original
                        </option>
                        {groupedRoutes.map((group) => (
                          <optgroup key={group.tier} label={group.label}>
                            {group.items
                              .filter((r) => r.target !== job.detectedFormat)
                              .map((r) => {
                                const def = FORMAT_REGISTRY[r.target];
                                const label =
                                  def.label.toUpperCase() === r.target.toUpperCase()
                                    ? r.target.toUpperCase()
                                    : `${r.target.toUpperCase()} (${def.label})`;
                                return (
                                  <option key={r.target} value={r.target}>
                                    {label}
                                  </option>
                                );
                              })}
                          </optgroup>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <span className="rounded-md border border-[var(--border-rule)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-medium text-[var(--ink-secondary)]">
                      Keep{' '}
                      <span className="font-data font-bold uppercase text-[var(--ink-primary)]">
                        {job.detectedFormat}
                      </span>
                    </span>
                  )
                )}

                <div className="flex items-center gap-2 ml-auto lg:ml-0">
                  {!isCorrupted && job.status === JobStatus.PENDING && (
                    <span className="rounded border border-[var(--border-rule)] bg-[var(--bg-band)] px-2 py-1 text-xs font-medium text-[var(--ink-secondary)]">
                      Ready
                    </span>
                  )}

                  {job.status === JobStatus.QUEUED && (
                    <span className="rounded border border-[var(--accent-teal)]/40 bg-[var(--accent-teal-tint)] px-2 py-1 text-xs font-medium text-[var(--accent-teal)]">
                      Queued
                    </span>
                  )}

                  {job.status === JobStatus.PROCESSING && (
                    <div className="flex items-center gap-2 rounded border border-[var(--accent-teal)]/40 bg-[var(--accent-teal-tint)] px-2.5 py-1 text-xs font-medium text-[var(--accent-teal)]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span className="font-data">{job.progress}%</span>
                    </div>
                  )}

                  {job.status === JobStatus.COMPLETED && job.resultUrl && delta && (
                    <div className="flex items-center gap-2.5">
                      <div className="text-right">
                        <div className="flex items-center justify-end gap-1.5 font-data text-xs">
                          <span className="font-semibold text-[var(--ink-primary)]">
                            {formatBytes(job.resultSize ?? 0)}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${
                              delta.reduced
                                ? 'bg-[var(--state-emerald-tint)] text-[var(--state-emerald)]'
                                : 'bg-[var(--bg-band)] text-[var(--ink-secondary)]'
                            }`}
                          >
                            {delta.label}
                          </span>
                        </div>
                        <div className="mt-1 h-1 w-24 overflow-hidden rounded-full bg-[var(--bg-band)] sm:w-28">
                          <div
                            className={`route-gauge-fill h-full rounded-full ${
                              delta.reduced ? 'bg-[var(--state-emerald)]' : 'bg-[var(--state-amber)]'
                            }`}
                            style={{ width: `${delta.ratioPercent}%` }}
                          />
                        </div>
                      </div>

                      <a
                        href={job.resultUrl}
                        download={job.resultFilename ?? `converted.${job.targetFormat}`}
                        className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-signal)] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-signal-hover)]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Save</span>
                      </a>
                    </div>
                  )}

                  {!isCorrupted && job.status === JobStatus.ERROR && (
                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() => onRetryJob(job.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--state-crimson)]/40 bg-[var(--state-crimson-tint)] px-2.5 py-1 text-xs font-semibold text-[var(--state-crimson)] hover:opacity-85 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Retry</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isProcessing && job.status === JobStatus.PROCESSING}
                    onClick={() => onRemoveJob(job.id)}
                    aria-label={`Remove ${job.originalName}`}
                    className="flex h-8 w-8 items-center justify-center rounded-md border border-transparent text-[var(--ink-muted)] transition-colors hover:border-[var(--border-rule)] hover:bg-[var(--bg-band)] hover:text-[var(--state-crimson)] disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {job.status === JobStatus.PROCESSING && (
              <div className="mt-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[var(--ink-secondary)]">
                  <span>{job.stageLabel ?? 'Processing locally…'}</span>
                  <span className="font-data">{job.progress}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-band)]">
                  <div
                    className="route-gauge-fill h-full bg-[var(--accent-teal)]"
                    style={{ width: `${job.progress}%` }}
                  />
                </div>
              </div>
            )}

            {job.status === JobStatus.BLOCKED_GUARDRAIL && (
              <div className="mt-3 flex flex-col gap-2 rounded-md border border-[var(--state-amber)]/50 bg-[var(--state-amber-tint)] px-3 py-2 text-xs text-[var(--state-amber)] sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{job.guardrailReason}</span>
                </div>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => onBypassGuardrail(job.id)}
                  className="inline-flex shrink-0 items-center gap-1.5 self-start rounded border border-[var(--state-amber)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-band)] sm:self-auto"
                >
                  <LockOpen className="h-3.5 w-3.5 text-[var(--state-amber)]" />
                  <span>Unlock File</span>
                </button>
              </div>
            )}

            {(isCorrupted || job.healthStatus === 'warning' || job.healthStatus === 'repaired_extension') &&
              job.healthMessage && (
                <div
                  className={`mt-2.5 flex items-start gap-2 rounded-md border px-3 py-2 text-xs ${
                    isCorrupted
                      ? 'border-[var(--state-crimson)]/40 bg-[var(--state-crimson-tint)] text-[var(--state-crimson)]'
                      : job.healthStatus === 'warning'
                        ? 'border-[var(--state-amber)]/40 bg-[var(--state-amber-tint)] text-[var(--state-amber)]'
                        : 'border-[var(--accent-teal)]/35 bg-[var(--accent-teal-tint)] text-[var(--accent-teal)]'
                  }`}
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{job.healthMessage}</span>
                </div>
              )}

            {!isCorrupted && job.status === JobStatus.ERROR && job.errorMessage && (
              <div className="mt-2.5 flex items-start gap-2 rounded-md border border-[var(--state-crimson)]/40 bg-[var(--state-crimson-tint)] px-3 py-2 text-xs text-[var(--state-crimson)]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{job.errorMessage}</span>
              </div>
            )}

            {job.status === JobStatus.COMPLETED && job.stageLabel && job.stageLabel !== 'Completed locally' && (
              <p className="mt-2 text-[11px] text-[var(--ink-secondary)]">
                {job.stageLabel}
              </p>
            )}
          </article>
        );
      })}
    </section>
  );
};

export default BatchQueue;

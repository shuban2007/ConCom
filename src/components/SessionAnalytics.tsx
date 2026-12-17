import React, { useMemo } from 'react';
import { Archive, Download } from 'lucide-react';
import { ArchiveFormat, BatchJob, JobStatus } from '../types';
import { formatBytes, formatDeltaPercent } from '../utils/formatBytes';

interface SessionAnalyticsProps {
  jobs: BatchJob[];
  combinedArchive: {
    blob: Blob;
    url: string;
    filename: string;
    format: Exclude<ArchiveFormat, 'off'>;
  } | null;
  onDownloadFallbackZip: () => void;
  isBundlingZip: boolean;
}

const SessionAnalytics: React.FC<SessionAnalyticsProps> = ({
  jobs,
  combinedArchive,
  onDownloadFallbackZip,
  isBundlingZip,
}) => {
  const stats = useMemo(() => {
    const completed = jobs.filter(
      (j) => j.status === JobStatus.COMPLETED && typeof j.resultSize === 'number'
    );
    if (completed.length === 0) return null;

    let originalTotal = 0;
    let resultTotal = 0;

    for (const item of completed) {
      originalTotal += item.originalSize;
      resultTotal += item.resultSize ?? 0;
    }

    const effectiveOutputTotal = combinedArchive ? combinedArchive.blob.size : resultTotal;
    const netSaved = Math.max(0, originalTotal - effectiveOutputTotal);
    const delta = formatDeltaPercent(originalTotal, effectiveOutputTotal);

    return {
      count: completed.length,
      originalTotal,
      effectiveOutputTotal,
      netSaved,
      delta,
    };
  }, [jobs, combinedArchive]);

  if (!stats) return null;

  return (
    <section
      aria-label="Output summary"
      className="rounded-lg border border-[var(--border-rule)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-sheet)]"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-5 text-xs">
          <div>
            <span className="block text-[11px] text-[var(--ink-muted)]">Original Size</span>
            <span className="font-data text-sm font-bold text-[var(--ink-primary)]">
              {formatBytes(stats.originalTotal)}
            </span>
          </div>

          <div>
            <span className="block text-[11px] text-[var(--ink-muted)]">
              {combinedArchive ? `Final .${combinedArchive.format.toUpperCase()} Size` : 'New Size'}
            </span>
            <span className="font-data text-sm font-bold text-[var(--accent-teal)]">
              {formatBytes(stats.effectiveOutputTotal)}
            </span>
          </div>

          <div>
            <span className="block text-[11px] text-[var(--ink-muted)]">Difference</span>
            <span
              className={`font-data text-sm font-bold ${
                stats.netSaved > 0 ? 'text-[var(--state-emerald)]' : 'text-[var(--ink-primary)]'
              }`}
            >
              {stats.netSaved > 0
                ? `${formatBytes(stats.netSaved)} saved (${stats.delta.label})`
                : stats.delta.label}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {combinedArchive ? (
            <a
              href={combinedArchive.url}
              download={combinedArchive.filename}
              className="inline-flex items-center gap-2 rounded-md bg-[var(--state-emerald-fill)] px-4 py-2 text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-90"
            >
              <Download className="h-4 w-4" />
              <span>
                Download {combinedArchive.filename} ({formatBytes(combinedArchive.blob.size)})
              </span>
            </a>
          ) : (
            stats.count >= 2 && (
              <button
                type="button"
                disabled={isBundlingZip}
                onClick={onDownloadFallbackZip}
                className="inline-flex items-center gap-2 rounded-md bg-[var(--state-emerald-fill)] px-4 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                <Archive className="h-4 w-4" />
                <span>
                  {isBundlingZip ? 'Creating ZIP…' : `Download All as ZIP (${stats.count})`}
                </span>
              </button>
            )
          )}
        </div>
      </div>
    </section>
  );
};

export default SessionAnalytics;

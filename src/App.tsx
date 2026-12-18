import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { AlertCircle, ArrowLeft, Loader2, Play, Square, Trash2, Upload } from 'lucide-react';
import BatchQueue from './components/BatchQueue';
import FaqSection from './components/FaqSection';
import HeroDropSection from './components/HeroDropSection';
import PipelineBuilder from './components/PipelineBuilder';
import SessionAnalytics from './components/SessionAnalytics';
import TopNav from './components/TopNav';
import { runThrottledBatch } from './core/batchScheduler';
import {
  buildDeviceProfile,
  evaluateGuardrailForFile,
  getDefaultOptionsForPreset,
  probeHardwareFacts,
} from './core/deviceProfiler';
import { inspectFileHealth } from './core/fileInspector';
import { getRoute, pickDefaultTarget } from './core/filtrationEngine';
import { detectFormatFromFile, FORMAT_REGISTRY } from './core/formatRegistry';
import {
  ArchiveFormat,
  ArchiveGrouping,
  BatchJob,
  CompressionPreset,
  ConversionOptions,
  FormatId,
  JobStatus,
} from './types';
import { createSampleFiles } from './utils/sampleFixtures';

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

const App: React.FC = () => {
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark');
    }
    return false;
  });

  // Device capability profile is resolved automatically under the hood (zero manual switches)
  const hardwareFacts = useMemo(() => probeHardwareFacts(), []);
  const deviceProfile = useMemo(
    () => buildDeviceProfile(hardwareFacts, 'auto', false),
    [hardwareFacts]
  );

  // The 3 Clear User Options: 1) Convert Format, 2) Compress (None/Light/Balanced/Max), 3) Archive (Off/ZIP/7z/TAR.GZ)
  const [convertEnabled, setConvertEnabled] = useState(true);
  const [selectedBatchTarget, setSelectedBatchTarget] = useState<FormatId | ''>('');
  const [options, setOptions] = useState<ConversionOptions>(() =>
    getDefaultOptionsForPreset('balanced', buildDeviceProfile(hardwareFacts, 'auto', false))
  );
  const [archiveFormat, setArchiveFormat] = useState<ArchiveFormat>('off');
  const [archiveGrouping, setArchiveGrouping] = useState<ArchiveGrouping>('single');

  const [jobs, setJobs] = useState<BatchJob[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isMergingPdf, setIsMergingPdf] = useState(false);
  const [isBundlingZip, setIsBundlingZip] = useState(false);
  const [globalNotice, setGlobalNotice] = useState<string | null>(null);
  const [combinedArchive, setCombinedArchive] = useState<{
    blob: Blob;
    url: string;
    filename: string;
    format: Exclude<ArchiveFormat, 'off'>;
  } | null>(null);

  const [windowDragging, setWindowDragging] = useState(false);
  const dragDepthRef = useRef(0);

  const isNotFound = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const path = window.location.pathname;
    return path !== '/' && path !== '/index.html';
  }, []);

  useEffect(() => {
    const robotsMeta = document.querySelector('meta[name="robots"]');
    if (isNotFound) {
      document.title = 'Page Not Found (404) — ConCom';
      if (robotsMeta) {
        robotsMeta.setAttribute('content', 'noindex, nofollow');
      }
    }
  }, [isNotFound]);

  const abortControllerRef = useRef<AbortController | null>(null);
  const jobsRef = useRef<BatchJob[]>(jobs);
  jobsRef.current = jobs;

  useEffect(() => {
    return () => {
      for (const j of jobsRef.current) {
        if (j.resultUrl) URL.revokeObjectURL(j.resultUrl);
      }
      if (combinedArchive?.url) URL.revokeObjectURL(combinedArchive.url);
    };
  }, [combinedArchive]);

  const clearCombinedArchive = useCallback(() => {
    setCombinedArchive((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('concom-theme', next ? 'dark' : 'light');
    } catch {
      // ignore
    }
  };

  const handleFilesSelected = useCallback(
    (incoming: File[]) => {
      setGlobalNotice(null);
      clearCombinedArchive();

      const entries: BatchJob[] = incoming.map((file) => {
        const declaredFormat = detectFormatFromFile(file);
        const category = declaredFormat ? FORMAT_REGISTRY[declaredFormat].category : null;
        const targetFormat = declaredFormat
          ? convertEnabled
            ? selectedBatchTarget && getRoute(declaredFormat, selectedBatchTarget)
              ? selectedBatchTarget
              : pickDefaultTarget(declaredFormat)
            : declaredFormat
          : null;

        const guardrailReason = evaluateGuardrailForFile(file.size, declaredFormat, deviceProfile);

        return {
          id: uuidv4(),
          file,
          originalName: file.name,
          originalSize: file.size,
          originalMime: file.type,
          detectedFormat: declaredFormat,
          category,
          targetFormat,
          healthStatus: 'checking',
          status: guardrailReason ? JobStatus.BLOCKED_GUARDRAIL : JobStatus.PENDING,
          progress: 0,
          guardrailReason: guardrailReason ?? undefined,
        };
      });

      setJobs((prev) => [...prev, ...entries]);

      // Run asynchronous header, magic-byte, and corruption checks for every uploaded file
      for (const entry of entries) {
        void inspectFileHealth(entry.file).then((report) => {
          setJobs((prev) =>
            prev.map((j) => {
              if (j.id !== entry.id) return j;
              const resolvedFormat = report.detectedFormat;
              const category = resolvedFormat ? FORMAT_REGISTRY[resolvedFormat].category : null;
              const targetFormat =
                resolvedFormat && report.status !== 'corrupted'
                  ? convertEnabled
                    ? selectedBatchTarget && getRoute(resolvedFormat, selectedBatchTarget)
                      ? selectedBatchTarget
                      : pickDefaultTarget(resolvedFormat)
                    : resolvedFormat
                  : null;
              const guardrailReason =
                report.status !== 'corrupted'
                  ? evaluateGuardrailForFile(j.originalSize, resolvedFormat, deviceProfile)
                  : undefined;

              return {
                ...j,
                detectedFormat: resolvedFormat,
                category,
                targetFormat,
                healthStatus: report.status,
                healthMessage: report.message,
                guardrailReason: guardrailReason ?? undefined,
                status:
                  report.status === 'corrupted'
                    ? JobStatus.ERROR
                    : guardrailReason
                      ? JobStatus.BLOCKED_GUARDRAIL
                      : JobStatus.PENDING,
              };
            })
          );
        });
      }
    },
    [deviceProfile, convertEnabled, selectedBatchTarget, clearCombinedArchive]
  );

  const handleLoadSamples = () => {
    handleFilesSelected(createSampleFiles());
  };

  const resetJobOutputs = useCallback(
    (updater: (job: BatchJob) => BatchJob) => {
      clearCombinedArchive();
      setJobs((prev) =>
        prev.map((j) => {
          if (j.resultUrl) URL.revokeObjectURL(j.resultUrl);
          return updater(j);
        })
      );
    },
    [clearCombinedArchive]
  );

  const toPendingJob = (job: BatchJob, targetOverride?: FormatId | null): BatchJob => {
    if (job.healthStatus === 'corrupted') return job;
    return {
      ...job,
      targetFormat: targetOverride !== undefined ? targetOverride : job.targetFormat,
      status:
        job.guardrailReason && !job.guardrailBypassed
          ? JobStatus.BLOCKED_GUARDRAIL
          : JobStatus.PENDING,
      progress: 0,
      resultBlob: undefined,
      resultUrl: undefined,
      resultSize: undefined,
      resultFilename: undefined,
      errorMessage: undefined,
    };
  };

  const resetJobsForRerun = () => {
    resetJobOutputs((j) => toPendingJob(j));
  };

  const handleConvertEnabledChange = (enabled: boolean) => {
    setConvertEnabled(enabled);
    if (!enabled) {
      setSelectedBatchTarget('');
    }
    resetJobOutputs((j) => {
      if (j.healthStatus === 'corrupted' || !j.detectedFormat) return j;
      const nextTarget = enabled
        ? selectedBatchTarget && getRoute(j.detectedFormat, selectedBatchTarget)
          ? selectedBatchTarget
          : pickDefaultTarget(j.detectedFormat)
        : j.detectedFormat;
      return toPendingJob(j, nextTarget);
    });
  };

  const handleBatchTargetChange = (target: FormatId | '') => {
    setSelectedBatchTarget(target);
    if (!target) return;
    resetJobOutputs((j) => {
      if (j.healthStatus === 'corrupted' || !j.detectedFormat || !getRoute(j.detectedFormat, target)) {
        return j;
      }
      return toPendingJob(j, target);
    });
  };

  const handleJobTargetChange = (jobId: string, target: FormatId) => {
    clearCombinedArchive();
    setJobs((prev) =>
      prev.map((j) => {
        if (j.id !== jobId) return j;
        if (j.resultUrl) URL.revokeObjectURL(j.resultUrl);
        return toPendingJob(j, target);
      })
    );
  };

  const handlePresetChange = (preset: CompressionPreset) => {
    setOptions(getDefaultOptionsForPreset(preset, deviceProfile));
    resetJobsForRerun();
  };

  const handleOptionsPatch = (patch: Partial<ConversionOptions>) => {
    setOptions((prev) => ({ ...prev, ...patch }));
    resetJobsForRerun();
  };

  const handleArchiveFormatChange = (fmt: ArchiveFormat) => {
    setArchiveFormat(fmt);
    resetJobsForRerun();
  };

  const handleArchiveGroupingChange = (grouping: ArchiveGrouping) => {
    setArchiveGrouping(grouping);
    resetJobsForRerun();
  };

  const handleBypassGuardrail = (jobId: string) => {
    setJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? {
              ...j,
              guardrailBypassed: true,
              guardrailReason: undefined,
              status: JobStatus.PENDING,
            }
          : j
      )
    );
  };

  const handleRetryJob = (jobId: string) => {
    setJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? {
              ...j,
              status: JobStatus.PENDING,
              errorMessage: undefined,
              progress: 0,
            }
          : j
      )
    );
  };

  const handleRemoveJob = (jobId: string) => {
    clearCombinedArchive();
    setJobs((prev) => {
      const target = prev.find((j) => j.id === jobId);
      if (target?.resultUrl) URL.revokeObjectURL(target.resultUrl);
      return prev.filter((j) => j.id !== jobId);
    });
  };

  const handleRemoveCorrupted = () => {
    setJobs((prev) => prev.filter((j) => j.healthStatus !== 'corrupted'));
  };

  const handleClearAll = () => {
    if (isProcessing) return;
    clearCombinedArchive();
    for (const j of jobs) {
      if (j.resultUrl) URL.revokeObjectURL(j.resultUrl);
    }
    setJobs([]);
    setSelectedBatchTarget('');
    setGlobalNotice(null);
  };

  const handleRunBatch = async () => {
    if (isProcessing) return;
    setGlobalNotice(null);
    clearCombinedArchive();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsProcessing(true);

    // Track completed outputs so combined/per-file archiving has immediate access
    const completedOutputs = new Map<string, { filename: string; blob: Blob }>();
    for (const existing of jobs) {
      if (existing.status === JobStatus.COMPLETED && existing.resultBlob) {
        completedOutputs.set(existing.id, {
          filename: existing.resultFilename ?? existing.originalName,
          blob: existing.resultBlob,
        });
      }
    }

    try {
      const { executeConversionJob } = await import('./engines/conversionRouter');
      const { bundleFilesToArchive, compressOrConvertArchive } = await import(
        './engines/archiveEngine'
      );

      await runThrottledBatch(
        jobs,
        options,
        deviceProfile,
        {
          onJobUpdate: (id, patch) => {
            setJobs((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
          },
          executeJob: async (job, opts, prof, onProgress, sig) => {
            const effectiveJob = convertEnabled
              ? job
              : { ...job, targetFormat: job.detectedFormat };

            const baseRes = await executeConversionJob(effectiveJob, opts, prof, onProgress, sig);

            // If user chose "Zip Each File" for Archive format, wrap each output individually
            if (archiveFormat !== 'off' && archiveGrouping === 'per-file') {
              const targetArchiveFmt: FormatId = archiveFormat === 'tar.gz' ? 'gz' : archiveFormat;
              const wrappedFile = new File([baseRes.blob], baseRes.filename, {
                type: baseRes.blob.type,
              });
              const packed = await compressOrConvertArchive(
                wrappedFile,
                effectiveJob.targetFormat ?? effectiveJob.detectedFormat ?? 'txt',
                targetArchiveFmt,
                opts,
                (p, s) => onProgress(80 + p * 0.2, s)
              );
              completedOutputs.set(job.id, {
                filename: packed.filename,
                blob: packed.blob,
              });
              return {
                blob: packed.blob,
                filename: packed.filename,
                engineUsed: targetArchiveFmt === 'zip' ? 'FFlate-ZIP' : 'SevenZip-WASM',
                note: baseRes.note
                  ? `${baseRes.note} · packed as .${archiveFormat}`
                  : `Packed into .${archiveFormat}`,
              };
            }

            completedOutputs.set(job.id, {
              filename: baseRes.filename,
              blob: baseRes.blob,
            });
            return baseRes;
          },
        },
        controller.signal
      );

      // If user chose "One Bundle" Archive format, pack all outputs into a single .zip / .7z / .tar.gz
      if (!controller.signal.aborted && archiveFormat !== 'off' && archiveGrouping === 'single') {
        const items = Array.from(completedOutputs.values());
        if (items.length > 0) {
          const bundled = await bundleFilesToArchive(items, archiveFormat, options);
          const url = URL.createObjectURL(bundled.blob);
          setCombinedArchive({
            blob: bundled.blob,
            url,
            filename: bundled.filename,
            format: archiveFormat,
          });
        }
      }
    } catch (err) {
      setGlobalNotice(
        err instanceof Error ? err.message : 'Batch processing hit an unexpected local error.'
      );
    } finally {
      setIsProcessing(false);
      abortControllerRef.current = null;
    }
  };

  const handleCancelBatch = () => {
    abortControllerRef.current?.abort();
  };

  const handleMergePdfs = async () => {
    const pdfFiles = jobs
      .filter((j) => j.healthStatus !== 'corrupted' && j.detectedFormat === 'pdf')
      .map((j) => j.file);
    if (pdfFiles.length < 2) return;
    setIsMergingPdf(true);
    setGlobalNotice(null);
    try {
      const { mergePdfFiles } = await import('./engines/pdfEngine');
      const merged = await mergePdfFiles(pdfFiles);
      triggerBlobDownload(merged, `concom-merged-${pdfFiles.length}-files.pdf`);
    } catch (err) {
      setGlobalNotice(
        err instanceof Error ? `PDF merge failed: ${err.message}` : 'PDF merge failed'
      );
    } finally {
      setIsMergingPdf(false);
    }
  };

  const handleDownloadFallbackZip = async () => {
    const completed = jobs
      .filter((j) => j.status === JobStatus.COMPLETED && j.resultBlob)
      .map((j) => ({
        filename: j.resultFilename ?? `${j.originalName}.${j.targetFormat}`,
        blob: j.resultBlob!,
      }));

    if (completed.length < 2) return;
    setIsBundlingZip(true);
    try {
      const { bundleCompletedFilesToZip } = await import('./engines/archiveEngine');
      const zipBlob = await bundleCompletedFilesToZip(completed, options.zipLevel);
      triggerBlobDownload(zipBlob, `concom-batch-${completed.length}-files.zip`);
    } catch (err) {
      setGlobalNotice(
        err instanceof Error ? `ZIP export failed: ${err.message}` : 'ZIP export failed'
      );
    } finally {
      setIsBundlingZip(false);
    }
  };

  const runnableCount = useMemo(
    () =>
      jobs.filter(
        (j) =>
          j.healthStatus !== 'corrupted' &&
          j.detectedFormat &&
          j.targetFormat &&
          (j.status === JobStatus.PENDING ||
            j.status === JobStatus.ERROR ||
            (j.status === JobStatus.BLOCKED_GUARDRAIL && j.guardrailBypassed))
      ).length,
    [jobs]
  );

  // Expressive action CTA summarizing exactly which of the 3 options are active
  const primaryActionLabel = useMemo(() => {
    if (runnableCount === 0) return 'All Ready Files Processed';
    const actions: string[] = [];
    if (convertEnabled) actions.push('Convert');
    if (options.preset !== 'none') actions.push(`Compress (${options.preset})`);
    if (archiveFormat !== 'off') {
      actions.push(
        archiveFormat === '7z'
          ? 'Pack 7-Zip'
          : archiveFormat === 'tar.gz'
            ? 'Pack TAR.GZ'
            : 'Pack ZIP'
      );
    }
    if (actions.length === 0) return `Keep Original (${runnableCount})`;
    return `${actions.join(' + ')} (${runnableCount} ${runnableCount === 1 ? 'file' : 'files'})`;
  }, [runnableCount, convertEnabled, options.preset, archiveFormat]);

  return (
    <div
      onDragEnter={(e) => {
        if (isNotFound || isProcessing) return;
        if (e.dataTransfer?.types?.includes('Files')) {
          dragDepthRef.current += 1;
          setWindowDragging(true);
        }
      }}
      onDragOver={(e) => {
        if (isNotFound || isProcessing) return;
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
        }
      }}
      onDragLeave={() => {
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
        if (dragDepthRef.current === 0) {
          setWindowDragging(false);
        }
      }}
      onDrop={(e) => {
        dragDepthRef.current = 0;
        setWindowDragging(false);
        if (isNotFound || isProcessing) return;
        const files = e.dataTransfer?.files;
        if (files && files.length > 0) {
          e.preventDefault();
          handleFilesSelected(Array.from(files));
        }
      }}
      className="concom-backdrop relative min-h-screen flex flex-col text-[var(--ink-primary)]"
    >
      {windowDragging && (
        <div
          aria-hidden="true"
          className="glass-dropzone-active pointer-events-none fixed inset-4 z-50 flex items-center justify-center rounded-2xl border-2 border-dashed border-[var(--accent-teal)]"
        >
          <div className="glass-panel flex items-center gap-3 rounded-2xl px-6 py-4 text-sm font-bold text-[var(--ink-primary)]">
            <Upload className="h-5 w-5 text-[var(--accent-teal)]" />
            <span>Drop files anywhere to inspect &amp; add to ConCom</span>
          </div>
        </div>
      )}

      <TopNav
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onResetHome={!isNotFound && jobs.length > 0 && !isProcessing ? handleClearAll : undefined}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 px-4 py-5 sm:px-6">
        {isNotFound ? (
          <section
            aria-label="Page not found"
            className="glass-panel mx-auto my-8 max-w-xl rounded-2xl p-6 text-center sm:p-8"
          >
            <p className="font-data text-xs font-semibold uppercase tracking-widest text-[var(--accent-teal)]">
              Error 404
            </p>
            <h1 className="mt-2 text-2xl font-bold text-[var(--ink-primary)]">
              Page not found
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
              This route does not exist. All file conversion, compression, and archive tools live on the main ConCom workbench.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <a
                href="/"
                className="inline-flex items-center gap-2 rounded-md bg-[var(--accent-signal)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-signal-hover)]"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Open ConCom File Converter</span>
              </a>
              <a
                href="/#faq"
                className="glass-subcard inline-flex items-center rounded-md px-4 py-2 text-sm font-medium text-[var(--ink-primary)] hover:border-[var(--accent-teal)]"
              >
                <span>View Supported Formats FAQ</span>
              </a>
            </div>
          </section>
        ) : (
          <>
            <HeroDropSection
              hasFiles={jobs.length > 0}
              disabled={isProcessing}
              profile={deviceProfile}
              onFilesSelected={handleFilesSelected}
              onLoadSamples={handleLoadSamples}
            />

            {globalNotice && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--state-crimson)]/40 bg-[var(--state-crimson-tint)] px-3.5 py-2.5 text-xs font-medium text-[var(--state-crimson)]"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{globalNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setGlobalNotice(null)}
                  className="underline"
                >
                  Dismiss
                </button>
              </div>
            )}

            {jobs.length > 0 && (
              <div className="space-y-4">
                <PipelineBuilder
                  jobs={jobs}
                  profile={deviceProfile}
                  convertEnabled={convertEnabled}
                  onConvertEnabledChange={handleConvertEnabledChange}
                  selectedBatchTarget={selectedBatchTarget}
                  onBatchTargetChange={handleBatchTargetChange}
                  options={options}
                  onPresetChange={handlePresetChange}
                  onOptionsPatch={handleOptionsPatch}
                  archiveFormat={archiveFormat}
                  onArchiveFormatChange={handleArchiveFormatChange}
                  archiveGrouping={archiveGrouping}
                  onArchiveGroupingChange={handleArchiveGroupingChange}
                  onRemoveCorrupted={handleRemoveCorrupted}
                  onMergePdfs={handleMergePdfs}
                  isProcessing={isProcessing}
                  isMergingPdf={isMergingPdf}
                />

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <h2 className="text-base font-bold text-[var(--ink-primary)]">
                    Your Files (<span className="font-data">{jobs.length}</span>)
                  </h2>

                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={handleClearAll}
                    className="glass-subcard inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold text-[var(--state-crimson)] hover:bg-[var(--state-crimson-tint)] disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Clear All</span>
                  </button>
                </div>

                <BatchQueue
                  jobs={jobs}
                  convertEnabled={convertEnabled}
                  compressionPreset={options.preset}
                  archiveFormat={archiveFormat}
                  archiveGrouping={archiveGrouping}
                  isProcessing={isProcessing}
                  onTargetChange={handleJobTargetChange}
                  onBypassGuardrail={handleBypassGuardrail}
                  onRetryJob={handleRetryJob}
                  onRemoveJob={handleRemoveJob}
                />

                {(isProcessing || runnableCount > 0) && (
                  <div className="sticky bottom-4 z-30 flex justify-center pt-1">
                    {isProcessing ? (
                      <button
                        type="button"
                        onClick={handleCancelBatch}
                        className="inline-flex items-center gap-2 rounded-xl border border-[var(--state-crimson)] bg-[var(--bg-header)] px-6 py-3 text-sm font-bold text-white shadow-lg backdrop-blur-md transition-colors hover:bg-[var(--state-crimson)]"
                      >
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Processing Locally… Click to Cancel</span>
                        <Square className="h-3.5 w-3.5 fill-current" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleRunBatch}
                        className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-signal)] px-6 py-3 text-sm font-bold text-white shadow-lg transition-colors hover:bg-[var(--accent-signal-hover)]"
                      >
                        <Play className="h-4 w-4 fill-current" />
                        <span>{primaryActionLabel}</span>
                      </button>
                    )}
                  </div>
                )}

                <SessionAnalytics
                  jobs={jobs}
                  combinedArchive={combinedArchive}
                  onDownloadFallbackZip={handleDownloadFallbackZip}
                  isBundlingZip={isBundlingZip}
                />
              </div>
            )}

            <FaqSection />
          </>
        )}
      </main>

      <footer className="glass-panel mt-10 rounded-none border-x-0 border-b-0 py-5 text-xs text-[var(--ink-secondary)]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 sm:flex-row sm:px-6">
          <p>
            <strong className="text-[var(--ink-primary)]">ConCom</strong> · Private, local-device file conversion, compression &amp; archiving.
          </p>
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-4 text-[11px] font-medium">
            <a href="/#workbench" className="hover:text-[var(--ink-primary)] hover:underline">
              File Converter Workbench
            </a>
            <a href="/#faq" className="hover:text-[var(--ink-primary)] hover:underline">
              Supported Formats &amp; Privacy FAQ
            </a>
            <a
              href="https://github.com/shuban2007/ConCom"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[var(--ink-primary)] hover:underline"
            >
              Source Code on GitHub
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
};

export default App;

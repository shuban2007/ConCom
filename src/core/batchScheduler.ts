import {
  BatchJob,
  ConversionOptions,
  DeviceProfile,
  JobStatus,
} from '../types';
import { getRoute } from './filtrationEngine';
import { evaluateGuardrailForFile } from './deviceProfiler';

export interface SchedulerCallbacks {
  onJobUpdate: (id: string, patch: Partial<BatchJob>) => void;
  executeJob: (
    job: BatchJob,
    options: ConversionOptions,
    profile: DeviceProfile,
    onProgress: (progress: number, stage: string) => void,
    signal: AbortSignal
  ) => Promise<{
    blob: Blob;
    filename: string;
    engineUsed: BatchJob['engineUsed'];
    note?: string;
  }>;
}

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function runThrottledBatch(
  jobs: BatchJob[],
  options: ConversionOptions,
  profile: DeviceProfile,
  callbacks: SchedulerCallbacks,
  signal: AbortSignal
): Promise<void> {
  const runnable = jobs.filter(
    (j) =>
      j.healthStatus !== 'corrupted' &&
      j.detectedFormat &&
      j.targetFormat &&
      (j.status === JobStatus.PENDING ||
        j.status === JobStatus.ERROR ||
        j.status === JobStatus.QUEUED ||
        (j.status === JobStatus.BLOCKED_GUARDRAIL && j.guardrailBypassed))
  );

  if (runnable.length === 0) return;

  const readyQueue: BatchJob[] = [];
  for (const job of runnable) {
    if (!job.guardrailBypassed) {
      const reason = evaluateGuardrailForFile(job.originalSize, job.detectedFormat, profile);
      if (reason) {
        callbacks.onJobUpdate(job.id, {
          status: JobStatus.BLOCKED_GUARDRAIL,
          guardrailReason: reason,
          progress: 0,
        });
        continue;
      }
    }
    callbacks.onJobUpdate(job.id, {
      status: JobStatus.QUEUED,
      progress: 0,
      errorMessage: undefined,
      guardrailReason: undefined,
      stageLabel: 'Queued locally',
    });
    readyQueue.push(job);
  }

  if (readyQueue.length === 0) return;

  const heavyQueue: BatchJob[] = [];
  const parallelQueue: BatchJob[] = [];

  for (const job of readyQueue) {
    const route =
      job.detectedFormat && job.targetFormat
        ? getRoute(job.detectedFormat, job.targetFormat)
        : null;
    if (
      route?.engine === 'FFmpeg-WASM' ||
      route?.engine === 'SevenZip-WASM' ||
      (route?.heavyCompute && profile.effectiveTier === 'phone-eco')
    ) {
      heavyQueue.push(job);
    } else {
      parallelQueue.push(job);
    }
  }

  const processSingle = async (job: BatchJob) => {
    if (signal.aborted) return;
    const startedAt = performance.now();

    callbacks.onJobUpdate(job.id, {
      status: JobStatus.PROCESSING,
      progress: 5,
      stageLabel: 'Starting local engine…',
    });

    try {
      const result = await callbacks.executeJob(
        job,
        options,
        profile,
        (progress, stage) => {
          if (signal.aborted) return;
          callbacks.onJobUpdate(job.id, {
            progress: Math.max(5, Math.min(99, Math.round(progress))),
            stageLabel: stage,
          });
        },
        signal
      );

      if (signal.aborted) return;

      let url: string | undefined;
      if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        try {
          url = URL.createObjectURL(result.blob);
        } catch {
          url = undefined;
        }
      }
      const durationMs = Math.max(1, Math.round(performance.now() - startedAt));

      callbacks.onJobUpdate(job.id, {
        status: JobStatus.COMPLETED,
        progress: 100,
        stageLabel: result.note ?? 'Completed locally',
        resultBlob: result.blob,
        resultUrl: url,
        resultSize: result.blob.size,
        resultFilename: result.filename,
        engineUsed: result.engineUsed,
        durationMs,
      });
    } catch (err) {
      if (signal.aborted) {
        callbacks.onJobUpdate(job.id, {
          status: JobStatus.PENDING,
          progress: 0,
          stageLabel: 'Cancelled',
        });
        return;
      }
      const message = err instanceof Error ? err.message : 'Local conversion failed';
      callbacks.onJobUpdate(job.id, {
        status: JobStatus.ERROR,
        progress: 0,
        stageLabel: 'Failed',
        errorMessage: message,
      });
    }
  };

  if (parallelQueue.length > 0 && !signal.aborted) {
    const workerCount = Math.max(1, Math.min(profile.maxConcurrentJobs, parallelQueue.length));
    let cursor = 0;

    const workers = Array.from({ length: workerCount }, async () => {
      while (cursor < parallelQueue.length && !signal.aborted) {
        const idx = cursor++;
        const job = parallelQueue[idx];
        await processSingle(job);
        if (profile.cooldownDelayMs > 0 && cursor < parallelQueue.length && !signal.aborted) {
          await delay(profile.cooldownDelayMs);
        }
      }
    });

    await Promise.all(workers);
  }

  for (let i = 0; i < heavyQueue.length; i++) {
    if (signal.aborted) break;
    await processSingle(heavyQueue[i]);
    if (profile.cooldownDelayMs > 0 && i < heavyQueue.length - 1 && !signal.aborted) {
      await delay(profile.cooldownDelayMs);
    }
  }
}

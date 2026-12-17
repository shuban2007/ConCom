import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';
import { ConversionOptions, DeviceProfile, EngineStatus, FormatId } from '../types';
import { getMimeTypeForFormat } from '../core/formatRegistry';

let ffmpegInstance: FFmpeg | null = null;
let loadedMode: 'multi-thread' | 'single-thread' | null = null;
let loadingPromise: Promise<FFmpeg> | null = null;
let lastEngineError: string | null = null;

const statusListeners = new Set<(status: EngineStatus) => void>();

function emitEngineStatus(partial?: Partial<EngineStatus>) {
  const status: EngineStatus = {
    ffmpegLoaded: ffmpegInstance !== null && loadedMode !== null,
    ffmpegLoading: loadingPromise !== null,
    ffmpegMode: loadedMode ?? 'unloaded',
    ffmpegError: lastEngineError,
    ...partial,
  };
  for (const listener of statusListeners) {
    listener(status);
  }
}

export function subscribeEngineStatus(listener: (status: EngineStatus) => void): () => void {
  statusListeners.add(listener);
  listener(getEngineStatus());
  return () => {
    statusListeners.delete(listener);
  };
}

export function getEngineStatus(): EngineStatus {
  return {
    ffmpegLoaded: ffmpegInstance !== null && loadedMode !== null,
    ffmpegLoading: loadingPromise !== null,
    ffmpegMode: loadedMode ?? 'unloaded',
    ffmpegError: lastEngineError,
  };
}

function replaceExtension(filename: string, ext: string): string {
  const idx = filename.lastIndexOf('.');
  const base = idx > 0 ? filename.slice(0, idx) : filename;
  return `${base}.${ext}`;
}

export async function ensureFFmpegLoaded(
  profile: DeviceProfile,
  onProgress?: (progress: number, stage: string) => void
): Promise<FFmpeg> {
  const desiredMode: 'multi-thread' | 'single-thread' =
    profile.sharedArrayBufferSupported && profile.effectiveTier !== 'phone-eco'
      ? 'multi-thread'
      : 'single-thread';

  if (ffmpegInstance && loadedMode === desiredMode) {
    return ffmpegInstance;
  }

  // If mode changed (e.g. switched between Phone Eco and Laptop Turbo), terminate old worker cleanly
  if (ffmpegInstance && loadedMode !== desiredMode) {
    try {
      ffmpegInstance.terminate();
    } catch {
      // ignore termination failure
    }
    ffmpegInstance = null;
    loadedMode = null;
  }

  if (loadingPromise) {
    return loadingPromise;
  }

  loadingPromise = (async () => {
    lastEngineError = null;
    emitEngineStatus({ ffmpegLoading: true, ffmpegError: null });
    onProgress?.(8, `Loading FFmpeg WASM (${desiredMode})…`);

    const ffmpeg = new FFmpeg();
    const localBase = desiredMode === 'multi-thread' ? '/ffmpeg/mt' : '/ffmpeg/st';
    const cdnBase =
      desiredMode === 'multi-thread'
        ? 'https://unpkg.com/@ffmpeg/core-mt@0.12.10/dist/esm'
        : 'https://unpkg.com/@ffmpeg/core@0.12.10/dist/esm';

    const assertReachableAsset = async (url: string) => {
      const res = await fetch(url, { method: 'HEAD' }).catch(() => fetch(url));
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (!res.ok || ct.includes('text/html')) {
        throw new Error(`Asset unavailable at ${url}`);
      }
    };

    const tryLoadFromBase = async (base: string) => {
      await assertReachableAsset(`${base}/ffmpeg-core.js`);
      await assertReachableAsset(`${base}/ffmpeg-core.wasm`);
      const coreURL = await toBlobURL(`${base}/ffmpeg-core.js`, 'text/javascript');
      const wasmURL = await toBlobURL(`${base}/ffmpeg-core.wasm`, 'application/wasm');
      if (desiredMode === 'multi-thread') {
        await assertReachableAsset(`${base}/ffmpeg-core.worker.js`);
        const workerURL = await toBlobURL(`${base}/ffmpeg-core.worker.js`, 'text/javascript');
        await ffmpeg.load({ coreURL, wasmURL, workerURL });
      } else {
        await ffmpeg.load({ coreURL, wasmURL });
      }
    };

    try {
      await tryLoadFromBase(localBase);
    } catch {
      // Fallback to CDN if local /ffmpeg assets are missing
      try {
        await tryLoadFromBase(cdnBase);
      } catch (err) {
        const msg =
          err instanceof Error
            ? `Failed to initialize local FFmpeg WASM core: ${err.message}`
            : 'Failed to initialize local FFmpeg WASM core';
        lastEngineError = msg;
        emitEngineStatus({ ffmpegLoading: false, ffmpegError: msg });
        throw new Error(msg);
      }
    }

    ffmpegInstance = ffmpeg;
    loadedMode = desiredMode;
    emitEngineStatus({
      ffmpegLoaded: true,
      ffmpegLoading: false,
      ffmpegMode: desiredMode,
      ffmpegError: null,
    });
    return ffmpeg;
  })();

  try {
    return await loadingPromise;
  } finally {
    loadingPromise = null;
    emitEngineStatus();
  }
}

export function disposeFFmpeg(): void {
  if (ffmpegInstance) {
    try {
      ffmpegInstance.terminate();
    } catch {
      // ignore
    }
    ffmpegInstance = null;
    loadedMode = null;
    emitEngineStatus();
  }
}

export async function convertMediaFile(
  file: File,
  sourceFormat: FormatId,
  targetFormat: FormatId,
  options: ConversionOptions,
  profile: DeviceProfile,
  onProgress: (progress: number, stage: string) => void,
  signal?: AbortSignal
): Promise<{ blob: Blob; filename: string }> {
  const ffmpeg = await ensureFFmpegLoaded(profile, onProgress);
  if (signal?.aborted) {
    throw new Error('Aborted');
  }

  const jobToken = Math.random().toString(36).slice(2, 8);
  const inputName = `in_${jobToken}.${sourceFormat}`;
  const outputName = `out_${jobToken}.${targetFormat}`;

  const progressHandler = ({ progress }: { progress: number }) => {
    const pct = Math.max(15, Math.min(96, 15 + Math.round(progress * 80)));
    onProgress(pct, `Transcoding locally (${profile.ffmpegThreads} thread${profile.ffmpegThreads > 1 ? 's' : ''})…`);
  };

  ffmpeg.on('progress', progressHandler);

  try {
    onProgress(12, 'Mounting media buffer into WASM memory…');
    await ffmpeg.writeFile(inputName, await fetchFile(file));

    if (signal?.aborted) {
      throw new Error('Aborted');
    }

    const args: string[] = ['-y'];
    const threadCount = String(profile.ffmpegThreads);
    const presetSpeed =
      profile.effectiveTier === 'phone-eco'
        ? 'ultrafast'
        : profile.effectiveTier === 'balanced'
          ? 'veryfast'
          : 'fast';

    args.push('-i', inputName);
    args.push('-threads', threadCount);

    const isAudioTarget = ['mp3', 'wav', 'aac', 'm4a', 'ogg', 'flac', 'opus'].includes(
      targetFormat
    );
    const isVideoTarget = ['mp4', 'mov', 'mkv', 'avi', 'webm'].includes(targetFormat);

    if (isAudioTarget) {
      args.push('-vn'); // strip video stream when converting or extracting audio
      const bitrate = `${options.audioBitrateKbps}k`;
      switch (targetFormat) {
        case 'mp3':
          args.push('-c:a', 'libmp3lame', '-b:a', bitrate);
          break;
        case 'wav':
          args.push('-c:a', 'pcm_s16le');
          break;
        case 'aac':
          args.push('-c:a', 'aac', '-b:a', bitrate, '-f', 'adts');
          break;
        case 'm4a':
          args.push('-c:a', 'aac', '-b:a', bitrate);
          break;
        case 'ogg':
          args.push('-c:a', 'libvorbis', '-b:a', bitrate);
          break;
        case 'flac':
          args.push('-c:a', 'flac');
          break;
        case 'opus':
          args.push('-c:a', 'libopus', '-b:a', bitrate, '-ar', '48000');
          break;
      }
    } else if (targetFormat === 'gif') {
      const fps = profile.effectiveTier === 'phone-eco' ? 10 : 15;
      const maxWidth = profile.effectiveTier === 'phone-eco' ? 480 : 640;
      args.push(
        '-vf',
        `fps=${fps},scale='min(${maxWidth},iw)':-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse`,
        '-loop',
        '0'
      );
    } else if (targetFormat === 'webp') {
      const fps = profile.effectiveTier === 'phone-eco' ? 12 : 18;
      const maxWidth = profile.effectiveTier === 'phone-eco' ? 640 : 960;
      args.push(
        '-vf',
        `fps=${fps},scale='min(${maxWidth},iw)':-1:flags=lanczos`,
        '-c:v',
        'libwebp',
        '-lossless',
        '0',
        '-q:v',
        String(Math.round(options.imageQuality * 100)),
        '-loop',
        '0',
        '-an'
      );
    } else if (isVideoTarget) {
      // Adaptive height scaling to protect phone memory/CPU
      const maxH = options.videoMaxHeight ?? profile.videoMaxDimension;
      if (maxH) {
        args.push('-vf', `scale=-2:'min(ih,${maxH})'`);
      } else {
        args.push('-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2');
      }

      if (targetFormat === 'webm') {
        args.push(
          '-c:v',
          'libvpx',
          '-crf',
          String(Math.min(38, Math.max(18, options.videoCrf))),
          '-b:v',
          profile.effectiveTier === 'phone-eco' ? '900k' : '1800k',
          '-deadline',
          'realtime',
          '-cpu-used',
          profile.effectiveTier === 'phone-eco' ? '6' : '4',
          '-c:a',
          'libvorbis',
          '-b:a',
          `${options.audioBitrateKbps}k`
        );
      } else if (targetFormat === 'avi') {
        args.push(
          '-c:v',
          'mpeg4',
          '-q:v',
          String(Math.max(2, Math.min(18, Math.round((options.videoCrf - 14) / 1.5)))),
          '-c:a',
          'libmp3lame',
          '-b:a',
          `${options.audioBitrateKbps}k`
        );
      } else {
        // mp4, mov, mkv
        args.push(
          '-c:v',
          'libx264',
          '-preset',
          presetSpeed,
          '-crf',
          String(options.videoCrf),
          '-pix_fmt',
          'yuv420p',
          '-c:a',
          'aac',
          '-b:a',
          `${options.audioBitrateKbps}k`
        );
        if (targetFormat === 'mp4' || targetFormat === 'mov') {
          args.push('-movflags', '+faststart');
        }
      }
    }

    if (options.stripMetadata) {
      args.push('-map_metadata', '-1');
    }

    args.push(outputName);

    onProgress(15, `Executing FFmpeg (${presetSpeed})…`);
    const exitCode = await ffmpeg.exec(args, undefined, signal ? { signal } : undefined);
    if (exitCode !== 0) {
      throw new Error(`FFmpeg exited with code ${exitCode} converting ${sourceFormat} → ${targetFormat}`);
    }

    onProgress(97, 'Reading output buffer…');
    const data = await ffmpeg.readFile(outputName);
    const uint8 = data instanceof Uint8Array ? data : new TextEncoder().encode(String(data));
    const blob = new Blob([uint8.slice()], { type: getMimeTypeForFormat(targetFormat) });

    return {
      blob,
      filename: replaceExtension(file.name, targetFormat),
    };
  } finally {
    ffmpeg.off('progress', progressHandler);
    try {
      await ffmpeg.deleteFile(inputName);
    } catch {
      // ignore cleanup error
    }
    try {
      await ffmpeg.deleteFile(outputName);
    } catch {
      // ignore cleanup error
    }
  }
}

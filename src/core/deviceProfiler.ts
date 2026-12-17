import {
  CompressionPreset,
  ConversionOptions,
  DeviceHardwareFacts,
  DeviceProfile,
  EffectiveThrottleTier,
  FormatId,
  MediaCategory,
  ThrottleProfile,
} from '../types';
import { FORMAT_REGISTRY } from './formatRegistry';

interface NavigatorWithExtras extends Navigator {
  deviceMemory?: number;
  connection?: {
    saveData?: boolean;
    effectiveType?: string;
  };
  userAgentData?: {
    mobile?: boolean;
    platform?: string;
  };
}

export function probeHardwareFacts(): DeviceHardwareFacts {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') {
    return {
      cores: 4,
      memoryGb: 8,
      isMobile: false,
      isLowMemoryPhone: false,
      crossOriginIsolated: false,
      sharedArrayBufferSupported: false,
      webCodecsSupported: false,
      offscreenCanvasSupported: false,
      saveDataEnabled: false,
      userAgentSummary: 'Desktop Runtime',
    };
  }

  const nav = navigator as NavigatorWithExtras;
  const cores = Math.max(1, nav.hardwareConcurrency || 4);
  const memoryGb = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null;
  const ua = nav.userAgent || '';
  const uaMobile =
    Boolean(nav.userAgentData?.mobile) ||
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const coarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches &&
    window.innerWidth <= 1024;
  const isMobile = uaMobile || coarsePointer;

  const isLowMemoryPhone =
    isMobile && (memoryGb !== null ? memoryGb <= 4 : cores <= 6);

  const crossOriginIsolated = Boolean(window.crossOriginIsolated);
  const sharedArrayBufferSupported =
    typeof SharedArrayBuffer !== 'undefined' && crossOriginIsolated;
  const webCodecsSupported =
    typeof VideoEncoder !== 'undefined' && typeof VideoDecoder !== 'undefined';
  const offscreenCanvasSupported = typeof OffscreenCanvas !== 'undefined';
  const saveDataEnabled = Boolean(nav.connection?.saveData);

  const platform =
    nav.userAgentData?.platform ||
    (/iPhone|iPad/i.test(ua)
      ? 'iPhone / iPad'
      : /Android/i.test(ua)
        ? 'Android'
        : /Mac/i.test(ua)
          ? 'Mac'
          : /Win/i.test(ua)
            ? 'Windows PC'
            : 'Linux PC');

  return {
    cores,
    memoryGb,
    isMobile,
    isLowMemoryPhone,
    crossOriginIsolated,
    sharedArrayBufferSupported,
    webCodecsSupported,
    offscreenCanvasSupported,
    saveDataEnabled,
    userAgentSummary: platform,
  };
}

export function resolveRecommendedTier(facts: DeviceHardwareFacts): EffectiveThrottleTier {
  if (facts.isLowMemoryPhone || facts.saveDataEnabled || (facts.memoryGb !== null && facts.memoryGb <= 2)) {
    return 'phone-eco';
  }
  if (!facts.isMobile && facts.cores >= 6 && (facts.memoryGb === null || facts.memoryGb >= 8)) {
    return 'laptop-turbo';
  }
  return 'balanced';
}

export function buildDeviceProfile(
  facts: DeviceHardwareFacts,
  selectedProfile: ThrottleProfile = 'auto',
  guardrailsUnlocked = false
): DeviceProfile {
  const recommendedTier = resolveRecommendedTier(facts);
  const effectiveTier: EffectiveThrottleTier =
    selectedProfile === 'auto' ? recommendedTier : selectedProfile;

  let maxConcurrentJobs = 2;
  let ffmpegThreads = 1;
  let videoMaxDimension: number | null = 1920;
  let cooldownDelayMs = 0;

  if (effectiveTier === 'phone-eco') {
    maxConcurrentJobs = 1;
    ffmpegThreads = facts.sharedArrayBufferSupported ? Math.min(2, facts.cores) : 1;
    videoMaxDimension = guardrailsUnlocked ? null : 1280;
    cooldownDelayMs = 220;
  } else if (effectiveTier === 'balanced') {
    maxConcurrentJobs = Math.max(1, Math.min(3, Math.floor(facts.cores / 2)));
    ffmpegThreads = facts.sharedArrayBufferSupported
      ? Math.max(1, Math.min(4, Math.floor(facts.cores / 2)))
      : 1;
    videoMaxDimension = guardrailsUnlocked ? null : 1920;
    cooldownDelayMs = facts.isMobile ? 100 : 0;
  } else {
    maxConcurrentJobs = Math.max(2, Math.min(6, facts.cores - 1));
    ffmpegThreads = facts.sharedArrayBufferSupported
      ? Math.max(2, Math.min(8, facts.cores - 1))
      : 1;
    videoMaxDimension = null;
    cooldownDelayMs = 0;
  }

  const mobileGuardrailMediaBytes =
    facts.isLowMemoryPhone ? 65 * 1024 * 1024 : 250 * 1024 * 1024;
  const mobileGuardrailGeneralBytes =
    facts.isLowMemoryPhone ? 120 * 1024 * 1024 : 500 * 1024 * 1024;

  return {
    ...facts,
    selectedProfile,
    recommendedTier,
    effectiveTier,
    maxConcurrentJobs,
    ffmpegThreads,
    videoMaxDimension,
    mobileGuardrailMediaBytes,
    mobileGuardrailGeneralBytes,
    cooldownDelayMs,
    guardrailsUnlocked,
  };
}

export function evaluateGuardrailForFile(
  fileSize: number,
  format: FormatId | null,
  profile: DeviceProfile
): string | null {
  if (profile.guardrailsUnlocked) return null;

  const category: MediaCategory | null = format ? FORMAT_REGISTRY[format]?.category ?? null : null;
  const isHeavyMedia = category === 'video' || category === 'audio' || format === 'pdf';

  if (profile.isLowMemoryPhone || profile.effectiveTier === 'phone-eco') {
    if (isHeavyMedia && fileSize > profile.mobileGuardrailMediaBytes) {
      const limitMb = Math.round(profile.mobileGuardrailMediaBytes / (1024 * 1024));
      return `Over ${limitMb} MB phone safety limit (${profile.memoryGb ?? '≤4'} GB RAM). Unlock if you want to force local processing.`;
    }
    if (fileSize > profile.mobileGuardrailGeneralBytes) {
      const limitMb = Math.round(profile.mobileGuardrailGeneralBytes / (1024 * 1024));
      return `Over ${limitMb} MB mobile memory limit. Unlock manually if your device has free RAM.`;
    }
  } else if (fileSize > 1024 * 1024 * 1024) {
    return 'Exceeds 1 GB browser memory guardrail; unlock manually to attempt processing.';
  }

  return null;
}

export function getDefaultOptionsForPreset(
  preset: CompressionPreset,
  profile: DeviceProfile
): ConversionOptions {
  const maxVideoCap = profile.videoMaxDimension;

  switch (preset) {
    case 'none':
      return {
        preset: 'none',
        imageQuality: 0.98,
        imageMaxDimension: null,
        videoCrf: 18,
        videoMaxHeight: null,
        audioBitrateKbps: 320,
        pdfDpi: 200,
        zipLevel: 1,
        stripMetadata: false,
      };
    case 'light':
      return {
        preset: 'light',
        imageQuality: 0.9,
        imageMaxDimension: null,
        videoCrf: 22,
        videoMaxHeight: maxVideoCap,
        audioBitrateKbps: 256,
        pdfDpi: 150,
        zipLevel: 3,
        stripMetadata: false,
      };
    case 'max':
      return {
        preset: 'max',
        imageQuality: 0.56,
        imageMaxDimension: profile.effectiveTier === 'phone-eco' ? 1920 : 2560,
        videoCrf: 31,
        videoMaxHeight: maxVideoCap ?? 1080,
        audioBitrateKbps: 96,
        pdfDpi: 96,
        zipLevel: 9,
        stripMetadata: true,
      };
    case 'balanced':
    default:
      return {
        preset: preset === 'custom' ? 'custom' : 'balanced',
        imageQuality: 0.76,
        imageMaxDimension: null,
        videoCrf: 26,
        videoMaxHeight: maxVideoCap,
        audioBitrateKbps: 160,
        pdfDpi: 120,
        zipLevel: 6,
        stripMetadata: true,
      };
  }
}

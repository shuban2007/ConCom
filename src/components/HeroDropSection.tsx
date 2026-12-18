import React, { useRef, useState } from 'react';
import {
  Archive,
  ArrowRightLeft,
  CheckCircle2,
  FileStack,
  FolderPlus,
  Minimize2,
  Upload,
} from 'lucide-react';
import { ACCEPT_ATTRIBUTE } from '../core/formatRegistry';
import { DeviceProfile } from '../types';
import InfoTip from './InfoTip';

interface HeroDropSectionProps {
  hasFiles: boolean;
  disabled?: boolean;
  profile: DeviceProfile;
  onFilesSelected: (files: File[]) => void;
  onLoadSamples: () => void;
}

const SUPPORTED_GROUPS = [
  'Photos & HEIC',
  'Video & Audio',
  'PDF & Office',
  'Spreadsheets',
  'JSON / YAML / XML',
  'ZIP / 7z / RAR',
];

const HeroDropSection: React.FC<HeroDropSectionProps> = ({
  hasFiles,
  disabled = false,
  profile,
  onFilesSelected,
  onLoadSamples,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const handleFiles = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    onFilesSelected(Array.from(list));
  };

  const fileInputs = (
    <>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={ACCEPT_ATTRIBUTE}
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
        disabled={disabled}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
        disabled={disabled}
      />
    </>
  );

  // Compact intake strip once files are uploaded so user focuses on their queue & 3 options
  if (hasFiles) {
    return (
      <section id="workbench" aria-label="Add more files">
        <h1 className="sr-only">ConCom — Active File Conversion, Compression &amp; Archive Queue</h1>
        {fileInputs}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setIsDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (!disabled) handleFiles(e.dataTransfer.files);
          }}
          className={`relative flex flex-col gap-3 rounded-2xl border px-4 py-3 transition-all sm:flex-row sm:items-center sm:justify-between ${
            isDragging
              ? 'glass-dropzone-active border-[var(--accent-teal)]'
              : 'glass-panel border-[var(--glass-border)]'
          }`}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1.5 top-1.5 h-2 w-2 border-l-2 border-t-2 border-[var(--accent-signal-stroke)]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-1.5 top-1.5 h-2 w-2 border-r-2 border-t-2 border-[var(--accent-signal-stroke)]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1.5 left-1.5 h-2 w-2 border-b-2 border-l-2 border-[var(--accent-signal-stroke)]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1.5 right-1.5 h-2 w-2 border-b-2 border-r-2 border-[var(--accent-signal-stroke)]"
          />

          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[var(--border-rule)] bg-[var(--bg-band)] text-[var(--ink-primary)]">
              <Upload className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-[var(--ink-primary)]">
                {isDragging ? 'Release to add to queue' : 'Add more files or mixed folders'}
              </p>
              <p className="text-xs text-[var(--ink-secondary)]">
                Every file is checked automatically for corruption before processing.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={disabled}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-signal)] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-signal-hover)] disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Select Files</span>
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => folderInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-band)] disabled:opacity-50"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span>Add Folder</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  // Empty state: Clean 50% Hero / 50% Dropzone split
  return (
    <section
      id="workbench"
      aria-label="ConCom overview and file intake"
      className="grid gap-5 lg:grid-cols-2 lg:items-stretch"
    >
      {fileInputs}

      {/* Left 50%: Compact, luminous Glass Hero */}
      <div className="glass-panel flex flex-col justify-between rounded-2xl p-4 sm:p-6">
        <div className="space-y-3 sm:space-y-4">
          <div className="flex items-center gap-3">
            <div className="glass-subcard flex h-11 w-11 shrink-0 items-center justify-center rounded-xl p-1.5 sm:h-14 sm:w-14">
              <img
                src="/logo.png"
                alt="ConCom icon"
                width={48}
                height={48}
                fetchPriority="high"
                decoding="async"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <h1 className="text-balance text-[1.35rem] font-bold leading-tight tracking-tight text-[var(--ink-primary)] sm:text-[1.75rem]">
                Convert, compress &amp; zip — right on your device.
              </h1>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-[var(--ink-secondary)] sm:text-sm">
            Skip slow uploads, queues, and size paywalls. Drop any mix of photos, videos, audio, PDFs, Office files, or archives—then pick any combination of format conversion, compression, and archive packing.
          </p>

          {/* 3-option glanceable summary */}
          <div className="grid grid-cols-3 gap-1.5 pt-0.5 sm:gap-2.5 sm:pt-1">
            <div className="glass-subcard rounded-xl p-2 sm:p-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--ink-primary)] sm:text-xs">
                <ArrowRightLeft className="h-3.5 w-3.5 shrink-0 text-[var(--accent-teal)]" />
                <span>1. Convert</span>
              </div>
              <p className="mt-1 hidden text-[11px] leading-snug text-[var(--ink-secondary)] sm:block">
                Smart compatibility filter shows only valid output formats.
              </p>
            </div>

            <div className="glass-subcard rounded-xl p-2 sm:p-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--ink-primary)] sm:text-xs">
                <Minimize2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent-signal-stroke)]" />
                <span>2. Compress</span>
              </div>
              <p className="mt-1 hidden text-[11px] leading-snug text-[var(--ink-secondary)] sm:block">
                None, Light, Balanced, or Maximum size reduction.
              </p>
            </div>

            <div className="glass-subcard rounded-xl p-2 sm:p-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--ink-primary)] sm:text-xs">
                <Archive className="h-3.5 w-3.5 shrink-0 text-[var(--state-emerald)]" />
                <span>3. Archive</span>
              </div>
              <p className="mt-1 hidden text-[11px] leading-snug text-[var(--ink-secondary)] sm:block">
                Pack into Normal ZIP, 7-Zip (.7z), or TAR.GZ; unpack RAR.
              </p>
            </div>
          </div>
        </div>

        {/* Quiet auto-probed device readiness footer inside Hero */}
        <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[var(--border-rule)] pt-2.5 text-[11px] text-[var(--ink-secondary)] sm:mt-5 sm:pt-3 sm:text-xs">
          <div className="flex min-w-0 items-center gap-2">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--state-emerald)]" />
            <span className="truncate">
              <strong className="text-[var(--ink-primary)]">{profile.userAgentSummary}</strong> ready ·{' '}
              <span className="font-data">{profile.cores}</span> CPU cores ·{' '}
              {profile.isLowMemoryPhone ? 'Phone protection active' : 'Auto-throttled'}
            </span>
          </div>
          <InfoTip title="Automatic Device Optimization">
            <p>
              ConCom automatically measures your device&apos;s CPU cores and available RAM—no manual settings required.
            </p>
            <p>
              Phones automatically cap parallel jobs and display a safety warning on very large videos so your browser tab stays smooth.
            </p>
          </InfoTip>
        </div>
      </div>

      {/* Right 50%: Frosted Dropzone Crystal */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setIsDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (!disabled) handleFiles(e.dataTransfer.files);
        }}
        className={`relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-4 text-center transition-all sm:p-7 ${
          isDragging
            ? 'glass-dropzone-active border-[var(--accent-teal)]'
            : 'glass-dropzone border-[var(--border-strong)] hover:border-[var(--accent-teal)]'
        }`}
      >
        {/* Corner registration ticks */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-2.5 top-2.5 h-3 w-3 border-l-2 border-t-2 border-[var(--accent-signal-stroke)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-2.5 top-2.5 h-3 w-3 border-r-2 border-t-2 border-[var(--accent-signal-stroke)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2.5 left-2.5 h-3 w-3 border-b-2 border-l-2 border-[var(--accent-signal-stroke)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2.5 right-2.5 h-3 w-3 border-b-2 border-r-2 border-[var(--accent-signal-stroke)]"
        />

        <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-rule)] bg-[var(--bg-band)] text-[var(--ink-primary)] sm:mb-3 sm:h-12 sm:w-12">
          <Upload className="h-4 w-4 sm:h-5 sm:w-5" />
        </div>

        <h2 className="text-base font-bold text-[var(--ink-primary)] sm:text-lg">
          {isDragging ? 'Release files to inspect & queue' : 'Drop your files or folders here'}
        </h2>
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-[var(--ink-secondary)] sm:text-sm">
          Automatic header &amp; corruption check runs before processing. Options appear once files are loaded.
        </p>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:mt-4">
          <button
            type="button"
            disabled={disabled}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-signal)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-signal-hover)] disabled:opacity-50"
          >
            <Upload className="h-4 w-4" />
            <span>Select Files</span>
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={() => folderInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-band)] disabled:opacity-50"
          >
            <FolderPlus className="h-4 w-4" />
            <span>Add Folder</span>
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={onLoadSamples}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--accent-teal)]/50 bg-[var(--accent-teal-tint)] px-3.5 py-2 text-sm font-medium text-[var(--accent-teal)] transition-colors hover:border-[var(--accent-teal)] disabled:opacity-50"
          >
            <FileStack className="h-4 w-4" />
            <span>Try Sample Files</span>
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 sm:mt-5">
          {SUPPORTED_GROUPS.map((label) => (
            <span
              key={label}
              className="glass-subcard rounded-md px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]"
            >
              {label}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
};

export default HeroDropSection;

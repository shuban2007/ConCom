import React from 'react';
import { Moon, ShieldCheck, Sun } from 'lucide-react';
import InfoTip from './InfoTip';

interface TopNavProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onResetHome?: () => void;
}

const TopNav: React.FC<TopNavProps> = ({ isDark, onToggleTheme, onResetHome }) => {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-rule)] bg-[var(--bg-header)] text-[#F7F6F2]">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <button
          type="button"
          onClick={onResetHome}
          className="flex items-center gap-2.5 text-left"
        >
          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md p-1 shadow-xs transition-colors ${
              isDark
                ? 'border border-[var(--border-rule)] bg-[var(--bg-canvas)]'
                : 'bg-white/95'
            }`}
          >
            <img
              src="/logo.png"
              alt="ConCom logo"
              width={24}
              height={24}
              className="h-6 w-6 object-contain"
            />
          </span>
          <div className="flex items-center gap-2">
            <span className="text-base font-bold tracking-tight text-white">ConCom</span>
            <span className="hidden rounded border border-white/20 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-[#D2D6DF] sm:inline-block">
              LOCAL ENGINE
            </span>
          </div>
        </button>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-[#E5E7EB]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#34d399]" />
            <span className="hidden sm:inline">Private · On-Device · Zero Uploads</span>
            <span className="sm:hidden">On-Device</span>
            <InfoTip title="How ConCom protects your files">
              <p>
                Every conversion, compression pass, corruption check, and archive bundle runs inside your own browser using WebAssembly and local codecs.
              </p>
              <p>
                Your files never leave your phone or computer—even works offline once loaded.
              </p>
            </InfoTip>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light proofing sheet' : 'Switch to dark proofing slate'}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-white/20 bg-white/5 text-[#E5E7EB] transition-colors hover:bg-white/15 hover:text-white"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </header>
  );
};

export default TopNav;

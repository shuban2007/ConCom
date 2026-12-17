import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Info, X } from 'lucide-react';

interface InfoTipProps {
  title: string;
  children: React.ReactNode;
  ariaLabel?: string;
}

const InfoTip: React.FC<InfoTipProps> = ({ title, children, ariaLabel }) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 12,
    width: 280,
  });
  const btnRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const updatePosition = () => {
    const btn = btnRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const width = Math.min(310, window.innerWidth - 24);
    let left = rect.left + rect.width / 2 - width / 2;
    left = Math.max(12, Math.min(window.innerWidth - width - 12, left));
    const spaceBelow = window.innerHeight - rect.bottom;
    const top = spaceBelow >= 160 ? rect.bottom + 8 : Math.max(12, rect.top - 150);
    setCoords({ top, left, width });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current?.contains(target) ||
        btnRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleScrollOrResize = () => updatePosition();

    window.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [open]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-expanded={open}
        aria-label={ariaLabel ?? `Info about ${title}`}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] transition-colors ${
          open
            ? 'border-[var(--accent-teal)] bg-[var(--accent-teal-tint)] text-[var(--accent-teal)]'
            : 'border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--accent-teal)] hover:text-[var(--accent-teal)]'
        }`}
      >
        <Info className="h-3 w-3" />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label={title}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: coords.width,
              zIndex: 90,
            }}
            className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3.5 text-xs text-[var(--ink-primary)] shadow-xl"
          >
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="font-bold text-[var(--ink-primary)]">{title}</span>
              <button
                type="button"
                aria-label="Close note"
                onClick={() => setOpen(false)}
                className="rounded p-0.5 text-[var(--ink-muted)] hover:bg-[var(--bg-band)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-1.5 leading-relaxed text-[var(--ink-secondary)]">
              {children}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export default InfoTip;

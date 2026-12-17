export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const k = 1024;
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  const val = bytes / Math.pow(k, idx);
  return `${val >= 100 || idx === 0 ? val.toFixed(0) : val.toFixed(val >= 10 ? 1 : 2)} ${units[idx]}`;
}

export function formatDeltaPercent(original: number, result: number): {
  label: string;
  reduced: boolean;
  ratioPercent: number;
} {
  if (original <= 0) return { label: '0%', reduced: false, ratioPercent: 100 };
  const diff = original - result;
  const pct = (diff / original) * 100;
  const ratioPercent = Math.max(4, Math.min(100, Math.round((result / original) * 100)));
  if (diff >= 0) {
    return {
      label: `-${pct.toFixed(pct >= 10 ? 1 : 2)}%`,
      reduced: true,
      ratioPercent,
    };
  }
  return {
    label: `+${Math.abs(pct).toFixed(1)}%`,
    reduced: false,
    ratioPercent: 100,
  };
}

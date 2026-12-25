import { toneBg, type Tone } from '@/theme';

// How far a figure has got towards a cap. Past 100% the bar stays full.
// `marker` (0–100) draws a tick, e.g. where spending should be by today.
export function ProgressBar({ pct, tone, marker, track = 'bg-ledgerbar', className = '' }: {
  pct: number;
  tone?: Tone | 'ink';
  marker?: number;
  track?: string;
  className?: string;
}) {
  const fill = tone === undefined || tone === 'ink' ? 'bg-ink' : toneBg[tone];
  return (
    <div className={`relative h-1.5 ${track} border border-rule rounded-sm overflow-hidden ${className}`}>
      <div className={`h-full ${fill}`} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
      {marker !== undefined && marker > 0 && marker < 100 && (
        <div className="absolute inset-y-0 w-px bg-ink/70" style={{ left: `${marker}%` }} aria-hidden />
      )}
    </div>
  );
}

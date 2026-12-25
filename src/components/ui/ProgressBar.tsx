import { toneBg, type Tone } from '@/theme';

// How far a figure has got towards a cap. Past 100% the bar stays full.
// `marker` (0–100) draws a tick, e.g. where spending should be by today.
export function ProgressBar({ pct, tone, marker, track = 'bg-rule', className = '' }: {
  pct: number;
  tone?: Tone | 'ink';
  marker?: number;
  track?: string;
  className?: string;
}) {
  const fill = tone === undefined || tone === 'ink' ? 'bg-note-soft' : toneBg[tone];
  return (
    <div className={`relative h-[3px] ${track} rounded-full ${className}`}>
      <div className={`h-full rounded-full ${fill}`} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
      {marker !== undefined && marker > 0 && marker < 100 && (
        <div className="absolute -top-[3px] h-[9px] w-[1.5px] rounded-full bg-ink/60" style={{ left: `${marker}%` }} aria-hidden />
      )}
    </div>
  );
}

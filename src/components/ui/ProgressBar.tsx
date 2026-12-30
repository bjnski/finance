import { toneBg, type Tone } from '@/theme';

// How far a figure has got towards a cap. Past 100% the bar stays full.
// `marker` (0–100) draws a tick, e.g. where spending should be by today.
// `needle` puts an upright needle at the end of the fill, so the figure reads
// like a gauge; the marker then turns into a faint notch behind it.
export function ProgressBar({ pct, tone, marker, needle = false, track = 'bg-raised', className = '', label }: {
  pct: number;
  tone?: Tone | 'neutral';
  marker?: number;
  needle?: boolean;
  track?: string;
  className?: string;
  label?: string; // for screen readers, e.g. "7.576 of 18.000 spent"
}) {
  const neutral = tone === undefined || tone === 'neutral';
  const fill = neutral ? 'bg-accent-strong' : toneBg[tone];
  const needleColour = neutral ? 'bg-accent-strong' : toneBg[tone];
  const at = Math.max(0, Math.min(100, pct));
  const showMarker = marker !== undefined && marker > 0 && marker < 100;
  return (
    <div
      className={`relative h-1.5 rounded-full ${track} ${className}`}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <div className={`h-full rounded-full ${fill} ${needle ? 'opacity-60' : ''} transition-[width] duration-500 ease-out`} style={{ width: `${at}%` }} />
      {showMarker && (
        <div
          className={`absolute top-1/2 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full ${needle ? 'h-3 bg-fg/30' : 'h-3 bg-fg/60'}`}
          style={{ left: `${marker}%` }}
        />
      )}
      {needle && (
        <div
          className={`absolute top-1/2 h-[18px] w-1 -translate-x-1/2 -translate-y-1/2 rounded-full ${needleColour} ring-2 ring-surface transition-[left] duration-500 ease-out`}
          style={{ left: `${at}%` }}
        />
      )}
    </div>
  );
}

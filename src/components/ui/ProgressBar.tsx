import { toneBg, type Tone } from '@/theme';

// How far a figure has got towards a cap. Past 100% the bar stays full.
// `marker` (0–100) draws a tick, e.g. where spending should be by today.
// `needle` puts an upright needle at the end of the fill, so the figure reads
// like a gauge; the marker then turns into a faint notch behind it.
export function ProgressBar({ pct, tone, marker, needle = false, track = 'bg-rule', className = '', label }: {
  pct: number;
  tone?: Tone | 'ink';
  marker?: number;
  needle?: boolean;
  track?: string;
  className?: string;
  label?: string; // for screen readers, e.g. "7.576 of 18.000 spent"
}) {
  const fill = tone === undefined || tone === 'ink' ? 'bg-note-soft' : toneBg[tone];
  const needleColour = tone === undefined || tone === 'ink' ? 'bg-note' : toneBg[tone];
  const at = Math.max(0, Math.min(100, pct));
  const showMarker = marker !== undefined && marker > 0 && marker < 100;
  return (
    <div
      className={`relative ${needle ? 'h-[5px]' : 'h-[3px]'} ${track} rounded-full ${className}`}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <div className={`h-full rounded-full ${fill} ${needle ? 'opacity-45' : ''} transition-[width] duration-500 ease-out`} style={{ width: `${at}%` }} />
      {showMarker && (
        needle
          ? <div className="absolute top-1/2 h-[11px] w-[2px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink/25" style={{ left: `${marker}%` }} />
          : <div className="absolute -top-[3px] h-[9px] w-[1.5px] rounded-full bg-ink/60" style={{ left: `${marker}%` }} />
      )}
      {needle && (
        <div
          className={`absolute top-1/2 h-[17px] w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full ${needleColour} ring-2 ring-panel transition-[left] duration-500 ease-out`}
          style={{ left: `${at}%` }}
        />
      )}
    </div>
  );
}

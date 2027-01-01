import { DAY_TONE_TEXT, dayTone } from '@/utils/analysis';
import { useId, useState } from 'react';
import { color, tint } from '@/theme';
import { CURRENCY, formatMKD, formatNumber } from '@/utils/format';
import { t, tn } from '@/i18n/t';

const VIEW = 200;
const WAVE = 7; // wave height, in view units
const WAVELENGTH = VIEW / 2; // one crest and one trough

// A wavy liquid surface at height `y`, closed below. It starts a wavelength
// left of the circle, so sliding it right by one wavelength (the `wave`
// animation) loops without a seam.
function wavePath(y: number, phase: number) {
  const half = WAVELENGTH / 2;
  const start = -WAVELENGTH * 2 + phase;
  let d = `M${start} ${y}`;
  for (let i = 0; start + i * half < VIEW + WAVELENGTH; i++) {
    d += ` q${half / 2} ${i % 2 === 0 ? -WAVE : WAVE} ${half} 0`;
  }
  return `${d} V${VIEW} H${start} Z`;
}

const waveStyle = { '--wavelength': `${WAVELENGTH}px` } as React.CSSProperties;

/** Where the circle's right edge is at a height (0 = bottom, 1 = top), as a share of its width. */
function edgeAt(level: number) {
  const dy = Math.abs(level - 0.5);
  return 0.5 + Math.sqrt(Math.max(0, 0.25 - dy * dy));
}

// What's left of the month's budget as a glowing glass of water: full at the
// start, draining as money is spent. Over budget, the glass is empty and red.
// `pace` marks with "Today" where the level would be at an even pace; a tap
// on the mark swaps the middle to what was spent today, and back.
export function RemainingCircle({ remaining, spendable, perDay, daysLeft, pace, spentToday }: {
  remaining: number;
  spendable: number;
  perDay?: number; // allowance per remaining day, current month only
  daysLeft?: number;
  pace?: number; // share of the budget an even pace leaves today, 0–1
  spentToday?: number;
}) {
  const [showToday, setShowToday] = useState(false);
  const clipId = useId();
  const over = remaining < 0;
  const level = spendable > 0 ? Math.max(0, Math.min(1, remaining / spendable)) : 0;
  const y = VIEW * (1 - level);

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[15rem]">
      <svg
        viewBox={`0 0 ${VIEW} ${VIEW}`} className="absolute inset-0 size-full overflow-visible" aria-hidden
        style={{ filter: `drop-shadow(0 0 1.375rem ${tint(color(over ? 'danger' : 'accent'), level > 0 || over ? 30 : 0)})` }}
      >
        <defs>
          <clipPath id={clipId}><circle cx={VIEW / 2} cy={VIEW / 2} r={VIEW / 2 - 2} /></clipPath>
        </defs>
        <circle cx={VIEW / 2} cy={VIEW / 2} r={VIEW / 2 - 2} fill={color('raised')} />
        {level > 0 && (
          <g clipPath={`url(#${clipId})`}>
            <path d={wavePath(y - 3, WAVELENGTH / 3)} fill={color('accent-strong')} opacity={0.35} className="animate-wave-slow" style={waveStyle} />
            <path d={wavePath(y, 0)} fill={color('accent')} className="animate-wave" style={waveStyle} />
          </g>
        )}
        <circle cx={VIEW / 2} cy={VIEW / 2} r={VIEW / 2 - 2} fill="none" stroke={color(over ? 'danger' : 'line-strong')} strokeWidth={over ? 3 : 1.5} />
      </svg>
      {pace !== undefined && !over && (
        <span
          className="absolute z-10 flex -translate-y-1/2 items-center" style={{ top: `${(1 - pace) * 100}%`, left: `${edgeAt(pace) * 100 - 6}%` }}
        >
          <span aria-hidden className="h-px w-4 bg-fg/70" />
          <span className="relative">
            <button
              type="button" onClick={() => setShowToday((v) => !v)} disabled={spentToday === undefined}
              aria-label={showToday ? t('Show what’s left') : t('Show what was spent today')} aria-pressed={showToday}
              className={`rounded-full px-2.5 py-1 text-xs font-semibold shadow-pop transition-transform hover:scale-105 ${showToday ? 'bg-accent text-on-accent' : 'bg-fg text-canvas'}`}
            >
              {t('Today')}
            </button>
          </span>
        </span>
      )}
      <div className="pointer-events-none relative flex size-full flex-col items-center justify-center text-center" aria-live="polite">
        {showToday && spentToday !== undefined ? (
          <>
            <span className="text-sm text-fg">{t('Spent today')}</span>
            <span className={`fig mt-1 text-figure font-bold leading-none tracking-[-0.02em] ${perDay !== undefined ? DAY_TONE_TEXT[dayTone(spentToday, perDay)] : 'text-fg'}`}>
              {formatNumber(spentToday)}
            </span>
            <span className="mt-0.5 text-xs text-fg">{CURRENCY}</span>
            {perDay !== undefined && <span className="money mt-2 text-xs font-medium text-fg">{t('of {amount} for today', { amount: formatMKD(perDay) })}</span>}
          </>
        ) : (
          <>
            <span className="text-sm text-fg">{over ? t('Over budget') : t('Remaining')}</span>
            <span className={`fig mt-1 text-figure font-bold leading-none tracking-[-0.02em] ${over ? 'text-danger' : 'text-fg'}`}>
              {formatNumber(Math.abs(remaining))}
            </span>
            <span className="mt-0.5 text-xs text-fg">{CURRENCY}</span>
            {perDay !== undefined && daysLeft !== undefined && !over && (
              <span className="money mt-2 text-xs font-medium text-fg">
                {tn(daysLeft, '{amount}/day, {n} day left', '{amount}/day, {n} days left', { amount: formatNumber(perDay) })}
              </span>
            )}
          </>
        )}
      </div>
    </div>
  );
}

import { toneText, type Tone } from '@/theme';

// A labelled figure with a short note underneath.
export function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: Tone }) {
  return (
    <div>
      <p className="eyebrow">{label}</p>
      <p className={`fig text-[22px] font-medium leading-tight mt-0.5 ${tone ? toneText[tone] : 'text-ink'}`}>{value}</p>
      {sub && <p className="text-xs text-ink-soft mt-0.5">{sub}</p>}
    </div>
  );
}

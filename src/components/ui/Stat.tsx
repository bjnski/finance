import { toneText, type Tone } from '@/theme';

// A labelled figure with a short note underneath.
export function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: Tone }) {
  return (
    <div>
      <p className="eyebrow mb-1">{label}</p>
      <p className={`font-mono tabular-nums text-lg font-semibold ${tone ? toneText[tone] : 'text-ink'}`}>{value}</p>
      {sub && <p className="text-xs text-ink-soft mt-0.5">{sub}</p>}
    </div>
  );
}

import { toneText, type Tone } from '@/theme';

// A labelled figure with a short note underneath.
export function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: Tone }) {
  return (
    <div>
      <p className="eyebrow">{label}</p>
      <p className={`fig mt-0.5 text-headline font-semibold leading-tight ${tone ? toneText[tone] : 'text-fg'}`}>{value}</p>
      {sub && <p className="money mt-0.5 text-xs text-fg-muted">{sub}</p>}
    </div>
  );
}

import { useId } from 'react';

// An on/off switch with its label; a click on either flips it.
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (checked: boolean) => void; label: string }) {
  const labelId = useId();
  return (
    <span className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-fg">
      <button
        type="button" role="switch" aria-checked={checked} aria-labelledby={labelId} onClick={() => onChange(!checked)}
        className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${checked ? 'bg-accent' : 'bg-line-strong'}`}
      >
        {/* Pinned to the left edge: a button centres its content, which would start the knob mid-track. */}
        <span aria-hidden className={`absolute top-0.5 left-0 size-5 rounded-full bg-on-accent shadow-pop transition-transform ${checked ? 'translate-x-[1.125rem]' : 'translate-x-0.5'}`} />
      </button>
      <span id={labelId} onClick={() => onChange(!checked)}>{label}</span>
    </span>
  );
}

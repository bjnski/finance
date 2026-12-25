// A banknote-style security rosette: overlapping epitrochoids drawn as fine
// lines. Computed once; decorative only.
const PATHS = Array.from({ length: 14 }, (_, k) => {
  const R = 110;
  const r = 18 + k * 1.6;
  const a = 34;
  const phase = k * 0.22;
  let d = '';
  for (let t = 0; t <= Math.PI * 2 + 0.01; t += 0.012) {
    const x = (R - r) * Math.cos(t) + a * Math.cos(((R - r) / r) * t + phase);
    const y = (R - r) * Math.sin(t) - a * Math.sin(((R - r) / r) * t + phase);
    d += `${d ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
});

export function Guilloche({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="-160 -160 320 320" className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth={0.6}>
      {PATHS.map((d, i) => <path key={i} d={d} />)}
    </svg>
  );
}

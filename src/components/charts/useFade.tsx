import { useId } from 'react';

/**
 * Bars that fade downwards: solid at the top, lighter at the base. Put
 * `defs` inside the chart and fill each bar with `url(name)`.
 */
export function useFade<K extends string>(colors: Record<K, string>) {
  const base = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const id = (key: K) => `fade-${base}-${key}`;
  const defs = (
    <defs>
      {(Object.keys(colors) as K[]).map((key) => (
        <linearGradient key={key} id={id(key)} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={colors[key]} />
          <stop offset="100%" stopColor={colors[key]} stopOpacity={0.45} />
        </linearGradient>
      ))}
    </defs>
  );
  return { defs, url: (key: K) => `url(#${id(key)})` };
}

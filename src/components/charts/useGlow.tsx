import { useId } from 'react';

/** How far the glow spreads, in px of blur. */
const SPREAD = 5;
/** How strong the glow is, 0–1. */
const STRENGTH = 0.75;

// A soft glow in a chart series' own colour. Put `defs` inside the chart and
// give the series `filter={glow.filter}`. The filter measures in the chart's
// own space, so a flat line or a short bar glows as much as a tall one.
export function useGlow() {
  const id = `glow-${useId().replace(/:/g, '')}`;
  const defs = (
    <defs>
      <filter id={id} filterUnits="userSpaceOnUse" x="-10%" y="-10%" width="120%" height="120%">
        <feGaussianBlur in="SourceGraphic" stdDeviation={SPREAD} result="blur" />
        <feComponentTransfer in="blur" result="soft">
          <feFuncA type="linear" slope={STRENGTH} />
        </feComponentTransfer>
        <feMerge>
          <feMergeNode in="soft" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
  );
  return { defs, filter: `url(#${id})` };
}

import { useEffect, useRef, useState } from 'react';

/** Scrolled less than this from the top, the bar always shows. */
const NEAR_TOP = 64;
/** Moves smaller than this are a jitter, not a direction. */
const MIN_MOVE = 8;

/**
 * After a scroll to `y` from `lastY`: whether the bar hides (null: leave it as
 * it is, too small a move to say), and where the next move counts from.
 */
export function afterScroll(lastY: number, y: number): { hidden: boolean | null; from: number } {
  if (y < NEAR_TOP) return { hidden: false, from: y };
  const moved = y - lastY;
  if (Math.abs(moved) < MIN_MOVE) return { hidden: null, from: lastY };
  return { hidden: moved > 0, from: y };
}

/**
 * Whether a bar that gets in the way of reading should step aside: hidden
 * while the page scrolls down, back as soon as it scrolls up or nears the top.
 * Shown again whenever `resetKey` (e.g. the screen) changes.
 */
export function useHideOnScroll(resetKey: unknown): [hidden: boolean, show: () => void] {
  const [hidden, setHidden] = useState(false);
  const last = useRef(0);

  useEffect(() => {
    last.current = window.scrollY;
    setHidden(false);
  }, [resetKey]);

  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const next = afterScroll(last.current, window.scrollY);
        last.current = next.from;
        if (next.hidden !== null) setHidden(next.hidden);
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return [hidden, () => setHidden(false)];
}

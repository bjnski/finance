import { useCallback, useEffect, useState, type RefObject } from 'react';

/** Less than this left to scroll counts as the end (rounding, snapping). */
const EDGE = 4;

export interface ScrollPages {
  /** More to see on that side. */
  before: boolean;
  after: boolean;
  /** How many screenfuls the row holds, and which one is on show. */
  pages: number;
  page: number;
}

/** Where a sideways row stands, from its scroll position and sizes. */
export function scrollPages(scrollLeft: number, clientWidth: number, scrollWidth: number): ScrollPages {
  const room = scrollWidth - clientWidth;
  if (clientWidth <= 0 || room <= EDGE) return { before: false, after: false, pages: 1, page: 0 };
  // A sliver past a whole screenful (under a tenth) isn't another page.
  const pages = Math.ceil(scrollWidth / clientWidth - 0.1);
  const page = room - scrollLeft <= EDGE ? pages - 1 : Math.min(pages - 1, Math.round(scrollLeft / clientWidth));
  return { before: scrollLeft > EDGE, after: room - scrollLeft > EDGE, pages, page };
}

/** Keeps up with a sideways-scrolling row, and scrolls it to a screenful. */
export function useScrollPages(ref: RefObject<HTMLElement | null>): ScrollPages & { goTo: (page: number) => void } {
  const [state, setState] = useState<ScrollPages>({ before: false, after: false, pages: 1, page: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const next = scrollPages(el.scrollLeft, el.clientWidth, el.scrollWidth);
      setState((s) => (s.before === next.before && s.after === next.after && s.pages === next.pages && s.page === next.page ? s : next));
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    const resize = new ResizeObserver(update);
    resize.observe(el);
    for (const child of el.children) resize.observe(child);
    return () => {
      el.removeEventListener('scroll', update);
      resize.disconnect();
    };
  }, [ref]);

  const goTo = useCallback((page: number) => {
    const el = ref.current;
    el?.scrollTo({ left: page * el.clientWidth, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [ref]);

  return { ...state, goTo };
}

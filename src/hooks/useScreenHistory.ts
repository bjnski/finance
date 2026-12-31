import { useCallback, useEffect, useRef, useState } from 'react';

// Each screen the app moves to is a step in the browser's history (the
// address stays the same), so the app's back button, the browser's and a
// phone's back gesture all return to the screen before. Only steps taken in
// this visit count: the first screen has nothing to go back to.

/** Where this app keeps its own part of a history entry. */
const KEY = 'screen';

interface Step<P> { place: P; depth: number }

export function useScreenHistory<P>(initial: P, read: (value: unknown) => P | null, onArrive: (place: P) => void) {
  const [depth, setDepth] = useState(0);
  const depthRef = useRef(0);
  const first = useRef(initial);
  const readRef = useRef(read);
  const arriveRef = useRef(onArrive);
  useEffect(() => {
    readRef.current = read;
    arriveRef.current = onArrive;
  });

  useEffect(() => {
    window.history.replaceState({ ...(window.history.state as object | null), [KEY]: { place: first.current, depth: 0 } satisfies Step<P> }, '');
    const onPop = (e: PopStateEvent) => {
      const step = (e.state as Record<string, unknown> | null)?.[KEY] as Partial<Step<unknown>> | undefined;
      const place = step && readRef.current(step.place);
      if (!place || typeof step.depth !== 'number') return;
      depthRef.current = step.depth;
      setDepth(step.depth);
      arriveRef.current(place);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  /** A new step, after the app has moved there itself. */
  const push = useCallback((place: P) => {
    const next = depthRef.current + 1;
    window.history.pushState({ [KEY]: { place, depth: next } satisfies Step<P> }, '');
    depthRef.current = next;
    setDepth(next);
  }, []);

  const back = useCallback(() => window.history.back(), []);

  return { canGoBack: depth > 0, push, back };
}

import { useLayoutEffect } from 'react';
import { useStoredToggle } from './useStoredToggle';

/**
 * Whether amounts are blurred, remembered on this device. It marks the page
 * root, which the stylesheet uses to blur every figure.
 */
export function useHiddenAmounts(): [boolean, () => void] {
  const [hidden, toggle] = useStoredToggle('amounts.hidden', false);
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (hidden) root.dataset.amounts = 'hidden';
    else delete root.dataset.amounts;
  }, [hidden]);
  return [hidden, toggle];
}

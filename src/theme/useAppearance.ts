import { useSyncExternalStore } from 'react';
import { STORAGE_KEY, isDarkNow, loadAppearance, setAppearance, subscribeAppearance, type Appearance } from './appearance';

// The current theme, for anything that shows or changes it (the Appearance
// screen, the dark-mode switch in the profile menu). They stay in step.

let cachedKey: string | null = null;
let cached: { appearance: Appearance; dark: boolean } | null = null;

function snapshot() {
  const appearance = loadAppearance();
  const dark = isDarkNow(appearance);
  const key = `${localStorage.getItem(STORAGE_KEY)}|${dark}`;
  if (key !== cachedKey || !cached) {
    cachedKey = key;
    cached = { appearance, dark };
  }
  return cached;
}

export function useAppearance() {
  const { appearance, dark } = useSyncExternalStore(subscribeAppearance, snapshot);
  return { appearance, dark, setAppearance };
}

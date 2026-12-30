import { useCallback, useState } from 'react';

const read = (key: string, fallback: boolean): boolean => {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v === 'true';
  } catch {
    return fallback;
  }
};

/** An on/off state kept on this device across visits, such as a folded section. */
export function useStoredToggle(key: string, fallback: boolean): [boolean, () => void] {
  const [on, setOn] = useState(() => read(key, fallback));
  const toggle = useCallback(() => {
    setOn((v) => {
      try { localStorage.setItem(key, String(!v)); } catch { /* private mode: just don't remember */ }
      return !v;
    });
  }, [key]);
  return [on, toggle];
}

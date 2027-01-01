import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useHouseholdData } from '@/context/householdDataContext';
import { activeHouseholdId } from '@/db/householdRef';
import { saveCardLayout } from '@/db/household';
import { parseLayouts, type CardLayout, type CardLayouts } from '@/utils/cardOrder';
import { LayoutCtx } from './layoutContext';

const storageKey = (uid: string) => `cardLayout:${activeHouseholdId()}:${uid}`;

function readLocal(uid: string): CardLayouts {
  try { return parseLayouts(JSON.parse(localStorage.getItem(storageKey(uid)) ?? 'null')); } catch { return {}; }
}

// Each member's arrangement of the cards on every screen. It's kept on their
// profile, so it follows them to every device, and on this device too, so it
// shows at once and still works offline (or before the security rules that
// allow it are published). What the profile says wins once it's there.
export function LayoutProvider({ uid, children }: { uid: string; children: ReactNode }) {
  const { profiles } = useHouseholdData();
  const saved = profiles.find((p) => p.id === uid)?.layout;
  const [local, setLocal] = useState<CardLayouts>(() => readLocal(uid));
  const [arranging, setArranging] = useState(false);
  const fromAccount = useMemo(() => parseLayouts(saved), [saved]);
  const layouts = useMemo(() => ({ ...local, ...fromAccount }), [local, fromAccount]);

  // Keep this device's copy in step with the account's.
  useEffect(() => {
    if (saved === undefined) return;
    try { localStorage.setItem(storageKey(uid), JSON.stringify(fromAccount)); } catch { /* private mode */ }
  }, [saved, fromAccount, uid]);

  const save = useCallback((screen: string, layout: CardLayout | null) => {
    setLocal((current) => {
      const next = { ...current };
      if (layout) next[screen] = layout; else delete next[screen];
      try { localStorage.setItem(storageKey(uid), JSON.stringify(next)); } catch { /* private mode */ }
      return next;
    });
    saveCardLayout(uid, screen, layout).catch((err) => console.warn('Card order kept on this device only', err));
  }, [uid]);

  const value = useMemo(() => ({ layouts, save, arranging, setArranging }), [layouts, save, arranging]);
  return <LayoutCtx.Provider value={value}>{children}</LayoutCtx.Provider>;
}

import { createContext, useContext } from 'react';
import type { CardLayout, CardLayouts } from '@/utils/cardOrder';

export interface LayoutState {
  layouts: CardLayouts;
  /** Saves one screen's arrangement; null puts it back as it came. */
  save: (screen: string, layout: CardLayout | null) => void;
  /** Whether cards are being arranged (dragged, moved, put away). */
  arranging: boolean;
  setArranging: (on: boolean) => void;
}

export const LayoutCtx = createContext<LayoutState | null>(null);

/** The arrangement of cards, or the app's own order outside a household (tests, sign in). */
export function useLayouts(): LayoutState {
  return useContext(LayoutCtx) ?? { layouts: {}, save: () => {}, arranging: false, setArranging: () => {} };
}

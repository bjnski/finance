/** One screen's cards as someone arranged them: their order, and the ones put away. */
export interface CardLayout {
  order: string[];
  hidden: string[];
}

/** Every screen's arrangement, by screen. */
export type CardLayouts = Record<string, CardLayout>;

export const MAX_SCREENS = 20;
export const MAX_CARDS = 40;
const ID = /^[a-zA-Z][\w-]{0,39}$/;

/**
 * The cards in the order they're shown. A card the saved order doesn't know
 * (one added to the app since) keeps its place after the card it follows by
 * default; saved ids the screen no longer has are dropped.
 */
export function arrangeCards(defaults: readonly string[], layout: CardLayout | undefined): string[] {
  if (!layout) return [...defaults];
  const known = new Set(defaults);
  const order = layout.order.filter((id, i, all) => known.has(id) && all.indexOf(id) === i);
  for (const [i, id] of defaults.entries()) {
    if (order.includes(id)) continue;
    const before = defaults.slice(0, i).reverse().find((d) => order.includes(d));
    order.splice(before ? order.indexOf(before) + 1 : 0, 0, id);
  }
  return order;
}

/** Moves the card at `from` to `to`. */
export function moveCard(order: readonly string[], from: number, to: number): string[] {
  const next = [...order];
  const [card] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(to, next.length)), 0, card);
  return next;
}

/** Reads saved arrangements, keeping only what's well formed. */
export function parseLayouts(raw: unknown): CardLayouts {
  if (!raw || typeof raw !== 'object') return {};
  const out: CardLayouts = {};
  for (const [screen, value] of Object.entries(raw as Record<string, unknown>).slice(0, MAX_SCREENS)) {
    if (!ID.test(screen) || !value || typeof value !== 'object') continue;
    const ids = (list: unknown) => (Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string' && ID.test(x)).slice(0, MAX_CARDS) : []);
    const v = value as { order?: unknown; hidden?: unknown };
    out[screen] = { order: ids(v.order), hidden: ids(v.hidden) };
  }
  return out;
}
/**
 * Puts the cards on screen into their new order while the others (not shown
 * right now, like cards for a month without entries) keep their places.
 */
export function reorderShown(order: readonly string[], shownOrder: readonly string[]): string[] {
  const shown = new Set(shownOrder);
  const next = [...shownOrder];
  return order.map((id) => (shown.has(id) ? next.shift()! : id));
}

// Small helpers for adding up expenses, used by every summary and chart.

export function sumAmounts(items: readonly { amount: number }[]): number {
  let total = 0;
  for (const item of items) total += item.amount;
  return total;
}

// Total amount per key, e.g. per category or per month.
export function totalsBy<T extends { amount: number }, K>(items: readonly T[], key: (item: T) => K): Map<K, number> {
  const totals = new Map<K, number>();
  for (const item of items) {
    const k = key(item);
    totals.set(k, (totals.get(k) ?? 0) + item.amount);
  }
  return totals;
}

// Items grouped by key, keeping their order.
export function groupBy<T, K>(items: readonly T[], key: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const k = key(item);
    const list = groups.get(k);
    if (list) list.push(item);
    else groups.set(k, [item]);
  }
  return groups;
}

// The entry with the largest value, or undefined for an empty map.
export function maxEntry<K>(totals: Map<K, number>): [K, number] | undefined {
  let best: [K, number] | undefined;
  for (const entry of totals) if (!best || entry[1] > best[1]) best = entry;
  return best;
}

export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

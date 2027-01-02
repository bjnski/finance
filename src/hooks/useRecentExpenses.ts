import { useMemo } from 'react';
import { useExpenses } from '@/db/expenseSync';
import type { Expense } from '@/db/types';

// Most-recently-added expenses across the whole household, newest first.
// Ordered by createdAt, so only items added after the sharing/attribution
// update appear here (older/migrated items have no createdAt and are excluded).
export function useRecentExpenses(max = 50): Expense[] | undefined {
  const { list, ready } = useExpenses();
  return useMemo(() => {
    if (!ready) return undefined;
    return list
      .map((e) => ({ e, at: createdAtToDate(e.createdAt)?.getTime() }))
      .filter((x): x is { e: Expense; at: number } => x.at !== undefined)
      .sort((a, b) => b.at - a.at)
      .slice(0, max)
      .map((x) => x.e);
  }, [list, ready, max]);
}

// Firestore Timestamp -> Date, tolerant of the pending-write window where a
// server timestamp is still null locally.
export function createdAtToDate(value: unknown): Date | null {
  const ts = value as { toDate?: () => Date } | null | undefined;
  return ts && typeof ts.toDate === 'function' ? ts.toDate() : null;
}

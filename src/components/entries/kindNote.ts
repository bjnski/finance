import type { EntryKind } from '@/utils/spending';

/** A short note beside entries that aren't spending; null for spending. */
export const KIND_NOTE: Record<EntryKind, string | null> = {
  spending: null,
  saved: 'put into savings',
  invested: 'not counted as spending',
};

import type { EntryKind } from '@/utils/spending';
import { tx } from '@/i18n/t';

/** A short note beside entries that aren't spending; null for spending. */
export const KIND_NOTE: Record<EntryKind, string | null> = {
  spending: null,
  saved: tx('put into savings'),
  invested: tx('not counted as spending'),
};

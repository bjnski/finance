import { useEffect, useState } from 'react';
import { householdName } from '@/db/household';
import { DEFAULT_HOUSEHOLD_NAME } from '@/config/household';
import type { Household } from '@/db/types';
import { t } from '@/i18n/t';

/** Each household's name by id, as its members set it; filled in as they load. */
export function useHouseholdNames(households: Household[]): Record<string, string> {
  const [names, setNames] = useState<Record<string, string>>({});
  useEffect(() => {
    let live = true;
    Promise.all(households.map(async (h) => [h.id!, await householdName(h.id!).catch(() => undefined)] as const))
      .then((pairs) => { if (live) setNames(Object.fromEntries(pairs.map(([id, n]) => [id, n ?? t(DEFAULT_HOUSEHOLD_NAME)]))); });
    return () => { live = false; };
  }, [households]);
  return names;
}

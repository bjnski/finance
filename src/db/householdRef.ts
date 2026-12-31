import { collection, doc } from 'firebase/firestore';
import { firestore } from '@/db/firebase';

// Which household the app has open. All finance data lives under
// households/{id}/..., and every read and write goes through these helpers.
// The household gate sets it before anything below it renders, and the app is
// remounted when it changes, so a listener never outlives its household.

let activeId: string | null = null;

export function setActiveHousehold(id: string | null) {
  activeId = id;
}

export function activeHouseholdId(): string {
  if (!activeId) throw new Error('No household is open.');
  return activeId;
}

/** A collection under the open household, e.g. householdCol('expenses'). */
export const householdCol = (name: string) => collection(firestore, 'households', activeHouseholdId(), name);

/** A document under the open household, e.g. householdDoc('budgets', '2026-12'). */
export const householdDoc = (name: string, id: string) => doc(firestore, 'households', activeHouseholdId(), name, id);

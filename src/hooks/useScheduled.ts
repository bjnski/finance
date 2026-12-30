import { useEffect, useState } from 'react';
import { addDoc, collection, deleteDoc, deleteField, doc, onSnapshot, orderBy, query, serverTimestamp, updateDoc } from 'firebase/firestore';
import { firestore } from '@/db/firebase';
import { HOUSEHOLD_ID } from '@/config/household';
import type { ScheduledItem } from '@/db/types';

const scheduledCol = () => collection(firestore, 'households', HOUSEHOLD_ID, 'scheduled');

/** What the form edits: everything but the id and the timestamp. */
export type ScheduledInput = Omit<ScheduledItem, 'id' | 'createdAt'>;

// Fields an item may drop when edited (an expense turned income has no category).
const OPTIONAL: (keyof ScheduledInput)[] = ['categoryId', 'accountId', 'endMonth'];

// Firestore refuses undefined values, so they're left out.
const defined = (input: Partial<ScheduledInput>) =>
  Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined));

// The household's recurring payments and income. Only the Scheduled screen
// reads them, so the listener lives here rather than in the shared context.
export function useScheduled() {
  const [items, setItems] = useState<ScheduledItem[] | undefined>(undefined);

  useEffect(() => onSnapshot(query(scheduledCol(), orderBy('createdAt')), (snap) => {
    setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() } as ScheduledItem)));
  }), []);

  async function addItem(input: ScheduledInput) {
    await addDoc(scheduledCol(), { ...defined(input), createdAt: serverTimestamp() });
  }

  async function updateItem(id: string, input: ScheduledInput) {
    const cleared = Object.fromEntries(OPTIONAL.filter((k) => input[k] === undefined).map((k) => [k, deleteField()]));
    await updateDoc(doc(scheduledCol(), id), { ...defined(input), ...cleared });
  }

  async function removeItem(id: string) {
    await deleteDoc(doc(scheduledCol(), id));
  }

  return { items, addItem, updateItem, removeItem };
}

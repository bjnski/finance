import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { firestore } from '@/db/firebase';
import { addHouseholdMember, createHousehold } from '@/db/household';
import type { Household } from '@/db/types';

/** Which household this device opens, when its person belongs to more than one. */
const CHOSEN_KEY = 'household';

/** The households someone belongs to, the one open, and what they can do with them. */
export interface HouseholdMembership {
  households: Household[];
  current: Household;
  choose: (id: string) => void;
  addMember: (memberUid: string) => Promise<void>;
}

export type HouseholdStatus =
  | 'loading'
  | 'linked' // a member of at least one household
  | 'none' // not in any household yet
  | 'choosing' // in more than one, and this device hasn't opened any yet
  | 'error'; // couldn't look (offline on first run, or the rules refused)

// The households the signed-in person belongs to, live: being added to one
// opens it without a reload. Opens the one last chosen on this device, or
// else the oldest.
export function useHousehold(uid: string, signInName: string | null) {
  const [households, setHouseholds] = useState<Household[] | undefined>(undefined);
  const [chosenId, setChosenId] = useState(() => localStorage.getItem(CHOSEN_KEY));
  const [failed, setFailed] = useState(false);

  useEffect(() => onSnapshot(
    query(collection(firestore, 'households'), where('members', 'array-contains', uid)),
    // Also told when the server confirms the offline copy, so "none" arrives.
    { includeMetadataChanges: true },
    (snap) => {
      // An empty answer from this device's offline copy only means it hasn't
      // heard from the server yet: wait for it rather than offer to start one.
      // Offline, that answer won't come: say it couldn't load (it clears once the server answers).
      if (snap.empty && snap.metadata.fromCache) { if (!navigator.onLine) setFailed(true); return; }
      setFailed(false);
      setHouseholds(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Household)).sort(byAge));
    },
    // Not "no household": offering to start one here could strand someone in
    // an empty household when theirs just couldn't be read.
    (err) => {
      console.error('Could not load households', err);
      setFailed(true);
    },
  ), [uid]);

  const chosen = households?.find((h) => h.id === chosenId);
  const household = chosen ?? households?.[0];
  const status: HouseholdStatus = failed ? 'error'
    : households === undefined ? 'loading'
      : !household ? 'none'
        : !chosen && households.length > 1 ? 'choosing' : 'linked';

  function choose(id: string) {
    localStorage.setItem(CHOSEN_KEY, id);
    setChosenId(id);
  }

  async function create(name: string) {
    choose(await createHousehold(uid, name, signInName ?? ''));
  }

  async function addMember(memberUid: string) {
    if (!household?.id) return;
    await addHouseholdMember(household.id, memberUid);
  }

  return { households: households ?? [], household, status, create, choose, addMember };
}

/** Oldest first; one still being created (no server time yet) goes last. */
function byAge(a: Household, b: Household): number {
  return millis(a.createdAt) - millis(b.createdAt);
}

function millis(at: unknown): number {
  return at && typeof at === 'object' && 'toMillis' in at && typeof at.toMillis === 'function'
    ? at.toMillis()
    : Number.MAX_SAFE_INTEGER;
}

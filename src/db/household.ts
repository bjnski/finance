import {
  arrayUnion, collection, doc, getDoc, serverTimestamp, setDoc, updateDoc, writeBatch,
} from 'firebase/firestore';
import { firestore } from '@/db/firebase';
import { householdDoc } from '@/db/householdRef';
import { STARTER_CATEGORIES } from '@/config/categories';
import { MAX_NAME_LENGTH } from '@/config/household';

// Households: starting and joining one, and the names of the open household
// and its members. Names live under the household, where only members can
// read them.

const householdsCol = () => collection(firestore, 'households');

/**
 * Starts a household with the signed-in person as its only member, named as
 * they chose, with the starter categories. Returns its id.
 */
export async function createHousehold(uid: string, name: string, memberName: string): Promise<string> {
  const ref = doc(householdsCol());
  // The household must exist before anything under it can be written: the
  // rules check membership against it.
  await setDoc(ref, { members: [uid], createdBy: uid, createdAt: serverTimestamp() });

  const batch = writeBatch(firestore);
  const clean = name.trim().slice(0, MAX_NAME_LENGTH);
  if (clean) batch.set(doc(ref, 'settings', 'info'), { name: clean });
  batch.set(doc(ref, 'profiles', uid), { name: memberName.trim().slice(0, MAX_NAME_LENGTH) || 'Member', updatedAt: serverTimestamp() });
  for (const category of STARTER_CATEGORIES) batch.set(doc(collection(ref, 'categories')), { name: category, isDefault: true });
  await batch.commit();
  return ref.id;
}

/** Adds someone to a household by their link code (their sign-in id). */
export async function addHouseholdMember(householdId: string, memberUid: string) {
  await updateDoc(doc(householdsCol(), householdId), { members: arrayUnion(memberUid.trim()) });
}

/** A household's name as its members set it, or undefined when it has none. */
export async function householdName(householdId: string): Promise<string | undefined> {
  const snap = await getDoc(doc(householdsCol(), householdId, 'settings', 'info'));
  const name = snap.data()?.name;
  return typeof name === 'string' && name.trim() ? name : undefined;
}

// The open household.

const profileDoc = (uid: string) => householdDoc('profiles', uid);
const infoDoc = () => householdDoc('settings', 'info');

/** Saves how the signed-in member is named; their sign-in name unless they changed it. */
export async function saveMemberName(uid: string, name: string) {
  const clean = name.trim().slice(0, MAX_NAME_LENGTH);
  if (!clean) return;
  await setDoc(profileDoc(uid), { name: clean, updatedAt: serverTimestamp() }, { merge: true });
}

export async function renameHousehold(name: string) {
  await setDoc(infoDoc(), { name: name.trim().slice(0, MAX_NAME_LENGTH) }, { merge: true });
}

/**
 * Names a member the first time they open the app, from their sign-in. Never
 * overwrites a name they've set themselves.
 */
export async function ensureMemberName(uid: string, signInName: string | null) {
  const snap = await getDoc(profileDoc(uid));
  if (!snap.exists()) await saveMemberName(uid, signInName?.trim() || 'Member');
}

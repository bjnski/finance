import {
  deleteField,
  arrayUnion, collection, doc, getDoc, serverTimestamp, setDoc, updateDoc, writeBatch,
} from 'firebase/firestore';
import { firestore } from '@/db/firebase';
import { householdDoc } from '@/db/householdRef';
import { STARTER_CATEGORIES } from '@/config/categories';
import { MAX_NAME_LENGTH } from '@/config/household';
import { cleanName, fullName, splitName, type PersonName } from '@/utils/personName';
import type { CardLayout } from '@/utils/cardOrder';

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
  const person = profileFields(splitName(memberName));
  batch.set(doc(ref, 'profiles', uid), { ...person, updatedAt: serverTimestamp() });
  // The creator's own account, tied to their sign-in, so their entries have a
  // home from the start. Pay is set later in Accounts.
  batch.set(doc(collection(ref, 'accounts')), { name: person.firstName || person.name, pay: 0, ownerUid: uid, createdAt: serverTimestamp() });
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

/** A profile's name fields: first name, surname, and the two together. */
function profileFields(name: PersonName) {
  const clean = cleanName(name);
  return { ...clean, name: fullName(clean) || 'Member' };
}

/** Saves the signed-in member's first name and surname. */
export async function saveMemberName(uid: string, name: PersonName) {
  if (!fullName(cleanName(name))) return;
  await setDoc(profileDoc(uid), { ...profileFields(name), updatedAt: serverTimestamp() }, { merge: true });
}

/** The signed-in member's arrangement of one screen's cards; null puts it back as it came. */
export async function saveCardLayout(uid: string, screen: string, layout: CardLayout | null) {
  await setDoc(profileDoc(uid), { layout: { [screen]: layout ?? deleteField() }, updatedAt: serverTimestamp() }, { merge: true });
}

export async function renameHousehold(name: string) {
  await setDoc(infoDoc(), { name: name.trim().slice(0, MAX_NAME_LENGTH) }, { merge: true });
}

/**
 * Names a member the first time they open the app, from their sign-in. A
 * profile from before first names and surnames were kept separately gets them
 * from the name it has. Never overwrites a name they've set themselves.
 */
export async function ensureMemberName(uid: string, signInName: string | null) {
  const snap = await getDoc(profileDoc(uid));
  if (!snap.exists()) {
    await setDoc(profileDoc(uid), { ...profileFields(splitName(signInName)), updatedAt: serverTimestamp() });
    return;
  }
  const profile = snap.data() as { name?: string; firstName?: string };
  if (profile.firstName === undefined && profile.name) {
    await setDoc(profileDoc(uid), cleanName(splitName(profile.name)), { merge: true });
  }
}

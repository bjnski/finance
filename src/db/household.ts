import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { firestore } from '@/db/firebase';
import { HOUSEHOLD_ID } from '@/config/household';

// Writes for the household's name and its members' names. Both live under the
// household, where only members can read them.

export const DEFAULT_HOUSEHOLD_NAME = 'Our budget';
const MAX_NAME = 60;

const profileDoc = (uid: string) => doc(firestore, 'households', HOUSEHOLD_ID, 'profiles', uid);
const infoDoc = () => doc(firestore, 'households', HOUSEHOLD_ID, 'settings', 'info');

/** Saves how the signed-in member is named; their sign-in name unless they changed it. */
export async function saveMemberName(uid: string, name: string) {
  const clean = name.trim().slice(0, MAX_NAME);
  if (!clean) return;
  await setDoc(profileDoc(uid), { name: clean, updatedAt: serverTimestamp() }, { merge: true });
}

export async function renameHousehold(name: string) {
  await setDoc(infoDoc(), { name: name.trim().slice(0, MAX_NAME) }, { merge: true });
}

/**
 * Names a member the first time they open the app, from their sign-in. Never
 * overwrites a name they've set themselves.
 */
export async function ensureMemberName(uid: string, signInName: string | null) {
  const snap = await getDoc(profileDoc(uid));
  if (!snap.exists()) await saveMemberName(uid, signInName?.trim() || 'Member');
}

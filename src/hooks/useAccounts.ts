import { addDoc, collection, deleteDoc, deleteField, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { auth, firestore } from '@/db/firebase';
import { HOUSEHOLD_ID } from '@/config/household';
import type { Account } from '@/db/types';
import { useHouseholdData } from '@/context/householdDataContext';

const accountsCol = () => collection(firestore, 'households', HOUSEHOLD_ID, 'accounts');

// The household's accounts (from the shared listener) and their writes.
export function useAccounts() {
  const { accounts } = useHouseholdData();
  const uid = auth.currentUser?.uid;
  const mine = accounts.find((a) => a.ownerUid && a.ownerUid === uid);

  async function addAccount(name: string, pay: number, isMine: boolean): Promise<string> {
    const ref = await addDoc(accountsCol(), {
      name: name.trim(),
      pay: Math.round(pay),
      ...(isMine && uid ? { ownerUid: uid } : {}),
      createdAt: serverTimestamp(),
    });
    return ref.id;
  }

  /** `ownerUid: null` unlinks the account from anyone's sign-in. */
  async function updateAccount(id: string, patch: Partial<Pick<Account, 'name' | 'pay'>> & { ownerUid?: string | null }) {
    await updateDoc(doc(accountsCol(), id), {
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      ...(patch.pay !== undefined ? { pay: Math.round(patch.pay) } : {}),
      ...(patch.ownerUid !== undefined ? { ownerUid: patch.ownerUid ?? deleteField() } : {}),
    });
  }

  /** Ties an account to the signed-in person, so their entries default to it. */
  async function claimAccount(id: string) {
    if (!uid) return;
    await updateDoc(doc(accountsCol(), id), { ownerUid: uid });
  }

  async function removeAccount(id: string) {
    await deleteDoc(doc(accountsCol(), id));
  }

  return { accounts, mine, addAccount, updateAccount, claimAccount, removeAccount };
}

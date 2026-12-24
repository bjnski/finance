import { writeBatch, type WriteBatch } from 'firebase/firestore';
import { firestore } from '@/db/firebase';

export type BatchOp = (batch: WriteBatch) => void;

// Commits queued writes in chunks, respecting Firestore's 500-op batch limit.
export async function commitInChunks(ops: BatchOp[]) {
  let batch = writeBatch(firestore);
  let count = 0;
  for (const op of ops) {
    op(batch);
    count++;
    if (count === 499) {
      await batch.commit();
      batch = writeBatch(firestore);
      count = 0;
    }
  }
  if (count > 0) await batch.commit();
}

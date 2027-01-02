import { writeBatch, type WriteBatch } from 'firebase/firestore';
import { firestore } from '@/db/firebase';
import { expenseWritesSent } from '@/db/expenseSync';

export type BatchOp = (batch: WriteBatch) => void;

// Commits queued writes in chunks, respecting Firestore's 500-write batch
// limit. An op makes at most two writes (deleting an entry also leaves its
// deletion marker), so a chunk holds up to 249 ops.
const OPS_PER_BATCH = 249;
/**
 * For deleting entries: the rules check each one's deletion marker, and
 * Firestore allows only 20 such checks in one batch.
 */
export const DELETES_PER_BATCH = 15;

export async function commitInChunks(ops: BatchOp[], perBatch = OPS_PER_BATCH) {
  let batch = writeBatch(firestore);
  let count = 0;
  for (const op of ops) {
    op(batch);
    count++;
    if (count === perBatch) {
      await commit(batch);
      batch = writeBatch(firestore);
      count = 0;
    }
  }
  if (count > 0) await commit(batch);
}

// Entries written in the batch are shown from this device until the server
// has them; it's told once the batch is on its way.
function commit(batch: WriteBatch) {
  const done = batch.commit();
  expenseWritesSent();
  return done;
}

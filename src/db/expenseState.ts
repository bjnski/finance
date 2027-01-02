import { Timestamp } from 'firebase/firestore';
import type { Expense } from '@/db/types';
import { fromStored, toStored } from '@/db/localCopy';

// The household's entries as this device knows them: what the server has
// confirmed, with this device's own changes on top until the server has them
// too. Kept apart from Firestore so it can be tested.

/** A change made on this device. Server timestamps are already filled in with the device's time. */
export type LocalChange =
  | { kind: 'set'; data: Omit<Expense, 'id'> }
  | { kind: 'update'; data: Partial<Expense>; unset: string[] }
  | { kind: 'delete' };

interface Pending { changes: LocalChange[]; seq: number }

export interface SavedExpenses {
  version: 1;
  /** When the copy was last saved (device time), to drop very old copies. */
  savedAt: number;
  /** Newest `updatedAt` the server has sent, in ms. */
  syncedAt: number;
  /** Newest deletion the server has sent, in ms. */
  deletionsSyncedAt: number;
  docs: unknown[];
  pending: { id: string; changes: unknown; seq: number }[];
}

export const millisOf = (value: unknown): number =>
  value instanceof Timestamp ? value.toMillis() : 0;

function applyChange(base: Expense | null | undefined, id: string, change: LocalChange): Expense | null | undefined {
  switch (change.kind) {
    case 'set':
      return { ...change.data, id } as Expense;
    case 'delete':
      return null;
    case 'update': {
      if (!base) return base; // not known here yet: shown once the server sends it
      const next: Record<string, unknown> = { ...base, ...change.data };
      for (const key of change.unset) delete next[key];
      return next as unknown as Expense;
    }
  }
}

export class ExpenseState {
  private server = new Map<string, Expense>();
  private local = new Map<string, Pending>();
  private seq = 0;
  syncedAt = 0;
  deletionsSyncedAt = 0;

  /** Entries from the server. An older copy of an entry never replaces a newer one. Returns whether anything changed. */
  receive(docs: Expense[]): boolean {
    let changed = false;
    for (const doc of docs) {
      const id = doc.id!;
      const at = millisOf(doc.updatedAt);
      const held = this.server.get(id);
      if (held && millisOf(held.updatedAt) > at) continue;
      this.server.set(id, doc);
      this.syncedAt = Math.max(this.syncedAt, at);
      changed = true;
    }
    return changed;
  }

  /** The server's whole list: anything not in it is gone. */
  replaceAll(docs: Expense[]) {
    this.server = new Map(docs.map((d) => [d.id!, d]));
    this.syncedAt = Math.max(0, ...docs.map((d) => millisOf(d.updatedAt)));
  }

  /** Deletions from the server. An entry saved again after it was deleted (a restore) stays. */
  receiveDeletions(list: { id: string; deletedAt: number }[]): boolean {
    let changed = false;
    for (const { id, deletedAt } of list) {
      this.deletionsSyncedAt = Math.max(this.deletionsSyncedAt, deletedAt);
      const held = this.server.get(id);
      if (held && millisOf(held.updatedAt) <= deletedAt) {
        this.server.delete(id);
        changed = true;
      }
    }
    return changed;
  }

  /** Notes a change made on this device; returns its number, to settle it by. */
  note(id: string, change: LocalChange): number {
    const seq = ++this.seq;
    const pending = this.local.get(id);
    this.local.set(id, { changes: [...(pending?.changes ?? []), change], seq });
    return seq;
  }

  /** Forgets this device's changes up to `seq`: the server has them, so they come back from it. */
  settle(seq: number): boolean {
    let changed = false;
    for (const [id, pending] of this.local) {
      if (pending.seq <= seq) {
        this.local.delete(id);
        changed = true;
      }
    }
    return changed;
  }

  get pendingSeq(): number {
    return this.seq;
  }

  get(id: string): Expense | undefined {
    const pending = this.local.get(id);
    let value: Expense | null | undefined = this.server.get(id);
    if (pending) for (const change of pending.changes) value = applyChange(value, id, change);
    return value ?? undefined;
  }

  /** Every entry, in document-id order like a Firestore query. */
  list(): Expense[] {
    const ids = new Set([...this.server.keys(), ...this.local.keys()]);
    const out: Expense[] = [];
    for (const id of [...ids].sort()) {
      const e = this.get(id);
      if (e) out.push(e);
    }
    return out;
  }

  toSaved(): SavedExpenses {
    return {
      version: 1,
      savedAt: Date.now(),
      syncedAt: this.syncedAt,
      deletionsSyncedAt: this.deletionsSyncedAt,
      docs: [...this.server.values()].map(toStored),
      pending: [...this.local].map(([id, p]) => ({ id, changes: toStored(p.changes), seq: p.seq })),
    };
  }

  restore(saved: SavedExpenses) {
    this.server = new Map((saved.docs.map(fromStored) as Expense[]).map((e) => [e.id!, e]));
    this.syncedAt = saved.syncedAt;
    this.deletionsSyncedAt = saved.deletionsSyncedAt;
    // Changes from the last time the app was open are numbered 0: they were
    // queued before anything made now, so any settling clears them. Changes
    // made since (while the copy was read) stay on top with their numbers.
    const restored = new Map<string, Pending>(saved.pending.map((p) => [p.id, { changes: fromStored(p.changes) as LocalChange[], seq: 0 }]));
    for (const [id, p] of this.local) {
      const before = restored.get(id);
      restored.set(id, { changes: [...(before?.changes ?? []), ...p.changes], seq: p.seq });
    }
    this.local = restored;
  }

  get hasPending(): boolean {
    return this.local.size > 0;
  }
}

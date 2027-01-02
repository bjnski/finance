import { useSyncExternalStore } from 'react';
import {
  collection, deleteField, FieldValue, onSnapshot, query, serverTimestamp, Timestamp, waitForPendingWrites, where,
  type QuerySnapshot,
} from 'firebase/firestore';
import { firestore } from '@/db/firebase';
import { activeHouseholdId } from '@/db/householdRef';
import { clearCopies, readCopy, writeCopy } from '@/db/localCopy';
import { ExpenseState, millisOf, type LocalChange, type SavedExpenses } from '@/db/expenseState';
import type { Expense } from '@/db/types';

// Keeps every entry of the household on this device and asks the server only
// for what changed since it last heard from it. Every write to an entry sets
// `updatedAt` to the server's time (the security rules insist), and every
// deletion leaves a marker in `deletions`, so "changed since" finds both.
// Firestore's own cache saves reads only for about half an hour after the app
// was last open; this copy saves them however long the app was closed.
//
// A change made here is shown at once from this device (the "changed since"
// query can't see a change until the server has given it a time), and
// forgotten once the server has it and sends it back.

const DAY = 86_400_000;
/** Changes are asked for from this long before the newest one seen, in case of late commits. */
const OVERLAP_MS = 10 * 60_000;
/** A copy not opened for this long is dropped and loaded afresh (deletion markers may be cleared out after that). */
const MAX_AGE_MS = 60 * DAY;
const SAVE_DELAY_MS = 1000;
/** After the server confirms this device's writes, how long to wait for them to come back before showing the server's copy. */
const SETTLE_DELAY_MS = 3000;
/** How long the listeners stay up after the last screen using them goes away (React remounts). */
const STOP_DELAY_MS = 2000;

export interface ExpenseSnapshot {
  /** Every entry, whatever the month. */
  list: Expense[];
  /** False until there's something to show: this device's copy, or the first answer from Firestore. */
  ready: boolean;
}

const docsOf = (snap: QuerySnapshot) => snap.docChanges()
  .filter((c) => c.type !== 'removed' && !c.doc.metadata.hasPendingWrites)
  .map((c) => ({ id: c.doc.id, ...c.doc.data() } as Expense));

class ExpenseSync {
  private state = new ExpenseState();
  private ready = false;
  /** Whether the server's entries have been loaded (from the copy or in full), so the copy may be saved. */
  private loaded = false;
  private snapshot: ExpenseSnapshot = { list: [], ready: false };
  private dirty = false;
  private notifyQueued = false;
  private subscribers = new Set<() => void>();
  private running = false;
  private stops: (() => void)[] = [];
  private stopTimer: ReturnType<typeof setTimeout> | undefined;
  private saveTimer: ReturnType<typeof setTimeout> | undefined;
  private readyWaiters: (() => void)[] = [];
  private loadWaiters: { resolve: () => void; reject: (err: unknown) => void }[] = [];
  private loadError: unknown = null;
  /** Bumped by every start and stop, so a start that was overtaken gives up. */
  private generation = 0;
  /** The newest change noted here, and the newest whose write has been sent. */
  private notedSeq = 0;
  private sentSeq = 0;

  constructor(private householdId: string) {}

  // Built from this household's id, never the open one: a sync still winding
  // down after a switch must not read or save the other household's entries.
  private col(name: 'expenses' | 'deletions') {
    return collection(firestore, 'households', this.householdId, name);
  }

  private get key() {
    return `expenses:${this.householdId}`;
  }

  subscribe = (onChange: () => void) => {
    this.subscribers.add(onChange);
    clearTimeout(this.stopTimer);
    if (!this.running) void this.start();
    return () => {
      this.subscribers.delete(onChange);
      if (this.subscribers.size === 0) this.stopTimer = setTimeout(() => this.stop(), STOP_DELAY_MS);
    };
  };

  getSnapshot = (): ExpenseSnapshot => {
    if (this.dirty) {
      this.snapshot = { list: this.state.list(), ready: this.ready };
      this.dirty = false;
    }
    return this.snapshot;
  };

  /** Settles once there's something to show. */
  whenReady(): Promise<void> {
    return this.ready ? Promise.resolve() : new Promise((resolve) => this.readyWaiters.push(resolve));
  }

  /** Settles once every entry is here (the saved copy, or the server's full list); fails if loading them failed. */
  whenLoaded(): Promise<void> {
    if (this.loaded) return Promise.resolve();
    if (this.loadError) return Promise.reject(this.loadError);
    return new Promise((resolve, reject) => this.loadWaiters.push({ resolve, reject }));
  }

  /** Shows a change made on this device until the server has it. */
  note(id: string, change: LocalChange) {
    this.notedSeq = this.state.note(id, change);
    this.changed(true);
  }

  /**
   * The writes noted so far have been handed to Firestore: once it confirms
   * them, they can come from the server. Asking before they were handed over
   * would be answered at once, and the change would vanish while offline.
   */
  sent() {
    if (this.notedSeq === this.sentSeq) return;
    this.sentSeq = this.notedSeq;
    this.settleAfterServer(this.sentSeq);
  }

  private async start() {
    this.running = true;
    const generation = ++this.generation;
    const saved = await readCopy<SavedExpenses>(this.key);
    if (!this.running || generation !== this.generation) return;
    if (saved?.version === 1 && Date.now() - saved.savedAt < MAX_AGE_MS) {
      this.state.restore(saved);
      this.markLoaded();
      this.markReady();
      // Changes saved last time the app was open but not yet on the server:
      // they're in Firestore's queue, and go once it has sent them.
      if (this.state.hasPending) this.settleAfterServer(this.state.pendingSeq);
      this.listenForChanges();
    } else {
      this.loadEverything();
    }
  }

  /** Stops for good without saving: the copy is being thrown away. */
  discard() {
    this.loaded = false;
    this.running = false;
    this.generation++;
    clearTimeout(this.stopTimer);
    clearTimeout(this.saveTimer);
    this.saveTimer = undefined;
    for (const stop of this.stops.splice(0)) stop();
  }

  private stop() {
    if (this.subscribers.size) return;
    this.running = false;
    this.generation++;
    for (const stop of this.stops.splice(0)) stop();
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = undefined;
      void this.save();
    }
  }

  // No copy on this device (or an old one): every entry, once. This is the
  // only time the whole collection is read.
  private loadEverything() {
    // With metadata changes: when the cache already holds every entry, the
    // server's answer changes nothing but "from cache", and would otherwise never come.
    const stop = onSnapshot(this.col('expenses'), { includeMetadataChanges: true }, (snap) => {
      if (snap.metadata.fromCache) {
        // Firestore's cache, shown while the server's answer comes.
        if (this.state.receive(docsOf(snap))) this.changed(false);
        this.markReady();
        return;
      }
      this.state.replaceAll(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Expense)));
      this.changed(false);
      this.markReady();
      stop();
      this.stops = this.stops.filter((s) => s !== stop);
      // Entries saved before this version carry no `updatedAt`; then there's
      // no server time to go by, so ask for the last day's changes to be safe.
      if (this.state.syncedAt === 0) this.state.syncedAt = Date.now() - DAY;
      if (this.state.deletionsSyncedAt === 0) this.state.deletionsSyncedAt = Date.now() - DAY;
      this.markLoaded();
      this.saveSoon();
      this.listenForChanges();
    }, (err) => {
      console.error('Couldn’t load the entries', err);
      this.loadError = err;
      for (const { reject } of this.loadWaiters.splice(0)) reject(err);
      this.markReady();
    });
    this.stops.push(stop);
  }

  // From here on, only entries changed (or deleted) since the copy was made.
  private listenForChanges() {
    const since = (ms: number) => Timestamp.fromMillis(Math.max(0, ms - OVERLAP_MS));
    this.stops.push(onSnapshot(
      query(this.col('expenses'), where('updatedAt', '>', since(this.state.syncedAt))),
      (snap) => { if (this.state.receive(docsOf(snap))) this.changed(true); },
      (err) => console.error('Couldn’t follow changes to the entries', err),
    ));
    this.stops.push(onSnapshot(
      query(this.col('deletions'), where('deletedAt', '>', since(this.state.deletionsSyncedAt))),
      (snap) => {
        const deleted = snap.docChanges()
          .filter((c) => c.type !== 'removed' && !c.doc.metadata.hasPendingWrites)
          .map((c) => ({ id: c.doc.id, deletedAt: millisOf(c.doc.data().deletedAt) }));
        // A deletion moves the mark on even when the entry was never here.
        if (deleted.length) {
          if (this.state.receiveDeletions(deleted)) this.changed(false);
          this.saveSoon();
        }
      },
      (err) => console.error('Couldn’t follow deleted entries', err),
    ));
  }

  private settleAfterServer(seq: number) {
    const settle = () => setTimeout(() => {
      if (this.state.settle(seq)) this.changed(true);
    }, SETTLE_DELAY_MS);
    waitForPendingWrites(firestore).then(settle, settle);
  }

  private markLoaded() {
    this.loaded = true;
    this.loadError = null;
    for (const { resolve } of this.loadWaiters.splice(0)) resolve();
  }

  private markReady() {
    if (this.ready) return;
    this.ready = true;
    this.changed(false);
    for (const resolve of this.readyWaiters.splice(0)) resolve();
  }

  private changed(save: boolean) {
    this.dirty = true;
    if (save) this.saveSoon();
    if (this.notifyQueued) return;
    this.notifyQueued = true;
    queueMicrotask(() => {
      this.notifyQueued = false;
      for (const fn of this.subscribers) fn();
    });
  }

  private saveSoon() {
    if (!this.loaded || this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = undefined;
      void this.save();
    }, SAVE_DELAY_MS);
  }

  private async save() {
    if (!this.loaded) return;
    await writeCopy(this.key, this.state.toSaved()).catch((err) => console.warn('Couldn’t save this device’s copy of the entries', err));
  }
}

const syncs = new Map<string, ExpenseSync>();

/** The open household's entries on this device. */
export function expenseSync(): ExpenseSync {
  const id = activeHouseholdId();
  let sync = syncs.get(id);
  if (!sync) {
    sync = new ExpenseSync(id);
    syncs.set(id, sync);
  }
  return sync;
}

/** Throws away every household's copy on this device (sign-out, reload from the server). */
export async function forgetExpenseCopies() {
  for (const sync of syncs.values()) sync.discard();
  syncs.clear();
  await clearCopies();
}

/** Every entry of the open household, kept up to date. */
export function useExpenses(): ExpenseSnapshot {
  const sync = expenseSync();
  return useSyncExternalStore(sync.subscribe, sync.getSnapshot);
}

/**
 * Every entry as it is now, for changes made to many at once. Waits for the
 * full list (not a partial cache) and fails if it couldn't be loaded.
 */
export async function currentExpenses(): Promise<Expense[]> {
  const sync = expenseSync();
  // Keeps the listeners up while the caller works with the list.
  const unsubscribe = sync.subscribe(() => {});
  try {
    await sync.whenLoaded();
    return sync.getSnapshot().list;
  } finally {
    unsubscribe();
  }
}

// What the device shows for a value written with Firestore's placeholders:
// the server's time is "now", and a deleted field is left out.
const DELETE = deleteField();
const SERVER_TIME = serverTimestamp();

function resolvePlaceholders(data: Record<string, unknown>): { data: Record<string, unknown>; unset: string[] } {
  const out: Record<string, unknown> = {};
  const unset: string[] = [];
  for (const [key, value] of Object.entries(data)) {
    if (value instanceof FieldValue) {
      if (value.isEqual(DELETE)) unset.push(key);
      else if (value.isEqual(SERVER_TIME)) out[key] = Timestamp.now();
    } else {
      out[key] = value;
    }
  }
  return { data: out, unset };
}

/** Call once a batch holding noted writes has been committed (handed to Firestore). */
export function expenseWritesSent() {
  let id: string;
  try { id = activeHouseholdId(); } catch { return; }
  syncs.get(id)?.sent();
}

/** Records a write to an entry on this device, so it shows before the server has it. */
export function noteExpenseWrite(id: string, write: { set: Record<string, unknown> } | { update: Record<string, unknown> } | 'delete') {
  const sync = syncs.get(activeHouseholdId());
  if (!sync) return;
  if (write === 'delete') sync.note(id, { kind: 'delete' });
  else if ('set' in write) sync.note(id, { kind: 'set', data: resolvePlaceholders(write.set).data as Omit<Expense, 'id'> });
  else {
    const { data, unset } = resolvePlaceholders(write.update);
    sync.note(id, { kind: 'update', data: data as Partial<Expense>, unset });
  }
}

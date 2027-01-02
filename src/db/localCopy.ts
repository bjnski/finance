import { Timestamp } from 'firebase/firestore';

// This device's own copy of household data, kept in IndexedDB so the app can
// open without reading everything from the server again. Separate from
// Firestore's offline cache, which only saves reads for half an hour after
// the app was last open.

const DB_NAME = 'denar-local';
const STORE = 'copies';

let opening: Promise<IDBDatabase> | null = null;

function database(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  opening.catch(() => { opening = null; });
  return opening;
}

function run<T>(mode: IDBTransactionMode, use: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return database().then((db) => new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = use(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  }));
}

/** The saved copy under `key`, or undefined when there is none (or no IndexedDB). */
export function readCopy<T>(key: string): Promise<T | undefined> {
  return run<T | undefined>('readonly', (s) => s.get(key) as IDBRequest<T | undefined>).catch((err) => {
    console.warn('Couldn’t read this device’s copy', err);
    return undefined;
  });
}

export function writeCopy(key: string, value: unknown): Promise<void> {
  return run('readwrite', (s) => s.put(value, key)).then(() => undefined);
}

/** Forgets every household's copy on this device (sign-out, reload from the server). */
export function clearCopies(): Promise<void> {
  return run('readwrite', (s) => s.clear()).then(() => undefined, (err) => console.warn('Couldn’t clear this device’s copy', err));
}

// IndexedDB keeps plain data only, so timestamps are saved as numbers and
// turned back into Timestamps when read.
const TS = '__timestamp';

export function toStored(value: unknown): unknown {
  if (value instanceof Timestamp) return { [TS]: [value.seconds, value.nanoseconds] };
  if (Array.isArray(value)) return value.map(toStored);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, toStored(v)]));
  }
  return value;
}

export function fromStored(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(fromStored);
  if (value && typeof value === 'object') {
    const saved = (value as Record<string, unknown>)[TS];
    if (Array.isArray(saved)) return new Timestamp(saved[0] as number, saved[1] as number);
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fromStored(v)]));
  }
  return value;
}

import type { ExportData } from './types';
import { t } from '@/i18n/t';

// The backup file's shape, kept apart from Firestore so it can be tested.

export const BACKUP_VERSION = 3;

/** Every collection a backup holds. The first three are in every version. */
export const BACKUP_COLLECTIONS = ['budgets', 'expenses', 'categories', 'kgNodes', 'kgEdges', 'accounts', 'scheduled', 'savingsAccounts'] as const;
export type BackupCollection = (typeof BACKUP_COLLECTIONS)[number];
const REQUIRED: readonly BackupCollection[] = ['budgets', 'expenses', 'categories'];

/** A parsed backup, or why it can't be one. */
export function readBackup(json: string): ExportData | string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return t('Couldn’t read the file. Make sure it’s a backup saved from this app.');
  }
  const data = parsed as Partial<ExportData> & Record<string, unknown>;
  if (typeof data !== 'object' || data === null || ![1, 2, 3].includes(data.version as number)) return t('This isn’t a backup from this app, or it’s from a newer version.');
  if (REQUIRED.some((name) => !Array.isArray(data[name]))) return t('The backup is missing budgets, entries or categories.');
  return data as ExportData;
}

/**
 * Collections to replace on restore: the ones the backup has. A backup from
 * before a collection existed leaves today's copy of it alone.
 */
export const restoredCollections = (data: ExportData): BackupCollection[] =>
  BACKUP_COLLECTIONS.filter((name) => Array.isArray(data[name]));

type SavedTimestamp = { seconds: number; nanoseconds: number };
/** A timestamp as JSON: `{ seconds, nanoseconds }`, with `type: 'firestore/timestamp/1.0'` from newer Firebase. */
const isSavedTimestamp = (v: unknown): v is SavedTimestamp => {
  if (typeof v !== 'object' || v === null) return false;
  const { seconds, nanoseconds, type, ...rest } = v as SavedTimestamp & { type?: unknown };
  return typeof seconds === 'number' && typeof nanoseconds === 'number'
    && (type === undefined || type === 'firestore/timestamp/1.0') && Object.keys(rest).length === 0;
};

/**
 * Firestore timestamps come out of JSON as `{ seconds, nanoseconds }`. Turns
 * them back with `toTimestamp`, so lists ordered by when things were added
 * still sort after a restore.
 */
export function reviveTimestamps<T>(value: T, toTimestamp: (t: SavedTimestamp) => unknown): T {
  if (isSavedTimestamp(value)) return toTimestamp(value) as T;
  if (Array.isArray(value)) return value.map((v) => reviveTimestamps(v, toTimestamp)) as T;
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, reviveTimestamps(v, toTimestamp)])) as T;
  }
  return value;
}

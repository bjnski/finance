import { describe, expect, it } from 'vitest';
import { readBackup, restoredCollections, reviveTimestamps } from './backupFormat';

const base = { exportedAt: '2026-12-30T10:00:00Z', budgets: [], expenses: [], categories: [] };

describe('backup format', () => {
  it('rejects files that aren’t backups', () => {
    expect(readBackup('not json')).toMatch(/Couldn’t read/);
    expect(readBackup(JSON.stringify({ version: 9, ...base }))).toMatch(/isn’t a backup/);
    expect(readBackup(JSON.stringify({ version: 3, budgets: [] }))).toMatch(/missing/);
  });

  it('restores only the collections a backup has', () => {
    const old = readBackup(JSON.stringify({ version: 1, ...base }));
    const current = readBackup(JSON.stringify({ version: 3, ...base, kgNodes: [], kgEdges: [], accounts: [], scheduled: [] }));
    if (typeof old === 'string' || typeof current === 'string') throw new Error('should parse');
    expect(restoredCollections(old)).toEqual(['budgets', 'expenses', 'categories']);
    expect(restoredCollections(current)).toHaveLength(7);
  });

  it('turns saved timestamps back into timestamps, deep inside', () => {
    const out = reviveTimestamps(
      { name: 'Marko', createdAt: { seconds: 5, nanoseconds: 0 }, extras: [{ at: { seconds: 6, nanoseconds: 1 } }], other: { seconds: 1 } },
      (t) => `ts:${t.seconds}`,
    );
    expect(out).toEqual({ name: 'Marko', createdAt: 'ts:5', extras: [{ at: 'ts:6' }], other: { seconds: 1 } });
  });

  it('reads the timestamp shape newer Firebase writes, with its type', () => {
    const out = reviveTimestamps(
      { createdAt: { type: 'firestore/timestamp/1.0', seconds: 7, nanoseconds: 0 }, odd: { type: 'x', seconds: 1, nanoseconds: 0 } },
      (t) => `ts:${t.seconds}`,
    );
    expect(out).toEqual({ createdAt: 'ts:7', odd: { type: 'x', seconds: 1, nanoseconds: 0 } });
  });
});

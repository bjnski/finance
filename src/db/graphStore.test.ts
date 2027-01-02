import { describe, expect, it, vi } from 'vitest';
import { deleteField, FieldPath, type WriteBatch } from 'firebase/firestore';

vi.mock('@/db/householdRef', () => ({
  householdDoc: (name: string, id: string) => `${name}/${id}`,
  householdCol: (name: string) => name,
}));
vi.mock('@/db/firebase', () => ({ firestore: {} }));

const { GraphWrite } = await import('./graphStore');

const same = (paths: FieldPath[], expected: string[][]) =>
  paths.length === expected.length && paths.every((p, i) => p.isEqual(new FieldPath(...expected[i])));

function written(g: InstanceType<typeof GraphWrite>) {
  const calls: { ref: unknown; data: Record<string, unknown>; paths: FieldPath[] }[] = [];
  const batch = {
    set: (ref: unknown, data: Record<string, unknown>, opts: { mergeFields: FieldPath[] }) => {
      calls.push({ ref, data, paths: opts.mergeFields });
    },
  } as unknown as WriteBatch;
  g.apply(batch);
  return calls;
}

describe('GraphWrite', () => {
  it('writes each changed document once, touching only the fields it changes', () => {
    const g = new GraphWrite();
    g.putNode('s1', { type: 'shop', label: 'Vero', key: 'vero', source: 'manual' });
    g.patchNode('s1', { notSpending: true });
    g.patchNode('s2', { label: 'Ramstore' });
    g.patchNode('s2', { key: 'ramstore' });
    g.deleteNode('s3');
    const [nodes, ...rest] = written(g);
    expect(rest).toEqual([]);
    expect(nodes.ref).toBe('graph/nodes');
    expect(nodes.data.s1).toEqual({ type: 'shop', label: 'Vero', key: 'vero', source: 'manual', notSpending: true });
    expect(nodes.data.s2).toEqual({ label: 'Ramstore', key: 'ramstore' });
    expect((nodes.data.s3 as { isEqual: (v: unknown) => boolean }).isEqual(deleteField())).toBe(true);
    expect(same(nodes.paths, [['s1'], ['s2', 'label'], ['s2', 'key'], ['s3']])).toBe(true);
  });

  it('takes ids with spaces as one field', () => {
    const g = new GraphWrite();
    g.putEdge('alias_kafe 22__ALIAS_OF', { from: 'alias_kafe 22', rel: 'ALIAS_OF', to: 's1' });
    const [edges] = written(g);
    expect(edges.ref).toBe('graph/edges');
    expect(same(edges.paths, [['alias_kafe 22__ALIAS_OF']])).toBe(true);
  });

  it('writes nothing when nothing changed', () => {
    const g = new GraphWrite();
    expect(g.isEmpty).toBe(true);
    expect(written(g)).toEqual([]);
  });
});

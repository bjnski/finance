import type { Expense, KgEdge, KgNode } from '@/db/types';
import { buildGraphIndex, aliasId, edgeId } from '@/utils/graph';
import { merchantKey } from '@/utils/merchant';

// A small synthetic merchant graph for tests. No real household data.
export function node(id: string, type: KgNode['type'], label: string, extra: Partial<KgNode> = {}): KgNode {
  return { id, type, label, key: merchantKey(label), source: 'manual', ...extra };
}

export function edge(from: string, rel: KgEdge['rel'], to: string): KgEdge {
  return { id: edgeId(from, rel), from, rel, to };
}

export function alias(text: string, shopId: string): { node: KgNode; edge: KgEdge } {
  const id = aliasId(merchantKey(text));
  return { node: node(id, 'alias', text), edge: edge(id, 'ALIAS_OF', shopId) };
}

export function testGraph() {
  const aliases = [
    alias('Vero', 'vero1'),
    alias('Vero Market Centar', 'vero2'),
    alias('Tinex', 'tinex'),
    alias('ТИНЕКС', 'tinex'),
    alias('Trading 212', 'broker'),
    alias('Makpetrol', 'fuel'),
  ];
  const nodes = [
    node('veroChain', 'chain', 'Vero'),
    node('vero1', 'shop', 'Vero Aerodrom'),
    node('vero2', 'shop', 'Vero Centar'),
    node('tinex', 'shop', 'Tinex'),
    node('broker', 'shop', 'Trading 212', { notSpending: true }),
    node('fuel', 'shop', 'Makpetrol'),
    ...aliases.map((a) => a.node),
  ];
  const edges = [
    edge('vero1', 'BRANCH_OF', 'veroChain'),
    edge('vero2', 'BRANCH_OF', 'veroChain'),
    edge('veroChain', 'IN_CATEGORY', 'groceries'),
    edge('tinex', 'IN_CATEGORY', 'groceries'),
    edge('fuel', 'IN_CATEGORY', 'transport'),
    ...aliases.map((a) => a.edge),
  ];
  return buildGraphIndex(nodes, edges);
}

let seq = 0;
export function expense(partial: Partial<Expense> & Pick<Expense, 'amount' | 'date'>): Expense {
  return {
    id: `e${++seq}`,
    categoryId: 'groceries',
    description: '',
    month: partial.date.slice(0, 7),
    ...partial,
  };
}

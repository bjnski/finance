import type { KgEdge, KgNode, KgRel } from '@/db/types';
import { containsWords, merchantKey } from './merchant';

export const edgeId = (from: string, rel: KgRel) => `${from}__${rel}`;
export const aliasId = (key: string) => `alias_${key}`;

export interface Resolution {
  shop: KgNode;
  chain?: KgNode;
  alias: KgNode; // the alias that matched the text
  categoryId?: string;
  via?: 'shop' | 'chain'; // where the category came from
  notSpending: boolean; // investments, savings: left out of spending by default
}

// An in-memory view of the merchant graph with the lookups the app needs.
export interface GraphIndex {
  nodes: Map<string, KgNode>;
  chains: KgNode[];
  shops: KgNode[];
  chainOf(shopId: string): KgNode | undefined;
  shopOfAlias(aliasId: string): KgNode | undefined;
  aliasesOf(shopId: string): KgNode[];
  shopsOf(chainId: string): KgNode[];
  ownCategory(nodeId: string): string | undefined;
  effectiveCategory(shopId: string): { categoryId: string; via: 'shop' | 'chain' } | undefined;
  resolve(text: string | null | undefined): Resolution | null;
  edgesTouching(nodeId: string): KgEdge[];
}

const byLabel = (a: KgNode, b: KgNode) => a.label.localeCompare(b.label);

export function buildGraphIndex(nodeList: KgNode[], edgeList: KgEdge[]): GraphIndex {
  const nodes = new Map(nodeList.map((n) => [n.id, n]));
  const out = new Map<string, string>(); // edgeId → target
  const incoming = new Map<string, KgEdge[]>(); // target → edges
  for (const e of edgeList) {
    out.set(edgeId(e.from, e.rel), e.to);
    const list = incoming.get(e.to) ?? [];
    list.push(e);
    incoming.set(e.to, list);
  }

  const target = (from: string, rel: KgRel) => out.get(edgeId(from, rel));
  const sources = (to: string, rel: KgRel) =>
    (incoming.get(to) ?? []).filter((e) => e.rel === rel).map((e) => nodes.get(e.from)).filter((n): n is KgNode => !!n);

  const chains = nodeList.filter((n) => n.type === 'chain').sort(byLabel);
  const shops = nodeList.filter((n) => n.type === 'shop').sort(byLabel);
  // Longest first, so "vero market centar" wins over "vero".
  const aliases = nodeList
    .filter((n) => n.type === 'alias' && n.key && nodes.has(target(n.id, 'ALIAS_OF') ?? ''))
    .sort((a, b) => b.key.length - a.key.length);

  function chainOf(shopId: string) {
    const id = target(shopId, 'BRANCH_OF');
    return id ? nodes.get(id) : undefined;
  }

  function shopOfAlias(id: string) {
    const shopId = target(id, 'ALIAS_OF');
    return shopId ? nodes.get(shopId) : undefined;
  }

  function effectiveCategory(shopId: string) {
    const own = target(shopId, 'IN_CATEGORY');
    if (own) return { categoryId: own, via: 'shop' as const };
    const chain = chainOf(shopId);
    const inherited = chain && target(chain.id, 'IN_CATEGORY');
    return inherited ? { categoryId: inherited, via: 'chain' as const } : undefined;
  }

  function resolve(text: string | null | undefined): Resolution | null {
    const key = text ? merchantKey(text) : '';
    if (!key) return null;
    const alias = aliases.find((a) => containsWords(key, a.key));
    const shop = alias && shopOfAlias(alias.id);
    if (!alias || !shop) return null;
    const category = effectiveCategory(shop.id);
    return { shop, chain: chainOf(shop.id), alias, categoryId: category?.categoryId, via: category?.via, notSpending: !!shop.notSpending };
  }

  return {
    nodes,
    chains,
    shops,
    chainOf,
    shopOfAlias,
    aliasesOf: (shopId) => sources(shopId, 'ALIAS_OF').sort(byLabel),
    shopsOf: (chainId) => sources(chainId, 'BRANCH_OF').sort(byLabel),
    ownCategory: (nodeId) => target(nodeId, 'IN_CATEGORY'),
    effectiveCategory,
    resolve,
    edgesTouching: (nodeId) =>
      edgeList.filter((e) => e.from === nodeId || e.to === nodeId),
  };
}

// The portable, human-editable form of the graph: used for the seed file,
// export and merge-import. Categories are referred to by name, not id.
export interface GraphFile {
  kind: 'merchant-graph';
  version: 1;
  chains: { label: string; category?: string }[];
  shops: { label: string; chain?: string; category?: string; aliases?: string[]; notSpending?: boolean }[];
}

export function isGraphFile(value: unknown): value is GraphFile {
  const v = value as GraphFile;
  return !!v && v.kind === 'merchant-graph' && Array.isArray(v.chains) && Array.isArray(v.shops);
}

export function toGraphFile(graph: GraphIndex, categoryName: (id: string) => string | undefined): GraphFile {
  return {
    kind: 'merchant-graph',
    version: 1,
    chains: graph.chains.map((c) => {
      const cat = graph.ownCategory(c.id);
      return { label: c.label, ...(cat && categoryName(cat) ? { category: categoryName(cat) } : {}) };
    }),
    shops: graph.shops.map((s) => {
      const cat = graph.ownCategory(s.id);
      const chain = graph.chainOf(s.id);
      return {
        label: s.label,
        ...(chain ? { chain: chain.label } : {}),
        ...(cat && categoryName(cat) ? { category: categoryName(cat) } : {}),
        ...(s.notSpending ? { notSpending: true } : {}),
        aliases: graph.aliasesOf(s.id).map((a) => a.label),
      };
    }),
  };
}

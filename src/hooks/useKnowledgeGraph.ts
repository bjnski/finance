import { doc, serverTimestamp } from 'firebase/firestore';
import { householdCol } from '@/db/householdRef';
import { commitInChunks, type BatchOp } from '@/db/batch';
import { currentExpenses } from '@/db/expenseSync';
import { patchExpense } from '@/db/expenses';
import { GraphWrite } from '@/db/graphStore';
import type { Category, KgNode, KgNodeType, KgRel, KgSource } from '@/db/types';
import { merchantKey, shopName } from '@/utils/merchant';
import { aliasId, edgeId, type GraphFile } from '@/utils/graph';
import { useHouseholdData } from '@/context/householdDataContext';

// Node ids are Firestore's random ids, made without a write.
const newNodeId = () => doc(householdCol('kgNodes')).id;

function putNode(g: GraphWrite, id: string, type: KgNodeType, label: string, source: KgSource, extra: Partial<KgNode> = {}) {
  const clean = label.trim().slice(0, 200);
  g.putNode(id, { type, label: clean, key: merchantKey(clean), source, createdAt: serverTimestamp(), ...extra });
}
function putEdge(g: GraphWrite, from: string, rel: KgRel, to: string) {
  g.putEdge(edgeId(from, rel), { from, rel, to });
}
function dropEdge(g: GraphWrite, from: string, rel: KgRel) {
  g.deleteEdge(edgeId(from, rel));
}
// Adds (or moves) the alias for `text` to `shopId`. Returns false for texts with no letters or digits.
function putAlias(g: GraphWrite, shopId: string, text: string, source: KgSource): boolean {
  const key = merchantKey(text);
  if (!key) return false;
  putNode(g, aliasId(key), 'alias', text, source);
  putEdge(g, aliasId(key), 'ALIAS_OF', shopId);
  return true;
}

// The ids of the entries bought at these shops, from this device's copy.
async function expensesOfShops(shopIds: string[]): Promise<string[]> {
  const wanted = new Set(shopIds);
  return (await currentExpenses()).filter((e) => e.shopId && wanted.has(e.shopId)).map((e) => e.id!);
}

// The merchant graph (from the shared listener) and its writes.
export function useKnowledgeGraph() {
  const { graph, graphLoading } = useHouseholdData();

  // Gathers graph changes and writes them in one go.
  const run = (fill: (g: GraphWrite) => void) => {
    const g = new GraphWrite();
    fill(g);
    return commitInChunks(g.isEmpty ? [] : [(b) => g.apply(b)]);
  };

  async function createChain(label: string, categoryId?: string) {
    const id = newNodeId();
    await run((b) => {
      putNode(b, id, 'chain', label, 'manual');
      if (categoryId) putEdge(b, id, 'IN_CATEGORY', categoryId);
    });
    return id;
  }

  async function createShop(
    label: string,
    opts: { categoryId?: string; chainId?: string; aliases?: string[]; source?: KgSource } = {},
  ) {
    const id = newNodeId();
    const source = opts.source ?? 'manual';
    await run((b) => {
      putNode(b, id, 'shop', label, source);
      for (const text of [label, ...(opts.aliases ?? [])]) putAlias(b, id, text, source);
      if (opts.categoryId) putEdge(b, id, 'IN_CATEGORY', opts.categoryId);
      if (opts.chainId) putEdge(b, id, 'BRANCH_OF', opts.chainId);
    });
    return id;
  }

  async function addAlias(shopId: string, text: string, source: KgSource = 'manual') {
    if (!merchantKey(text)) return false;
    await run((b) => { putAlias(b, shopId, text, source); });
    return true;
  }

  async function removeAlias(id: string) {
    await run((b) => {
      b.deleteNode(id);
      dropEdge(b, id, 'ALIAS_OF');
    });
  }

  async function renameNode(id: string, label: string) {
    const node = graph.nodes.get(id);
    if (!node || !merchantKey(label)) return;
    await run((b) => {
      b.patchNode(id, { label: label.trim().slice(0, 200), key: merchantKey(label) });
    });
  }

  async function setCategory(nodeId: string, categoryId: string | null) {
    await run((b) => {
      if (categoryId) putEdge(b, nodeId, 'IN_CATEGORY', categoryId);
      else dropEdge(b, nodeId, 'IN_CATEGORY');
    });
  }

  async function setNotSpending(shopId: string, notSpending: boolean) {
    await run((b) => { b.patchNode(shopId, { notSpending }); });
  }

  async function setChain(shopId: string, chainId: string | null) {
    await run((b) => {
      if (chainId) putEdge(b, shopId, 'BRANCH_OF', chainId);
      else dropEdge(b, shopId, 'BRANCH_OF');
    });
  }

  // Folds `fromId` into `intoId`: its aliases and past expenses move over, then it is deleted.
  async function mergeShops(fromId: string, intoId: string) {
    if (fromId === intoId) return;
    const expenses = await expensesOfShops([fromId]);
    const g = new GraphWrite();
    for (const alias of graph.aliasesOf(fromId)) putEdge(g, alias.id, 'ALIAS_OF', intoId);
    const fromCategory = graph.ownCategory(fromId);
    if (fromCategory && !graph.ownCategory(intoId)) putEdge(g, intoId, 'IN_CATEGORY', fromCategory);
    if (!graph.chainOf(intoId) && graph.chainOf(fromId)) putEdge(g, intoId, 'BRANCH_OF', graph.chainOf(fromId)!.id);
    dropEdge(g, fromId, 'IN_CATEGORY');
    dropEdge(g, fromId, 'BRANCH_OF');
    g.deleteNode(fromId);
    const ops: BatchOp[] = [(b) => g.apply(b)];
    for (const id of expenses) ops.push((b) => patchExpense(b, id, { shopId: intoId }));
    await commitInChunks(ops);
  }

  // Deletes a node with everything hanging off it. A shop takes its aliases
  // with it; a chain's shops stay, just without a chain.
  async function deleteNode(id: string) {
    const node = graph.nodes.get(id);
    if (!node) return;
    await run((g) => {
      if (node.type === 'shop') {
        for (const alias of graph.aliasesOf(id)) { g.deleteNode(alias.id); dropEdge(g, alias.id, 'ALIAS_OF'); }
      }
      if (node.type === 'chain') {
        for (const shop of graph.shopsOf(id)) dropEdge(g, shop.id, 'BRANCH_OF');
      }
      for (const e of graph.edgesTouching(id)) if (e.from === id) g.deleteEdge(e.id);
      g.deleteNode(id);
    });
  }

  // Records that `text` (a receipt's shop name or a bank recipient) belongs in
  // `categoryId`: updates the shop it resolves to, or creates one. The shop id
  // is known at once; `saved` settles when the server confirms, which never
  // happens while offline (the write stays queued), so callers shouldn't block on it.
  function rememberMerchant(text: string, categoryId: string, source: KgSource): { shopId?: string; saved: Promise<void> } {
    if (!merchantKey(text)) return { saved: Promise.resolve() };
    const hit = graph.resolve(text);
    if (hit) {
      // A known shop keeps its category: one work lunch at a restaurant
      // doesn't move the restaurant to Work. Only a shop without one gets it.
      const saved = hit.categoryId ? Promise.resolve() : setCategory(hit.shop.id, categoryId);
      return { shopId: hit.shop.id, saved };
    }
    // Bank lines carry terminal numbers and towns that change between
    // payments; name and recognise the shop by its own words instead.
    const name = source === 'import' ? shopName(text) : text;
    if (!name) return { saved: Promise.resolve() };
    const shopId = newNodeId();
    const saved = run((b) => {
      putNode(b, shopId, 'shop', name, source);
      putAlias(b, shopId, name, source);
      putEdge(b, shopId, 'IN_CATEGORY', categoryId);
    });
    return { shopId, saved };
  }

  // The shops whose category comes from this node: the shop itself, or a
  // chain's shops that don't set their own.
  function shopsFollowing(nodeId: string): string[] {
    const node = graph.nodes.get(nodeId);
    if (node?.type === 'shop') return [nodeId];
    if (node?.type === 'chain') return graph.shopsOf(nodeId).filter((s) => !graph.ownCategory(s.id)).map((s) => s.id);
    return [];
  }

  async function countExpensesOfShops(shopIds: string[]) {
    return shopIds.length ? (await expensesOfShops(shopIds)).length : 0;
  }

  async function moveExpensesOfShops(shopIds: string[], categoryId: string) {
    const ids = await expensesOfShops(shopIds);
    await commitInChunks(ids.map((id) => (b) => patchExpense(b, id, { categoryId })));
    return ids.length;
  }

  // Merges a graph file (seed or export) into the graph. File values win for
  // the fields they set; nothing missing from the file is deleted.
  async function importGraphFile(file: GraphFile, categories: Category[]) {
    const catByName = new Map(categories.filter((c) => c.id).map((c) => [c.name.toLowerCase(), c.id!]));
    const unknownCategories = new Set<string>();
    const categoryIdOf = (name?: string) => {
      if (!name) return undefined;
      const id = catByName.get(name.trim().toLowerCase());
      if (!id) unknownCategories.add(name);
      return id;
    };

    const chainByKey = new Map(graph.chains.map((c) => [c.key, c.id]));
    const shopByKey = new Map(graph.shops.map((s) => [s.key, s.id]));
    const g = new GraphWrite();
    let aliasCount = 0;

    for (const chain of file.chains) {
      const key = merchantKey(chain.label ?? '');
      if (!key) continue;
      let id = chainByKey.get(key);
      if (!id) {
        const newId = newNodeId();
        id = newId;
        chainByKey.set(key, newId);
        putNode(g, newId, 'chain', chain.label, 'seed');
      }
      const catId = categoryIdOf(chain.category);
      const chainId = id;
      if (catId) putEdge(g, chainId, 'IN_CATEGORY', catId);
    }

    for (const shop of file.shops) {
      const key = merchantKey(shop.label ?? '');
      if (!key) continue;
      let id = shopByKey.get(key);
      const notSpending = !!shop.notSpending;
      if (!id) {
        const newId = newNodeId();
        id = newId;
        shopByKey.set(key, newId);
        putNode(g, newId, 'shop', shop.label, 'seed', notSpending ? { notSpending } : {});
      } else if (shop.notSpending !== undefined) {
        g.patchNode(id, { notSpending });
      }
      const shopId = id;
      const chainId = shop.chain ? chainByKey.get(merchantKey(shop.chain)) : undefined;
      if (chainId) putEdge(g, shopId, 'BRANCH_OF', chainId);
      const catId = categoryIdOf(shop.category);
      if (catId) putEdge(g, shopId, 'IN_CATEGORY', catId);
      for (const text of [shop.label, ...(shop.aliases ?? [])]) {
        if (!merchantKey(text ?? '')) continue;
        aliasCount++;
        putAlias(g, shopId, text, 'seed');
      }
    }

    if (!g.isEmpty) await commitInChunks([(b) => g.apply(b)]);
    return {
      chains: file.chains.length,
      shops: file.shops.length,
      aliases: aliasCount,
      unknownCategories: [...unknownCategories],
    };
  }

  return {
    graph,
    loading: graphLoading,
    createChain,
    createShop,
    addAlias,
    removeAlias,
    renameNode,
    setCategory,
    setChain,
    setNotSpending,
    mergeShops,
    deleteNode,
    rememberMerchant,
    shopsFollowing,
    countExpensesOfShops,
    moveExpensesOfShops,
    importGraphFile,
  };
}

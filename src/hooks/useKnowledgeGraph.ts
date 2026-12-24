import { useEffect, useMemo, useState } from 'react';
import {
  collection, doc, getDocs, onSnapshot, query, serverTimestamp, where, type WriteBatch,
} from 'firebase/firestore';
import { firestore } from '@/db/firebase';
import { HOUSEHOLD_ID } from '@/config/household';
import { commitInChunks, type BatchOp } from '@/db/batch';
import type { Category, KgEdge, KgNode, KgNodeType, KgRel, KgSource } from '@/db/types';
import { merchantKey } from '@/utils/merchant';
import { aliasId, buildGraphIndex, edgeId, type GraphFile } from '@/utils/graph';

const col = (name: string) => collection(firestore, 'households', HOUSEHOLD_ID, name);
const nodeRef = (id: string) => doc(col('kgNodes'), id);
const edgeRef = (from: string, rel: KgRel) => doc(col('kgEdges'), edgeId(from, rel));
const newNodeId = () => doc(col('kgNodes')).id;

function putNode(batch: WriteBatch, id: string, type: KgNodeType, label: string, source: KgSource, extra: Partial<KgNode> = {}) {
  const clean = label.trim().slice(0, 200);
  batch.set(nodeRef(id), { type, label: clean, key: merchantKey(clean), source, createdAt: serverTimestamp(), ...extra });
}
function putEdge(batch: WriteBatch, from: string, rel: KgRel, to: string) {
  batch.set(edgeRef(from, rel), { from, rel, to });
}
function dropEdge(batch: WriteBatch, from: string, rel: KgRel) {
  batch.delete(edgeRef(from, rel));
}
// Adds (or moves) the alias for `text` to `shopId`. Returns false for texts with no letters or digits.
function putAlias(batch: WriteBatch, shopId: string, text: string, source: KgSource): boolean {
  const key = merchantKey(text);
  if (!key) return false;
  putNode(batch, aliasId(key), 'alias', text, source);
  putEdge(batch, aliasId(key), 'ALIAS_OF', shopId);
  return true;
}

async function expenseRefsOfShops(shopIds: string[]) {
  const refs = [];
  for (let i = 0; i < shopIds.length; i += 30) {
    const snap = await getDocs(query(col('expenses'), where('shopId', 'in', shopIds.slice(i, i + 30))));
    refs.push(...snap.docs);
  }
  return refs;
}

// One-time copy of the old flat per-shop memory (merchantCategories, written by
// receipt scans) into the graph. Each copied doc is marked `migrated`, so a
// deliberately deleted shop doesn't come back. The old docs stay as a backup.
let migrationStarted = false;
async function migrateMerchantMemory() {
  if (migrationStarted) return;
  migrationStarted = true;
  const [memory, nodes] = await Promise.all([getDocs(col('merchantCategories')), getDocs(col('kgNodes'))]);
  const pending = memory.docs.filter((d) => !d.data().migrated);
  if (pending.length === 0) return;

  const taken = new Set(nodes.docs.map((d) => d.id));
  const ops: BatchOp[] = [];
  for (const d of pending) {
    const { merchant, categoryId } = d.data() as { merchant?: string; categoryId?: string };
    const key = merchant ? merchantKey(merchant) : '';
    if (merchant && key && !taken.has(aliasId(key))) {
      taken.add(aliasId(key));
      const shopId = newNodeId();
      ops.push((b) => {
        putNode(b, shopId, 'shop', merchant, 'receipt');
        putAlias(b, shopId, merchant, 'receipt');
        if (categoryId) putEdge(b, shopId, 'IN_CATEGORY', categoryId);
      });
    }
    ops.push((b) => b.update(d.ref, { migrated: true }));
  }
  await commitInChunks(ops);
}

export function useKnowledgeGraph() {
  const [nodes, setNodes] = useState<KgNode[] | undefined>(undefined);
  const [edges, setEdges] = useState<KgEdge[] | undefined>(undefined);

  useEffect(() => {
    const unsubNodes = onSnapshot(col('kgNodes'), (snap) => {
      setNodes(snap.docs.map((d) => ({ id: d.id, ...d.data() } as KgNode)));
    });
    const unsubEdges = onSnapshot(col('kgEdges'), (snap) => {
      setEdges(snap.docs.map((d) => ({ id: d.id, ...d.data() } as KgEdge)));
    });
    migrateMerchantMemory().catch((err) => {
      migrationStarted = false;
      console.warn('Merchant memory migration skipped', err);
    });
    return () => { unsubNodes(); unsubEdges(); };
  }, []);

  const graph = useMemo(() => buildGraphIndex(nodes ?? [], edges ?? []), [nodes, edges]);

  const run = (fill: BatchOp) => commitInChunks([fill]);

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
      b.delete(nodeRef(id));
      dropEdge(b, id, 'ALIAS_OF');
    });
  }

  async function renameNode(id: string, label: string) {
    const node = graph.nodes.get(id);
    if (!node || !merchantKey(label)) return;
    await run((b) => {
      b.update(nodeRef(id), { label: label.trim().slice(0, 200), key: merchantKey(label) });
    });
  }

  async function setCategory(nodeId: string, categoryId: string | null) {
    await run((b) => {
      if (categoryId) putEdge(b, nodeId, 'IN_CATEGORY', categoryId);
      else dropEdge(b, nodeId, 'IN_CATEGORY');
    });
  }

  async function setNotSpending(shopId: string, notSpending: boolean) {
    await run((b) => { b.update(nodeRef(shopId), { notSpending }); });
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
    const expenses = await expenseRefsOfShops([fromId]);
    const ops: BatchOp[] = [];
    for (const alias of graph.aliasesOf(fromId)) ops.push((b) => putEdge(b, alias.id, 'ALIAS_OF', intoId));
    const fromCategory = graph.ownCategory(fromId);
    if (fromCategory && !graph.ownCategory(intoId)) ops.push((b) => putEdge(b, intoId, 'IN_CATEGORY', fromCategory));
    if (!graph.chainOf(intoId) && graph.chainOf(fromId)) ops.push((b) => putEdge(b, intoId, 'BRANCH_OF', graph.chainOf(fromId)!.id));
    ops.push((b) => {
      dropEdge(b, fromId, 'IN_CATEGORY');
      dropEdge(b, fromId, 'BRANCH_OF');
      b.delete(nodeRef(fromId));
    });
    for (const e of expenses) ops.push((b) => b.update(e.ref, { shopId: intoId }));
    await commitInChunks(ops);
  }

  // Deletes a node with everything hanging off it. A shop takes its aliases
  // with it; a chain's shops stay, just without a chain.
  async function deleteNode(id: string) {
    const node = graph.nodes.get(id);
    if (!node) return;
    const ops: BatchOp[] = [];
    if (node.type === 'shop') {
      for (const alias of graph.aliasesOf(id)) {
        ops.push((b) => { b.delete(nodeRef(alias.id)); dropEdge(b, alias.id, 'ALIAS_OF'); });
      }
    }
    if (node.type === 'chain') {
      for (const shop of graph.shopsOf(id)) ops.push((b) => dropEdge(b, shop.id, 'BRANCH_OF'));
    }
    ops.push((b) => {
      for (const e of graph.edgesTouching(id)) if (e.from === id) b.delete(doc(col('kgEdges'), e.id));
      b.delete(nodeRef(id));
    });
    await commitInChunks(ops);
  }

  // Records that `text` (a receipt's shop name or a bank recipient) belongs in
  // `categoryId`: updates the shop it resolves to, or creates one. The shop id
  // is known at once; `saved` settles when the server confirms, which never
  // happens while offline (the write stays queued), so callers shouldn't block on it.
  function rememberMerchant(text: string, categoryId: string, source: KgSource): { shopId?: string; saved: Promise<void> } {
    if (!merchantKey(text)) return { saved: Promise.resolve() };
    const hit = graph.resolve(text);
    if (hit) {
      const saved = hit.categoryId === categoryId ? Promise.resolve() : setCategory(hit.shop.id, categoryId);
      return { shopId: hit.shop.id, saved };
    }
    const shopId = newNodeId();
    const saved = run((b) => {
      putNode(b, shopId, 'shop', text, source);
      putAlias(b, shopId, text, source);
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
    return shopIds.length ? (await expenseRefsOfShops(shopIds)).length : 0;
  }

  async function moveExpensesOfShops(shopIds: string[], categoryId: string) {
    const refs = await expenseRefsOfShops(shopIds);
    await commitInChunks(refs.map((d) => (b: WriteBatch) => b.update(d.ref, { categoryId })));
    return refs.length;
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
    const ops: BatchOp[] = [];
    let aliasCount = 0;

    for (const chain of file.chains) {
      const key = merchantKey(chain.label ?? '');
      if (!key) continue;
      let id = chainByKey.get(key);
      if (!id) {
        const newId = newNodeId();
        id = newId;
        chainByKey.set(key, newId);
        ops.push((b) => putNode(b, newId, 'chain', chain.label, 'seed'));
      }
      const catId = categoryIdOf(chain.category);
      const chainId = id;
      if (catId) ops.push((b) => putEdge(b, chainId, 'IN_CATEGORY', catId));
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
        ops.push((b) => putNode(b, newId, 'shop', shop.label, 'seed', notSpending ? { notSpending } : {}));
      } else if (shop.notSpending !== undefined) {
        const existing = id;
        ops.push((b) => b.update(nodeRef(existing), { notSpending }));
      }
      const shopId = id;
      const chainId = shop.chain ? chainByKey.get(merchantKey(shop.chain)) : undefined;
      if (chainId) ops.push((b) => putEdge(b, shopId, 'BRANCH_OF', chainId));
      const catId = categoryIdOf(shop.category);
      if (catId) ops.push((b) => putEdge(b, shopId, 'IN_CATEGORY', catId));
      for (const text of [shop.label, ...(shop.aliases ?? [])]) {
        if (!merchantKey(text ?? '')) continue;
        aliasCount++;
        ops.push((b) => { putAlias(b, shopId, text, 'seed'); });
      }
    }

    await commitInChunks(ops);
    return {
      chains: file.chains.length,
      shops: file.shops.length,
      aliases: aliasCount,
      unknownCategories: [...unknownCategories],
    };
  }

  return {
    graph,
    loading: nodes === undefined || edges === undefined,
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

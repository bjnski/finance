import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { onSnapshot, orderBy, query } from 'firebase/firestore';
import { activeHouseholdId, householdCol, householdDoc } from '@/db/householdRef';
import { useExpenses } from '@/db/expenseSync';
import { copyOldGraph, graphCopied, graphDoc, readGraphDoc } from '@/db/graphStore';
import type { Account, Budget, Category, HouseholdInfo, KgEdge, KgNode, MemberProfile, SavingsAccount } from '@/db/types';
import { nextMonth, recentMonths } from '@/utils/format';
import { Ctx, HISTORY_MONTHS } from './householdDataContext';
import { makeHouseholdData } from './makeHouseholdData';

// Everything the main screens read, loaded once with one live listener per
// collection and shared through context. Before this, each component opened
// its own listener (categories alone had about eight). Entries come from this
// device's copy (see expenseSync), so changing month reads nothing.

const col = householdCol;

function useSnapshotList<T>(subscribe: (set: (list: T[]) => void) => () => void, deps: unknown[]) {
  const [list, setList] = useState<T[] | undefined>(undefined);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => subscribe(setList), deps);
  return list;
}

// Households whose graph this device started copying over this session.
const graphCopiedHere = new Set<string>();

/** The merchant graph's nodes and edges, from its two documents; undefined until they arrive. */
function useGraph() {
  const [nodes, setNodes] = useState<KgNode[] | undefined>(undefined);
  const [edges, setEdges] = useState<KgEdge[] | undefined>(undefined);
  // What the server says about the copy from the old collections, once it has said.
  const [copied, setCopied] = useState<boolean | undefined>(undefined);

  useEffect(() => {
    const stopNodes = onSnapshot(graphDoc('nodes'), { includeMetadataChanges: true }, (snap) => {
      if (!snap.metadata.fromCache) setCopied(graphCopied(snap));
      // Before the copy, the documents hold at most what was learned since: wait for the rest.
      if (graphCopied(snap)) setNodes(readGraphDoc<KgNode>(snap, 'type'));
    }, (err) => {
      console.error('Couldn’t load the shops', err);
      setNodes([]);
    });
    const stopEdges = onSnapshot(graphDoc('edges'), (snap) => {
      if (snap.exists() || !snap.metadata.fromCache) setEdges(readGraphDoc<KgEdge>(snap, 'rel'));
    }, (err) => {
      console.error('Couldn’t load the shop links', err);
      setEdges([]);
    });
    return () => { stopNodes(); stopEdges(); };
  }, []);

  // The server says the graph hasn't been copied over from the old
  // collections: copy it, once. It's marked done even when empty.
  useEffect(() => {
    if (copied !== false) return;
    const id = activeHouseholdId();
    if (graphCopiedHere.has(id)) return;
    graphCopiedHere.add(id);
    copyOldGraph().catch((err) => {
      console.error('Couldn’t copy the shop graph over', err);
      graphCopiedHere.delete(id);
      setNodes((n) => n ?? []);
    });
  }, [copied]);

  return { nodes, edges };
}

export function HouseholdDataProvider({ month, children }: { month: string; children: ReactNode }) {
  const categories = useSnapshotList<Category>((set) =>
    onSnapshot(query(col('categories'), orderBy('name')), (snap) =>
      set(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Category)))), []);

  const accounts = useSnapshotList<Account>((set) =>
    onSnapshot(query(col('accounts'), orderBy('createdAt')), (snap) =>
      set(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Account)))), []);

  const savingsAccounts = useSnapshotList<SavingsAccount>((set) =>
    onSnapshot(query(col('savingsAccounts'), orderBy('createdAt')), (snap) =>
      set(snap.docs.map((d) => ({ id: d.id, ...d.data() } as SavingsAccount)))), []);

  const { nodes, edges } = useGraph();

  const profiles = useSnapshotList<MemberProfile>((set) =>
    onSnapshot(col('profiles'), (snap) => set(snap.docs.map((d) => ({ id: d.id, ...d.data() } as MemberProfile)))), []);
  const [info, setInfo] = useState<HouseholdInfo>({});
  useEffect(() => onSnapshot(householdDoc('settings', 'info'), (snap) =>
    setInfo((snap.data() as HouseholdInfo | undefined) ?? {})), []);

  const budgetList = useSnapshotList<Budget>((set) =>
    onSnapshot(col('budgets'), (snap) => set(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Budget)))), []);

  const { list: expenses, ready } = useExpenses();
  // The months the screens work over follow the selected month.
  const windowKey = useMemo(() => [...recentMonths(HISTORY_MONTHS, month), nextMonth(month)].join(','), [month]);

  const value = useMemo(() => makeHouseholdData({
    categories, accounts, savingsAccounts, nodes, edges, budgets: budgetList, profiles, householdName: info.name,
    months: windowKey.split(','), expenses, expensesLoading: !ready,
  }), [categories, accounts, savingsAccounts, nodes, edges, budgetList, profiles, info.name, windowKey, expenses, ready]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

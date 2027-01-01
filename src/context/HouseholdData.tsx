import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { householdCol, householdDoc } from '@/db/householdRef';
import type { Account, Budget, Category, Expense, HouseholdInfo, KgEdge, KgNode, MemberProfile, SavingsAccount } from '@/db/types';
import { nextMonth, recentMonths } from '@/utils/format';
import { Ctx, HISTORY_MONTHS } from './householdDataContext';
import { makeHouseholdData } from './makeHouseholdData';

// Everything the main screens read, loaded once with one live listener per
// collection and shared through context. Before this, each component opened
// its own listener (categories alone had about eight).

const col = householdCol;

function useSnapshotList<T>(subscribe: (set: (list: T[]) => void) => () => void, deps: unknown[]) {
  const [list, setList] = useState<T[] | undefined>(undefined);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => subscribe(setList), deps);
  return list;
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

  const nodes = useSnapshotList<KgNode>((set) =>
    onSnapshot(col('kgNodes'), (snap) => set(snap.docs.map((d) => ({ id: d.id, ...d.data() } as KgNode)))), []);
  const edges = useSnapshotList<KgEdge>((set) =>
    onSnapshot(col('kgEdges'), (snap) => set(snap.docs.map((d) => ({ id: d.id, ...d.data() } as KgEdge)))), []);

  const profiles = useSnapshotList<MemberProfile>((set) =>
    onSnapshot(col('profiles'), (snap) => set(snap.docs.map((d) => ({ id: d.id, ...d.data() } as MemberProfile)))), []);
  const [info, setInfo] = useState<HouseholdInfo>({});
  useEffect(() => onSnapshot(householdDoc('settings', 'info'), (snap) =>
    setInfo((snap.data() as HouseholdInfo | undefined) ?? {})), []);

  const budgetList = useSnapshotList<Budget>((set) =>
    onSnapshot(col('budgets'), (snap) => set(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Budget)))), []);

  // The window follows the selected month. Until the new window's snapshot
  // arrives the previous one stays, which is still right for every month it
  // covers (each expense carries its own month).
  const windowMonths = useMemo(() => [...recentMonths(HISTORY_MONTHS, month), nextMonth(month)], [month]);
  const windowKey = windowMonths.join(',');
  const [loaded, setLoaded] = useState<{ key: string; months: string[]; expenses: Expense[] } | null>(null);
  useEffect(() => {
    return onSnapshot(query(col('expenses'), where('month', 'in', windowMonths)), (snap) => {
      setLoaded({ key: windowKey, months: windowMonths, expenses: snap.docs.map((d) => ({ id: d.id, ...d.data() } as Expense)) });
    });
    // windowKey stands for windowMonths, whose identity changes with month only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [windowKey]);

  const value = useMemo(() => makeHouseholdData({
    categories, accounts, savingsAccounts, nodes, edges, budgets: budgetList, profiles, householdName: info.name,
    months: loaded?.months, expenses: loaded?.expenses, expensesLoading: loaded?.key !== windowKey,
  }), [categories, accounts, savingsAccounts, nodes, edges, budgetList, profiles, info.name, loaded, windowKey]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

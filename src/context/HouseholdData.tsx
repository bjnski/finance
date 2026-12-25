import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { collection, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { firestore } from '@/db/firebase';
import { HOUSEHOLD_ID } from '@/config/household';
import type { Budget, Category, Expense, KgEdge, KgNode } from '@/db/types';
import { buildGraphIndex } from '@/utils/graph';
import { groupBy } from '@/utils/aggregate';
import { splitSpending } from '@/utils/spending';
import { nextMonth, recentMonths, UNCATEGORISED } from '@/utils/format';
import { Ctx, HISTORY_MONTHS, type HouseholdData, type MonthExpenses } from './householdDataContext';

// Everything the main screens read, loaded once with one live listener per
// collection and shared through context. Before this, each component opened
// its own listener (categories alone had about eight).

const col = (name: string) => collection(firestore, 'households', HOUSEHOLD_ID, name);
const EMPTY: MonthExpenses = { all: [], spending: [], notSpending: [] };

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

  const nodes = useSnapshotList<KgNode>((set) =>
    onSnapshot(col('kgNodes'), (snap) => set(snap.docs.map((d) => ({ id: d.id, ...d.data() } as KgNode)))), []);
  const edges = useSnapshotList<KgEdge>((set) =>
    onSnapshot(col('kgEdges'), (snap) => set(snap.docs.map((d) => ({ id: d.id, ...d.data() } as KgEdge)))), []);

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

  const value = useMemo<HouseholdData>(() => {
    const cats = categories ?? [];
    const categoryById = new Map(cats.map((c) => [c.id!, c]));
    const graph = buildGraphIndex(nodes ?? [], edges ?? []);
    const budgets: Record<string, Budget> = {};
    for (const b of budgetList ?? []) budgets[b.id] = b;

    const expenses = loaded?.expenses ?? [];
    const byMonth = new Map<string, MonthExpenses>();
    for (const [m, all] of groupBy(expenses, (e) => e.month)) {
      byMonth.set(m, { all, ...splitSpending(all, graph) });
    }

    return {
      categories: cats,
      categoriesLoading: categories === undefined,
      categoryById,
      categoryName: (id) => categoryById.get(id)?.name ?? UNCATEGORISED,
      graph,
      graphLoading: nodes === undefined || edges === undefined,
      budgets,
      months: loaded?.months ?? [],
      expensesLoading: loaded?.key !== windowKey,
      expenses,
      forMonth: (m) => byMonth.get(m) ?? EMPTY,
    };
  }, [categories, nodes, edges, budgetList, loaded, windowKey]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

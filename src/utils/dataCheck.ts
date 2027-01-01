import type { Category, Expense } from '@/db/types';
import type { GraphIndex } from './graph';
import { merchantKey } from './merchant';
import { textScore } from './reconcile';
import { isSpending } from './spending';
import { median } from './aggregate';
import { UNCATEGORISED } from './format';
import { entryTime, learnCategories } from './categoryGuess';
import { t } from '@/i18n/t';

// Checks over the household's entries that point at something worth fixing:
// memos no shop knows, likely double entries, amounts that look like typos,
// money moving between the two of you counted as spending, entries filed
// unlike the rest at the same shop, and limits far from what's usually spent.

export interface Coverage {
  entries: number;
  amount: number;
  linked: number; // has a shop
  recognised: number; // no shop yet, but its memo names one: "Match past entries" links it
  unknown: number; // no shop knows the memo
  unknownAmount: number;
}

export interface MemoGroup { key: string; memo: string; count: number; amount: number }
export interface DuplicatePair { keep: Expense; extra: Expense; sameDay: boolean }
export interface Outlier { expense: Expense; typical: number; basis: string }
export interface Misfiled { expense: Expense; shop: string; usualId: string; usual: string; usualCount: number; count: number }
export interface LimitGap { categoryId: string; limit: number; average: number; months: number }

export interface DataCheck {
  coverage: Coverage;
  unknownMemos: MemoGroup[];
  duplicates: DuplicatePair[];
  outliers: Outlier[];
  transfers: Expense[];
  misfiled: Misfiled[];
  limits: LimitGap[];
  missing: { noMemo: Expense[]; noCategory: Expense[] };
}

const shopOf = (e: Expense, graph: GraphIndex) =>
  (e.shopId ? graph.nodes.get(e.shopId) : undefined) ?? graph.resolve(e.description)?.shop;

// Words that mean money moved or was withdrawn rather than spent.
const TRANSFER = /\b(prefrl\w*|transfer\w*|kesh|cash|isplata|bankomat|atm)\b|пренос|кеш|банкомат/i;

export function coverage(expenses: Expense[], graph: GraphIndex): Coverage {
  const c: Coverage = { entries: expenses.length, amount: 0, linked: 0, recognised: 0, unknown: 0, unknownAmount: 0 };
  for (const e of expenses) {
    c.amount += e.amount;
    if (e.shopId && graph.nodes.has(e.shopId)) c.linked++;
    else if (graph.resolve(e.description)) c.recognised++;
    else { c.unknown++; c.unknownAmount += e.amount; }
  }
  return c;
}

// Memos no shop recognises that keep coming back: the ones worth teaching.
export function unknownMemos(expenses: Expense[], graph: GraphIndex, minCount = 2): MemoGroup[] {
  const groups = new Map<string, Expense[]>();
  for (const e of expenses) {
    if (e.shopId || graph.resolve(e.description)) continue;
    const key = merchantKey(e.description);
    if (!key) continue;
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  return [...groups.entries()]
    .filter(([, list]) => list.length >= minCount)
    .map(([key, list]) => ({ key, memo: list[0].description.trim(), count: list.length, amount: list.reduce((s, e) => s + e.amount, 0) }))
    .sort((a, b) => b.amount - a.amount);
}

// The same purchase entered twice: same amount and either the same day and
// memo, or within two days with memos that point at the same shop.
export function duplicates(expenses: Expense[], graph: GraphIndex): DuplicatePair[] {
  const byAmount = new Map<number, Expense[]>();
  for (const e of expenses) byAmount.set(e.amount, [...(byAmount.get(e.amount) ?? []), e]);
  const pairs: DuplicatePair[] = [];
  for (const list of byAmount.values()) {
    if (list.length < 2) continue;
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        const [a, b] = [sorted[i], sorted[j]];
        const days = (Date.parse(b.date) - Date.parse(a.date)) / 864e5;
        if (days > 2) break;
        const sameMemo = merchantKey(a.description) === merchantKey(b.description) && !!merchantKey(a.description);
        if (days === 0 && sameMemo) pairs.push({ keep: a, extra: b, sameDay: true });
        else if (!sameMemo && textScore({ text: a.description }, b, graph).score >= 0.9) pairs.push({ keep: a, extra: b, sameDay: days === 0 });
      }
    }
  }
  return pairs;
}

// Amounts far above what's usual at the same shop: often a typo with an
// extra zero. Only shops: a category mixes coffee with hotels.
export function outliers(expenses: Expense[], graph: GraphIndex): Outlier[] {
  const groups = new Map<string, { basis: string; amounts: number[] }>();
  for (const e of expenses) {
    const shop = shopOf(e, graph);
    if (!shop) continue;
    const g = groups.get(shop.id) ?? { basis: shop.label, amounts: [] };
    g.amounts.push(e.amount);
    groups.set(shop.id, g);
  }
  const out: Outlier[] = [];
  for (const e of expenses) {
    const shop = shopOf(e, graph);
    const g = shop && groups.get(shop.id);
    if (!g || g.amounts.length < 5) continue;
    const typical = median(g.amounts);
    if (e.amount >= 8 * typical && e.amount >= 3000) out.push({ expense: e, typical, basis: g.basis });
  }
  return out.sort((a, b) => b.expense.amount - a.expense.amount);
}

// Transfers between you and cash withdrawals still counted as spending.
export function transfers(expenses: Expense[], graph: GraphIndex, savings?: ReadonlySet<string>): Expense[] {
  return expenses.filter((e) => TRANSFER.test(e.description) && isSpending(e, graph, savings));
}

// Entries filed in a category the shop is almost never filed under: at a
// shop with 4+ entries, a category used for at most 1 in 5 of them. An entry
// whose context fits its category better than the usual one (who added it,
// the amount, the time) is taken as meant, e.g. a work lunch at a restaurant.
export function misfiled(expenses: Expense[], graph: GraphIndex, categoryName: (id: string) => string): Misfiled[] {
  let learner: ReturnType<typeof learnCategories> | undefined;
  const meant = (e: Expense, usualId: string) => {
    learner ??= learnCategories(expenses, graph);
    return learner.contextFit(e.categoryId, usualId, { who: e.createdBy, amount: e.amount, paidAt: entryTime(e) }) >= 1;
  };
  const byShop = new Map<string, { label: string; list: Expense[] }>();
  for (const e of expenses) {
    const shop = shopOf(e, graph);
    if (!shop || shop.notSpending) continue;
    const g = byShop.get(shop.id) ?? { label: shop.label, list: [] };
    g.list.push(e);
    byShop.set(shop.id, g);
  }
  const out: Misfiled[] = [];
  for (const { label, list } of byShop.values()) {
    if (list.length < 4) continue;
    const counts = new Map<string, number>();
    for (const e of list) counts.set(e.categoryId, (counts.get(e.categoryId) ?? 0) + 1);
    const [usualId, usualCount] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    if (usualCount / list.length < 0.6) continue; // no clear habit to compare with
    for (const e of list) {
      const n = counts.get(e.categoryId)!;
      if (e.categoryId !== usualId && n / list.length <= 0.2 && !meant(e, usualId)) {
        out.push({ expense: e, shop: label, usualId, usual: categoryName(usualId), usualCount, count: list.length });
      }
    }
  }
  return out.sort((a, b) => b.expense.date.localeCompare(a.expense.date));
}

// Limits far from what the category usually costs in complete months: more
// than 10% under the usual (always broken) or under 60% of it (never reached).
export function limitGaps(spending: Expense[], categories: Category[], completeMonths: string[], limitOf: (c: Category) => number | undefined): LimitGap[] {
  if (completeMonths.length < 2) return [];
  const months = new Set(completeMonths);
  const out: LimitGap[] = [];
  for (const c of categories) {
    const limit = limitOf(c);
    if (!c.id || !limit) continue;
    const total = spending.filter((e) => e.categoryId === c.id && months.has(e.month)).reduce((s, e) => s + e.amount, 0);
    const average = total / completeMonths.length;
    if (average > limit * 1.1 || average < limit * 0.6) {
      out.push({ categoryId: c.id, limit, average: Math.round(average), months: completeMonths.length });
    }
  }
  return out.sort((a, b) => Math.abs(b.average - b.limit) - Math.abs(a.average - a.limit));
}

export function checkData(expenses: Expense[], graph: GraphIndex, categories: Category[], completeMonths: string[], limitOf: (c: Category) => number | undefined): DataCheck {
  const known = new Set(categories.map((c) => c.id));
  const name = (id: string) => categories.find((c) => c.id === id)?.name ?? t(UNCATEGORISED);
  const savings = new Set(categories.filter((c) => c.kind === 'savings').map((c) => c.id!));
  const spending = expenses.filter((e) => isSpending(e, graph, savings));
  return {
    coverage: coverage(expenses, graph),
    unknownMemos: unknownMemos(expenses, graph),
    duplicates: duplicates(expenses, graph),
    outliers: outliers(spending, graph),
    transfers: transfers(expenses, graph, savings),
    misfiled: misfiled(expenses, graph, name),
    limits: limitGaps(spending, categories, completeMonths, limitOf),
    missing: {
      noMemo: expenses.filter((e) => !e.description?.trim()),
      noCategory: expenses.filter((e) => !known.has(e.categoryId)),
    },
  };
}

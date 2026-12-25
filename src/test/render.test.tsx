// Smoke test: renders the Overview and Analysis screens to HTML with a
// synthetic household (no Firebase), so a runtime error in any section fails CI.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { Ctx } from '@/context/householdDataContext';
import { makeHouseholdData } from '@/context/makeHouseholdData';
import { Dashboard } from '@/components/Dashboard';
import { Analysis } from '@/components/Analysis';
import type { Budget, Category, Expense } from '@/db/types';
import { expense, testGraph } from './fixtures';

vi.mock('@/db/firebase', () => ({ auth: { currentUser: null }, firestore: {} }));

const graph = testGraph();
const categories: Category[] = [
  { id: 'groceries', name: 'Groceries', isDefault: true, monthlyLimit: 15000 },
  { id: 'bills', name: 'Internet/Phone', isDefault: true },
  { id: 'transport', name: 'Transport', isDefault: true, monthlyLimit: 4000 },
];
const months = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
const expenses: Expense[] = months.flatMap((m, i) => [
  expense({ amount: 1499, date: `${m}-05`, description: 'A1 Internet', categoryId: 'bills', createdByName: 'A' }),
  expense({ amount: 3000 + i * 200, date: `${m}-08`, shopId: 'vero1', createdByName: 'B' }),
  expense({ amount: 1200, date: `${m}-10`, description: 'Tinex', categoryId: 'groceries' }),
  expense({ amount: 2500, date: `${m}-11`, description: 'Makpetrol', categoryId: 'transport', createdByName: 'A' }),
  expense({ amount: 10000, date: `${m}-01`, description: 'Trading 212', categoryId: 'bills' }),
]);
const budgets: Budget[] = months.map((m) => ({ id: m, income: 60000, savingsGoal: 15000 }));

const value = makeHouseholdData({
  categories,
  nodes: [...graph.nodes.values()],
  edges: [...graph.nodes.keys()].flatMap((id) => graph.edgesTouching(id)).filter((e, i, all) => all.findIndex((x) => x.id === e.id) === i),
  budgets,
  months,
  expenses,
  expensesLoading: false,
});

beforeAll(() => { vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 12, 10, 0)); });
afterAll(() => { vi.useRealTimers(); });

const render = (node: React.ReactNode) => renderToString(<Ctx.Provider value={value}>{node}</Ctx.Provider>);
const text = (html: string) => html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');

describe('screens render', () => {
  it('Overview leaves investments out of spending and shows the daily allowance', () => {
    const t = text(render(
      <Dashboard month="2026-12" budget={budgets[6]} onSaveBudget={async () => {}} onSelectCategory={() => {}} onManageCategories={() => {}} onShowTransactions={() => {}} onAddExtra={async () => {}} onRemoveExtra={async () => {}} />,
    ));
    // 1.499 + 4.200 + 1.200 + 2.500 = 9.399 spent; the 10.000 broker payment is shown, not counted.
    expect(t).toContain('Spent this month 9.399 ден');
    expect(t).toContain('Invested, not counted 10.000 ден');
    expect(t).toContain('You can spend today 1.780 ден'); // (45.000 − 9.399) / 20
    expect(t).toContain('35.601 ден left for the last 20 days');
    expect(t).toContain('Ahead of pace for the month'); // transport 2.500 of 4.000 on day 12
    expect(t).toContain('Latest');
  });

  it('counts extra income in what there is to spend', () => {
    const withBonus = { ...budgets[6], extras: [{ id: 'x', amount: 20000, note: 'Bonus', addedBy: 'A Tester' }] };
    const t = text(render(
      <Dashboard month="2026-12" budget={withBonus} onSaveBudget={async () => {}} onSelectCategory={() => {}} onManageCategories={() => {}} onShowTransactions={() => {}} onAddExtra={async () => {}} onRemoveExtra={async () => {}} />,
    ));
    expect(t).toContain('Bonus Extra this month, added by A + 20.000 ден');
    expect(t).toContain('To spend 65.000 ден'); // 45.000 + 20.000
    expect(t).toContain('You can spend today 2.780 ден'); // (65.000 − 9.399) / 20
  });

  it('Analysis renders every section', () => {
    const t = text(render(<Analysis month="2026-12" budget={budgets[6]} />));
    expect(t).toContain('Days 1–12 of each');
    expect(t).toContain('higher than at this point in November');
    expect(t).toContain('Categories vs usual');
    expect(t).toContain('Top shops');
    expect(t).toContain('Vero');
    expect(t).toContain('Recurring payments');
    expect(t).toContain('A1 Internet');
    expect(t).not.toContain('Trading 212'); // investments aren't spending or recurring bills
    expect(t).toContain('Who spent what');
  });

  it('Analysis renders a past month', () => {
    const t = text(render(<Analysis month="2026-10" budget={budgets[4]} />));
    expect(t).toContain('Whole months');
    expect(t).toContain('Against 4 months'); // June–September; nothing earlier
    expect(t).not.toMatch(/to come/i); // only said while a month is in progress
    expect(t).toContain('spent out of 45.000 ден to spend in October');
  });
});

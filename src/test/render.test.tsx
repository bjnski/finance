// Smoke test: renders the Overview and Analysis screens to HTML with a
// synthetic household (no Firebase), so a runtime error in any section fails CI.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { Ctx } from '@/context/householdDataContext';
import { makeHouseholdData } from '@/context/makeHouseholdData';
import { Dashboard } from '@/components/Dashboard';
import { Analysis } from '@/components/Analysis';
import { BudgetsView, type BudgetActions } from '@/components/budgets/BudgetsView';
import { TransactionsView } from '@/components/transactions/TransactionsView';
import { ScheduledView } from '@/components/scheduled/ScheduledView';
import { AccountsView } from '@/components/accounts/AccountsView';
import { CashFlowView } from '@/components/cashflow/CashFlowView';
import { ShopView } from '@/components/shop/ShopView';
import { TopShopsView } from '@/components/shop/TopShopsView';
import { ActivityDetails } from '@/components/entries/MoneyDetails';
import type { Budget, Category, Expense } from '@/db/types';
import { expense, testGraph } from './fixtures';
import { findRecurring } from '@/utils/analysis';
import { unblurredAmounts } from './hiddenAmounts';
import { setLanguage } from '@/i18n/t';

vi.mock('@/db/firebase', () => ({ auth: { currentUser: null }, firestore: {} }));

const graph = testGraph();
const categories: Category[] = [
  { id: 'groceries', name: 'Groceries', isDefault: true, monthlyLimit: 15000 },
  { id: 'bills', name: 'Internet/Phone', isDefault: true },
  { id: 'transport', name: 'Transport', isDefault: true, monthlyLimit: 4000 },
  { id: 'fun', name: 'Entertainment', isDefault: true, limitPercent: 10 },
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

const nodes = [...graph.nodes.values()];
const edges = [...graph.nodes.keys()].flatMap((id) => graph.edgesTouching(id)).filter((e, i, all) => all.findIndex((x) => x.id === e.id) === i);
const value = makeHouseholdData({
  categories,
  nodes,
  edges,
  budgets,
  months,
  expenses,
  expensesLoading: false,
});

beforeAll(() => { vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 12, 10, 0)); });
afterAll(() => { vi.useRealTimers(); });

const render = (node: React.ReactNode) => renderToString(<Ctx.Provider value={value}>{node}</Ctx.Provider>);
const text = (html: string) => html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');

const noop = () => {};
const save = async () => {};
const actions: BudgetActions = {
  createBudget: save, saveSavingsGoal: save, saveIncome: save, saveAccountPay: save, addExtra: save, removeExtra: save, addTransfer: save, removeTransfer: save,
};
const overview = (budget: Budget) => (
  <Dashboard month="2026-12" budget={budget} onSelectCategory={noop} onNavigate={noop} onShowInvested={noop} />
);
const budgetsView = (budget: Budget) => (
  <BudgetsView month="2026-12" budget={budget} actions={actions} onSelectCategory={noop} onAddEntry={noop} />
);

describe('screens render', () => {
  it('Overview shows the daily allowance, cash flow, categories and latest entries', () => {
    const t = text(render(overview(budgets[6])));
    expect(t).toContain('You can spend today More 1.780 ден'); // (45.000 − 9.399) / 20
    expect(t).toContain('35.601 ден left for the last 20 days');
    expect(t).toContain('Cash flow');
    expect(t).toContain('9.399 ден spent'); // the 10.000 broker payment is left out
    expect(t).toContain('Plus 10.000 ден invested');
    expect(t).toContain('Expenses');
    expect(t).toContain('Latest');
    // The Spendee-style cards: money left, income against last month.
    expect(t).toContain('Money left This month More 50.601 ден');
    expect(t).toContain('Income This month More 60.000 ден no change on November');
  });

  it('draws the Overview in Macedonian, with the categories the app gave translated', () => {
    setLanguage('mk');
    try {
      const mk = makeHouseholdData({ categories, nodes, edges, budgets, months, expenses, expensesLoading: false });
      const t = text(renderToString(<Ctx.Provider value={mk}>{overview(budgets[6])}</Ctx.Provider>));
      expect(t).toContain('Денес можеш да потрошиш');
      expect(t).toContain('Намирници');
      expect(t).toContain('Декември');
      expect(t).not.toContain('Groceries');
    } finally {
      setLanguage('en');
    }
  });

  it('Budgets leaves investments out of spending and tracks limits', () => {
    const t = text(render(budgetsView(budgets[6])));
    // 1.499 + 4.200 + 1.200 + 2.500 = 9.399 spent; the 10.000 broker payment is shown, not counted.
    expect(t).toContain('Spent this month 9.399 ден');
    expect(t).toContain('Invested, not counted 10.000 ден');
    expect(t).toContain('Remaining 35.601');
    expect(t).toContain('Ahead of pace for the month'); // transport 2.500 of 4.000 on day 12
    // Limits: 15.000 + 4.000 + 10% of 45.000 = 23.500 assigned of 45.000.
    expect(t).toContain('Left to assign 21.500 ден');
    expect(t).toContain('10% 4.500');
  });

  it('counts extra income in what there is to spend, and percent limits follow it', () => {
    const withBonus = { ...budgets[6], extras: [{ id: 'x', amount: 20000, note: 'Bonus', addedBy: 'A Tester' }] };
    const t = text(render(budgetsView(withBonus)));
    expect(t).toContain('Bonus Extra this month, added by A +20.000 ден');
    expect(t).toContain('To spend 65.000 ден'); // 45.000 + 20.000
    expect(t).toContain('10% 6.500'); // 10% of 65.000
    expect(text(render(overview(withBonus)))).toContain('You can spend today More 2.780 ден'); // (65.000 − 9.399) / 20
  });

  it('opens a chain’s page: its branches, what was bought and every visit', () => {
    const t = text(render(<ShopView shopKey="veroChain" month="2026-12" onNavigate={noop} />));
    expect(t).toMatch(/Vero 2 branches · Groceries 4\.200 ден/);
    expect(t).toContain('more than this point last month (4.000 ден)');
    expect(t).toContain('1 visit, 45% of the month’s spending');
    expect(t).toMatch(/Visits .*Tue 8 Dec/);
    expect(t).toContain('All visits on record 7, 25.200 ден');
    expect(t).toMatch(/On what Groceries 4\.200 ден 1 · 100%/);
    expect(text(render(<ShopView shopKey="gone" month="2026-12" onNavigate={noop} />))).toContain('no longer in Shops & rules');
  });

  it('lists every shop for the month, each with its visits and share', () => {
    const t = text(render(<TopShopsView month="2026-12" onOpenShop={noop} onNavigate={noop} />));
    expect(t).toContain('December 2026 7.900 ден at 3 shops, 84% of all spending');
    expect(t).toContain('1.499 ден in 1 entry isn’t linked to a shop yet.');
    expect(t).toMatch(/Vero 1 visit, 4\.200 ден a visit, 45% ▲ 200 ден 4\.200 ден Makpetrol .* Tinex/);
  });

  it('Analysis renders every section', () => {
    const t = text(render(<Analysis month="2026-12" budget={budgets[6]} onOpenShop={noop} onOpenShops={noop} />));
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

  it('shows a recurring payment skipped for the month, and leaves it out of what’s still to come', () => {
    const [bill] = findRecurring(expenses, graph, '2026-12');
    const before = text(render(<Analysis month="2026-12" budget={budgets[6]} onOpenShop={noop} onOpenShops={noop} />));
    const after = text(render(<Analysis month="2026-12" budget={{ ...budgets[6], skippedRecurring: [bill.key] }} onOpenShop={noop} onOpenShops={noop} />));
    expect(before).toMatch(new RegExp(`${bill.label} .*(Paid ✓|To come|Not paid)`));
    expect(after).toMatch(new RegExp(`${bill.label} .*Skipped`));
  });

  it('Analysis renders a past month', () => {
    const t = text(render(<Analysis month="2026-10" budget={budgets[4]} onOpenShop={noop} onOpenShops={noop} />));
    expect(t).toContain('Whole months');
    expect(t).toContain('Against 4 months'); // June–September; nothing earlier
    expect(t).not.toMatch(/to come/i); // only said while a month is in progress
    expect(t).toContain('spent out of 45.000 ден to spend in October');
  });
});

describe('accounts and savings', () => {
  const withAccounts = makeHouseholdData({
    categories: [...categories, { id: 'save', name: 'Savings', isDefault: false, kind: 'savings' }],
    accounts: [{ id: 'me', name: 'Marko', pay: 32000, ownerUid: 'u1' }, { id: 'you', name: 'Ana', pay: 28000 }],
    nodes, edges,
    budgets, months,
    expenses: [...expenses, expense({ amount: 5000, date: '2026-12-02', description: 'Holiday fund', categoryId: 'save' })],
    expensesLoading: false,
  });
  const budget: Budget = {
    id: '2026-12', income: 60000, incomes: { me: 32000, you: 28000 }, savingsGoal: 15000,
    extras: [{ id: 'b', amount: 10000, note: 'Bonus', accountId: 'me' }],
  };
  const renderWith = (node: React.ReactNode) => text(renderToString(<Ctx.Provider value={withAccounts}>{node}</Ctx.Provider>));

  it('shows each account’s income, bonuses in the account they came into, and money put aside apart from spending', () => {
    const t = renderWith(<BudgetsView month="2026-12" budget={budget} actions={actions} onSelectCategory={noop} onAddEntry={noop} />);
    expect(t).toContain('Marko');
    expect(t).toContain('Pay 32.000 ден, plus 1 extra 42.000 ден');
    expect(t).toContain('Ana');
    expect(t).toContain('To spend 55.000 ден'); // 32.000 + 28.000 + 10.000 − 15.000
    expect(t).toContain('Put aside 5.000 ден');
    expect(t).toContain('Spent this month 9.399 ден'); // the 5.000 saved isn't spending
  });

  it('shows what each account took in, paid out and has left', () => {
    const t = renderWith(<AccountsView month="2026-12" budget={budget} actions={actions} />);
    expect(t).toMatch(/Household , left of December’s money 55\.601/); // the Household account is shown first
    expect(t).toMatch(/Household .*Every account together, 5 entries \+70\.000 −9\.399 −5\.000 55\.601/);
    expect(t).toMatch(/Marko .*\+42\.000 −0 — 42\.000/); // 32.000 pay and the 10.000 bonus
    expect(t).toMatch(/Ana .*\+28\.000 −0 — 28\.000/);
    // Entries not paid from an account: 9.399 spent and the 5.000 holiday fund.
    expect(t).toMatch(/Shared .*\+0 −9\.399 −5\.000 −14\.399/);
  });

  it('renders the Transactions and Scheduled screens', () => {
    const tx = renderWith(<TransactionsView month="2026-12" budget={budget} onAddEntry={noop} onNavigate={noop} />);
    expect(tx).toContain('Cash flow');
    expect(tx).toContain('Holiday fund');
    expect(tx).toContain('put into savings');
    // Its list arrives from a live listener, which a server render never starts: this checks it renders at all.
    expect(() => renderWith(<ScheduledView month="2026-12" onAddIncome={save} />)).not.toThrow();
  });

  it('lists pay, bonuses and transfers on Transactions, and opens each to edit', () => {
    const moved: Budget = { ...budget, transfers: [{ id: 't', amount: 3000, date: '2026-12-05', fromAccountId: 'me', toAccountId: 'you', note: 'Rent share' }] };
    const tx = renderWith(<TransactionsView month="2026-12" budget={moved} onAddEntry={noop} onNavigate={noop} />);
    expect(tx).toMatch(/Monthly pay, into Marko.*\+32\.000 ден/);
    expect(tx).toMatch(/into Marko.*Bonus.*\+10\.000 ден/);
    expect(tx).toMatch(/Transfer .*Marko → Ana.*Rent share 3\.000 ден/);

    const [pay, bonus, transfer] = [
      { kind: 'pay', key: 'p-me', date: '2026-12-01', month: '2026-12', amount: 32000, accountId: 'me' },
      { kind: 'income', key: 'i-b', date: '2026-12-01', month: '2026-12', extra: budget.extras![0] },
      { kind: 'transfer', key: 't-t', date: '2026-12-05', month: '2026-12', transfer: moved.transfers![0] },
    ] as const;
    const payT = renderWith(<ActivityDetails item={pay} onClose={noop} />);
    expect(payT).toMatch(/Monthly pay, December 2026/);
    expect(payT).toMatch(/Paid into Marko/);
    const bonusT = renderWith(<ActivityDetails item={bonus} onClose={noop} />);
    expect(bonusT).toMatch(/Paid into/);
    expect(bonusT).toContain('Bonus');
    const transferT = renderWith(<ActivityDetails item={transfer} onClose={noop} />);
    expect(transferT).toMatch(/From .*To .*Date/);
    expect(transferT).toContain('Rent share');
  });

  it('moves money between accounts without changing the household’s total', () => {
    const moved: Budget = { ...budget, transfers: [{ id: 't', amount: 3000, date: '2026-12-05', fromAccountId: 'me', toAccountId: 'you', note: 'Rent share' }] };
    const t = renderWith(<AccountsView month="2026-12" budget={moved} actions={actions} />);
    expect(t).toMatch(/Household , left of December’s money 55\.601/);
    expect(t).toMatch(/Marko .*3\.000 moved out.* 39\.000/);
    expect(t).toMatch(/Ana .*3\.000 moved in.* 31\.000/);
    expect(t).toMatch(/Transfers .*Marko → Ana .*Rent share 3\.000/);
    expect(unblurredAmounts(renderToString(<Ctx.Provider value={withAccounts}><AccountsView month="2026-12" budget={moved} actions={actions} /></Ctx.Provider>))).toEqual([]);
  });

  it('shows the month’s cash flow by category, with income in its own categories', () => {
    const withGift: Budget = { ...budget, extras: [...budget.extras!, { id: 'g', amount: 3000, note: 'Birthday', categoryId: 'gifts', date: '2026-12-20' }] };
    const html = renderToString(<Ctx.Provider value={withAccounts}><CashFlowView month="2026-12" budget={withGift} onSelectCategory={noop} onNavigate={noop} onShowIncome={noop} /></Ctx.Provider>);
    const t = text(html);
    expect(t).toMatch(/Inflow 4 transactions .* 73\.000/); // two pays, the bonus and the gift
    expect(t).toMatch(/Salary .* 60\.000/);
    expect(t).toMatch(/Gifts .* 3\.000/);
    expect(t).toMatch(/Outflow \d+ transactions/);
    expect(unblurredAmounts(html)).toEqual([]);
  });

  it('blurs every amount with accounts set up too', () => {
    for (const node of [
      <Dashboard month="2026-12" budget={budget} onSelectCategory={noop} onNavigate={noop} onShowInvested={noop} />,
      <BudgetsView month="2026-12" budget={budget} actions={actions} onSelectCategory={noop} onAddEntry={noop} />,
      <AccountsView month="2026-12" budget={budget} actions={actions} />,
    ]) expect(unblurredAmounts(renderToString(<Ctx.Provider value={withAccounts}>{node}</Ctx.Provider>))).toEqual([]);
  });
});

describe('hide amounts', () => {
  // Every amount on screen must sit in a `fig` or `money` element, or the eye
  // toggle leaves it readable.
  const screens: [string, React.ReactNode][] = [
    ['Overview', overview(budgets[6])],
    ['Budgets', budgetsView(budgets[6])],
    ['Analysis', <Analysis month="2026-12" budget={budgets[6]} onOpenShop={noop} onOpenShops={noop} />],
    ['Accounts', <AccountsView month="2026-12" budget={budgets[6]} actions={actions} />],
    ['Transactions', <TransactionsView month="2026-12" budget={budgets[6]} onAddEntry={noop} onNavigate={noop} />],
  ];
  it.each(screens)('%s blurs every amount', (_, node) => {
    expect(unblurredAmounts(render(node))).toEqual([]);
  });
  it('catches an amount left outside', () => {
    expect(unblurredAmounts('<p>Pay <span class="fig">1.000</span>, extras 2.000</p>')).toEqual([', extras 2.000']);
  });
});

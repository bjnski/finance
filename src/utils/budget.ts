import type { Account, Budget, Category, ExtraIncome } from '@/db/types';

export type IncomeParts = Pick<Budget, 'income' | 'incomes' | 'extras'>;

// A month's money in: each account's pay (or, from before accounts, one
// income) plus any extras (bonuses, gifts). Extras raise what there is to
// spend; the savings goal stays as set.
const sum = (values: Iterable<number>) => { let t = 0; for (const v of values) t += v; return t; };
export const regularIncome = (b: Pick<Budget, 'income' | 'incomes'>) => (b.incomes ? sum(Object.values(b.incomes)) : b.income);
export const extrasTotal = (b: Pick<Budget, 'extras'>) => sum((b.extras ?? []).map((x) => x.amount));
export const totalIncome = (b: IncomeParts) => regularIncome(b) + extrasTotal(b);
export const spendableOf = (b: IncomeParts & Pick<Budget, 'savingsGoal'>) => totalIncome(b) - b.savingsGoal;

export interface AccountIncome {
  account: Account;
  pay: number; // this month's pay
  extras: ExtraIncome[];
  total: number;
}

/**
 * The month's income account by account. A month set up before its accounts
 * existed has no pay for them yet: their pay counts as 0 there, and the old
 * single income stays the month's regular income. Extras without an account
 * (or with one since removed) are the household's.
 */
export function incomeByAccount(b: IncomeParts, accounts: readonly Account[]): { accounts: AccountIncome[]; household: ExtraIncome[] } {
  const ids = new Set(accounts.map((a) => a.id));
  const rows = accounts.map((account) => {
    const pay = b.incomes?.[account.id!] ?? 0;
    const extras = (b.extras ?? []).filter((x) => x.accountId === account.id);
    return { account, pay, extras, total: pay + sum(extras.map((x) => x.amount)) };
  });
  return { accounts: rows, household: (b.extras ?? []).filter((x) => !x.accountId || !ids.has(x.accountId)) };
}

/** Pay for a new month: each account's regular pay. */
export const startingIncomes = (accounts: readonly Account[]) =>
  Object.fromEntries(accounts.map((a) => [a.id!, a.pay]));

// A category's monthly limit, as the person set it.
export type LimitSetting =
  | { kind: 'amount'; amount: number }
  | { kind: 'percent'; percent: number };

export function limitSetting(c: Pick<Category, 'monthlyLimit' | 'limitPercent'>): LimitSetting | null {
  if (c.limitPercent && c.limitPercent > 0) return { kind: 'percent', percent: c.limitPercent };
  if (c.monthlyLimit && c.monthlyLimit > 0) return { kind: 'amount', amount: c.monthlyLimit };
  return null;
}

/** A category's limit in denars for a month with `spendable` to spend; undefined without one. */
export function categoryLimit(c: Pick<Category, 'monthlyLimit' | 'limitPercent'>, spendable: number | undefined): number | undefined {
  const setting = limitSetting(c);
  if (!setting) return undefined;
  if (setting.kind === 'amount') return setting.amount;
  return spendable !== undefined && spendable > 0 ? Math.round((spendable * setting.percent) / 100) : undefined;
}

/** What's left of `spendable` once every category limit is set aside; negative if over-assigned. */
export function leftToAssign(categories: Category[], spendable: number): number {
  return spendable - categories.reduce((sum, c) => sum + (categoryLimit(c, spendable) ?? 0), 0);
}

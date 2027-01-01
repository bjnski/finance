import { BASE_CURRENCY } from '@/config/currencies';
import type { Expense, SavingsAccount } from '@/db/types';

export interface SavingsBalance {
  account: SavingsAccount;
  /** In the account's own currency. */
  balance: number;
  /** The balance in denars, at today's rate. */
  inDenars: number;
  /** Put in since the starting balance, in the account's currency. */
  added: number;
  /** How many savings entries went in since then. */
  deposits: number;
}

type Deposit = Pick<Expense, 'amount' | 'original' | 'date' | 'savingsAccountId'>;

/**
 * An entry's amount in `currency`: what was typed when it was paid in that
 * currency, otherwise its denars at today's rate (`rates`: denars per unit).
 */
export function amountIn(e: Pick<Expense, 'amount' | 'original'>, currency: string, rates: Readonly<Record<string, number>>): number {
  if (e.original?.currency === currency) return e.original.amount;
  if (currency === BASE_CURRENCY) return e.amount;
  const rate = rates[currency];
  return rate > 0 ? e.amount / rate : 0;
}

/** Rounds to cents, or whole denars. */
const round = (n: number, currency: string) => (currency === BASE_CURRENCY ? Math.round(n) : Math.round(n * 100) / 100);

/** Each savings account's balance: its starting balance plus what was put in from its start day on. */
export function savingsBalances(accounts: readonly SavingsAccount[], entries: readonly Deposit[], rates: Readonly<Record<string, number>>): SavingsBalance[] {
  return accounts.map((account) => {
    const mine = entries.filter((e) => e.savingsAccountId === account.id && e.date >= account.since);
    const added = round(mine.reduce((s, e) => s + amountIn(e, account.currency, rates), 0), account.currency);
    const balance = round(account.startBalance + added, account.currency);
    const rate = account.currency === BASE_CURRENCY ? 1 : rates[account.currency] ?? 0;
    return { account, balance, inDenars: Math.round(balance * rate), added, deposits: mine.length };
  });
}

/** The starting balance that makes an account's balance `target`, given what was put in since. */
export const startFor = (target: number, added: number, currency: string) => round(target - added, currency);

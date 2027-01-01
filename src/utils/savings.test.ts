import { describe, expect, it } from 'vitest';
import { amountIn, savingsBalances, startFor } from './savings';
import type { SavingsAccount } from '@/db/types';

const rates = { MKD: 1, EUR: 61.5, USD: 55 };
const denars: SavingsAccount = { id: 'a', name: 'Marko – savings', currency: 'MKD', startBalance: 100000, since: '2027-01-01' };
const broker: SavingsAccount = { id: 'b', name: 'Broker', currency: 'USD', startBalance: 1500, since: '2027-01-01' };

describe('amountIn', () => {
  it('uses what was typed when it was paid in the account’s currency', () => {
    expect(amountIn({ amount: 5500, original: { amount: 100, currency: 'USD', rate: 55 } }, 'USD', rates)).toBe(100);
  });
  it('turns denars into the account’s currency at today’s rate', () => {
    expect(amountIn({ amount: 11000 }, 'USD', rates)).toBe(200);
    expect(amountIn({ amount: 6150, original: { amount: 100, currency: 'EUR', rate: 61.5 } }, 'MKD', rates)).toBe(6150);
  });
});

describe('savingsBalances', () => {
  it('adds what was put in from the start day on, in each account’s currency', () => {
    const entries = [
      { amount: 5000, date: '2027-01-05', savingsAccountId: 'a' },
      { amount: 3000, date: '2026-12-20', savingsAccountId: 'a' }, // before the starting balance: already in it
      { amount: 5500, date: '2027-01-06', savingsAccountId: 'b', original: { amount: 100, currency: 'USD', rate: 55 } },
      { amount: 2000, date: '2027-01-07' }, // not put into an account
    ];
    const [a, b] = savingsBalances([denars, broker], entries, rates);
    expect(a).toMatchObject({ balance: 105000, inDenars: 105000, added: 5000, deposits: 1 });
    expect(b).toMatchObject({ balance: 1600, inDenars: 88000, added: 100, deposits: 1 });
  });
  it('finds the starting balance for a new balance', () => {
    expect(startFor(2500, 100, 'USD')).toBe(2400);
    expect(startFor(1000.5, 0.25, 'EUR')).toBe(1000.25);
    expect(startFor(50000, 0, 'MKD')).toBe(50000);
  });
});

import type { Account, Expense, MemberProfile, Transfer } from '@/db/types';
import type { EntryKind } from './spending';
import { incomeByAccount, regularIncome, type IncomeParts } from './budget';
import { t, tx } from '@/i18n/t';

// What each account took in and paid out over a month, and what's left.
// Money in is the account's pay and the extras that came into it; money out
// is what was spent or put into savings from it. Investments aren't counted,
// the same as everywhere else.

/** Keys of the two rows that aren't one person's account. */
export const HOUSEHOLD_KEY = 'household';
export const SHARED_KEY = 'shared';

export interface AccountBalance {
  /** The account's id, or HOUSEHOLD_KEY / SHARED_KEY. */
  key: string;
  /** The account, or none for the shared row (extras and entries not tied to one person) and the household's sum. */
  account: Account | null;
  name: string;
  income: number;
  /** Money moved in from other accounts less money moved out to them. */
  moved: number;
  spent: number;
  saved: number;
  left: number;
  entries: number;
}

const counts = (kind: EntryKind) => kind !== 'invested';

function balance(key: string, account: Account | null, name: string, income: number, moved: number, entries: Expense[], kindOf: (e: Expense) => EntryKind): AccountBalance {
  let spent = 0;
  let saved = 0;
  let n = 0;
  for (const e of entries) {
    const kind = kindOf(e);
    if (!counts(kind)) continue;
    n++;
    if (kind === 'saved') saved += e.amount;
    else spent += e.amount;
  }
  return { key, account, name, income, moved, spent, saved, left: income + moved - spent - saved, entries: n };
}

/** The shared pot's name, in English: show it with t(SHARED_NAME). */
export const SHARED_NAME = tx('Shared');
/** The account that is every account together (in English; show it with t()). */
export const HOUSEHOLD_NAME = tx('Household');

/** An account's name; money with no account (or one since removed) is the shared pot's. */
export const accountNameOf = (accounts: readonly Pick<Account, 'id' | 'name'>[], id: string | undefined) =>
  accounts.find((a) => a.id === id)?.name ?? t(SHARED_NAME);

/**
 * One row per account, a shared row when anything isn't tied to an account,
 * and the household's total. Without a budget the month has no income yet.
 */
export function accountBalances(
  budget: (IncomeParts & { transfers?: Transfer[] }) | null | undefined,
  accounts: readonly Account[],
  entries: readonly Expense[],
  kindOf: (e: Expense) => EntryKind,
): {
  rows: AccountBalance[];
  shared: AccountBalance | null;
  /** The Household account: every account and the shared row added up. */
  total: AccountBalance;
} {
  const split = incomeByAccount(budget ?? { income: 0 }, accounts);
  const known = new Set(accounts.map((a) => a.id));
  const moved = movedByRow(budget?.transfers ?? [], accounts);
  const rows = split.accounts.map(({ account, total }) =>
    balance(account.id!, account, account.name, total, moved.get(account.id!) ?? 0, entries.filter((e) => e.accountId === account.id), kindOf));

  // Pay no account claims (a month set up before accounts, or a removed one's) is shared.
  const unclaimedPay = budget ? regularIncome(budget) - split.accounts.reduce((s, a) => s + a.pay, 0) : 0;
  const sharedIncome = split.household.reduce((s, x) => s + x.amount, 0) + Math.max(0, unclaimedPay);
  const shared = balance(SHARED_KEY, null, t(SHARED_NAME), sharedIncome, moved.get(SHARED_KEY) ?? 0, entries.filter((e) => !e.accountId || !known.has(e.accountId)), kindOf);
  const hasShared = shared.income > 0 || shared.entries > 0 || shared.moved !== 0;

  const all = [...rows, ...(hasShared ? [shared] : [])];
  const total: AccountBalance = {
    key: HOUSEHOLD_KEY,
    account: null,
    name: t(HOUSEHOLD_NAME),
    income: all.reduce((s, r) => s + r.income, 0),
    moved: 0, // moving money between the household's own accounts changes no total
    spent: all.reduce((s, r) => s + r.spent, 0),
    saved: all.reduce((s, r) => s + r.saved, 0),
    left: all.reduce((s, r) => s + r.left, 0),
    entries: all.reduce((s, r) => s + r.entries, 0),
  };
  return { rows, shared: hasShared ? shared : null, total };
}

/** The row an account id belongs to: the account's own, or the shared row for none (or a removed account). */
const rowKey = (accountId: string | undefined, accounts: readonly Account[]) =>
  accountId && accounts.some((a) => a.id === accountId) ? accountId : SHARED_KEY;

/** Each row's net transfers: what came in from other accounts less what went out. */
export function movedByRow(transfers: readonly Transfer[], accounts: readonly Account[]): Map<string, number> {
  const net = new Map<string, number>();
  const add = (key: string, amount: number) => net.set(key, (net.get(key) ?? 0) + amount);
  for (const t of transfers) {
    const from = rowKey(t.fromAccountId, accounts);
    const to = rowKey(t.toAccountId, accounts);
    if (from === to) continue;
    add(from, -t.amount);
    add(to, t.amount);
  }
  return net;
}

/** One row's transfers as dated amounts: positive when money came in, negative when it went out. */
export function transfersOfRow(key: string, transfers: readonly Transfer[], accounts: readonly Account[]): { date: string; amount: number }[] {
  if (key === HOUSEHOLD_KEY) return []; // between the household's own accounts: nothing changes in total
  return transfers.flatMap((t) => {
    const from = rowKey(t.fromAccountId, accounts);
    const to = rowKey(t.toAccountId, accounts);
    if (from === to) return [];
    if (to === key) return [{ date: t.date, amount: t.amount }];
    if (from === key) return [{ date: t.date, amount: -t.amount }];
    return [];
  });
}

/**
 * What's left at the end of each day of the month: the month's income less
 * everything paid out so far, with money moved in or out on its day. Days
 * still to come are null.
 */
export function leftByDay(
  income: number,
  entries: readonly Expense[],
  kindOf: (e: Expense) => EntryKind,
  days: number,
  elapsed: number,
  moves: readonly { date: string; amount: number }[] = [],
): { day: number; left: number | null }[] {
  const out = new Array<number>(days + 1).fill(0);
  for (const e of entries) {
    if (!counts(kindOf(e))) continue;
    const day = Number(e.date.slice(8, 10));
    if (day >= 1 && day <= days) out[day] += e.amount;
  }
  for (const m of moves) {
    const day = Number(m.date.slice(8, 10));
    if (day >= 1 && day <= days) out[day] -= m.amount;
  }
  let left = income;
  return Array.from({ length: days }, (_, i) => {
    const day = i + 1;
    left -= out[day];
    return { day, left: day <= elapsed ? left : null };
  });
}

/** The account that belongs to a household member's sign-in, if any. */
export const accountOfMember = (accounts: readonly Account[], uid: string | null | undefined): Account | undefined =>
  uid ? accounts.find((a) => a.ownerUid === uid) : undefined;

/**
 * Who most likely paid an entry that names no account: whoever added it (for
 * a bank import, whose statement it came from), when they have an account.
 */
export const guessPayer = (entry: Pick<Expense, 'createdBy'>, accounts: readonly Account[]): string | undefined =>
  accountOfMember(accounts, entry.createdBy)?.id;

/**
 * The household's people as far as the app knows them, by first name: the
 * names members gave themselves, whoever is signed in, and everyone who has
 * added an entry.
 */
export function householdPeople(
  me: { uid: string; name: string } | null,
  entries: readonly Pick<Expense, 'createdBy' | 'createdByName'>[],
  profiles: readonly MemberProfile[] = [],
): Map<string, string> {
  const people = new Map<string, string>();
  for (const p of profiles) if (p.id && p.name) people.set(p.id, p.firstName || p.name.split(' ')[0]);
  if (me && !people.has(me.uid)) people.set(me.uid, me.name.split(' ')[0]);
  for (const e of entries) {
    if (e.createdBy && e.createdByName && !people.has(e.createdBy)) people.set(e.createdBy, e.createdByName.split(' ')[0]);
  }
  return people;
}

/** The entries an account row covers: its own, the shared ones, or all for the household. */
export function entriesOfRow(key: string, accounts: readonly Account[], entries: readonly Expense[]): Expense[] {
  if (key === HOUSEHOLD_KEY) return [...entries];
  if (key === SHARED_KEY) {
    const known = new Set(accounts.map((a) => a.id));
    return entries.filter((e) => !e.accountId || !known.has(e.accountId));
  }
  return entries.filter((e) => e.accountId === key);
}

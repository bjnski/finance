export interface Budget {
  id: string; // "YYYY-MM"
  // The regular monthly income. With accounts it is the sum of `incomes`, kept
  // in step so older copies of the app still read the right total.
  income: number;
  /** Each account's pay this month, by account id. */
  incomes?: Record<string, number>;
  savingsGoal: number;
  extras?: ExtraIncome[]; // one-off money this month: bonuses, gifts, refunds
  transfers?: Transfer[]; // money moved between the household's own accounts
  /** Recurring payments marked as skipped this month, by their key (see findRecurring). */
  skippedRecurring?: string[];
}

/**
 * Money moved from one of the household's accounts to another. Neither
 * spending nor income: the household's total stays the same, only what's
 * left in each account changes. No account means the shared pot.
 */
export interface Transfer {
  id: string;
  amount: number;
  date: string; // "YYYY-MM-DD"
  fromAccountId?: string;
  toAccountId?: string;
  note?: string;
  addedBy?: string;
  original?: ForeignAmount; // when moved in another currency; `amount` is in denars
}

export interface ExtraIncome {
  id: string;
  amount: number;
  note: string; // what it was, e.g. "Bonus"
  addedBy?: string;
  accountId?: string; // whose account it came into; none for the household as a whole
  categoryId?: string; // an income category (config/categories); older extras have none
  date?: string; // "YYYY-MM-DD" it came in; older extras have none
  original?: ForeignAmount; // when it came in another currency; `amount` is in denars
}

/**
 * Where savings are kept: a savings account, a broker, cash at home. Its
 * balance is `startBalance` on the day `since`, in its own currency, plus
 * every savings entry put into it from that day on.
 */
export interface SavingsAccount {
  id?: string;
  name: string;
  currency: string; // ISO 4217, e.g. MKD, EUR, USD
  startBalance: number; // in `currency`
  since: string; // "YYYY-MM-DD"
  createdAt?: unknown;
}

/** A household member's account: where their pay comes in. */
export interface Account {
  id?: string;
  name: string; // e.g. "Marko"
  ownerUid?: string; // the member it belongs to
  pay: number; // regular monthly pay, the starting point for each new month
}

/** spending: counted against the budget. savings: money put aside, counted as saved. */
export type CategoryKind = 'spending' | 'savings' | 'income';

export interface Category {
  id?: string; // Firestore document ID
  name: string;
  isDefault: boolean;
  // A monthly limit is set one of two ways, never both:
  monthlyLimit?: number; // a fixed amount in denars
  limitPercent?: number; // a share of what there is to spend that month (0–100)
  kind?: CategoryKind; // absent means spending; income categories are listed apart (incomeCategories)
  // A look picked by hand; either one absent means it comes from the name.
  icon?: string; // an icon name from the app's icon set
  colorSlot?: number; // a category colour slot, 0-based (theme.css --color-cat-N is slot N-1)
  /** Not saved: the name as saved, when `name` is a given name shown in the app's language. */
  storedName?: string;
}

/** What was paid in another currency, and the denars per unit it was counted at. */
export interface ForeignAmount {
  amount: number;
  currency: string; // ISO 4217, from config/currencies
  rate: number;
}

export interface Expense {
  id?: string; // Firestore document ID
  amount: number;
  categoryId: string;
  description: string;
  date: string; // "YYYY-MM-DD"
  month: string; // "YYYY-MM"
  createdBy?: string; // UID of the member who added it
  createdByName?: string; // display name captured at add time (for history)
  createdAt?: unknown; // Firestore server timestamp
  updatedAt?: unknown; // server time of the last change: how devices find what changed (see db/expenseSync)
  shopId?: string; // Knowledge-graph shop it was bought at, when known
  bankRef?: string; // Fingerprint of the bank-statement row it was matched to
  accountId?: string; // the account it was paid from (or saved from)
  savingsAccountId?: string; // savings: the savings account it was put into
  original?: ForeignAmount; // when paid in another currency; `amount` is in denars
}

// Merchant knowledge graph: chains group shops, aliases are the texts
// (bank descriptions, memos) that identify a shop.
export type KgNodeType = 'chain' | 'shop' | 'alias';
// 'receipt' marks shops learned by the old receipt scanner; kept for that data.
export type KgSource = 'seed' | 'manual' | 'receipt' | 'import';

export interface KgNode {
  id: string;
  type: KgNodeType;
  label: string;
  key: string; // merchantKey(label)
  source: KgSource;
  notSpending?: boolean; // shop: payments here aren't spending (investments, savings)
  createdAt?: unknown;
}

// ALIAS_OF: alias → shop. BRANCH_OF: shop → chain. IN_CATEGORY: shop|chain → category id.
// Each node has at most one edge of each kind, so an edge's id is `${from}__${rel}`.
export type KgRel = 'ALIAS_OF' | 'BRANCH_OF' | 'IN_CATEGORY';

export interface KgEdge {
  id: string;
  from: string;
  rel: KgRel;
  to: string;
}

export interface Household {
  id?: string;
  members: string[]; // Firebase Auth UIDs allowed into this household
  createdBy: string;
  createdAt?: unknown;
}

/**
 * How a member appears in the app, kept at households/{id}/profiles/{uid}.
 * Each member writes their own when they open the app. It lives under the
 * household, so only members can read it (the household doc itself is
 * readable by anyone signed in, so names don't go there).
 */
export interface MemberProfile {
  id?: string; // the member's UID
  name: string; // first name and surname together, as shown
  firstName?: string;
  lastName?: string; // surname
  /** How this member arranged each screen's cards (see utils/cardOrder). */
  layout?: unknown;
  updatedAt?: unknown;
}

/** The household's own settings, at households/{id}/settings/info. */
export interface HouseholdInfo {
  name?: string;
}

export interface ExportData {
  version: 1 | 2 | 3;
  exportedAt: string;
  budgets: Budget[];
  expenses: Expense[];
  categories: Category[];
  kgNodes?: KgNode[]; // version 2+
  kgEdges?: KgEdge[]; // version 2+
  accounts?: Account[]; // version 3+
  scheduled?: ScheduledItem[]; // version 3+
  savingsAccounts?: SavingsAccount[];
}

/**
 * A payment or income that comes back every month on about the same day
 * (rent, a subscription, pay). It isn't recorded by itself: when it's due the
 * app offers to record it, so a bank import can't end up counting it twice.
 */
export interface ScheduledItem {
  id?: string;
  kind: 'expense' | 'income';
  amount: number;
  description: string;
  categoryId?: string; // expenses only
  accountId?: string; // paid from, or paid into
  dayOfMonth: number; // 1–31; in shorter months, the last day
  startMonth: string; // "YYYY-MM", the first month it applies to
  endMonth?: string; // the last month, if it stops
  createdAt?: unknown;
}

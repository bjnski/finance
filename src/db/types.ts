export interface Budget {
  id: string; // "YYYY-MM"
  income: number; // the regular monthly income
  savingsGoal: number;
  extras?: ExtraIncome[]; // one-off money this month: bonuses, gifts, refunds
}

export interface ExtraIncome {
  id: string;
  amount: number;
  note: string; // what it was, e.g. "Bonus"
  addedBy?: string;
}

export interface Category {
  id?: string; // Firestore document ID
  name: string;
  isDefault: boolean;
  monthlyLimit?: number;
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
  shopId?: string; // Knowledge-graph shop it was bought at, when known
  bankRef?: string; // Fingerprint of the bank-statement row it was matched to
}

// Merchant knowledge graph: chains group shops, aliases are the texts
// (bank descriptions, receipt names) that identify a shop.
export type KgNodeType = 'chain' | 'shop' | 'alias';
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

export interface ExportData {
  version: 1 | 2;
  exportedAt: string;
  budgets: Budget[];
  expenses: Expense[];
  categories: Category[];
  kgNodes?: KgNode[]; // version 2+
  kgEdges?: KgEdge[]; // version 2+
}

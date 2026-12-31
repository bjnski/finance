/** The category that can't be deleted: a deleted category's entries move into it. */
export const FALLBACK_CATEGORY = 'Other';

/** The spending categories a new household starts with; each can be renamed or removed. */
export const STARTER_CATEGORIES: readonly string[] = [
  'Electricity', 'Water', 'Internet/Phone', 'Bills Other', 'Subscriptions', 'Groceries',
  'Transport', 'Dining Out', 'Health', 'Entertainment', 'Clothing', 'Household', FALLBACK_CATEGORY,
];

/** The name given to the savings category the app offers to create. */
export const SAVINGS_CATEGORY = 'Savings';

/**
 * The income categories a household starts with, until it edits its own.
 * Their ids are fixed: older income refers to them.
 */
export const DEFAULT_INCOME_CATEGORIES: readonly { id: string; name: string }[] = [
  { id: 'salary', name: 'Salary' },
  { id: 'business', name: 'Business' },
  { id: 'gifts', name: 'Gifts' },
  { id: 'extra', name: 'Extra income' },
  { id: 'loan', name: 'Loan' },
  { id: 'parental', name: 'Parental leave' },
  { id: 'insurance', name: 'Insurance payout' },
  { id: 'other', name: 'Other' },
];

/** Each month's regular pay counts as this. */
export const PAY_INCOME_CATEGORY = 'salary';
/** Extras saved before income had categories count as this. */
export const DEFAULT_INCOME_CATEGORY = 'extra';
/** Income whose category was deleted counts as this. */
export const FALLBACK_INCOME_CATEGORY = 'other';
/** Income categories that can be renamed but not deleted: pay and the fallback. */
export const LOCKED_INCOME_CATEGORIES: readonly string[] = [PAY_INCOME_CATEGORY, FALLBACK_INCOME_CATEGORY];

/** The category that can't be deleted: a deleted category's entries move into it. */
export const FALLBACK_CATEGORY = 'Other';

/** The name given to the savings category the app offers to create. */
export const SAVINGS_CATEGORY = 'Savings';

/** A kind of money coming in. Icons and colours come from the name, as for spending categories. */
export interface IncomeCategory {
  id: string;
  name: string;
}

/** Where money in can come from, in the order they're offered. */
export const INCOME_CATEGORIES: readonly IncomeCategory[] = [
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

export const incomeCategoryName = (id: string | undefined) =>
  INCOME_CATEGORIES.find((c) => c.id === (id ?? DEFAULT_INCOME_CATEGORY))?.name ?? 'Other';

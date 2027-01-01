import { tx } from '@/i18n/t';

/** The category that can't be deleted: a deleted category's entries move into it. */
export const FALLBACK_CATEGORY = tx('Other');

/** The spending categories a new household starts with; each can be renamed or removed. */
// Saved in English; shown in the app's language (see displayCategoryName).
export const STARTER_CATEGORIES: readonly string[] = [
  tx('Electricity'), tx('Water'), tx('Internet/Phone'), tx('Bills Other'), tx('Subscriptions'), tx('Groceries'),
  tx('Transport'), tx('Dining Out'), tx('Health'), tx('Entertainment'), tx('Clothing'), tx('Household'), FALLBACK_CATEGORY,
];

/** The name given to the savings category the app offers to create. */
export const SAVINGS_CATEGORY = tx('Savings');

/**
 * The income categories a household starts with, until it edits its own.
 * Their ids are fixed: older income refers to them.
 */
export const DEFAULT_INCOME_CATEGORIES: readonly { id: string; name: string }[] = [
  { id: 'salary', name: tx('Salary') },
  { id: 'business', name: tx('Business') },
  { id: 'gifts', name: tx('Gifts') },
  { id: 'extra', name: tx('Extra income') },
  { id: 'loan', name: tx('Loan') },
  { id: 'parental', name: tx('Parental leave') },
  { id: 'insurance', name: tx('Insurance payout') },
  { id: 'other', name: tx('Other') },
];

/** Each month's regular pay counts as this. */
export const PAY_INCOME_CATEGORY = 'salary';
/** Extras saved before income had categories count as this. */
export const DEFAULT_INCOME_CATEGORY = 'extra';
/** Income whose category was deleted counts as this. */
export const FALLBACK_INCOME_CATEGORY = 'other';
/** Income categories that can be renamed but not deleted: pay and the fallback. */
export const LOCKED_INCOME_CATEGORIES: readonly string[] = [PAY_INCOME_CATEGORY, FALLBACK_INCOME_CATEGORY];

/**
 * A category's name in the app's language: the names the app gave are saved
 * in English and translated when shown; names someone typed are their own.
 */
/** Common names people give their own categories, translated when shown too. */
const COMMON_NAMES = [tx('Bills'), tx('Work'), tx('Credit'), tx('Investing'), tx('Unplanned'), tx('Vacation')];
const GIVEN_NAMES = new Set<string>([...STARTER_CATEGORIES, SAVINGS_CATEGORY, ...DEFAULT_INCOME_CATEGORIES.map((c) => c.name), ...COMMON_NAMES]);
export const isGivenCategoryName = (name: string) => GIVEN_NAMES.has(name);

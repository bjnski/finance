import type { IconName } from '@/components/ui/icons';
import { tx } from '@/i18n/t';

// Where everything in the app lives. The sidebar, the phone's bottom bar and
// the "More" sheet are all drawn from these lists; only adding an entry opens
// over the current screen.

export type View =
  | 'overview' | 'cashflow' | 'transactions' | 'accounts' | 'budgets' | 'scheduled' | 'analysis'
  | 'import' | 'shops' | 'matchPast' | 'categories' | 'dataCheck'
  | 'household' | 'appearance' | 'backup' | 'topShops' | 'shop' | 'year';

export interface ScreenItem {
  view: View;
  /** In English; show it with t(label). */
  label: string;
  icon: IconName;
  /** A shorter or different name on the phone's tab bar and title. */
  phoneLabel?: string;
  /** Whether the month switcher applies to this screen. */
  usesMonth: boolean;
  /** For a screen reached from another: that screen, shown before it as "Overview › Cash flow". */
  parent?: View;
}

/** The main screens. */
export const MAIN: ScreenItem[] = [
  { view: 'overview', label: tx('Overview'), phoneLabel: tx('Home'), icon: 'overview', usesMonth: true },
  { view: 'transactions', label: tx('Transactions'), icon: 'transactions', usesMonth: true },
  { view: 'accounts', label: tx('Accounts'), icon: 'wallet', usesMonth: true },
  { view: 'budgets', label: tx('Budgets'), icon: 'target', usesMonth: true },
  { view: 'scheduled', label: tx('Scheduled'), icon: 'calendar', usesMonth: true },
  { view: 'analysis', label: tx('Analysis'), icon: 'analysis', usesMonth: true },
];

/** Everyday tools. */
export const TOOLS: ScreenItem[] = [
  { view: 'import', label: tx('Import statement'), icon: 'import', usesMonth: false },
  { view: 'shops', label: tx('Shops & rules'), icon: 'shops', usesMonth: false },
  { view: 'categories', label: tx('Categories'), icon: 'categories', usesMonth: true },
  { view: 'dataCheck', label: tx('Data check'), icon: 'dataCheck', usesMonth: false },
];

/** Household settings, at the foot of the sidebar and the "More" sheet. */
export const SETTINGS: ScreenItem[] = [
  { view: 'household', label: tx('Household'), icon: 'household', usesMonth: false },
  { view: 'appearance', label: tx('Settings'), icon: 'settings', usesMonth: false },
  { view: 'backup', label: tx('Backup & restore'), icon: 'backup', usesMonth: false },
];

/** Reached from other screens only. */
const SUB_SCREENS: ScreenItem[] = [
  { view: 'cashflow', label: tx('Cash flow'), icon: 'barChart', usesMonth: true, parent: 'overview' },
  { view: 'matchPast', label: tx('Match past entries'), icon: 'shops', usesMonth: false, parent: 'shops' },
  { view: 'topShops', label: tx('Top shops'), icon: 'shops', usesMonth: true, parent: 'analysis' },
  /** A whole year, by month and quarter; it has its own year switcher. */
  { view: 'year', label: tx('The year'), icon: 'barChart', usesMonth: false, parent: 'analysis' },
  /** One shop's page, from Top shops; the header shows the shop's name. */
  { view: 'shop', label: tx('Shop'), icon: 'shops', usesMonth: true, parent: 'analysis' },
];

/** Reached from another screen on a wide screen, but listed in the phone's "More" (the phone's home doesn't link to them). */
export const PHONE_MORE_EXTRAS: View[] = ['cashflow'];

/** The phone's bottom bar, before "More"; everything else is in "More". */
// On a phone the home screen lists the month's entries, so Transactions sits in More.
export const PHONE_TABS: View[] = ['overview', 'accounts', 'analysis', 'budgets'];

const ALL = [...MAIN, ...TOOLS, ...SETTINGS, ...SUB_SCREENS];

export const DEFAULT_VIEW: View = 'overview';
export const isView = (value: unknown): value is View => ALL.some((s) => s.view === value);
export const screenOf = (view: View): ScreenItem => ALL.find((s) => s.view === view) ?? MAIN[0];

/** Whether a screen is opened from inside another (Cash flow, a shop's page…), and so has a way back. */
export const isSubScreen = (view: View) => SUB_SCREENS.some((s) => s.view === view);

/** Whether `item` is the screen on show, or the one it was reached from. */
export const isOnScreen = (view: View, item: View) => view === item || screenOf(view).parent === item;

/** The key that opens a new entry from anywhere (outside text fields). */
export const ADD_ENTRY_KEY = 'n';

import type { IconName } from '@/components/ui/icons';

// Where everything in the app lives. The sidebar, the phone's bottom bar and
// the "More" sheet are all drawn from these lists; only adding an entry opens
// over the current screen.

export type View =
  | 'overview' | 'cashflow' | 'transactions' | 'accounts' | 'budgets' | 'scheduled' | 'analysis'
  | 'history' | 'import' | 'shops' | 'matchPast' | 'categories' | 'dataCheck'
  | 'household' | 'appearance' | 'backup' | 'topShops' | 'shop';

export interface ScreenItem {
  view: View;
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
  { view: 'overview', label: 'Overview', phoneLabel: 'Home', icon: 'overview', usesMonth: true },
  { view: 'transactions', label: 'Transactions', icon: 'transactions', usesMonth: true },
  { view: 'accounts', label: 'Accounts', icon: 'wallet', usesMonth: true },
  { view: 'budgets', label: 'Budgets', icon: 'target', usesMonth: true },
  { view: 'scheduled', label: 'Scheduled', icon: 'calendar', usesMonth: true },
  { view: 'analysis', label: 'Analysis', icon: 'analysis', usesMonth: true },
];

/** Everyday tools. */
export const TOOLS: ScreenItem[] = [
  { view: 'import', label: 'Import statement', icon: 'import', usesMonth: false },
  { view: 'shops', label: 'Shops & rules', icon: 'shops', usesMonth: false },
  { view: 'categories', label: 'Categories', icon: 'categories', usesMonth: true },
  { view: 'dataCheck', label: 'Data check', icon: 'dataCheck', usesMonth: false },
];

/** Household settings, at the foot of the sidebar and the "More" sheet. */
export const SETTINGS: ScreenItem[] = [
  { view: 'household', label: 'Household', icon: 'household', usesMonth: false },
  { view: 'appearance', label: 'Appearance', icon: 'palette', usesMonth: false },
  { view: 'backup', label: 'Backup & restore', icon: 'backup', usesMonth: false },
];

/** Reached from other screens only (Recently added: from the clock button in the header). */
const SUB_SCREENS: ScreenItem[] = [
  { view: 'history', label: 'Recently added', icon: 'history', usesMonth: false },
  { view: 'cashflow', label: 'Cash flow', icon: 'barChart', usesMonth: true, parent: 'overview' },
  { view: 'matchPast', label: 'Match past entries', icon: 'shops', usesMonth: false, parent: 'shops' },
  { view: 'topShops', label: 'Top shops', icon: 'shops', usesMonth: true, parent: 'analysis' },
  /** One shop's page, from Top shops; the header shows the shop's name. */
  { view: 'shop', label: 'Shop', icon: 'shops', usesMonth: true, parent: 'analysis' },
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

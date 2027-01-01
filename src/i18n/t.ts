import type { Language } from './language';
import { MK } from './mk';

// The app's text is written in English in the code, and each English text is
// its own key: t('Add entry') shows "Додади ставка" in Macedonian, and the
// English when no translation exists. Parts that change go in braces:
// t('Deleted {amount}', { amount }). A test checks every text passed to t()
// has a Macedonian translation with the same braces.

let language: Language = 'en';

/** Sets the language t() speaks; the app is redrawn after a change. */
export function setLanguage(next: Language) {
  language = next;
  if (typeof document !== 'undefined') document.documentElement.lang = next;
}

export const getLanguage = (): Language => language;

type Vars = Record<string, string | number>;

const fill = (text: string, vars?: Vars) =>
  vars ? text.replace(/\{(\w+)\}/g, (whole, key: string) => (key in vars ? String(vars[key]) : whole)) : text;

/** A text in the app's language. */
export function t(text: string, vars?: Vars): string {
  return fill(language === 'mk' ? MK[text] ?? text : text, vars);
}

/** A text that depends on a count: `one` for 1, `other` otherwise. `{n}` is the count. */
export function tn(n: number, one: string, other: string, vars?: Vars): string {
  return t(n === 1 ? one : other, { n, ...vars });
}

/**
 * Marks an English text kept in a constant (a list of labels, say) as one to
 * translate; it gives the text back unchanged. Show it with t(label) when
 * drawing, as the language can change after the constant is made.
 */
export const tx = (text: string): string => text;

/** The locale dates are written in: day month year, with the month's name in the app's language. */
export const dateLocale = (): string => (language === 'mk' ? 'mk-MK' : 'en-GB');

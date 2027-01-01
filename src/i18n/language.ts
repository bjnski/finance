// Which language the app speaks: English, Macedonian, or whichever of them
// the device prefers. The choice is kept on this device, like the theme.

export type LanguageChoice = 'system' | 'en' | 'mk';
export type Language = 'en' | 'mk';

export const LANGUAGE_KEY = 'language';
const CHOICES: readonly LanguageChoice[] = ['system', 'en', 'mk'];

/** Reads a stored choice; anything else means following the device. */
export function parseLanguageChoice(raw: string | null): LanguageChoice {
  return CHOICES.includes(raw as LanguageChoice) ? (raw as LanguageChoice) : 'system';
}

/** The language a choice comes to, given the device's preferred languages. */
export function resolveLanguage(choice: LanguageChoice, preferred: readonly string[]): Language {
  if (choice !== 'system') return choice;
  return preferred.some((l) => l.toLowerCase().startsWith('mk')) ? 'mk' : 'en';
}

// In the browser.

const CHANGE_EVENT = 'languagechange-app';

export function loadLanguageChoice(): LanguageChoice {
  try { return parseLanguageChoice(localStorage.getItem(LANGUAGE_KEY)); } catch { return 'system'; }
}

const devicePreferred = () => (typeof navigator === 'undefined' ? [] : navigator.languages ?? [navigator.language]);

/** The language to show now. */
export function currentLanguageFromStorage(): Language {
  return resolveLanguage(loadLanguageChoice(), devicePreferred());
}

/** Saves a choice and tells everything showing text. */
export function saveLanguageChoice(choice: LanguageChoice) {
  localStorage.setItem(LANGUAGE_KEY, choice);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Calls `onChange` when the language changes: here, in another tab, or on the device. */
export function onLanguageChange(onChange: () => void): () => void {
  const onStorage = (e: StorageEvent) => { if (e.key === LANGUAGE_KEY) onChange(); };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('languagechange', onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('languagechange', onChange);
    window.removeEventListener('storage', onStorage);
  };
}

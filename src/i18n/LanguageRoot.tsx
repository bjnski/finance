import { useEffect, useState, type ReactNode } from 'react';
import { currentLanguageFromStorage, onLanguageChange } from './language';
import { getLanguage, setLanguage } from './t';

// Draws the app in the chosen language, and draws it afresh when the choice
// (or the device's language) changes, so every text is in the new one.
export function LanguageRoot({ children }: { children: (language: string) => ReactNode }) {
  const [language, setShown] = useState(getLanguage);
  useEffect(() => onLanguageChange(() => {
    const next = currentLanguageFromStorage();
    setLanguage(next);
    setShown(next);
  }), []);
  return <>{children(language)}</>;
}

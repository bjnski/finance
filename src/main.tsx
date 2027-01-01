import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import './index.css';
import App from './App';
import { startAppearance } from '@/theme/appearance';
import { currentLanguageFromStorage } from '@/i18n/language';
import { LanguageRoot } from '@/i18n/LanguageRoot';
import { setLanguage } from '@/i18n/t';

startAppearance();
setLanguage(currentLanguageFromStorage());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageRoot>{(language) => <App key={language} />}</LanguageRoot>
  </StrictMode>,
);

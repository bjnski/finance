// Macedonian for every English text the app shows (see t.ts). Keys are the
// English exactly as written in the code; braces must match. Split by part
// of the app so each stays readable.
import { MK_CORE } from './mk/core';
import { MK_MONEY } from './mk/money';
import { MK_SCREENS } from './mk/screens';

export const MK: Readonly<Record<string, string>> = { ...MK_CORE, ...MK_MONEY, ...MK_SCREENS };

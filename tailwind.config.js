import { colors } from './src/theme/palette.js';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        // Interface text: Golos Text, drawn for Cyrillic and Latin alike.
        sans: ['Golos Text', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        // Figures and headings: Spectral, a serif with Cyrillic.
        fig: ['Spectral', 'Georgia', 'serif'],
      },
      // "Denar" palette, from src/theme/palette.js.
      colors: {
        paper: colors.paper,
        panel: colors.panel,
        note: { DEFAULT: colors.note, soft: colors.noteSoft },
        brass: colors.brass,
        ledgerbar: colors.ledgerbar,
        ink: { DEFAULT: colors.ink, soft: colors.inkSoft },
        rule: { DEFAULT: colors.rule, bold: colors.ruleBold },
        debit: colors.debit,
        credit: colors.credit,
        caution: colors.caution,
      },
    },
  },
  plugins: [],
};

import { colors } from './src/theme/palette.js';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['IBM Plex Sans', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['IBM Plex Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      // Ledger / statement palette, from src/theme/palette.js.
      colors: {
        paper: colors.paper,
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

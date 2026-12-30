// Reads the hex colour tokens out of src/styles/theme.css, for code that runs
// in Node rather than the browser: the Vite config (PWA manifest, the
// theme-color meta tag) and the palette tests.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const THEME_CSS = fileURLToPath(new URL('../styles/theme.css', import.meta.url));

/** Every `--color-name: #hex` in theme.css, keyed by name (without `--color-`). */
export function readColorTokens(css = readFileSync(THEME_CSS, 'utf8')): Record<string, string> {
  const tokens: Record<string, string> = {};
  for (const [, name, hex] of css.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{3,8})\b/gi)) {
    tokens[name] = hex.toLowerCase();
  }
  return tokens;
}

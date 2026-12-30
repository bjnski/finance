// Finds amounts in rendered HTML that the "hide amounts" blur wouldn't cover:
// figures outside any element marked `fig` or `money` (see index.css).

/** "1.234", "12.345.678", "500 ден": the shapes amounts take on screen. */
const AMOUNT = /\d{1,3}(?:\.\d{3})+|\d+\s*ден/;
const VOID = new Set(['area', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const BLURRED = /(?:^|\s)(?:fig|money)(?:\s|$)/;

export function unblurredAmounts(html: string): string[] {
  const found: string[] = [];
  const stack: boolean[] = []; // per open element: is it, or anything around it, blurred?
  const tokens = html.replace(/<!--.*?-->/g, '').split(/(<[^>]+>)/);
  for (const token of tokens) {
    if (!token) continue;
    if (token.startsWith('</')) { stack.pop(); continue; }
    if (token.startsWith('<')) {
      const name = /^<([a-zA-Z0-9-]+)/.exec(token)?.[1]?.toLowerCase() ?? '';
      if (VOID.has(name) || token.endsWith('/>')) continue;
      const cls = /\sclass="([^"]*)"/.exec(token)?.[1] ?? '';
      // Hidden text (screen-reader copies) isn't on screen to blur.
      const hidden = /(?:^|\s)sr-only(?:\s|$)/.test(cls) || /\saria-hidden="true"/.test(token);
      stack.push((stack[stack.length - 1] ?? false) || hidden || BLURRED.test(cls));
      continue;
    }
    const text = token.replace(/&nbsp;/g, ' ').trim();
    if (text && AMOUNT.test(text) && !(stack[stack.length - 1] ?? false)) found.push(text);
  }
  return found;
}

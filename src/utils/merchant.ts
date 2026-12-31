// Macedonian (plus a few Serbian/Russian) Cyrillic letters, so a bank line
// written "ВЕРО МАРКЕТ" and a memo reading "Vero Market" normalize alike.
const CYRILLIC: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', ѓ: 'gj', е: 'e', ж: 'zh', з: 'z', ѕ: 'dz',
  и: 'i', ј: 'j', к: 'k', л: 'l', љ: 'lj', м: 'm', н: 'n', њ: 'nj', о: 'o', п: 'p',
  р: 'r', с: 's', т: 't', ќ: 'kj', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', џ: 'dj',
  ш: 'sh', ђ: 'dj', ћ: 'c', й: 'i', ы: 'y', э: 'e', ю: 'yu', я: 'ya', щ: 'sht', ъ: '', ь: '',
};

// "Tinex DOOEL, Skopje", "TINEX dooel skopje" and "ТИНЕКС ДООЕЛ Скопје" become
// plain lowercase Latin words separated by single spaces.
export function merchantKey(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[Ѐ-ӿ]/g, (ch) => CYRILLIC[ch] ?? ch)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/**
 * Text as plain lowercase Latin without accents, for search: "Веро",
 * "VERO" and "Véro" all read "vero". Punctuation is kept, so amounts and
 * names like "KAFE 22" are found as typed.
 */
export function toLatin(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[Ѐ-ӿ]/g, (ch) => CYRILLIC[ch] ?? ch)
    .normalize('NFKD')
    .replace(/\p{M}/gu, '');
}

// True when every word of `needle` appears in `haystack` as a whole, in order.
// Both must already be merchant keys.
export function containsWords(haystack: string, needle: string): boolean {
  if (!needle) return false;
  return ` ${haystack} `.includes(` ${needle} `);
}

// Words that say nothing about which shop it was: company forms, towns,
// payment-channel noise. Ignored when comparing descriptions word by word.
const NOISE = new Set([
  'dooel', 'doo', 'ad', 'dtd', 'tp', 'skopje', 'mk', 'mkd', 'pos', 'atm', 'kartica',
  'plakjanje', 'placanje', 'uplata', 'isplata', 'den', 'denari', 'the', 'and', 'za', 'na', 'od', 'vo',
  'market', 'marketi', 'shop', 'store', 'com', 'www',
]);

// The meaningful words of a text, for comparing two descriptions.
export function significantWords(text: string): string[] {
  return merchantKey(text)
    .split(' ')
    .filter((w) => w.length >= 3 && !NOISE.has(w) && !/^\d+$/.test(w));
}

// Words that describe a kind of place, not one shop: a shop named only by
// these ("KAFE 22", "APTEKA") would catch every café or pharmacy.
const GENERIC = new Set([
  'kafe', 'cafe', 'caffe', 'kafic', 'bar', 'restoran', 'restaurant', 'pekara', 'apteka', 'pharmacy',
  'trafika', 'kiosk', 'benzinska', 'parking', 'shop', 'market', 'supermarket', 'piljara', 'butik',
  'online', 'paypal', 'web', 'internet', 'trgovija', 'prodavnica',
]);

// A readable shop name from a bank line: "POS 1234 ZEGIN APTEKA 23 SKOPJE MK"
// → "Zegin Apteka". Undefined when nothing specific is left to recognise the
// shop by, so it isn't remembered as a shop.
export function shopName(text: string): string | undefined {
  const words = significantWords(text).slice(0, 3);
  if (words.length === 0 || words.every((w) => GENERIC.has(w))) return undefined;
  if (words.length === 1 && words[0].length < 4) return undefined;
  return words.map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
}

/** Letters two words must start with alike to count as the same word. */
const SAME_WORD_PREFIX = 4;

/**
 * The words of `b` that also appear in `a`. A word counts as shared when one
 * starts with the other's first 4 letters ("tineks" / "tinex"), which also
 * absorbs transliteration differences.
 */
export function sharedWords(a: readonly string[], b: readonly string[]): string[] {
  const same = (w: string, v: string) =>
    v === w || (w.length >= SAME_WORD_PREFIX && v.length >= SAME_WORD_PREFIX && v.slice(0, SAME_WORD_PREFIX) === w.slice(0, SAME_WORD_PREFIX));
  return b.filter((w) => a.some((v) => same(w, v)));
}

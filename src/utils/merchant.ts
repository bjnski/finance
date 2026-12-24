// Macedonian (plus a few Serbian/Russian) Cyrillic letters, so a bank line
// written "ВЕРО МАРКЕТ" and a receipt reading "Vero Market" normalize alike.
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

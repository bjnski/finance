import type { IconName } from '@/components/ui/icons';
import { categoryColor, CATEGORY_COLOR_COUNT } from './tokens';

// Each category gets an icon and a colour from its name, in English or
// Macedonian, so new categories look right without any setup. Names that
// match nothing get a neutral icon and a colour derived from the name.

interface Rule {
  words: string[]; // lower-case fragments matched inside the name
  icon: IconName;
  slot: number; // category colour slot, 0-based (theme.css --color-cat-N is slot N-1)
}

const RULES: Rule[] = [
  { words: ['salary', 'wage', 'плата'], icon: 'banknote', slot: 7 },
  { words: ['business', 'freelanc', 'бизнис'], icon: 'briefcase', slot: 10 },
  { words: ['loan', 'кредит', 'заем'], icon: 'landmark', slot: 5 },
  { words: ['parental', 'maternity', 'породилн'], icon: 'baby', slot: 2 },
  { words: ['insurance', 'осигур'], icon: 'shield', slot: 9 },
  { words: ['extra income', 'bonus', 'бонус'], icon: 'sparkles', slot: 7 },
  { words: ['grocer', 'supermarket', 'market', 'маркет', 'намирниц', 'храна'], icon: 'cart', slot: 7 },
  { words: ['dining', 'restaurant', 'food', 'lunch', 'ресторан', 'јадење'], icon: 'utensils', slot: 0 },
  { words: ['coffee', 'cafe', 'кафе'], icon: 'coffee', slot: 10 },
  { words: ['fuel', 'petrol', 'gas', 'гориво', 'бензин'], icon: 'fuel', slot: 8 },
  { words: ['transport', 'taxi', 'bus', 'parking', 'превоз', 'такси'], icon: 'car', slot: 4 },
  { words: ['car', 'auto', 'кола', 'возило'], icon: 'car', slot: 1 },
  { words: ['electric', 'power', 'струја'], icon: 'bolt', slot: 4 },
  { words: ['water', 'вода'], icon: 'droplet', slot: 9 },
  { words: ['internet', 'phone', 'mobile', 'телефон', 'интернет'], icon: 'wifi', slot: 6 },
  { words: ['subscription', 'netflix', 'spotify', 'претплат'], icon: 'repeat', slot: 2 },
  { words: ['health', 'pharma', 'doctor', 'medic', 'здрав', 'аптек', 'лекар'], icon: 'heart', slot: 5 },
  { words: ['entertain', 'fun', 'cinema', 'game', 'забава', 'кино'], icon: 'ticket', slot: 3 },
  { words: ['cloth', 'shoe', 'fashion', 'облек', 'чевл'], icon: 'shirt', slot: 5 },
  { words: ['vacation', 'travel', 'trip', 'holiday', 'одмор', 'патув'], icon: 'plane', slot: 9 },
  { words: ['household', 'home', 'house', 'furniture', 'дом', 'куќа'], icon: 'sofa', slot: 10 },
  { words: ['bill', 'fee', 'tax', 'сметк', 'данок'], icon: 'receipt', slot: 11 },
  { words: ['gift', 'present', 'подар'], icon: 'gift', slot: 5 },
  { words: ['educat', 'school', 'course', 'book', 'учењ', 'школ', 'книг'], icon: 'education', slot: 1 },
  { words: ['invest', 'saving', 'trading', 'stock', 'инвест', 'штед'], icon: 'trendingUp', slot: 3 },
  { words: ['beauty', 'hair', 'cosmetic', 'убав', 'фризер', 'козмет'], icon: 'sparkles', slot: 2 },
  { words: ['other', 'misc', 'друго', 'останато'], icon: 'dots', slot: 11 },
];

export interface CategoryStyle {
  icon: IconName;
  color: string; // a CSS colour (a theme variable)
}

const FALLBACK_ICON: IconName = 'wallet';

function hashSlot(name: string): number {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % CATEGORY_COLOR_COUNT;
}

/** A steady colour for any name, e.g. a person's avatar. */
export const nameColor = (name: string) => categoryColor(hashSlot(name.toLowerCase()));

const cache = new Map<string, CategoryStyle>();

/** The icon and colour for a category, from its name. */
export function categoryStyle(name: string): CategoryStyle {
  const hit = cache.get(name);
  if (hit) return hit;
  const lower = name.toLowerCase();
  const rule = RULES.find((r) => r.words.some((w) => lower.includes(w)));
  const style = rule
    ? { icon: rule.icon, color: categoryColor(rule.slot) }
    : { icon: FALLBACK_ICON, color: categoryColor(hashSlot(lower)) };
  cache.set(name, style);
  return style;
}

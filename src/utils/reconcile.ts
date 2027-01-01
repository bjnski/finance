import type { Expense } from '@/db/types';
import type { GraphIndex } from './graph';
import { merchantKey, sharedWords, significantWords } from './merchant';
import { t, tn } from '@/i18n/t';

// One spending line read from a bank statement.
export interface BankRow {
  id: string; // stable within one parsed statement
  date: string; // "YYYY-MM-DD"
  amount: number; // positive, in denars
  description: string;
  recipient?: string;
}

export const bankText = (row: BankRow) => [row.recipient, row.description].filter(Boolean).join(' ');

// A fingerprint of a bank row, written on the expense it was matched to or
// created as, so importing the same statement again recognises it.
// `occurrence` tells identical rows apart (two 120 ден coffees at the same
// café on the same day): 0 for the first, 1 for the second, and so on.
export function bankRef(row: Pick<BankRow, 'date' | 'amount' | 'description' | 'recipient'>, occurrence = 0): string {
  const base = `${row.date}|${row.amount.toFixed(2)}|${merchantKey(bankText(row as BankRow))}`;
  const text = occurrence > 0 ? `${base}|${occurrence}` : base;
  // Two 32-bit FNV-1a passes with different seeds: 64 bits, plenty for one household.
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ c, 0x01000193 ^ 0x2f);
  }
  return `b${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

// How well an amount someone typed explains the bank amount, 0–1. People
// round: 178 is entered as 180, 1.249 as 1.250. Zero means "not the same payment".
export function amountScore(bank: number, entered: number): number {
  const diff = Math.abs(bank - entered);
  if (diff < 1) return 1;
  const rounded = [10, 50, 100].some((step) =>
    [Math.round, Math.ceil, Math.floor].some((fn) => fn(bank / step) * step === entered),
  );
  if (rounded && diff <= Math.max(10, bank * 0.1)) return 0.9;
  if (diff <= 10) return 0.75;
  if (diff <= bank * 0.05) return 0.5;
  if (diff <= bank * 0.1) return 0.3;
  if (diff <= bank * 0.2) return 0.15;
  return 0;
}

function dayDiff(a: string, b: string): number {
  return Math.round(Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000);
}

export const DATE_WINDOW_DAYS = 4;

// Card payments often reach the statement 1–3 days after the purchase.
export function dateScore(a: string, b: string): number {
  return [1, 0.85, 0.7, 0.5, 0.3][dayDiff(a, b)] ?? 0;
}

// How much two descriptions point at the same purchase, from -1 to 1, and why.
// Uses the graph first (same shop/chain, or clearly different shops), then
// shared words. With no description to compare, a matching category stands in.
export function textScore(
  bank: { text: string },
  expense: Pick<Expense, 'description' | 'categoryId' | 'shopId'>,
  graph: GraphIndex,
): { score: number; reason: string } {
  const bankHit = graph.resolve(bank.text);
  const expenseShop = expense.shopId ? graph.nodes.get(expense.shopId) : graph.resolve(expense.description)?.shop;
  const sameCategory = !!bankHit?.categoryId && bankHit.categoryId === expense.categoryId;

  if (bankHit && expenseShop) {
    if (bankHit.shop.id === expenseShop.id) return { score: 1, reason: t('Same shop: {shop}', { shop: bankHit.shop.label }) };
    const expenseChain = graph.chainOf(expenseShop.id);
    if (bankHit.chain && expenseChain && bankHit.chain.id === expenseChain.id) {
      return { score: 0.9, reason: t('Same chain: {chain}', { chain: bankHit.chain.label }) };
    }
    return { score: -0.6, reason: t('Different shops: {shop} vs {other}', { shop: bankHit.shop.label, other: expenseShop.label }) };
  }

  const a = significantWords(bank.text);
  const b = significantWords(expense.description);
  if (b.length === 0) {
    return sameCategory
      ? { score: 0.6, reason: t('No description, but the category matches the shop') }
      : { score: 0, reason: t('No description to compare') };
  }
  const shared = sharedWords(a, b);
  if (shared.length > 0) {
    const overlap = shared.length / Math.min(a.length, b.length);
    return { score: Math.min(1, overlap + (sameCategory ? 0.25 : 0)), reason: t('Words in common: {words}', { words: shared.join(', ') }) };
  }
  return sameCategory
    ? { score: 0.25, reason: t('Descriptions differ, but the category matches the shop') }
    : { score: 0, reason: t("Descriptions don't match") };
}

export type Verdict = 'yes' | 'partly' | 'no';
export interface Reason { label: string; verdict: Verdict }

export interface Candidate {
  expense: Expense;
  score: number;
  amount: number;
  date: number;
  text: number;
  reasons: Reason[]; // amount, date, description, for showing the user
}

export const UNSURE_SCORE = 0.4;

const fmt = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 2 });

export function scorePair(
  bank: { date: string; amount: number; text: string },
  expense: Expense,
  graph: GraphIndex,
): Candidate | null {
  const amount = amountScore(bank.amount, expense.amount);
  const date = dateScore(bank.date, expense.date);
  if (amount === 0 || date === 0) return null;
  const text = textScore(bank, expense, graph);
  const score = 0.45 * amount + 0.25 * date + 0.3 * text.score;
  if (score < UNSURE_SCORE) return null;

  const days = dayDiff(bank.date, expense.date);
  const reasons: Reason[] = [
    amount === 1 ? { label: t('Same amount'), verdict: 'yes' }
      : amount >= 0.75
        ? { label: t('Amount {bank} vs {entry} (rounded)', { bank: fmt(bank.amount), entry: fmt(expense.amount) }), verdict: 'partly' }
        : { label: t('Amount {bank} vs {entry}', { bank: fmt(bank.amount), entry: fmt(expense.amount) }), verdict: 'no' },
    days === 0 ? { label: t('Same day'), verdict: 'yes' }
      : { label: tn(days, '{n} day apart', '{n} days apart'), verdict: days <= 2 ? 'partly' : 'no' },
    { label: text.reason, verdict: text.score >= 0.5 ? 'yes' : text.score > 0 ? 'partly' : 'no' },
  ];
  return { expense, score, amount, date, text: text.score, reasons };
}

// Linked without asking only when amount, date and description all agree:
// the amount matches or was rounded, it's within 3 days (late card postings),
// and the description points at the same shop (or, with no description,
// the category does). Anything less goes to the user to confirm.
export function isConfident(c: Candidate): boolean {
  return c.amount >= 0.75 && c.date >= 0.5 && c.text >= 0.5;
}

export type RowStatus = 'linked' | 'matched' | 'unsure' | 'missing';

export interface RowResult {
  row: BankRow;
  ref: string;
  status: RowStatus;
  match?: Candidate; // linked/matched: the expense; unsure: the one to ask about
}

// Pairs each bank row with at most one expense and vice versa.
// - linked: an expense already carries this row's bankRef (imported or confirmed before)
// - matched: a confident pairing
// - unsure: a possible pairing the user has to confirm
// - missing: nothing entered for it
export function reconcile(rows: BankRow[], expenses: Expense[], graph: GraphIndex) {
  const results = new Map<string, RowResult>();
  const used = new Set<string>();
  const byRef = new Map(expenses.filter((e) => e.bankRef && e.id).map((e) => [e.bankRef!, e]));

  const open: { row: BankRow; ref: string }[] = [];
  const seen = new Map<string, number>();
  for (const row of rows) {
    const same = bankRef(row);
    const occurrence = seen.get(same) ?? 0;
    seen.set(same, occurrence + 1);
    const ref = bankRef(row, occurrence);
    const linked = byRef.get(ref);
    if (linked && !used.has(linked.id!)) {
      used.add(linked.id!);
      results.set(row.id, {
        row, ref, status: 'linked',
        match: { expense: linked, score: 1, amount: amountScore(row.amount, linked.amount), date: 1, text: 1, reasons: [{ label: t('Imported or confirmed before'), verdict: 'yes' }] },
      });
    } else {
      open.push({ row, ref });
    }
  }

  // Expenses already tied to some bank row can't be claimed by another.
  const free = expenses.filter((e) => e.id && !e.bankRef && !used.has(e.id));
  const pairs: { rowId: string; candidate: Candidate }[] = [];
  for (const { row } of open) {
    const bank = { date: row.date, amount: row.amount, text: bankText(row) };
    for (const expense of free) {
      const candidate = scorePair(bank, expense, graph);
      if (candidate) pairs.push({ rowId: row.id, candidate });
    }
  }

  // Greedy, best pair first: two 180 ден entries can't both claim one row.
  pairs.sort((a, b) => b.candidate.score - a.candidate.score);
  const assigned = new Map<string, Candidate>();
  for (const { rowId, candidate } of pairs) {
    if (assigned.has(rowId) || used.has(candidate.expense.id!)) continue;
    assigned.set(rowId, candidate);
    used.add(candidate.expense.id!);
  }

  // How many plausible partners each row and each entry has. A pairing that
  // is the only one on both sides needs no confirming, even when the memo
  // says nothing ("Kafe" vs "CAFFE BAR 22"): nothing else could be meant.
  const plausible = (c: Candidate) => c.amount >= 0.75 && c.date >= 0.5 && c.text >= 0;
  const rowOptions = new Map<string, number>();
  const expenseOptions = new Map<string, number>();
  for (const { rowId, candidate } of pairs) {
    if (!plausible(candidate)) continue;
    rowOptions.set(rowId, (rowOptions.get(rowId) ?? 0) + 1);
    expenseOptions.set(candidate.expense.id!, (expenseOptions.get(candidate.expense.id!) ?? 0) + 1);
  }
  const onlyOption = (rowId: string, c: Candidate) =>
    plausible(c) && rowOptions.get(rowId) === 1 && expenseOptions.get(c.expense.id!) === 1;

  for (const { row, ref } of open) {
    let match = assigned.get(row.id);
    let status: RowStatus = 'missing';
    if (match && isConfident(match)) status = 'matched';
    else if (match && onlyOption(row.id, match)) {
      status = 'matched';
      match = { ...match, reasons: [...match.reasons, { label: t('The only entry like this around that date'), verdict: 'yes' }] };
    } else if (match) status = 'unsure';
    results.set(row.id, { row, ref, status, match });
  }

  const dates = rows.map((r) => r.date).sort();
  const [from, to] = [dates[0], dates[dates.length - 1]];
  // Entered in the statement's period but not on it: most likely paid in cash.
  const unmatchedExpenses = from
    ? expenses.filter((e) => e.id && !used.has(e.id) && !e.bankRef && e.date >= from && e.date <= to)
    : [];

  return { results: rows.map((r) => results.get(r.id)!), unmatchedExpenses };
}

// For a new hand-typed entry: the bank-imported expense it most likely
// duplicates, if any (e.g. typing 180 "Tinex" after a 178 Tinex row was imported).
export function findLikelyDuplicate(
  entry: Pick<Expense, 'amount' | 'date' | 'description' | 'categoryId'>,
  expenses: Expense[],
  graph: GraphIndex,
): Candidate | null {
  let best: Candidate | null = null;
  for (const existing of expenses) {
    if (!existing.bankRef) continue;
    // The imported expense plays the bank side; the new entry is the one being checked.
    const candidate = scorePair(
      { date: existing.date, amount: existing.amount, text: existing.description },
      { ...entry, id: '__new__', month: entry.date.slice(0, 7) } as Expense,
      graph,
    );
    if (candidate && (!best || candidate.score > best.score)) best = { ...candidate, expense: existing };
  }
  return best;
}

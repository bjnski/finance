import type { BankRow } from './reconcile';
import { merchantKey } from './merchant';

// Turns the text of a bank-statement PDF into transactions. Pure functions;
// the PDF itself is opened in bankStatement.ts.

export interface TextItem { x: number; right: number; str: string }
export interface StatementLine { page: number; y: number; items: TextItem[]; text: string }

export type RowKind = 'purchase' | 'atm' | 'transfer' | 'fee';
export interface StatementRow extends BankRow {
  direction: 'debit' | 'credit';
  kind: RowKind;
  time?: string; // "HH:MM", when the statement prints one with the payment
}

export interface PositionedText { x: number; y: number; width: number; height: number; str: string }

// Groups one page's text fragments that share a baseline into lines, top to
// bottom and left to right.
export function groupLines(page: number, raw: PositionedText[]): StatementLine[] {
  const items = raw
    .filter((it) => it.str.trim() !== '')
    .map((it) => ({ x: it.x, y: it.y, right: it.x + it.width, str: it.str.trim(), h: it.height || 8 }))
    .sort((a, b) => b.y - a.y || a.x - b.x);

  const lines: StatementLine[] = [];
  let current: { y: number; h: number; items: TextItem[] } | null = null;
  const flush = () => {
    if (!current) return;
    const sorted = current.items.sort((a, b) => a.x - b.x);
    lines.push({ page, y: current.y, items: sorted, text: sorted.map((i) => i.str).join(' ') });
  };
  for (const it of items) {
    if (current && Math.abs(current.y - it.y) <= Math.max(2, current.h * 0.4)) {
      current.items.push({ x: it.x, right: it.right, str: it.str });
    } else {
      flush();
      current = { y: it.y, h: it.h, items: [{ x: it.x, right: it.right, str: it.str }] };
    }
  }
  flush();
  return lines;
}

const DATE_DMY = /^(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})$/;
const DATE_YMD = /^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/;
const AMOUNT_RE = /^[-−]?\d{1,3}(?:[.,\s ]\d{3})*(?:[.,]\d{1,2})?[-−]?$|^[-−]?\d+(?:[.,]\d{1,2})?[-−]?$/;

// "23.12.2026", "23/12/26" or "2026.12.23" → "2026-12-23".
export function parseDate(token: string): string | null {
  let y: string, mo: string, d: string;
  const dmy = token.match(DATE_DMY);
  const ymd = token.match(DATE_YMD);
  if (ymd) [, y, mo, d] = ymd;
  else if (dmy) { [, d, mo, y] = dmy; if (y.length === 2) y = `20${y}`; }
  else return null;
  const day = Number(d), month = Number(mo);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

// "1.234,56", "1,234.56", "1 234,56", "178,00", "-540.00" → number (sign kept).
export function parseAmount(token: string): number | null {
  const t = token.replace(/\s| /g, '').replace(/−/g, '-');
  if (!AMOUNT_RE.test(token.trim()) || !/\d/.test(t)) return null;
  const negative = t.startsWith('-') || t.endsWith('-');
  const digits = t.replace(/^-|-$/g, '');
  const lastSep = Math.max(digits.lastIndexOf(','), digits.lastIndexOf('.'));
  // A separator followed by exactly 1–2 digits at the end is the decimal point.
  const hasDecimals = lastSep >= 0 && digits.length - lastSep - 1 <= 2;
  const intPart = (hasDecimals ? digits.slice(0, lastSep) : digits).replace(/[.,]/g, '');
  const value = Number(hasDecimals ? `${intPart}.${digits.slice(lastSep + 1)}` : intPart);
  if (!Number.isFinite(value)) return null;
  return negative ? -value : value;
}

// Money columns always show decimals ("178,00"); reference numbers don't.
const moneyAmount = (str: string) => (/[.,]\d{2}$/.test(str) ? parseAmount(str) : null);
const isTime = (token: string) => /^([01]?\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(token);
const clockTime = (token: string) => token.split(':').slice(0, 2).map((p) => p.padStart(2, '0')).join(':');
const center = (item: TextItem) => (item.x + item.right) / 2;

function classify(text: string): RowKind {
  const key = merchantKey(text);
  if (/\b(atm|bankomat|podiganje|podignuvanje|gotovina|cash withdrawal)\b/.test(key)) return 'atm';
  // Bank charges only; "одржување" alone is also building maintenance, and
  // "paket" also an online shop (paket.mk).
  if (/\b(provizija|nadomestok|kamata|chlenarina|clenarina|bank fee)\b|\bpaket visa\b|\bodrzhuvanje na smetka\b/.test(key)) return 'fee';
  if (/\b(transfer|prenos|nalog|sopstven|own account|standing order|trajen|elektronsko|ostanati plakjanja|ostanato)\b/.test(key)) return 'transfer';
  return 'purchase';
}

// Joins wrapped cell text. Banks wrap after a hyphen ("RAMSTOR-" / "SKOPJE MK"),
// which must stay joined; other breaks were spaces.
function joinWrapped(parts: string[]): string {
  return parts.reduce((acc, part) => (!acc ? part : acc.endsWith('-') ? acc + part : `${acc} ${part}`), '').replace(/\s+/g, ' ').trim();
}

// ── Layout 1: a table with a header row naming the columns ──────────────────
// e.g. Sparkasse: "ред. бр. | Датум на книжењето | Датум на валута | Име на
// Налогодавач/Примач | Опис | Износ: Одлив, Прилив | Провизија | Состојба".
// Cells wrap above and below the row's main line.

const HEADER_WORDS: Record<Exclude<keyof Columns, 'headerBottom'>, string[]> = {
  debit: ['одлив', 'должи', 'задолжување', 'исплата', 'debit', 'debits', 'withdrawal', 'withdrawals'],
  credit: ['прилив', 'побарува', 'одобрување', 'уплата', 'credit', 'credits', 'deposit', 'deposits'],
  fee: ['провизија', 'fee', 'fees'],
  balance: ['состојба', 'салдо', 'balance'],
  description: ['опис', 'description', 'details'],
  party: ['налогодавачпримач', 'примач', 'налогодавач', 'recipient', 'payee', 'counterparty'],
  // "Датум на валута" / "Value date": the date the money actually moved.
  valueDate: ['валута', 'valuta', 'value'],
};

interface Columns {
  debit?: number; credit?: number; fee?: number; balance?: number; // centers of the money columns
  description?: number; party?: number; // centers of the text columns
  valueDate?: number; // center of the value-date column, when the statement has one
  headerBottom: number; // y just below the header
}

function findHeader(lines: StatementLine[]): Columns | null {
  const anchor = lines.find((l) => {
    const words = l.items.map((i) => i.str.toLowerCase().replace(/[^\p{L}]/gu, ''));
    return words.some((w) => HEADER_WORDS.debit.includes(w)) && words.some((w) => HEADER_WORDS.credit.includes(w));
  });
  if (!anchor) return null;
  const cols: Columns = { headerBottom: anchor.y };
  // Headers can stack over several lines ("Датум на / книжењето"); look a little above too.
  for (const line of lines.filter((l) => l.y >= anchor.y && l.y <= anchor.y + 40)) {
    for (const item of line.items) {
      const word = item.str.toLowerCase().replace(/[^\p{L}]/gu, '');
      for (const [col, words] of Object.entries(HEADER_WORDS) as [keyof typeof HEADER_WORDS, string[]][]) {
        if (words.includes(word) && cols[col] === undefined) cols[col] = center(item);
      }
    }
  }
  return cols;
}

/**
 * A row's date: the one under the value-date column ("Датум на валута") when
 * the statement has one; otherwise the earliest it prints (booking and value
 * dates both, the earlier being closer to when you paid).
 */
function rowDate(dates: { date: string; x: number }[], valueColumn: number | undefined): string {
  if (valueColumn !== undefined) {
    return dates.reduce((best, d) => (Math.abs(d.x - valueColumn) < Math.abs(best.x - valueColumn) ? d : best)).date;
  }
  return dates.map((d) => d.date).sort()[0];
}

type MoneyColumn = 'debit' | 'credit' | 'fee' | 'balance';
function moneyColumn(x: number, cols: Columns): MoneyColumn {
  let best: MoneyColumn = 'balance';
  let bestDist = Infinity;
  for (const col of ['debit', 'credit', 'fee', 'balance'] as const) {
    const at = cols[col];
    if (at !== undefined && Math.abs(x - at) < bestDist) { best = col; bestDist = Math.abs(x - at); }
  }
  return best;
}

function parseTableLayout(lines: StatementLine[]): StatementRow[] | null {
  const pages = [...new Set(lines.map((l) => l.page))];
  const rows: StatementRow[] = [];
  let lastCols: Columns | null = null;
  let anyHeader = false;

  for (const page of pages) {
    const pageLines = lines.filter((l) => l.page === page);
    const found = findHeader(pageLines);
    const cols: Columns | null = found ?? (lastCols ? { ...(lastCols as Columns), headerBottom: Infinity } : null);
    if (!cols) continue;
    anyHeader ||= !!found;
    lastCols = cols;
    const body = pageLines.filter((l) => l.y < cols.headerBottom);

    // A transaction's main line has a date and money under Debit or Credit.
    const isAnchor = (l: StatementLine) =>
      l.items.some((i) => i.str.split(/\s+/).some((t) => parseDate(t))) &&
      l.items.some((i) => {
        const v = moneyAmount(i.str);
        return v !== null && v !== 0 && ['debit', 'credit'].includes(moneyColumn(center(i), cols));
      });
    const anchors = body.filter(isAnchor);
    if (anchors.length === 0) continue;

    // Wrapped cell text sits just above or below its main line: attach each
    // other line to the nearest main line, if it's close and carries no
    // dates or money of its own (which would make it a totals or balance line).
    const members = new Map<StatementLine, StatementLine[]>(anchors.map((a) => [a, [a]]));
    for (const line of body) {
      if (members.has(line)) continue;
      if (line.items.some((i) => moneyAmount(i.str) !== null || i.str.split(/\s+/).some((t) => parseDate(t)))) continue;
      let nearest: StatementLine | null = null;
      for (const a of anchors) if (!nearest || Math.abs(a.y - line.y) < Math.abs(nearest.y - line.y)) nearest = a;
      if (nearest && Math.abs(nearest.y - line.y) <= 14) members.get(nearest)!.push(line);
    }

    // Text columns: split at the midpoint between the party and description headers.
    const split = cols.party !== undefined && cols.description !== undefined ? (cols.party + cols.description) / 2 : undefined;
    const firstMoney = Math.min(...(['debit', 'credit'] as const).map((c) => cols[c] ?? Infinity));

    for (const anchor of anchors) {
      const dates: { date: string; x: number }[] = [];
      const party: string[] = [];
      const description: string[] = [];
      let debit = 0, credit = 0;
      let time: string | undefined;
      const noteTime = (t: string) => { if (!time && isTime(t)) time = clockTime(t); };
      // Main line first for dates and money; then all lines top to bottom for text.
      for (const item of anchor.items) {
        const money = moneyAmount(item.str);
        if (money !== null) {
          const col = moneyColumn(center(item), cols);
          if (col === 'debit') debit += Math.abs(money);
          if (col === 'credit') credit += Math.abs(money);
          continue;
        }
        for (const t of item.str.split(/\s+/)) { const d = parseDate(t); if (d) dates.push({ date: d, x: center(item) }); else noteTime(t); }
      }
      const textItems = members.get(anchor)!
        .sort((a, b) => b.y - a.y)
        .flatMap((l) => l.items)
        .filter((i) => moneyAmount(i.str) === null && center(i) < firstMoney - 20);
      for (const item of textItems) {
        item.str.split(/\s+/).forEach(noteTime);
        const tokens = item.str.split(/\s+/).filter((t) => !parseDate(t) && !isTime(t));
        if (tokens.length === 0) continue;
        if (item === anchor.items[0] && /^\d{1,4}$/.test(item.str)) continue; // row number
        const text = tokens.join(' ');
        if (split !== undefined && center(item) < split) party.push(text);
        else description.push(text);
      }
      if (dates.length === 0 || (debit === 0 && credit === 0)) continue;

      const recipient = joinWrapped(party);
      let desc = joinWrapped(description);
      if (desc === recipient) desc = ''; // card payments repeat the merchant in both columns
      rows.push({
        id: `r${rows.length}`,
        date: rowDate(dates, cols.valueDate),
        amount: Math.round((debit || credit) * 100) / 100,
        description: desc,
        ...(recipient ? { recipient } : {}),
        ...(time ? { time } : {}),
        direction: debit ? 'debit' : 'credit',
        kind: classify(`${recipient} ${desc}`),
      });
    }
  }
  return anyHeader && rows.length > 0 ? rows : null;
}

// ── Layout 2 (fallback): one transaction per line, starting with a date ──────
const STOP_LINES = /^(страна|страница|page|вкупно|total|салдо на|почетно салдо|крајно салдо|opening balance|closing balance)/i;

function parseDatedLines(lines: StatementLine[]): StatementRow[] {
  const rows: StatementRow[] = [];
  let open: { row: StatementRow; page: number } | null = null;
  for (const line of lines) {
    const date = parseDate((line.items[0]?.str ?? '').split(/\s+/)[0]);
    if (!date) {
      if (open && open.page === line.page && !STOP_LINES.test(line.text) && !line.items.some((i) => moneyAmount(i.str) !== null)) {
        open.row.description = `${open.row.description} ${line.text}`.trim().slice(0, 300);
      } else {
        open = null;
      }
      continue;
    }
    const descriptionParts: string[] = [];
    const amounts: number[] = [];
    for (const item of line.items) {
      const text = item === line.items[0] ? item.str.split(/\s+/).slice(1).join(' ') : item.str;
      if (!text || parseDate(text)) continue;
      const amount = moneyAmount(text) ?? (/^[-−]/.test(text) ? parseAmount(text) : null);
      if (amount !== null) amounts.push(amount);
      else if (amounts.length === 0) descriptionParts.push(text);
    }
    if (amounts.length === 0) { open = null; continue; }
    // Without a header, a minus sign marks money going out.
    const row: StatementRow = {
      id: `r${rows.length}`,
      date,
      amount: Math.round(Math.abs(amounts[0]) * 100) / 100,
      description: descriptionParts.join(' ').replace(/\s+/g, ' ').trim(),
      direction: amounts[0] < 0 ? 'debit' : 'credit',
      kind: 'purchase',
    };
    rows.push(row);
    open = { row, page: line.page };
  }
  for (const row of rows) row.kind = classify(row.description);
  return rows;
}

// Turns a statement's lines into transactions.
export function parseStatement(lines: StatementLine[]): StatementRow[] {
  return parseTableLayout(lines) ?? parseDatedLines(lines);
}

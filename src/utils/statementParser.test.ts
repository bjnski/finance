import { describe, expect, it } from 'vitest';
import { groupLines, parseAmount, parseDate, parseStatement } from './statementParser';

describe('parseDate', () => {
  it('reads day-first and year-first dates', () => {
    expect(parseDate('23.12.2026')).toBe('2026-12-23');
    expect(parseDate('3/1/26')).toBe('2026-01-03');
    expect(parseDate('2026.12.23')).toBe('2026-12-23');
  });
  it('rejects impossible dates and non-dates', () => {
    expect(parseDate('32.12.2026')).toBeNull();
    expect(parseDate('12.13.2026')).toBeNull();
    expect(parseDate('hello')).toBeNull();
  });
});

describe('parseAmount', () => {
  it('reads European and English thousands separators', () => {
    expect(parseAmount('1.234,56')).toBe(1234.56);
    expect(parseAmount('1,234.56')).toBe(1234.56);
    expect(parseAmount('1 234,56')).toBe(1234.56);
    expect(parseAmount('178,00')).toBe(178);
  });
  it('keeps the sign', () => {
    expect(parseAmount('-540.00')).toBe(-540);
    expect(parseAmount('540,00-')).toBe(-540);
    expect(parseAmount('−12,50')).toBe(-12.5);
  });
  it('treats a trailing 3-digit group as thousands', () => {
    expect(parseAmount('1.234')).toBe(1234);
  });
  it('rejects text', () => {
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('12a')).toBeNull();
  });
});

describe('groupLines', () => {
  it('groups fragments on one baseline, top to bottom and left to right', () => {
    const t = (x: number, y: number, str: string) => ({ x, y, width: str.length * 5, height: 8, str });
    const lines = groupLines(1, [t(200, 700, '178,00'), t(10, 701, '01.12.2026'), t(80, 700, 'TINEX'), t(10, 680, 'Next'), t(50, 690, '  ')]);
    expect(lines.map((l) => l.text)).toEqual(['01.12.2026 TINEX 178,00', 'Next']);
    expect(lines[0].page).toBe(1);
  });
});

describe('parseStatement (table layout)', () => {
  // A made-up statement page: a header row, then two payments, one with a time.
  const t = (x: number, y: number, str: string) => ({ x, y, width: str.length * 5, height: 8, str });
  const page = groupLines(1, [
    t(10, 800, 'Датум'), t(80, 800, 'Примач'), t(200, 800, 'Опис'), t(360, 800, 'Одлив'), t(420, 800, 'Прилив'), t(480, 800, 'Состојба'),
    t(10, 760, '14.12.2026'), t(80, 760, 'KAFE PRIMER'), t(200, 760, 'POS 1234 14:05'), t(360, 760, '150,00'), t(480, 760, '9.850,00'),
    t(10, 730, '15.12.2026'), t(80, 730, 'MARKET PRIMER'), t(200, 730, 'POS 5678'), t(360, 730, '420,00'), t(480, 730, '9.430,00'),
  ]);

  it('keeps the payment time when the row prints one, and leaves it out of the text', () => {
    const rows = parseStatement(page);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ date: '2026-12-14', amount: 150, time: '14:05', direction: 'debit' });
    expect(rows[0].description).not.toContain('14:05');
    expect(rows[1].time).toBeUndefined();
  });
});

describe('parseStatement (value date)', () => {
  // A made-up page with booking and value date columns, as Sparkasse prints them.
  const t = (x: number, y: number, str: string) => ({ x, y, width: str.length * 5, height: 8, str });
  const header = [
    t(80, 812, 'Датум на'), t(160, 812, 'Датум на'),
    t(80, 800, 'книжењето'), t(160, 800, 'валута'), t(240, 800, 'Примач'), t(320, 800, 'Опис'), t(420, 800, 'Одлив'), t(480, 800, 'Прилив'), t(540, 800, 'Состојба'),
  ];

  it('dates each row by its value date, even when it is later than the booking date', () => {
    const rows = parseStatement(groupLines(1, [
      ...header,
      t(80, 760, '30.12.2026 14:27:55'), t(160, 760, '2026.12.29'), t(240, 760, 'KAFE PRIMER'), t(320, 760, 'POS'), t(420, 760, '150,00'), t(540, 760, '9.850,00'),
      t(80, 730, '02.12.2026 09:00:00'), t(160, 730, '2026.12.04'), t(240, 730, 'MARKET PRIMER'), t(320, 730, 'POS'), t(420, 730, '420,00'), t(540, 730, '9.430,00'),
    ]));
    expect(rows.map((r) => r.date)).toEqual(['2026-12-29', '2026-12-04']);
  });

  it('falls back to the earliest date when there is no value-date column', () => {
    const rows = parseStatement(groupLines(1, [
      t(80, 800, 'Датум'), t(240, 800, 'Примач'), t(320, 800, 'Опис'), t(420, 800, 'Одлив'), t(480, 800, 'Прилив'), t(540, 800, 'Состојба'),
      t(80, 760, '05.12.2026'), t(160, 760, '04.12.2026'), t(240, 760, 'KAFE PRIMER'), t(320, 760, 'POS'), t(420, 760, '150,00'), t(540, 760, '9.850,00'),
    ]));
    expect(rows.map((r) => r.date)).toEqual(['2026-12-04']);
  });
});

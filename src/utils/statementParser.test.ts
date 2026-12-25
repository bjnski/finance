import { describe, expect, it } from 'vitest';
import { groupLines, parseAmount, parseDate } from './statementParser';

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

import { afterEach, describe, expect, it, vi } from 'vitest';
import { setLanguage } from '@/i18n/t';
import { daysInMonth, decimalText, defaultDateForMonth, formatDayHeading, formatMonthLabel, formatMonthShort, formatShortDate, ordinal, formatDotDate, formatMKD, todayISO, monthDateBounds, nextMonth, parseDecimal, parseDenars, prevMonth, recentMonths } from './format';

afterEach(() => { vi.useRealTimers(); });

describe('month arithmetic', () => {
  it('crosses year boundaries', () => {
    expect(prevMonth('2026-01')).toBe('2025-12');
    expect(nextMonth('2026-12')).toBe('2027-01');
  });
  it('lists recent months oldest first', () => {
    expect(recentMonths(3, '2026-02')).toEqual(['2025-12', '2026-01', '2026-02']);
  });
  it('knows month lengths, including leap years', () => {
    expect(daysInMonth('2028-02')).toBe(29);
    expect(daysInMonth('2026-02')).toBe(28);
    expect(monthDateBounds('2026-04')).toEqual({ min: '2026-04-01', max: '2026-04-30' });
  });
});

describe('formatMKD', () => {
  it('rounds and uses a dot for thousands', () => {
    expect(formatMKD(1500)).toBe('1.500 ден');
    expect(formatMKD(1234.6)).toBe('1.235 ден');
    expect(formatMKD(0)).toBe('0 ден');
  });
});

describe('local dates', () => {
  it('uses the local day just after midnight, not the UTC one', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 1, 0, 30)); // 1 Dec, 00:30 local time
    expect(todayISO()).toBe('2026-12-01');
    expect(defaultDateForMonth('2026-12')).toBe('2026-12-01');
    expect(defaultDateForMonth('2026-11')).toBe('2026-11-01');
  });
  it('formats dates the way the bank prints them', () => {
    expect(formatDotDate('2026-12-23')).toBe('23.12.2026');
  });
});

describe('typed numbers with a decimal comma or point', () => {
  it('reads a comma as the decimal, as a Macedonian keyboard types it', () => {
    expect(parseDecimal('12,5')).toBe(12.5);
    expect(parseDecimal('0,99')).toBe(0.99);
    expect(parseDecimal('61,53')).toBe(61.53);
  });

  it('reads a point as the decimal too', () => {
    expect(parseDecimal('12.5')).toBe(12.5);
    expect(parseDecimal('1500')).toBe(1500);
  });

  it('takes the last mark as the decimal when both are there, and drops spaces', () => {
    expect(parseDecimal('1.234,56')).toBe(1234.56);
    expect(parseDecimal('1,234.56')).toBe(1234.56);
    expect(parseDecimal('1 234,5')).toBe(1234.5);
    expect(parseDecimal('1.234.567')).toBe(1234567);
    expect(parseDecimal('12.500')).toBe(12500); // as amounts are written
    expect(parseDecimal('12,500')).toBe(12.5);
    expect(parseDecimal('12.50')).toBe(12.5);
  });

  it('refuses what isn’t a number', () => {
    for (const bad of ['', ' ', ',', 'abc', '12a', '-5', '1,2,3.4.5x']) expect(parseDecimal(bad)).toBeNull();
  });

  it('rounds to whole denars where denars are asked for', () => {
    expect(parseDenars('1.234,6')).toBe(1235);
    expect(parseDenars('99,4')).toBe(99);
  });
});

describe('decimalText', () => {
  it('gives back at most two decimals with a comma', () => {
    expect(decimalText(25)).toBe('25');
    expect(decimalText(12.5)).toBe('12,5');
    expect(decimalText(61.61538)).toBe('61,62');
  });
  it('reads back as the same number', () => {
    expect(parseDecimal(decimalText(1234.56))).toBe(1234.56);
  });
});

describe('in Macedonian', () => {
  afterEach(() => setLanguage('en'));
  it('writes months and days in Macedonian', () => {
    setLanguage('mk');
    expect(formatMonthLabel('2026-12')).toBe('Декември 2026');
    expect(formatMonthShort('2026-05', true)).toBe('мај 26');
    expect(formatMonthShort('2026-08')).toBe('авг'); // not cut like a year's "г."
    expect(formatDayHeading('2026-12-30', '2026-12-30')).toBe('Денес');
    expect(formatShortDate('2026-12-03')).toBe('3 дек.');
  });
  it('writes ordinals in Macedonian', () => {
    setLanguage('mk');
    expect([1, 2, 3, 7, 8, 11, 12, 21, 22, 27].map(ordinal)).toEqual(['1-ви', '2-ри', '3-ти', '7-ми', '8-ми', '11-ти', '12-ти', '21-ви', '22-ри', '27-ми']);
  });
  it('stays English by default', () => {
    expect(formatMonthLabel('2026-12')).toBe('December 2026');
    expect(ordinal(22)).toBe('22nd');
  });
});

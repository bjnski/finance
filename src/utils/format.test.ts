import { afterEach, describe, expect, it, vi } from 'vitest';
import { daysInMonth, formatMKD, monthDateBounds, nextMonth, prevMonth, recentMonths } from './format';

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

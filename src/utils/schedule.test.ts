import { describe, expect, it } from 'vitest';
import type { ScheduledItem } from '@/db/types';
import { expense } from '@/test/fixtures';
import type { Recurring } from './analysis';
import {
  activeIn, calendarWeeks, dueDate, matchOccurrence, occurrencesIn, resolveOccurrences, summarise, unscheduled,
} from './schedule';

const rent: ScheduledItem = { id: 'rent', kind: 'expense', amount: 18000, description: 'Rent', categoryId: 'home', dayOfMonth: 1, startMonth: '2026-10' };
const phone: ScheduledItem = { id: 'phone', kind: 'expense', amount: 1499, description: 'A1 Internet', categoryId: 'bills', dayOfMonth: 31, startMonth: '2026-01', endMonth: '2026-12' };
const pay: ScheduledItem = { id: 'pay', kind: 'income', amount: 60000, description: 'Salary', accountId: 'me', dayOfMonth: 25, startMonth: '2026-01' };

describe('schedule', () => {
  it('applies from the start month up to an end month', () => {
    expect(activeIn(rent, '2026-09')).toBe(false);
    expect(activeIn(rent, '2027-05')).toBe(true);
    expect(activeIn(phone, '2027-01')).toBe(false);
  });

  it('puts the 31st on the last day of shorter months', () => {
    expect(dueDate(phone, '2026-11')).toBe('2026-11-30');
    expect(dueDate(phone, '2027-02')).toBe('2027-02-28');
    expect(dueDate(rent, '2026-12')).toBe('2026-12-01');
  });

  it('lists a month’s occurrences by date', () => {
    expect(occurrencesIn([phone, pay, rent], '2026-12').map((o) => o.date)).toEqual(['2026-12-01', '2026-12-25', '2026-12-31']);
  });

  it('finds the entry that records an occurrence: near the date, about the amount, same category or words', () => {
    const o = { item: phone, date: '2026-12-31' };
    expect(matchOccurrence(o, [expense({ amount: 1499, date: '2026-12-29', categoryId: 'other', description: 'A1 internet dec' })])).toBeDefined();
    expect(matchOccurrence(o, [expense({ amount: 1499, date: '2026-12-29', categoryId: 'bills' })])).toBeDefined();
    expect(matchOccurrence(o, [expense({ amount: 1499, date: '2026-12-20', categoryId: 'bills' })])).toBeUndefined(); // too early
    expect(matchOccurrence(o, [expense({ amount: 2500, date: '2026-12-31', categoryId: 'bills' })])).toBeUndefined(); // other amount
    expect(matchOccurrence(o, [expense({ amount: 1499, date: '2026-12-31', categoryId: 'food', description: 'Pizza' })])).toBeUndefined();
  });

  it('marks each occurrence recorded, due or upcoming, using an entry once', () => {
    const twin: ScheduledItem = { ...phone, id: 'twin' };
    const entries = [expense({ amount: 18000, date: '2026-12-02', categoryId: 'home' }), expense({ amount: 1499, date: '2026-12-30', categoryId: 'bills' })];
    const extras = [{ id: 'x', amount: 60000, note: 'salary' }];
    const states = resolveOccurrences([rent, phone, twin, pay], '2026-12', entries, extras, '2026-12-20').map((o) => [o.item.id, o.status.state]);
    expect(states).toEqual([['rent', 'recorded'], ['pay', 'recorded'], ['phone', 'recorded'], ['twin', 'upcoming']]);
    const dueSoon = resolveOccurrences([phone], '2026-12', [], [], '2026-12-29');
    expect(dueSoon[0].status.state).toBe('due');
  });

  it('adds up the month’s schedule', () => {
    const resolved = resolveOccurrences([rent, phone, pay], '2026-12', [expense({ amount: 18000, date: '2026-12-01', categoryId: 'home' })], [], '2026-12-10');
    expect(summarise(resolved)).toEqual({ income: 60000, expenses: 19499, net: 40501, recorded: 18000, outstanding: 61499 });
  });

  it('lays the month out in Monday-first weeks', () => {
    const weeks = calendarWeeks('2026-12'); // 1 Dec 2026 is a Tuesday
    expect(weeks[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    const lastWeek = weeks[weeks.length - 1].filter(Boolean);
    expect(lastWeek[lastWeek.length - 1]).toBe('2026-12-31');
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });

  it('suggests only detected payments nothing scheduled covers', () => {
    const detected: Recurring[] = [
      { key: 'a', label: 'A1 Internet', categoryId: 'bills', monthly: 1499, day: 30, monthsSeen: 6, paidThisMonth: true },
      { key: 'b', label: 'Netflix', categoryId: 'subs', monthly: 599, day: 3, monthsSeen: 5, paidThisMonth: false },
    ];
    expect(unscheduled(detected, [phone]).map((r) => r.label)).toEqual(['Netflix']);
  });
});

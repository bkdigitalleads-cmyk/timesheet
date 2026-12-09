/**
 * Weeks and pay periods, as calendar dates. Pure, checked by `npm test`.
 *
 *  - weekly:      seven days from the start weekday the person picks
 *  - biweekly:    fourteen days, counted from a start date the person picks
 *                 (any first day of a pay period, past or future)
 *  - semimonthly: twice a month, from day N and day N + 15 (N from 1 to 13,
 *                 so both start days exist in every month: 1 and 16, 5 and 20)
 *  - monthly:     from day N of each month to the day before day N of the
 *                 next (N from 1 to 28, so it exists in every month)
 *
 * A period runs from its first date up to, not including, the first date
 * of the next one, so periods never overlap and never leave a gap. A
 * shift counts in the period (and the day, and the week) it starts in.
 */
import type { DayKey } from './time.ts';
import { addDays, dayNumber, isDayKey, keyFromParts, parseDayKey, startOfDay, weekdayOf } from './time.ts';

export type PeriodKind = 'weekly' | 'biweekly' | 'semimonthly' | 'monthly';

export type PeriodRule =
  | { kind: 'weekly'; weekStart: number }
  | { kind: 'biweekly'; anchor: DayKey }
  | { kind: 'semimonthly'; day: number }
  | { kind: 'monthly'; day: number };

export interface Period {
  /** The first date in the period. */
  from: DayKey;
  /** The first date after it (exclusive). */
  to: DayKey;
}

export const SEMIMONTHLY_DAYS = { min: 1, max: 13 };
export const MONTHLY_DAYS = { min: 1, max: 28 };

export const PERIOD_KINDS: { id: PeriodKind; label: string }[] = [
  { id: 'weekly', label: 'Every week' },
  { id: 'biweekly', label: 'Every two weeks' },
  { id: 'semimonthly', label: 'Twice a month' },
  { id: 'monthly', label: 'Every month' },
];

const clampInt = (v: number, lo: number, hi: number, d: number) => (Number.isInteger(v) && v >= lo && v <= hi ? v : d);

/** A rule read back from storage; anything odd becomes a sensible default. */
export function cleanRule(v: any, weekStart = 0): PeriodRule {
  if (v && v.kind === 'biweekly' && isDayKey(v.anchor)) return { kind: 'biweekly', anchor: v.anchor };
  if (v && v.kind === 'semimonthly') return { kind: 'semimonthly', day: clampInt(Number(v.day), SEMIMONTHLY_DAYS.min, SEMIMONTHLY_DAYS.max, 1) };
  if (v && v.kind === 'monthly') return { kind: 'monthly', day: clampInt(Number(v.day), MONTHLY_DAYS.min, MONTHLY_DAYS.max, 1) };
  return { kind: 'weekly', weekStart: clampInt(Number(v?.weekStart ?? weekStart), 0, 6, 0) };
}

/** The seven days starting on `weekStart` (0 Sunday to 6 Saturday) that hold `day`. */
export function weekContaining(weekStart: number, day: DayKey): Period {
  const back = (weekdayOf(day) - weekStart + 7) % 7;
  const from = addDays(day, -back);
  return { from, to: addDays(from, 7) };
}

/** The pay period that holds `day`. */
export function periodContaining(rule: PeriodRule, day: DayKey): Period {
  const p = parseDayKey(day);
  if (!p) throw new Error(`Not a date: ${day}`);
  switch (rule.kind) {
    case 'weekly':
      return weekContaining(rule.weekStart, day);
    case 'biweekly': {
      const diff = dayNumber(day) - dayNumber(rule.anchor);
      const from = addDays(rule.anchor, Math.floor(diff / 14) * 14);
      return { from, to: addDays(from, 14) };
    }
    case 'semimonthly': {
      const a = rule.day;
      const b = a + 15;
      if (p.d >= b) return { from: keyFromParts(p.y, p.m, b), to: keyFromParts(p.y, p.m + 1, a) };
      if (p.d >= a) return { from: keyFromParts(p.y, p.m, a), to: keyFromParts(p.y, p.m, b) };
      return { from: keyFromParts(p.y, p.m - 1, b), to: keyFromParts(p.y, p.m, a) };
    }
    case 'monthly': {
      const a = rule.day;
      if (p.d >= a) return { from: keyFromParts(p.y, p.m, a), to: keyFromParts(p.y, p.m + 1, a) };
      return { from: keyFromParts(p.y, p.m - 1, a), to: keyFromParts(p.y, p.m, a) };
    }
  }
}

/** The period `n` steps after `p` (n = -1 for the one before). */
export function stepPeriod(rule: PeriodRule, p: Period, n: number): Period {
  let cur = p;
  for (let i = 0; i < Math.abs(n); i++) cur = n > 0 ? periodContaining(rule, cur.to) : periodContaining(rule, addDays(cur.from, -1));
  return cur;
}

/** The week used for weekly overtime and the week view: a biweekly period's weeks follow its start date's weekday. */
export function workweekStart(rule: PeriodRule, weekStart: number): number {
  return rule.kind === 'biweekly' ? weekdayOf(rule.anchor) : rule.kind === 'weekly' ? rule.weekStart : weekStart;
}

/** The instants a period covers: from its first local midnight to the next period's. */
export function periodBounds(p: Period): { start: number; end: number } {
  return { start: startOfDay(p.from), end: startOfDay(p.to) };
}

/** The dates in a period, in order. */
export function periodDays(p: Period): DayKey[] {
  const out: DayKey[] = [];
  for (let d = p.from; d < p.to; d = addDays(d, 1)) out.push(d);
  return out;
}

/** True when the date is in the period. Dates compare as text. */
export function inPeriod(p: Period, day: DayKey): boolean {
  return day >= p.from && day < p.to;
}

export function samePeriod(a: Period, b: Period): boolean {
  return a.from === b.from && a.to === b.to;
}

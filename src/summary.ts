/**
 * What the Hours tab and the Clock tab show for a week or a pay period:
 * the minutes on each day, the shifts, and the totals with regular,
 * overtime and gross pay. Pure, checked by `npm test`; the screens only
 * draw it.
 */
import type { DayKey } from './time.ts';
import { dayKeyOf, workedMinutes } from './time.ts';
import type { Job, Shift } from './shifts.ts';
import type { Period, PeriodRule } from './periods.ts';
import { periodContaining, periodDays, stepPeriod, weekContaining, workweekStart } from './periods.ts';
import type { OvertimeRules, Split, Totals } from './pay.ts';
import { splitShifts, totalsFor } from './pay.ts';

export interface DayLine {
  day: DayKey;
  minutes: number;
  shifts: Shift[];
}

export interface Summary {
  period: Period;
  days: DayLine[];
  totals: Totals;
  splits: Map<string, Split>;
  /** Weeks inside a longer period, with their minutes (for a period of more than seven days). */
  weeks: { from: DayKey; minutes: number }[];
  /** True when some job in it has no hourly rate yet. */
  missingRate: boolean;
}

/** Every split for every shift, by the workweek in force. */
export function allSplits(shifts: Shift[], rule: PeriodRule, weekStart: number, overtime: OvertimeRules | null, now: number): Map<string, Split> {
  return splitShifts(shifts, overtime, workweekStart(rule, weekStart), now);
}

/** The period `offset` steps from the one holding `today` (0 = current, -1 = the one before). */
export function periodAt(rule: PeriodRule, today: DayKey, offset: number): Period {
  return stepPeriod(rule, periodContaining(rule, today), offset);
}

export function summarize(opts: {
  shifts: Shift[];
  jobs: Job[];
  splits: Map<string, Split>;
  period: Period;
  multiplier: number;
  weekStart: number;
  /** Only this job, or every job when null. */
  jobId: string | null;
  now: number;
}): Summary {
  const mine = opts.jobId ? opts.shifts.filter((s) => s.jobId === opts.jobId) : opts.shifts;
  const rates: Record<string, number> = {};
  for (const j of opts.jobs) rates[j.id] = j.rateCents;
  const totals = totalsFor(mine, opts.splits, rates, opts.multiplier, opts.period.from, opts.period.to);
  const days = periodDays(opts.period).map((day) => {
    const list = mine.filter((s) => dayKeyOf(s.start) === day).sort((a, b) => a.start - b.start);
    return { day, minutes: totals.byDay[day] ?? 0, shifts: list };
  });
  const weeks: { from: DayKey; minutes: number }[] = [];
  if (days.length > 7)
    for (const d of days) {
      const from = weekContaining(opts.weekStart, d.day).from;
      const w = weeks.find((x) => x.from === from);
      if (w) w.minutes += d.minutes;
      else weeks.push({ from: from < opts.period.from ? opts.period.from : from, minutes: d.minutes });
    }
  const used = new Set(mine.filter((s) => dayKeyOf(s.start) >= opts.period.from && dayKeyOf(s.start) < opts.period.to).map((s) => s.jobId));
  const missingRate = opts.jobs.some((j) => used.has(j.id) && j.rateCents <= 0);
  return { period: opts.period, days, totals, splits: opts.splits, weeks, missingRate };
}

/** Minutes worked today (shifts that start today), with a running one up to now. */
export function todayMinutes(shifts: Shift[], today: DayKey, now: number): number {
  return shifts.filter((s) => dayKeyOf(s.start) === today).reduce((a, s) => a + workedMinutes(s, now), 0);
}

/** The most recent finished shift, for the line under the Clock in button. */
export function lastFinished(shifts: Shift[]): Shift | null {
  let best: Shift | null = null;
  for (const s of shifts) if (s.end != null && (!best || s.start > best.start)) best = s;
  return best;
}

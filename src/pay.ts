/**
 * Regular and overtime minutes, and gross pay. Pure, checked by `npm test`.
 *
 * Overtime rules are the person's own setting, not a statement of any law:
 *  - daily: minutes past N hours (8 by default) in one day are overtime
 *  - weekly: regular minutes past N hours (40 by default) in one week
 *  - both: the daily rule first; minutes already counted as daily overtime
 *    do not count again toward the weekly hours, so nothing is paid twice
 *  - one multiplier for both (1.5 by default), kept in hundredths (150)
 * Each job is counted on its own (two employers each count their own
 * hours). Minutes are taken in the order they were worked: a shift counts
 * on the day and in the week it starts. Pay is the job's hourly rate
 * (whole cents) times the minutes, overtime times the multiplier, worked
 * out in whole numbers and rounded half up to the cent once per job per
 * period, so a total never drifts from rounding parts.
 *
 * Every figure is an estimate of gross pay from the hours and rate typed
 * into the app. It says nothing about tax, deductions or what an employer
 * owes.
 */
import type { DayKey } from './time.ts';
import { dayKeyOf, workedMinutes } from './time.ts';
import { weekContaining } from './periods.ts';

export interface OvertimeRules {
  daily: boolean;
  /** Minutes in a day before overtime (480 = 8 hours). */
  dailyAfter: number;
  weekly: boolean;
  /** Regular minutes in a week before overtime (2400 = 40 hours). */
  weeklyAfter: number;
  /** The overtime multiplier in hundredths: 150 is time and a half. */
  multiplier: number;
}

export const DEFAULT_OVERTIME: OvertimeRules = { daily: false, dailyAfter: 8 * 60, weekly: true, weeklyAfter: 40 * 60, multiplier: 150 };
export const MULTIPLIERS = [125, 150, 175, 200];
export const DAILY_AFTER_CHOICES = [8 * 60, 10 * 60, 12 * 60];
export const WEEKLY_AFTER_CHOICES = [35 * 60, 37.5 * 60, 40 * 60, 44 * 60];

export function cleanOvertime(v: any): OvertimeRules {
  const d = DEFAULT_OVERTIME;
  if (!v || typeof v !== 'object') return { ...d };
  const int = (x: any, lo: number, hi: number, def: number) => {
    const n = Math.round(Number(x));
    return Number.isFinite(n) && n >= lo && n <= hi ? n : def;
  };
  return {
    daily: v.daily === true,
    dailyAfter: int(v.dailyAfter, 60, 24 * 60, d.dailyAfter),
    weekly: v.weekly === undefined ? d.weekly : v.weekly === true,
    weeklyAfter: int(v.weeklyAfter, 60, 7 * 24 * 60, d.weeklyAfter),
    multiplier: int(v.multiplier, 100, 300, d.multiplier),
  };
}

/** "1.5x" */
export function multiplierText(m100: number): string {
  return `${Number((m100 / 100).toFixed(2))}x`;
}

export interface Split {
  regular: number;
  overtime: number;
}

export interface ShiftLike {
  id: string;
  jobId: string;
  start: number;
  end: number | null;
  breakMin: number;
}

/**
 * Regular and overtime minutes for each shift. `rules` null (overtime
 * off, or not on Pro) makes every minute regular. `weekStart` is the
 * first day of the workweek for the weekly rule (0 Sunday to 6 Saturday).
 * A running shift counts up to `now`. Pass every shift of the weeks you
 * need (the caller loads a week either side), then pick the ones you show.
 */
export function splitShifts(shifts: ShiftLike[], rules: OvertimeRules | null, weekStart: number, now: number): Map<string, Split> {
  const out = new Map<string, Split>();
  const sorted = [...shifts].sort((a, b) => a.start - b.start || (a.id < b.id ? -1 : 1));
  const dayUsed = new Map<string, number>();
  const weekRegular = new Map<string, number>();
  for (const s of sorted) {
    const minutes = workedMinutes(s, now);
    if (!rules || (!rules.daily && !rules.weekly)) {
      out.set(s.id, { regular: minutes, overtime: 0 });
      continue;
    }
    const day = dayKeyOf(s.start);
    const dk = `${s.jobId}|${day}`;
    const wk = `${s.jobId}|${weekContaining(weekStart, day).from}`;
    const before = dayUsed.get(dk) ?? 0;
    dayUsed.set(dk, before + minutes);
    const dailyOt = rules.daily ? Math.max(0, before + minutes - Math.max(before, rules.dailyAfter)) : 0;
    let regular = minutes - dailyOt;
    const wBefore = weekRegular.get(wk) ?? 0;
    const weeklyOt = rules.weekly ? Math.max(0, wBefore + regular - Math.max(wBefore, rules.weeklyAfter)) : 0;
    regular -= weeklyOt;
    weekRegular.set(wk, wBefore + regular);
    out.set(s.id, { regular, overtime: dailyOt + weeklyOt });
  }
  return out;
}

/** Gross pay in cents for minutes at a rate in cents an hour, overtime at the multiplier (hundredths), rounded half up once. */
export function grossCents(regular: number, overtime: number, rateCents: number, multiplier: number): number {
  const rate = Math.max(0, Math.round(rateCents));
  const hundredthCentMinutes = Math.round(regular) * rate * 100 + Math.round(overtime) * rate * Math.round(multiplier);
  return Math.floor(hundredthCentMinutes / 6000 + 0.5 + 1e-9);
}

export interface JobTotal {
  minutes: number;
  regular: number;
  overtime: number;
  cents: number;
  shifts: number;
}

export interface Totals extends JobTotal {
  /** Minutes on each date, by the day each shift starts. */
  byDay: Record<DayKey, number>;
  byJob: Record<string, JobTotal>;
}

/**
 * Totals for the shifts that start on a date from `from` up to `to`
 * (exclusive), with the splits from splitShifts. Pay is rounded once per job.
 */
export function totalsFor(
  shifts: ShiftLike[],
  splits: Map<string, Split>,
  rates: Record<string, number>,
  multiplier: number,
  from: DayKey,
  to: DayKey
): Totals {
  const byDay: Record<DayKey, number> = {};
  const byJob: Record<string, JobTotal> = {};
  for (const s of shifts) {
    const day = dayKeyOf(s.start);
    if (day < from || day >= to) continue;
    const sp = splits.get(s.id) ?? { regular: 0, overtime: 0 };
    const m = sp.regular + sp.overtime;
    byDay[day] = (byDay[day] ?? 0) + m;
    const j = (byJob[s.jobId] ??= { minutes: 0, regular: 0, overtime: 0, cents: 0, shifts: 0 });
    j.minutes += m;
    j.regular += sp.regular;
    j.overtime += sp.overtime;
    j.shifts += 1;
  }
  const all: JobTotal = { minutes: 0, regular: 0, overtime: 0, cents: 0, shifts: 0 };
  for (const [id, j] of Object.entries(byJob)) {
    j.cents = grossCents(j.regular, j.overtime, rates[id] ?? 0, multiplier);
    all.minutes += j.minutes;
    all.regular += j.regular;
    all.overtime += j.overtime;
    all.cents += j.cents;
    all.shifts += j.shifts;
  }
  return { ...all, byDay, byJob };
}

// ---------- money ----------

/**
 * A typed amount to whole cents: "18.50", "18,50", "$18.5", "1,234.50",
 * "1.234,50". Null for anything that is not a sensible hourly rate.
 */
export function parseMoney(text: string): number | null {
  let s = String(text ?? '').replace(/[^\d.,]/g, '');
  if (!s || !/\d/.test(s)) return null;
  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  const dec = Math.max(lastDot, lastComma);
  let whole = s;
  let frac = '';
  // The last separator is the decimal point when one or two digits follow it.
  if (dec >= 0 && s.length - dec - 1 >= 1 && s.length - dec - 1 <= 2) {
    whole = s.slice(0, dec);
    frac = s.slice(dec + 1);
  }
  whole = whole.replace(/[.,]/g, '');
  if (!/^\d*$/.test(whole) || !/^\d*$/.test(frac)) return null;
  const cents = Number(whole || '0') * 100 + Number((frac + '00').slice(0, 2));
  if (!Number.isFinite(cents) || cents > 100_000_00) return null;
  return cents;
}

/** "$18.50" in the phone's currency and format. */
export function formatMoney(cents: number, currency: string | null, locale = 'en-US'): string {
  const v = Math.round(cents) / 100;
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency: currency || 'USD' }).format(v);
  } catch {
    return `${v.toFixed(2)}`;
  }
}

/** "18.50" for a field. */
export function moneyField(cents: number): string {
  return cents > 0 ? (Math.round(cents) / 100).toFixed(2) : '';
}

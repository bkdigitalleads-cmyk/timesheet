/**
 * The person's settings, kept as one JSON value in the kv table, with a
 * forgiving reader: anything missing or unreadable falls back to the
 * default, so an old or damaged value never stops the app. Pure, checked
 * by `npm test`.
 */
import type { HoursStyle } from './time.ts';
import type { OvertimeRules } from './pay.ts';
import { cleanOvertime, DEFAULT_OVERTIME } from './pay.ts';
import type { PeriodRule } from './periods.ts';
import { cleanRule } from './periods.ts';
import { cleanText, NAME_MAX } from './shifts.ts';

export interface Prefs {
  /** The person's own name, printed at the top of the timesheet. */
  name: string;
  /** The first day of the week view (0 Sunday to 6 Saturday). */
  weekStart: number;
  /** How pay periods run (Pro; the free plan uses the week). */
  period: PeriodRule;
  /** Whether overtime is on, and its rules (Pro). */
  overtimeOn: boolean;
  overtime: OvertimeRules;
  hoursStyle: HoursStyle;
  /** Face ID lock (Pro). */
  lock: boolean;
  /** The job Clock in uses. */
  jobId: string | null;
}

export const PREFS_KEY = 'prefs';

/** Monday-first countries start the week on Monday; the US, Canada, Mexico and others on Sunday. */
export function defaultWeekStart(region: string | null): number {
  return region != null && ['US', 'CA', 'MX', 'BR', 'JP', 'PH', 'IL', 'KR', 'TW', 'HK', 'IN', 'ZA', 'CO', 'PE', 'VE', 'GT', 'PR', 'SA'].includes(region.toUpperCase()) ? 0 : 1;
}

export function defaultPrefs(region: string | null): Prefs {
  const weekStart = defaultWeekStart(region);
  return {
    name: '',
    weekStart,
    period: { kind: 'weekly', weekStart },
    overtimeOn: false,
    overtime: { ...DEFAULT_OVERTIME },
    hoursStyle: 'hm',
    lock: false,
    jobId: null,
  };
}

export function parsePrefs(json: string | null, region: string | null): Prefs {
  const d = defaultPrefs(region);
  if (!json) return d;
  let v: any;
  try {
    v = JSON.parse(json);
  } catch {
    return d;
  }
  if (!v || typeof v !== 'object') return d;
  const weekStart = Number.isInteger(v.weekStart) && v.weekStart >= 0 && v.weekStart <= 6 ? v.weekStart : d.weekStart;
  return {
    name: typeof v.name === 'string' ? cleanText(v.name, NAME_MAX) : '',
    weekStart,
    period: v.period ? cleanRule(v.period, weekStart) : { kind: 'weekly', weekStart },
    overtimeOn: v.overtimeOn === true,
    overtime: cleanOvertime(v.overtime),
    hoursStyle: v.hoursStyle === 'decimal' ? 'decimal' : 'hm',
    lock: v.lock === true,
    jobId: typeof v.jobId === 'string' && v.jobId ? v.jobId : null,
  };
}

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

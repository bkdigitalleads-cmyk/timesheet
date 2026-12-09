/**
 * One timesheet: a job's finished shifts in one period, with the person's
 * name, the job, the rate and the totals. The PDF (pdf/layout.ts) and the
 * CSV (csv.ts) are both drawn from this, so they always agree. Pure,
 * checked by `npm test`.
 */
import type { DayKey } from './time.ts';
import { dayKeyOf, workedMinutes } from './time.ts';
import type { Job, Shift } from './shifts.ts';
import type { Period } from './periods.ts';
import type { OvertimeRules, Split } from './pay.ts';
import { totalsFor, type JobTotal } from './pay.ts';

export interface SheetRow {
  id: string;
  day: DayKey;
  start: number;
  end: number;
  breakMin: number;
  minutes: number;
  regular: number;
  overtime: number;
  note: string;
}

export interface Sheet {
  name: string;
  jobName: string;
  period: Period;
  rateCents: number;
  currency: string | null;
  locale: string;
  rows: SheetRow[];
  totals: JobTotal;
  /** Null when overtime is off (or not on Pro): every minute is regular and no overtime column shows. */
  overtime: OvertimeRules | null;
  /** Shifts in the period left off because they are still running. */
  running: number;
}

export function buildSheet(opts: {
  name: string;
  job: Job;
  period: Period;
  shifts: Shift[];
  splits: Map<string, Split>;
  overtime: OvertimeRules | null;
  currency: string | null;
  locale: string;
}): Sheet {
  const inPeriod = opts.shifts.filter((s) => s.jobId === opts.job.id && dayKeyOf(s.start) >= opts.period.from && dayKeyOf(s.start) < opts.period.to);
  const done = inPeriod.filter((s) => s.end != null).sort((a, b) => a.start - b.start);
  const rows: SheetRow[] = done.map((s) => {
    const sp = opts.splits.get(s.id) ?? { regular: workedMinutes(s, s.end!), overtime: 0 };
    return { id: s.id, day: dayKeyOf(s.start), start: s.start, end: s.end!, breakMin: s.breakMin, minutes: sp.regular + sp.overtime, regular: sp.regular, overtime: sp.overtime, note: s.note };
  });
  const t = totalsFor(done, opts.splits, { [opts.job.id]: opts.job.rateCents }, opts.overtime?.multiplier ?? 100, opts.period.from, opts.period.to);
  return {
    name: opts.name.trim(),
    jobName: opts.job.name,
    period: opts.period,
    rateCents: opts.job.rateCents,
    currency: opts.currency,
    locale: opts.locale,
    rows,
    totals: t.byJob[opts.job.id] ?? { minutes: 0, regular: 0, overtime: 0, cents: 0, shifts: 0 },
    overtime: opts.overtime,
    running: inPeriod.length - done.length,
  };
}

/** The line printed on every PDF and CSV, and shown under pay on screen. */
export const PAY_NOTE = 'Gross pay is an estimate from the hours and rate entered. It is not a payslip and does not include tax or deductions.';

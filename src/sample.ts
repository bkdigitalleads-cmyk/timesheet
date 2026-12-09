/**
 * The sample week: five made-up weekday shifts in the current week, with
 * unpaid breaks, a long Thursday and a little over 40 hours, so the week
 * view, overtime and the PDF have something real to show. Settings, Add a
 * sample week (for App Review and for trying the app); Remove the sample
 * week takes out exactly these and nothing else. Pure and deterministic.
 */
import type { Period } from './periods.ts';
import { periodDays } from './periods.ts';
import type { Shift } from './shifts.ts';
import { typedShift, weekdayOf } from './time.ts';

/** [start minute, end minute, break minutes, note] for Monday to Friday. 42h 17m in all. */
export const SAMPLE_DAYS: [number, number, number, string][] = [
  [7 * 60 + 58, 16 * 60 + 32, 30, ''],
  [8 * 60, 17 * 60 + 15, 30, ''],
  [7 * 60 + 55, 16 * 60 + 30, 30, ''],
  [8 * 60 + 2, 18 * 60 + 10, 45, 'Stayed for the delivery'],
  [8 * 60, 16 * 60 + 30, 30, ''],
];

/** The sample shifts for the weekdays (Monday to Friday) of `week`, on job `jobId`. */
export function sampleWeek(week: Period, jobId: string, now: number): Shift[] {
  const out: Shift[] = [];
  for (const day of periodDays(week)) {
    const wd = weekdayOf(day);
    if (wd < 1 || wd > 5) continue;
    const [s, e, b, note] = SAMPLE_DAYS[wd - 1];
    const t = typedShift(day, s, e);
    out.push({ id: `sample-${day}`, jobId, start: t.start, end: t.end, breakMin: b, note, sample: true, createdAt: now, updatedAt: now });
  }
  return out;
}

/** The rate a sample week gives a job that has none yet, so pay shows: $18.00 an hour. */
export const SAMPLE_RATE_CENTS = 1800;

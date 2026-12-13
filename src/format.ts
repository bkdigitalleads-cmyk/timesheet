/**
 * Dates and times in the phone's own format (Intl with the phone's
 * locale). Pure, checked by `npm test`. A date may be an instant or a
 * calendar date ("2026-12-07"); a calendar date is shown as itself, never
 * moved by a clock change.
 */
import type { DayKey } from './time.ts';
import { addDays, atLocal, dayKeyOf, DAY, decimalHours } from './time.ts';

function fmt(locale: string, opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  try {
    return new Intl.DateTimeFormat(locale, opts);
  } catch {
    return new Intl.DateTimeFormat('en-US', opts);
  }
}

/** Noon on the date, so formatting never slips a day. `shift` moves it by whole days first. */
function instant(d: DayKey | number, shift = 0): number {
  if (typeof d === 'number') return shift ? d + shift * DAY : d;
  return atLocal(shift ? addDays(d, shift) : d, 12 * 60);
}

/** True when the phone shows 12 hour times (8:30 AM). */
export function uses12h(locale = 'en-US'): boolean {
  try {
    return fmt(locale, { hour: 'numeric' }).resolvedOptions().hour12 === true;
  } catch {
    return true;
  }
}

/** "8:05 AM" / "08:05". */
export function formatTime(ms: number, locale = 'en-US'): string {
  // Plain spaces: newer Intl puts a narrow no-break space before AM, which spreadsheets show oddly.
  return fmt(locale, { hour: 'numeric', minute: '2-digit' }).format(ms).replace(/[\u202f\u00a0]/g, ' ');
}

/** "Dec 7" */
export function formatShortDate(d: DayKey | number, locale = 'en-US', shift = 0): string {
  return fmt(locale, { month: 'short', day: 'numeric' }).format(instant(d, shift));
}

/** "Dec 7, 2026" */
export function formatDate(d: DayKey | number, locale = 'en-US', shift = 0): string {
  return fmt(locale, { month: 'short', day: 'numeric', year: 'numeric' }).format(instant(d, shift));
}

/** "December 2026" */
export function formatMonth(d: DayKey, locale = 'en-US'): string {
  return fmt(locale, { month: 'long', year: 'numeric' }).format(instant(d));
}

/** "Mon" */
export function formatWeekday(d: DayKey | number, locale = 'en-US'): string {
  return fmt(locale, { weekday: 'short' }).format(instant(d));
}

/** "Monday, Dec 7" */
export function formatLongDay(d: DayKey | number, locale = 'en-US'): string {
  return fmt(locale, { weekday: 'long', month: 'short', day: 'numeric' }).format(instant(d));
}

/** "Dec 6 to 12" or "Nov 29 to Dec 12, 2026" for a period whose last date is the day before `to`. */
export function formatRange(from: DayKey, to: DayKey, locale = 'en-US', withYear = false): string {
  const last = addDays(to, -1);
  const sameMonth = from.slice(0, 7) === last.slice(0, 7);
  const tail = withYear ? formatDate(last, locale) : formatShortDate(last, locale);
  if (sameMonth && locale.startsWith('en')) return `${formatShortDate(from, locale)} to ${Number(last.slice(8))}${withYear ? `, ${last.slice(0, 4)}` : ''}`;
  return `${formatShortDate(from, locale)} to ${tail}`;
}

/** "Today", "Yesterday", or "Mon, Dec 7". */
export function formatDayName(day: DayKey, today: DayKey, locale = 'en-US'): string {
  if (day === today) return 'Today';
  if (day === addDays(today, -1)) return 'Yesterday';
  if (day === addDays(today, 1)) return 'Tomorrow';
  return fmt(locale, { weekday: 'short', month: 'short', day: 'numeric' }).format(instant(day));
}

/** The date an instant falls on, shown relative to today. */
export function formatMomentDay(ms: number, now: number, locale = 'en-US'): string {
  return formatDayName(dayKeyOf(ms), dayKeyOf(now), locale);
}

/** A count and its word, agreeing: "1 shift", "2 shifts", "0 shifts". */
export function countOf(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Decimal hours with the word: "1.00 hour", "8.50 hours", "0.00 hours". */
export function decimalHoursText(min: number): string {
  const d = decimalHours(min);
  return `${d} ${d === '1.00' ? 'hour' : 'hours'}`;
}

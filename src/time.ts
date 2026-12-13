/**
 * Time arithmetic for shifts. Pure (no imports), checked by `npm test`
 * (tests/time.test.mjs, the proof, runs in three time zones).
 *
 * The rules, all in one place:
 *  - An instant is epoch milliseconds. A shift's start and end are
 *    instants, so its length is the real time that passed: a night shift
 *    across the spring change is an hour shorter on the wall clock than it
 *    looks, across the autumn change an hour longer, and both come out right.
 *  - Every time on screen is shown to the minute, and every length is
 *    worked out from those same minutes: clocked in at 8:02:59 and out at
 *    4:31:00 shows 8:02 to 4:31 and counts 8h 29m. Seconds never add up
 *    to a minute nobody sees.
 *  - Calendar days are counted as dates (YYYY-MM-DD), never as 24 hour
 *    blocks, so a day with a clock change is still one day.
 *  - A typed shift whose end is not after its start ends the next day.
 *  - The unpaid break is taken off the shift's minutes, never below zero.
 */

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** The longest a typed shift may be. */
export const MAX_SHIFT_MIN = 24 * 60;

/** The whole minute an instant falls in. */
export function minuteOf(t: number): number {
  return Math.floor(t / MINUTE);
}

/** Minutes between two instants as the clock shows them, never below zero. */
export function clockMinutes(start: number, end: number): number {
  return Math.max(0, minuteOf(end) - minuteOf(start));
}

/** The minutes a shift counts: start to end (or now, while it runs), less the unpaid break. */
export function workedMinutes(s: { start: number; end: number | null; breakMin: number }, now: number): number {
  const span = clockMinutes(s.start, s.end ?? now);
  return Math.max(0, span - Math.max(0, Math.round(s.breakMin || 0)));
}

// ---------- calendar days ----------

/** A local calendar date, "2026-12-08". */
export type DayKey = string;

const pad = (n: number) => String(n).padStart(2, '0');

/** The local date an instant falls on. */
export function dayKeyOf(t: number): DayKey {
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDayKey(k: string): { y: number; m: number; d: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(k ?? '');
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo)) return null;
  return { y, m: mo, d };
}

export function isDayKey(k: unknown): k is DayKey {
  return typeof k === 'string' && parseDayKey(k) != null;
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** A date as a whole day number (days since 1970-01-01), for counting days without clocks. */
export function dayNumber(k: DayKey): number {
  const p = parseDayKey(k);
  if (!p) throw new Error(`Not a date: ${k}`);
  return Math.round(Date.UTC(p.y, p.m - 1, p.d) / DAY);
}

export function keyFromNumber(n: number): DayKey {
  const d = new Date(n * DAY);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function keyFromParts(y: number, m: number, d: number): DayKey {
  // Normalizes a month of 0 or 13, as Date.UTC does.
  const t = new Date(Date.UTC(y, m - 1, d));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

export function addDays(k: DayKey, n: number): DayKey {
  return keyFromNumber(dayNumber(k) + n);
}

/** The first date of the month `k` is in. */
export function monthStart(k: DayKey): DayKey {
  return `${k.slice(0, 7)}-01`;
}

/** The first date of the month `n` months from the one `k` is in. */
export function addMonths(k: DayKey, n: number): DayKey {
  const p = parseDayKey(monthStart(k));
  if (!p) throw new Error(`Not a date: ${k}`);
  return keyFromParts(p.y, p.m + n, 1);
}

/**
 * The month calendar in the shift editor (build 2): the month `k` is in,
 * as weeks of seven from `weekStart`, each cell a date of that month or
 * null before the 1st and after the last. Calendar dates only, no clocks.
 */
export function monthGrid(k: DayKey, weekStart: number): (DayKey | null)[][] {
  const first = monthStart(k);
  const p = parseDayKey(first)!;
  const lead = (weekdayOf(first) - weekStart + 7) % 7;
  const cells: (DayKey | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= daysInMonth(p.y, p.m); d++) cells.push(keyFromParts(p.y, p.m, d));
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (DayKey | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** 0 for Sunday to 6 for Saturday. */
export function weekdayOf(k: DayKey): number {
  return new Date(dayNumber(k) * DAY).getUTCDay();
}

/** The instant a local date starts (local midnight, or the first moment after it on a day the clock skips midnight). */
export function startOfDay(k: DayKey): number {
  const p = parseDayKey(k);
  if (!p) throw new Error(`Not a date: ${k}`);
  return new Date(p.y, p.m - 1, p.d, 0, 0, 0, 0).getTime();
}

/**
 * The instant of a wall clock time on a local date. A time the clock
 * skips (2:30 on the spring change) lands just after the change (3:30);
 * a time that happens twice (1:30 on the autumn change) is the first one.
 */
export function atLocal(k: DayKey, minuteOfDay: number): number {
  const p = parseDayKey(k);
  if (!p) throw new Error(`Not a date: ${k}`);
  const m = Math.round(minuteOfDay);
  return new Date(p.y, p.m - 1, p.d, Math.floor(m / 60), m % 60, 0, 0).getTime();
}

/** The minute of the day an instant shows on the local clock (8:02 is 482). */
export function minuteOfDay(t: number): number {
  const d = new Date(t);
  return d.getHours() * 60 + d.getMinutes();
}

/**
 * A typed shift: a date, a start and an end time of day. An end that is
 * not after the start is the next day (22:00 to 06:00).
 */
export function typedShift(day: DayKey, startMin: number, endMin: number): { start: number; end: number } {
  const start = atLocal(day, startMin);
  const end = endMin > startMin ? atLocal(day, endMin) : atLocal(addDays(day, 1), endMin);
  return { start, end };
}

/** True when a typed end falls on the day after the start. */
export function endsNextDay(startMin: number, endMin: number): boolean {
  return !(endMin > startMin);
}

// ---------- typing a time ----------

export interface ParsedClock {
  /** Minute of the day, 0 to 1439. */
  min: number;
  /** True when the text itself says AM or PM, or is a 24 hour time (13:00, 00:30, 08:30), so an AM/PM switch does not apply. */
  fixed: boolean;
}

/**
 * Reads a typed time: "8", "830", "8:30", "8.30", "08:30", "16:30",
 * "1630", "8:30a", "8:30 pm", "12am". With `pm` given (the AM/PM switch
 * next to the field on a 12 hour phone), an hour from 1 to 12 with no
 * AM or PM typed follows the switch. Anything else is null.
 */
export function parseClock(text: string, pm?: boolean | null): ParsedClock | null {
  let s = String(text ?? '').toLowerCase().replace(/\s+/g, '');
  // "8:30 a.m.", "8pm", "8p" all end in a or p.
  s = s.replace(/([ap])\.?(m\.?)?$/, '$1');
  const suffix = /[ap]$/.test(s) ? s.slice(-1) : null;
  const m = /^(\d{1,4}|\d{1,2}[:.]\d{2})$/.exec(suffix ? s.slice(0, -1) : s);
  if (!m) return null;
  const body = m[1].replace('.', ':');
  let h: number;
  let mi: number;
  let lead = false;
  if (body.includes(':')) {
    const [a, b] = body.split(':');
    h = Number(a);
    mi = Number(b);
    lead = a.length === 2 && a[0] === '0';
  } else if (body.length <= 2) {
    h = Number(body);
    mi = 0;
    lead = body.length === 2 && body[0] === '0';
  } else {
    h = Number(body.slice(0, body.length - 2));
    mi = Number(body.slice(-2));
    lead = body.length === 4 && body[0] === '0';
  }
  if (!Number.isInteger(h) || !Number.isInteger(mi) || mi > 59) return null;
  if (suffix) {
    if (h < 1 || h > 12) return null;
    return { min: ((h % 12) + (suffix === 'p' ? 12 : 0)) * 60 + mi, fixed: true };
  }
  if (h > 23) return null;
  if (pm != null && h >= 1 && h <= 12 && !lead) return { min: ((h % 12) + (pm ? 12 : 0)) * 60 + mi, fixed: false };
  return { min: h * 60 + mi, fixed: pm != null };
}

/**
 * Build 2: the colon appears by itself while a time is typed, so 8:15 is
 * typed as 815. `prev` is the field before the keystroke, `next` after it;
 * the result is what the field shows. Digits alone take a colon before the
 * last two once there are three ("815" is 8:15, "1230" is 12:30), and two
 * digits that cannot be an hour ("81") show 8:1 on the way to 8:15, and
 * three that cannot be one hour digit and two of minutes ("164") show
 * 16:4 on the way to 16:45. A colon
 * typed by hand is kept ("8:15", "12:30", "8:"), as is an a or p at the end
 * ("630p" shows 6:30p). Backspace over the colon also takes the digit before
 * it, so deleting is never stuck. Anything else is left as typed, for
 * parseClock to judge.
 */
export function typeTime(prev: string, next: string): string {
  const t = String(next ?? '').replace(/\./g, ':');
  const m = /^(\s*)([\d:]*)(\s*[aApP][mM]?\.?)?$/.exec(t);
  if (!m) return next;
  const body = m[2];
  const suffix = (m[3] ?? '').trim();
  const digits = body.replace(/:/g, '');
  const was = String(prev ?? '').replace(/\./g, ':');
  // Backspace over the colon: the digits are unchanged and the colon is gone.
  const wasBody = /^[\d:]*/.exec(was.trim())?.[0] ?? '';
  if (wasBody.includes(':') && wasBody.indexOf(':') < wasBody.length - 1 && !body.includes(':') && wasBody.replace(/:/g, '') === digits && body.length === wasBody.length - 1) {
    const at = wasBody.indexOf(':');
    return auto(wasBody.slice(0, Math.max(0, at - 1)) + wasBody.slice(at + 1)) + suffix;
  }
  const parts = body.split(':');
  // A colon where it belongs (an hour of one or two digits, minutes of up to two) stays as typed.
  if (parts.length === 2 && parts[0].length >= 1 && parts[0].length <= 2 && parts[1].length <= 2) return body + suffix;
  return auto(digits) + suffix;
}

function auto(digits: string): string {
  const d = digits.replace(/\D/g, '').slice(0, 4);
  if (d.length <= 1) return d;
  if (d.length === 2) return Number(d) > 23 ? `${d[0]}:${d[1]}` : d;
  // Three digits: one hour digit, unless that leaves minutes past 59 or the hour starts with 0 ("164" is on its way to 16:45).
  if (d.length === 3 && (d[0] === '0' || Number(d.slice(1)) > 59) && Number(d.slice(0, 2)) <= 23) return `${d.slice(0, 2)}:${d[2]}`;
  return `${d.slice(0, d.length - 2)}:${d.slice(-2)}`;
}

/** "8:30" (24 hour) or "8:30 AM" (12 hour) for a minute of the day, in the phone's style but without Intl, for fields. */
export function clockText(min: number, h12: boolean): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = pad(m % 60);
  if (!h12) return `${h}:${mm}`;
  return `${h % 12 === 0 ? 12 : h % 12}:${mm} ${h < 12 ? 'AM' : 'PM'}`;
}

/** The number part of a time for a field with an AM/PM switch beside it: "8:30", and whether it is PM. */
export function fieldParts(min: number, h12: boolean): { text: string; pm: boolean } {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  if (!h12) return { text: `${pad(h)}:${pad(m % 60)}`, pm: h >= 12 };
  return { text: `${h % 12 === 0 ? 12 : h % 12}:${pad(m % 60)}`, pm: h >= 12 };
}

// ---------- hours on screen ----------

export type HoursStyle = 'hm' | 'decimal';

/** "8h 29m", "45m", "0m"; or "8.48" in decimal hours, rounded half up to the hundredth. Totals are formatted from total minutes, never summed from rounded parts. */
export function formatHours(min: number, style: HoursStyle = 'hm'): string {
  const m = Math.max(0, Math.round(min));
  if (style === 'decimal') return decimalHours(m);
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r}m`;
  return `${h}h ${pad(r)}m`;
}

/** Hours with two decimals, "8.48", half up: 509 minutes is 8.4833 hours. */
export function decimalHours(min: number): string {
  const hundredths = Math.floor((Math.max(0, Math.round(min)) * 100) / 60 + 0.5 + 1e-9);
  return `${Math.floor(hundredths / 100)}.${pad(hundredths % 100)}`;
}

/** An overtime limit: whole hours as "8h" and "40h", minutes only when not zero ("37h 30m"). Worked time keeps formatHours. */
export function limitHours(min: number): string {
  const m = Math.max(0, Math.round(min));
  return m % 60 === 0 && m > 0 ? `${m / 60}h` : formatHours(m);
}

/** "8:29", hours and minutes with a colon, for the PDF and CSV columns. */
export function colonHours(min: number): string {
  const m = Math.max(0, Math.round(min));
  return `${Math.floor(m / 60)}:${pad(m % 60)}`;
}

/** The running time on the clock: "1:23:45" from exact milliseconds (the seconds tick; the counted minutes still come from the clock minutes). */
export function runningText(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

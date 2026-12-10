/**
 * Shifts and jobs: the shapes, clocking in and out, and the checks on a
 * typed shift. Pure, checked by `npm test`.
 */
import type { DayKey } from './time.ts';
import { clockMinutes, HOUR, MAX_SHIFT_MIN, typedShift, workedMinutes } from './time.ts';

export interface Shift {
  id: string;
  jobId: string;
  start: number;
  /** Null while the shift is running (clocked in). */
  end: number | null;
  /** Unpaid break, whole minutes. */
  breakMin: number;
  note: string;
  /** Part of the sample week (Settings), so it can be removed on its own. */
  sample: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Job {
  id: string;
  name: string;
  /** Hourly rate in cents (0 = not set yet). */
  rateCents: number;
  color: JobColor;
  position: number;
  createdAt: number;
}

/** Job colors: data, not decoration. Each is readable as a dot or a bar in light and dark. */
export type JobColor = 'slate' | 'moss' | 'plum' | 'ochre' | 'lagoon' | 'clay';
export const JOB_COLORS: { id: JobColor; label: string; light: string; dark: string }[] = [
  { id: 'slate', label: 'Slate', light: '#46576B', dark: '#9DB0C6' },
  { id: 'moss', label: 'Moss', light: '#4C6B3C', dark: '#A3C48E' },
  { id: 'plum', label: 'Plum', light: '#6E4766', dark: '#D3A6C8' },
  { id: 'ochre', label: 'Ochre', light: '#8A6414', dark: '#E2BC6A' },
  { id: 'lagoon', label: 'Lagoon', light: '#1F6670', dark: '#83C9D1' },
  { id: 'clay', label: 'Clay', light: '#7A5446', dark: '#D2A796' },
];

export function isJobColor(v: unknown): v is JobColor {
  return JOB_COLORS.some((c) => c.id === v);
}

/** The next color for a new job: the first one not in use. */
export function nextColor(jobs: { color: JobColor }[]): JobColor {
  return (JOB_COLORS.find((c) => !jobs.some((j) => j.color === c.id)) ?? JOB_COLORS[jobs.length % JOB_COLORS.length]).id;
}

export const NOTE_MAX = 200;
export const NAME_MAX = 40;

/** Spaces tidied, at most `max` characters. */
export function cleanText(s: string, max: number): string {
  return String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}

export function cleanBreak(min: number): number {
  const n = Math.round(Number(min));
  return Number.isFinite(n) && n > 0 ? Math.min(n, MAX_SHIFT_MIN) : 0;
}

let seq = 0;
/** An id that sorts by when it was made. */
export function newId(now = Date.now()): string {
  seq = (seq + 1) % 1296;
  return `${now.toString(36)}${seq.toString(36).padStart(2, '0')}${Math.floor(Math.random() * 1296).toString(36).padStart(2, '0')}`;
}

/** The shift that is running, if any. */
export function runningOf(shifts: Shift[]): Shift | null {
  return shifts.find((s) => s.end == null) ?? null;
}

/** Clocking in: refused while another shift runs. */
export function clockIn(running: Shift | null, jobId: string, now: number, id: string): { ok: true; shift: Shift } | { ok: false; why: string } {
  if (running) return { ok: false, why: 'Already clocked in. Clock out first.' };
  return { ok: true, shift: { id, jobId, start: now, end: null, breakMin: 0, note: '', sample: false, createdAt: now, updatedAt: now } };
}

/**
 * Clocking out. Out in the same minute as in (a double tap) saves
 * nothing: the shift is dropped and the screen says so.
 */
export function clockOut(running: Shift, now: number): { keep: true; shift: Shift } | { keep: false } {
  const end = Math.max(now, running.start);
  if (clockMinutes(running.start, end) < 1) return { keep: false };
  return { keep: true, shift: { ...running, end, breakMin: Math.min(running.breakMin, clockMinutes(running.start, end)), updatedAt: now } };
}

/** A shift left running this long probably missed its clock out. */
export const LONG_RUNNING_MS = 16 * HOUR;

export function isLongRunning(s: Shift, now: number): boolean {
  return s.end == null && now - s.start >= LONG_RUNNING_MS;
}

/** True when two shifts share any minute (a running one counts up to now). */
export function overlaps(a: { start: number; end: number | null }, b: { start: number; end: number | null }, now: number): boolean {
  const ae = Math.floor((a.end ?? now) / 60_000);
  const be = Math.floor((b.end ?? now) / 60_000);
  const as = Math.floor(a.start / 60_000);
  const bs = Math.floor(b.start / 60_000);
  return as < be && bs < ae;
}

export interface ShiftDraft {
  id: string | null;
  jobId: string;
  day: DayKey;
  startMin: number | null;
  /** Null for a running shift being edited (its end is still open). */
  endMin: number | null;
  running: boolean;
  breakMin: number;
  note: string;
}

/**
 * The checks on a shift typed or edited by hand, with the words the
 * screen shows. Returns the start and end it would save, or why not.
 */
export function checkDraft(
  d: ShiftDraft,
  others: Shift[],
  now: number,
  describe: (s: Shift) => string
): { ok: true; start: number; end: number | null; breakMin: number } | { ok: false; why: string } {
  if (d.startMin == null) return { ok: false, why: 'Type a start time, like 8:30.' };
  if (!d.running && d.endMin == null) return { ok: false, why: 'Type an end time, like 4:30.' };
  if (!d.running && d.endMin === d.startMin) return { ok: false, why: 'The start and end are the same time.' };
  let start: number;
  let end: number | null;
  if (d.running) {
    start = typedShift(d.day, d.startMin, d.startMin + 1).start;
    end = null;
    if (start > now) return { ok: false, why: 'A running shift cannot start in the future.' };
  } else {
    const t = typedShift(d.day, d.startMin, d.endMin!);
    start = t.start;
    end = t.end;
  }
  const span = clockMinutes(start, end ?? now);
  if (!d.running && span > MAX_SHIFT_MIN) return { ok: false, why: 'A shift can be at most 24 hours.' };
  const breakMin = cleanBreak(d.breakMin);
  if (breakMin > 0 && breakMin >= span && !d.running) return { ok: false, why: 'The break is as long as the shift.' };
  const clash = others.find((o) => o.id !== d.id && overlaps({ start, end }, o, now));
  if (clash) return { ok: false, why: `This overlaps ${describe(clash)}.` };
  return { ok: true, start, end, breakMin };
}

/** Worked minutes for a list of shifts (for a day or a list), counting a running one to now. */
export function sumWorked(shifts: Shift[], now: number): number {
  return shifts.reduce((a, s) => a + workedMinutes(s, now), 0);
}

// ---------- jobs ----------

export function checkJob(name: string, others: Job[], id: string | null): string | null {
  const n = cleanText(name, NAME_MAX);
  if (!n) return 'Give the job a name, like Cafe or Mrs. Lee.';
  if (others.some((j) => j.id !== id && j.name.toLowerCase() === n.toLowerCase())) return 'Another job has that name.';
  return null;
}

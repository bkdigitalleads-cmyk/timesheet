/**
 * Reading and writing the database through the Db interface. No native
 * imports: the app passes expo-sqlite, the tests pass node:sqlite, and the
 * same SQL runs on both.
 *
 * A running shift is a row with no end, written the moment someone clocks
 * in, so closing the app, a restart of the phone or a crash never loses
 * it: the next launch reads it back and the clock keeps counting from the
 * stored start. At most one row may be running (a unique index says so).
 */
import type { Db } from './schema.ts';
import type { Job, Shift } from '../shifts.ts';
import { cleanBreak, cleanText, isJobColor, NAME_MAX, NOTE_MAX } from '../shifts.ts';

// ---------- key/value ----------

export async function kvGet(db: Db, key: string): Promise<string | null> {
  const r = await db.get<{ value: string }>('SELECT value FROM kv WHERE key = ?', [key]);
  return r ? r.value : null;
}

export async function kvSet(db: Db, key: string, value: string): Promise<void> {
  await db.run('INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [key, value]);
}

export async function kvDelete(db: Db, key: string): Promise<void> {
  await db.run('DELETE FROM kv WHERE key = ?', [key]);
}

// ---------- jobs ----------

interface JobRow {
  id: string;
  name: string;
  rate_cents: number;
  color: string;
  position: number;
  created_at: number;
}

function toJob(r: JobRow): Job {
  return {
    id: r.id,
    name: r.name,
    rateCents: Math.max(0, Math.round(Number(r.rate_cents) || 0)),
    color: isJobColor(r.color) ? r.color : 'slate',
    position: Number(r.position) || 0,
    createdAt: Number(r.created_at),
  };
}

export async function listJobs(db: Db): Promise<Job[]> {
  return (await db.all<JobRow>('SELECT * FROM jobs ORDER BY position, created_at')).map(toJob);
}

export async function saveJob(db: Db, j: Job): Promise<Job> {
  const name = cleanText(j.name, NAME_MAX);
  if (!name) throw new Error('A job needs a name.');
  const row: Job = { ...j, name, rateCents: Math.max(0, Math.round(j.rateCents || 0)), color: isJobColor(j.color) ? j.color : 'slate' };
  await db.run(
    `INSERT INTO jobs (id, name, rate_cents, color, position, created_at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET name = excluded.name, rate_cents = excluded.rate_cents, color = excluded.color, position = excluded.position`,
    [row.id, row.name, row.rateCents, row.color, row.position, row.createdAt]
  );
  return row;
}

/** Removes a job and every shift on it, in one go. */
export async function deleteJob(db: Db, id: string): Promise<void> {
  await db.tx(async () => {
    await db.run('DELETE FROM shifts WHERE job_id = ?', [id]);
    await db.run('DELETE FROM jobs WHERE id = ?', [id]);
  });
}

export async function countShiftsForJob(db: Db, id: string): Promise<number> {
  const r = await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM shifts WHERE job_id = ?', [id]);
  return Number(r?.n ?? 0);
}

// ---------- shifts ----------

interface ShiftRow {
  id: string;
  job_id: string;
  start_at: number;
  end_at: number | null;
  break_min: number;
  note: string;
  sample: number;
  created_at: number;
  updated_at: number;
}

function toShift(r: ShiftRow): Shift {
  return {
    id: r.id,
    jobId: r.job_id,
    start: Number(r.start_at),
    end: r.end_at == null ? null : Number(r.end_at),
    breakMin: cleanBreak(Number(r.break_min)),
    note: r.note ?? '',
    sample: Number(r.sample) === 1,
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  };
}

/** Shifts that start from `from` up to `to` (instants), plus a running one, oldest first. */
export async function shiftsBetween(db: Db, from: number, to: number): Promise<Shift[]> {
  const lo = Number.isFinite(from) ? Math.floor(from) : -8.64e15;
  const hi = Number.isFinite(to) ? Math.ceil(to) : 8.64e15;
  const rows = await db.all<ShiftRow>('SELECT * FROM shifts WHERE (start_at >= ? AND start_at < ?) OR end_at IS NULL ORDER BY start_at, id', [lo, hi]);
  return rows.map(toShift);
}

export async function allShifts(db: Db): Promise<Shift[]> {
  return (await db.all<ShiftRow>('SELECT * FROM shifts ORDER BY start_at, id')).map(toShift);
}

export async function runningShift(db: Db): Promise<Shift | null> {
  const r = await db.get<ShiftRow>('SELECT * FROM shifts WHERE end_at IS NULL LIMIT 1');
  return r ? toShift(r) : null;
}

export async function countShifts(db: Db): Promise<number> {
  const r = await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM shifts WHERE end_at IS NOT NULL AND sample = 0');
  return Number(r?.n ?? 0);
}

export async function saveShift(db: Db, s: Shift): Promise<Shift> {
  if (!Number.isFinite(s.start)) throw new Error('A shift needs a start.');
  if (s.end != null && !(s.end >= s.start)) throw new Error('A shift cannot end before it starts.');
  const row: Shift = { ...s, breakMin: cleanBreak(s.breakMin), note: cleanText(s.note, NOTE_MAX) };
  await db.run(
    `INSERT INTO shifts (id, job_id, start_at, end_at, break_min, note, sample, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET job_id = excluded.job_id, start_at = excluded.start_at, end_at = excluded.end_at,
       break_min = excluded.break_min, note = excluded.note, updated_at = excluded.updated_at`,
    [row.id, row.jobId, Math.round(row.start), row.end == null ? null : Math.round(row.end), row.breakMin, row.note, row.sample ? 1 : 0, row.createdAt, row.updatedAt]
  );
  return row;
}

export async function deleteShift(db: Db, id: string): Promise<void> {
  await db.run('DELETE FROM shifts WHERE id = ?', [id]);
}

/** The sample week only (Settings, Remove the sample week). */
export async function deleteSample(db: Db): Promise<void> {
  await db.run('DELETE FROM shifts WHERE sample = 1');
}

/** Test builds only. */
export async function clearShifts(db: Db): Promise<void> {
  await db.run('DELETE FROM shifts');
}

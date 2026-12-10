// The proof of the time arithmetic, written and passing before any screen
// was built: shifts across midnight, unpaid breaks, a running shift across
// an app restart, the clock changes in both directions (in three time
// zones), rounding to the minute, weekly overtime over 40 hours and daily
// overtime over 8 with a multiplier, and pay period boundaries for weekly,
// every two weeks, twice a month and monthly. Every module here is what the
// app runs (pure .ts, imported directly by Node).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

process.env.TZ = 'America/New_York';

const T = await import('../src/time.ts');
const P = await import('../src/periods.ts');
const PAY = await import('../src/pay.ts');
const SH = await import('../src/shifts.ts');
const S = await import('../src/db/schema.ts');
const repo = await import('../src/db/repo.ts');

const MIN = 60_000;
const H = 60 * MIN;
const at = (y, mo, d, h = 0, mi = 0, s = 0) => new Date(y, mo - 1, d, h, mi, s).getTime();
const shift = (id, start, end, breakMin = 0, jobId = 'a') => ({ id, jobId, start, end, breakMin, note: '', sample: false, createdAt: start, updatedAt: start });
const withTz = (tz, fn) => {
  const before = process.env.TZ;
  process.env.TZ = tz;
  try {
    return fn();
  } finally {
    process.env.TZ = before;
  }
};

function nodeDb(file = ':memory:') {
  const sq = new DatabaseSync(file);
  return {
    sq,
    exec: async (sql) => sq.exec(sql),
    run: async (sql, params = []) => {
      sq.prepare(sql).run(...params);
    },
    all: async (sql, params = []) => sq.prepare(sql).all(...params),
    get: async (sql, params = []) => sq.prepare(sql).get(...params) ?? null,
    tx: async (fn) => {
      sq.exec('BEGIN');
      try {
        await fn();
        sq.exec('COMMIT');
      } catch (e) {
        sq.exec('ROLLBACK');
        throw e;
      }
    },
  };
}

// ---------- rounding to the minute ----------

test('minute: lengths come from the clock minutes shown, never from seconds', () => {
  // Clocked in at 8:02:59, out at 4:31:00: the screen shows 8:02 to 4:31, and that is 8h 29m.
  assert.equal(T.clockMinutes(at(2026, 12, 7, 8, 2, 59), at(2026, 12, 7, 16, 31, 0)), 509);
  // 8:02:00 to 8:02:59 is the same minute: nothing.
  assert.equal(T.clockMinutes(at(2026, 12, 7, 8, 2, 0), at(2026, 12, 7, 8, 2, 59)), 0);
  // 8:02:59 to 8:03:00 crosses into the next minute: one.
  assert.equal(T.clockMinutes(at(2026, 12, 7, 8, 2, 59), at(2026, 12, 7, 8, 3, 0)), 1);
  // Never below zero.
  assert.equal(T.clockMinutes(at(2026, 12, 7, 9), at(2026, 12, 7, 8)), 0);
  assert.equal(T.workedMinutes({ start: at(2026, 12, 7, 8, 2, 59), end: at(2026, 12, 7, 16, 31, 0), breakMin: 0 }, 0), 509);
});

test('minute: hours on screen are formatted from total minutes, so rounded parts never add up wrong', () => {
  assert.equal(T.formatHours(509), '8h 29m');
  assert.equal(T.formatHours(45), '45m');
  assert.equal(T.formatHours(0), '0m');
  assert.equal(T.formatHours(2400), '40h 00m');
  assert.equal(T.formatHours(509, 'decimal'), '8.48');
  assert.equal(T.decimalHours(1), '0.02');
  assert.equal(T.decimalHours(20), '0.33');
  // Three 20 minute shifts are one hour, not 0.33 + 0.33 + 0.33 = 0.99.
  assert.equal(T.decimalHours(20 + 20 + 20), '1.00');
  assert.equal(T.decimalHours(3 * 60 + 9), '3.15', 'half up: 3.15 hours exactly');
  assert.equal(T.decimalHours(3 * 60 + 33), '3.55');
  assert.equal(T.colonHours(509), '8:29');
  assert.equal(T.runningText(1 * H + 23 * MIN + 45_000), '1:23:45');
});

// ---------- across midnight ----------

test('midnight: a typed end that is not after the start is the next day', () => {
  const night = T.typedShift('2026-12-04', 22 * 60, 6 * 60);
  assert.equal(night.start, at(2026, 12, 4, 22));
  assert.equal(night.end, at(2026, 12, 5, 6));
  assert.equal(T.clockMinutes(night.start, night.end), 8 * 60);
  assert.ok(T.endsNextDay(22 * 60, 6 * 60));
  assert.ok(!T.endsNextDay(8 * 60, 16 * 60));
  assert.equal(T.clockMinutes(...Object.values(T.typedShift('2026-12-04', 23 * 60 + 30, 15))), 45, '11:30 PM to 12:15 AM');
  assert.equal(T.clockMinutes(...Object.values(T.typedShift('2026-12-04', 0, 8 * 60))), 8 * 60, 'from midnight is the same day');
  // The year ends mid shift.
  const nye = T.typedShift('2026-12-31', 20 * 60, 4 * 60);
  assert.equal(nye.end, at(2027, 1, 1, 4));
  assert.equal(T.dayKeyOf(nye.start), '2026-12-31');
});

test('midnight: a night shift counts on the day, in the week and in the period it starts', () => {
  // Saturday Dec 12, 10 PM to Sunday Dec 13, 6 AM, with weeks starting Sunday.
  const s = shift('n', ...Object.values(T.typedShift('2026-12-12', 22 * 60, 6 * 60)));
  const splits = PAY.splitShifts([s], null, 0, 0);
  const sat = PAY.totalsFor([s], splits, { a: 2000 }, 150, '2026-12-06', '2026-12-13');
  const sun = PAY.totalsFor([s], splits, { a: 2000 }, 150, '2026-12-13', '2026-12-20');
  assert.equal(sat.minutes, 480);
  assert.deepEqual(sat.byDay, { '2026-12-12': 480 });
  assert.equal(sun.minutes, 0, 'not split into the next week');
  // Daily overtime on a 10 hour night shift is counted on its start day.
  const long = shift('l', ...Object.values(T.typedShift('2026-12-07', 20 * 60, 6 * 60)));
  const sp = PAY.splitShifts([long], { ...PAY.DEFAULT_OVERTIME, daily: true, weekly: false }, 0, 0).get('l');
  assert.deepEqual(sp, { regular: 480, overtime: 120 });
});

test('midnight: checks on a typed shift (same start and end, longer than a day, overlaps)', () => {
  const describe = (s) => `the shift at ${T.clockText(T.minuteOfDay(s.start), true)}`;
  const base = { id: null, jobId: 'a', day: '2026-12-07', running: false, breakMin: 0, note: '' };
  assert.deepEqual(SH.checkDraft({ ...base, startMin: 8 * 60, endMin: 8 * 60 }, [], 0, describe), { ok: false, why: 'The start and end are the same time.' });
  assert.equal(SH.checkDraft({ ...base, startMin: null, endMin: 8 * 60 }, [], 0, describe).ok, false);
  const ok = SH.checkDraft({ ...base, startMin: 22 * 60, endMin: 6 * 60 }, [], 0, describe);
  assert.deepEqual(ok, { ok: true, start: at(2026, 12, 7, 22), end: at(2026, 12, 8, 6), breakMin: 0 });
  const other = shift('o', at(2026, 12, 8, 5), at(2026, 12, 8, 13));
  assert.deepEqual(SH.checkDraft({ ...base, startMin: 22 * 60, endMin: 6 * 60 }, [other], 0, describe), { ok: false, why: 'This overlaps the shift at 5:00 AM.' });
  // Touching end to start is not an overlap.
  const next = shift('n', at(2026, 12, 8, 6), at(2026, 12, 8, 14));
  assert.equal(SH.checkDraft({ ...base, startMin: 22 * 60, endMin: 6 * 60 }, [next], 0, describe).ok, true);
  // Editing a shift never clashes with itself.
  assert.equal(SH.checkDraft({ ...base, id: 'o', startMin: 5 * 60, endMin: 13 * 60, day: '2026-12-08' }, [other], 0, describe).ok, true);
});

// ---------- unpaid breaks ----------

test('breaks: an unpaid break comes off the shift, never below zero, and never as long as the shift', () => {
  const s = shift('b', at(2026, 12, 7, 8), at(2026, 12, 7, 16, 30), 30);
  assert.equal(T.workedMinutes(s, 0), 480);
  assert.equal(T.workedMinutes({ ...s, breakMin: 600 }, 0), 0);
  assert.equal(T.workedMinutes({ ...s, breakMin: -15 }, 0), 510, 'a negative break counts as none');
  assert.equal(T.workedMinutes({ ...s, breakMin: 29.6 }, 0), 480, 'whole minutes');
  const describe = () => '';
  const base = { id: null, jobId: 'a', day: '2026-12-07', running: false, note: '' };
  assert.deepEqual(SH.checkDraft({ ...base, startMin: 8 * 60, endMin: 9 * 60, breakMin: 60 }, [], 0, describe), { ok: false, why: 'The break is as long as the shift.' });
  assert.equal(SH.checkDraft({ ...base, startMin: 22 * 60, endMin: 6 * 60, breakMin: 45 }, [], 0, describe).breakMin, 45);
  // A night shift with a break: 10 PM to 6 AM less 45 minutes.
  const n = T.typedShift('2026-12-07', 22 * 60, 6 * 60);
  assert.equal(T.workedMinutes({ ...n, breakMin: 45 }, 0), 435);
  // While running, the break counts against the time so far.
  const run = { start: at(2026, 12, 7, 8), end: null, breakMin: 30 };
  assert.equal(T.workedMinutes(run, at(2026, 12, 7, 10)), 90);
  assert.equal(T.workedMinutes(run, at(2026, 12, 7, 8, 10)), 0);
  // Clocking out with a break longer than the shift keeps the break to the shift.
  const out = SH.clockOut({ ...shift('r', at(2026, 12, 7, 8), null), breakMin: 30 }, at(2026, 12, 7, 8, 20));
  assert.equal(out.keep && out.shift.breakMin, 20);
});

// ---------- a running shift across an app restart ----------

test('running shift: clocked in, the app closed, reopened an hour later and clocked out; nothing lost', async () => {
  const file = join(mkdtempSync(join(tmpdir(), 'ts-')), 't.db');
  const now0 = at(2026, 12, 7, 8, 2, 30);
  let db = nodeDb(file);
  await S.migrate(db);
  await repo.saveJob(db, { id: 'a', name: 'Cafe', rateCents: 1850, color: 'moss', position: 0, createdAt: now0 });
  const res = SH.clockIn(await repo.runningShift(db), 'a', now0, 's1');
  assert.ok(res.ok);
  await repo.saveShift(db, res.shift);
  db.sq.close(); // the app is swiped away, or the phone restarts

  db = nodeDb(file);
  assert.equal(await S.migrate(db), 1, 'no migration runs twice');
  const running = await repo.runningShift(db);
  assert.equal(running.id, 's1');
  assert.equal(running.start, now0, 'the exact start comes back');
  const later = at(2026, 12, 7, 9, 4, 0);
  assert.equal(T.workedMinutes(running, later), 62, '8:02 to 9:04 while still running');
  assert.equal(T.runningText(later - running.start), '1:01:30');
  // A second clock in is refused, by the rule and by the database.
  assert.equal(SH.clockIn(running, 'a', later, 's2').ok, false);
  await assert.rejects(repo.saveShift(db, shift('s2', later, null)), 'the database holds at most one running shift');
  const out = SH.clockOut(running, later);
  assert.ok(out.keep);
  await repo.saveShift(db, out.shift);
  db.sq.close();

  db = nodeDb(file);
  assert.equal(await repo.runningShift(db), null);
  const all = await repo.allShifts(db);
  assert.equal(all.length, 1);
  assert.equal(T.workedMinutes(all[0], Date.now()), 62, 'once clocked out, the length no longer moves');
  assert.equal(await repo.countShifts(db), 1);
});

test('running shift: across the autumn clock change, an hour later at the same wall time is an hour', async () => {
  const db = nodeDb();
  await S.migrate(db);
  // 1:30 AM EDT on Nov 1, 2026, then the clocks go back and it is 1:30 AM EST an hour later.
  const inAt = at(2026, 11, 1, 1, 30);
  const outAt = inAt + H;
  assert.equal(new Date(outAt).getHours(), 1);
  assert.equal(new Date(outAt).getMinutes(), 30);
  await repo.saveShift(db, SH.clockIn(null, 'a', inAt, 'x').shift);
  const out = SH.clockOut(await repo.runningShift(db), outAt);
  assert.equal(T.workedMinutes(out.shift, 0), 60);
});

test('running shift: out in the same minute saves nothing; a shift left on for 16 hours is flagged', () => {
  const r = shift('r', at(2026, 12, 7, 8, 0, 5), null);
  assert.deepEqual(SH.clockOut(r, at(2026, 12, 7, 8, 0, 50)), { keep: false });
  assert.equal(SH.clockOut(r, at(2026, 12, 7, 8, 1, 0)).keep, true);
  assert.ok(!SH.isLongRunning(r, at(2026, 12, 7, 23, 59)));
  assert.ok(SH.isLongRunning(r, at(2026, 12, 8, 0, 1)));
  assert.equal(SH.runningOf([shift('a', 1, 2), r]).id, 'r');
});

// ---------- the clock changes, both directions, three time zones ----------

const ZONES = [
  // [zone, spring forward date, the hour skipped, fall back date, the hour repeated]
  ['America/New_York', '2026-03-08', 2, '2026-11-01', 1],
  ['Europe/London', '2026-03-29', 1, '2026-10-25', 1],
  ['Australia/Sydney', '2026-10-04', 2, '2026-04-05', 2],
];

for (const [tz, spring, skipped, fall, repeated] of ZONES) {
  test(`clock change (${tz}): spring forward, a night shift is an hour shorter; fall back, an hour longer`, () =>
    withTz(tz, () => {
      const dayBefore = (k) => T.addDays(k, -1);
      // 10 PM the night before to 6 AM: 7 hours in spring, 9 hours in autumn.
      const sp = T.typedShift(dayBefore(spring), 22 * 60, 6 * 60);
      assert.equal(T.clockMinutes(sp.start, sp.end), 7 * 60, 'spring');
      const fa = T.typedShift(dayBefore(fall), 22 * 60, 6 * 60);
      assert.equal(T.clockMinutes(fa.start, fa.end), 9 * 60, 'autumn');
      // Midnight to 6 AM on the day itself.
      const sp2 = T.typedShift(spring, 0, 6 * 60);
      assert.equal(T.clockMinutes(sp2.start, sp2.end), 5 * 60);
      const fa2 = T.typedShift(fall, 0, 6 * 60);
      assert.equal(T.clockMinutes(fa2.start, fa2.end), 7 * 60);
      // A time the clock skips lands just after the change; it is still the same date.
      const ghost = T.atLocal(spring, skipped * 60 + 30);
      assert.equal(new Date(ghost).getHours(), skipped + 1);
      assert.equal(T.dayKeyOf(ghost), spring);
      // A time that happens twice is the first one: the hour after it is the same wall time.
      const twice = T.atLocal(fall, repeated * 60 + 30);
      assert.equal(T.minuteOfDay(twice + H), repeated * 60 + 30);
      // Clocked in and out across the change: real time.
      assert.equal(T.clockMinutes(T.atLocal(spring, (skipped - 1) * 60 + 30), T.atLocal(spring, (skipped + 1) * 60 + 30)), 60);
      assert.equal(T.clockMinutes(twice - 30 * MIN, twice + H + 30 * MIN), 120, 'the repeated hour is worked and counted');
      // The day and the week are still one day and seven days, however many hours they hold.
      assert.equal(T.addDays(spring, 1), T.dayKeyOf(T.startOfDay(spring) + 23 * H));
      assert.equal(T.dayKeyOf(T.startOfDay(fall) + 24 * H), fall, 'the autumn day has 25 hours');
      const w1 = P.periodBounds(P.weekContaining(0, spring));
      const w2 = P.periodBounds(P.weekContaining(0, fall));
      assert.equal((w1.end - w1.start) / H, 167);
      assert.equal((w2.end - w2.start) / H, 169);
      assert.equal(P.periodDays(P.weekContaining(0, spring)).length, 7);
      // A week of 8 hour days that holds the spring change is still 40 hours and 5 days.
      const week = P.weekContaining(1, spring);
      const shifts = P.periodDays(week)
        .slice(0, 5)
        .map((d, i) => shift(`d${i}`, ...Object.values(T.typedShift(d, 9 * 60, 17 * 60))));
      const tot = PAY.totalsFor(shifts, PAY.splitShifts(shifts, PAY.DEFAULT_OVERTIME, 1, 0), { a: 2000 }, 150, week.from, week.to);
      assert.equal(tot.minutes, 2400);
      assert.equal(Object.keys(tot.byDay).length, 5);
      assert.equal(tot.overtime, 0);
    }));
}

// ---------- overtime ----------

const WEEK_MON = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'];
const days = (n, startMin, endMin, breakMin = 0, jobId = 'a', from = WEEK_MON) =>
  from.slice(0, n).map((d, i) => shift(`${jobId}${i}`, ...Object.values(T.typedShift(d, startMin, endMin)), breakMin, jobId));
const rules = (o) => ({ ...PAY.DEFAULT_OVERTIME, ...o });

test('overtime: weekly over 40 hours at time and a half; the last minutes worked are the overtime', () => {
  const shifts = days(5, 8 * 60, 17 * 60); // five 9 hour days, 45 hours
  const sp = PAY.splitShifts(shifts, rules({ weekly: true, daily: false }), 0, 0);
  assert.deepEqual([...sp.values()].map((s) => s.overtime), [0, 0, 0, 0, 300]);
  const t = PAY.totalsFor(shifts, sp, { a: 2000 }, 150, '2026-12-06', '2026-12-13');
  assert.deepEqual([t.minutes, t.regular, t.overtime], [2700, 2400, 300]);
  // 40 h at $20 = $800, 5 h at $30 = $150.
  assert.equal(t.cents, 95000);
  // Exactly 40 hours is no overtime.
  const forty = days(5, 9 * 60, 17 * 60);
  assert.equal(PAY.totalsFor(forty, PAY.splitShifts(forty, rules({}), 0, 0), { a: 2000 }, 150, '2026-12-06', '2026-12-13').overtime, 0);
  // Six 8 hour days: the sixth is overtime.
  const six = days(6, 9 * 60, 17 * 60);
  assert.deepEqual([...PAY.splitShifts(six, rules({}), 1, 0).values()].map((s) => s.overtime), [0, 0, 0, 0, 0, 480]);
});

test('overtime: daily over 8 hours with the multiplier; breaks come off before the count', () => {
  const shifts = days(5, 8 * 60, 17 * 60, 30); // 8h 30m worked a day
  const sp = PAY.splitShifts(shifts, rules({ daily: true, weekly: false }), 0, 0);
  assert.deepEqual([...sp.values()].map((s) => [s.regular, s.overtime]), Array(5).fill([480, 30]));
  const t = PAY.totalsFor(shifts, sp, { a: 2000 }, 200, '2026-12-06', '2026-12-13');
  // 40 h at $20 = $800, 2.5 h at double time = $100.
  assert.equal(t.cents, 90000);
  // Two shifts in one day add up: 5 h then 5 h is 2 h of overtime on the second.
  const split = [shift('m', at(2026, 12, 7, 6), at(2026, 12, 7, 11)), shift('e', at(2026, 12, 7, 15), at(2026, 12, 7, 20))];
  assert.deepEqual([...PAY.splitShifts(split, rules({ daily: true, weekly: false }), 0, 0).values()], [
    { regular: 300, overtime: 0 },
    { regular: 180, overtime: 120 },
  ]);
  // After 10 hours instead of 8.
  assert.equal(PAY.splitShifts(days(1, 8 * 60, 19 * 60), rules({ daily: true, dailyAfter: 600, weekly: false }), 0, 0).get('a0').overtime, 60);
});

test('overtime: daily and weekly together never pay the same minutes twice', () => {
  // Five 10 hour days: 2 h daily overtime each; the 40 regular hours do not go over the week.
  const ten = days(5, 7 * 60, 17 * 60);
  const t = PAY.totalsFor(ten, PAY.splitShifts(ten, rules({ daily: true, weekly: true }), 0, 0), { a: 2000 }, 150, '2026-12-06', '2026-12-13');
  assert.deepEqual([t.minutes, t.regular, t.overtime], [3000, 2400, 600]);
  // Six 9 hour days: 1 h daily each (6 h), then the sixth day's 8 regular hours are over 40.
  const nine = days(6, 8 * 60, 17 * 60);
  const sp = [...PAY.splitShifts(nine, rules({ daily: true, weekly: true }), 1, 0).values()];
  assert.deepEqual(sp.map((s) => s.overtime), [60, 60, 60, 60, 60, 540]);
  assert.equal(sp.reduce((a, s) => a + s.regular + s.overtime, 0), 54 * 60, 'every minute counted once');
});

test('overtime: off, or each job on its own, or a new week, means no overtime', () => {
  const shifts = days(5, 8 * 60, 17 * 60);
  assert.equal(PAY.totalsFor(shifts, PAY.splitShifts(shifts, null, 0, 0), { a: 2000 }, 150, '2026-12-06', '2026-12-13').overtime, 0);
  assert.equal(PAY.totalsFor(shifts, PAY.splitShifts(shifts, rules({ daily: false, weekly: false }), 0, 0), { a: 2000 }, 150, '2026-12-06', '2026-12-13').overtime, 0);
  // 30 hours at one job and 20 at another: no weekly overtime for either.
  const two = [...days(5, 9 * 60, 15 * 60, 0, 'a'), ...days(4, 17 * 60, 22 * 60, 0, 'b')];
  const t = PAY.totalsFor(two, PAY.splitShifts(two, rules({}), 0, 0), { a: 2000, b: 1500 }, 150, '2026-12-06', '2026-12-13');
  assert.deepEqual([t.minutes, t.overtime, t.byJob.a.minutes, t.byJob.b.minutes], [50 * 60, 0, 30 * 60, 20 * 60]);
  assert.equal(t.cents, 30 * 2000 + 20 * 1500);
  // 30 hours this week and 30 the next: the count starts again each week (weeks start Monday here).
  const next = WEEK_MON.map((d) => T.addDays(d, 7));
  const fortnight = [...days(5, 9 * 60, 15 * 60, 0, 'a'), ...days(5, 9 * 60, 15 * 60, 0, 'a', next).map((s) => ({ ...s, id: `n${s.id}` }))];
  assert.equal(PAY.totalsFor(fortnight, PAY.splitShifts(fortnight, rules({}), 1, 0), { a: 2000 }, 150, '2026-12-07', '2026-12-21').overtime, 0);
  // Where the week starts matters: Sunday weeks put Sunday's shift with the days after it.
  const sun = [shift('s', at(2026, 12, 13, 8), at(2026, 12, 13, 18)), ...days(4, 8 * 60, 17 * 60)];
  assert.equal(PAY.splitShifts(sun, rules({}), 1, 0).get('s').overtime, 360, 'Monday weeks: Sunday ends a 46 hour week (36 + 10)');
  assert.equal(PAY.splitShifts(sun, rules({}), 0, 0).get('s').overtime, 0, 'Sunday weeks: Sunday starts a new one');
});

test('overtime: a running shift counts up to now', () => {
  const shifts = [...days(4, 8 * 60, 18 * 60), shift('run', at(2026, 12, 11, 8), null)];
  const now = at(2026, 12, 11, 9, 30);
  const sp = PAY.splitShifts(shifts, rules({}), 1, now);
  assert.deepEqual(sp.get('run'), { regular: 0, overtime: 90 });
});

// ---------- gross pay ----------

test('pay: whole cents, rounded half up once per job per period', () => {
  // 509 minutes at $18.37: $155.8438, so $155.84.
  assert.equal(PAY.grossCents(509, 0, 1837, 150), 15584);
  // Half a cent rounds up.
  assert.equal(PAY.grossCents(1, 0, 30, 150), 1);
  assert.equal(PAY.grossCents(0, 7, 1999, 150), 350, '7 minutes at $29.985 an hour is 349.825 cents');
  assert.equal(PAY.grossCents(0, 60, 2000, 125), 2500);
  assert.equal(PAY.grossCents(600, 0, 0, 150), 0, 'no rate, no pay');
  // Three 20 minute shifts at $10.01: once, $10.01; rounding each would give $10.02.
  const three = [0, 1, 2].map((i) => shift(`t${i}`, at(2026, 12, 7, 8 + i), at(2026, 12, 7, 8 + i, 20)));
  const t = PAY.totalsFor(three, PAY.splitShifts(three, null, 0, 0), { a: 1001 }, 150, '2026-12-07', '2026-12-08');
  assert.equal(t.cents, 1001);
  // Large but realistic numbers stay exact: a month of 12 hour days at $250 an hour.
  assert.equal(PAY.grossCents(31 * 720, 0, 25000, 150), 31 * 12 * 25000);
});

test('pay: typed rates to cents', () => {
  for (const [s, c] of [['18.50', 1850], ['18,50', 1850], ['$18.5', 1850], ['18', 1800], ['1,234.50', 123450], ['1.234,50', 123450], [' 7.25 ', 725], ['0.99', 99]]) assert.equal(PAY.parseMoney(s), c, s);
  for (const s of ['', 'abc', '.', '100001']) assert.equal(PAY.parseMoney(s), null, s);
  assert.equal(PAY.formatMoney(95000, 'USD', 'en-US'), '$950.00');
  assert.equal(PAY.multiplierText(150), '1.5x');
  assert.equal(PAY.multiplierText(200), '2x');
});

// ---------- pay periods ----------

test('periods: weekly from the chosen weekday', () => {
  assert.deepEqual(P.periodContaining({ kind: 'weekly', weekStart: 0 }, '2026-12-09'), { from: '2026-12-06', to: '2026-12-13' });
  assert.deepEqual(P.periodContaining({ kind: 'weekly', weekStart: 1 }, '2026-12-09'), { from: '2026-12-07', to: '2026-12-14' });
  assert.deepEqual(P.periodContaining({ kind: 'weekly', weekStart: 3 }, '2026-12-09'), { from: '2026-12-09', to: '2026-12-16' }, 'the start day itself');
  assert.deepEqual(P.periodContaining({ kind: 'weekly', weekStart: 4 }, '2026-12-09'), { from: '2026-12-03', to: '2026-12-10' });
  assert.deepEqual(P.periodContaining({ kind: 'weekly', weekStart: 1 }, '2027-01-01'), { from: '2026-12-28', to: '2027-01-04' }, 'across the new year');
});

test('periods: every two weeks from a start date, before or after it', () => {
  const r = { kind: 'biweekly', anchor: '2026-11-29' };
  assert.deepEqual(P.periodContaining(r, '2026-11-29'), { from: '2026-11-29', to: '2026-12-13' });
  assert.deepEqual(P.periodContaining(r, '2026-12-12'), { from: '2026-11-29', to: '2026-12-13' });
  assert.deepEqual(P.periodContaining(r, '2026-12-13'), { from: '2026-12-13', to: '2026-12-27' });
  assert.deepEqual(P.periodContaining(r, '2026-11-28'), { from: '2026-11-15', to: '2026-11-29' });
  // A start date in the future gives the same periods.
  assert.deepEqual(P.periodContaining({ kind: 'biweekly', anchor: '2027-01-10' }, '2026-12-09'), { from: '2026-11-29', to: '2026-12-13' });
  // Weekly overtime follows the period's own weeks.
  assert.equal(P.workweekStart(r, 1), 0);
  // Fourteen days even with a clock change inside (335 hours of real time in New York).
  const b = P.periodBounds(P.periodContaining({ kind: 'biweekly', anchor: '2026-03-01' }, '2026-03-08'));
  assert.equal((b.end - b.start) / H, 335);
});

test('periods: twice a month, from day N and day N + 15', () => {
  const r1 = { kind: 'semimonthly', day: 1 };
  assert.deepEqual(P.periodContaining(r1, '2026-12-09'), { from: '2026-12-01', to: '2026-12-16' });
  assert.deepEqual(P.periodContaining(r1, '2026-12-15'), { from: '2026-12-01', to: '2026-12-16' });
  assert.deepEqual(P.periodContaining(r1, '2026-12-16'), { from: '2026-12-16', to: '2027-01-01' });
  assert.deepEqual(P.periodContaining(r1, '2026-12-31'), { from: '2026-12-16', to: '2027-01-01' });
  assert.deepEqual(P.periodContaining(r1, '2027-02-28'), { from: '2027-02-16', to: '2027-03-01' }, 'February ends early');
  assert.deepEqual(P.periodContaining(r1, '2028-02-29'), { from: '2028-02-16', to: '2028-03-01' }, 'leap day');
  const r5 = { kind: 'semimonthly', day: 5 };
  assert.deepEqual(P.periodContaining(r5, '2027-01-03'), { from: '2026-12-20', to: '2027-01-05' }, 'back across the new year');
  assert.deepEqual(P.periodContaining(r5, '2026-12-19'), { from: '2026-12-05', to: '2026-12-20' });
  assert.deepEqual(P.periodContaining({ kind: 'semimonthly', day: 13 }, '2027-02-28'), { from: '2027-02-28', to: '2027-03-13' });
});

test('periods: monthly from day N', () => {
  assert.deepEqual(P.periodContaining({ kind: 'monthly', day: 1 }, '2026-12-09'), { from: '2026-12-01', to: '2027-01-01' });
  assert.deepEqual(P.periodContaining({ kind: 'monthly', day: 15 }, '2026-12-09'), { from: '2026-11-15', to: '2026-12-15' });
  assert.deepEqual(P.periodContaining({ kind: 'monthly', day: 28 }, '2027-02-27'), { from: '2027-01-28', to: '2027-02-28' });
  assert.deepEqual(P.periodContaining({ kind: 'monthly', day: 28 }, '2027-03-01'), { from: '2027-02-28', to: '2027-03-28' });
});

test('periods: for every rule, two years of periods back and forward touch end to start with no gap or overlap', () => {
  const ruleSet = [
    { kind: 'weekly', weekStart: 0 },
    { kind: 'weekly', weekStart: 6 },
    { kind: 'biweekly', anchor: '2026-01-02' },
    { kind: 'semimonthly', day: 1 },
    { kind: 'semimonthly', day: 13 },
    { kind: 'monthly', day: 1 },
    { kind: 'monthly', day: 28 },
  ];
  for (const r of ruleSet) {
    let p = P.periodContaining(r, '2026-12-09');
    const start = p;
    for (let i = 0; i < 60; i++) {
      const n = P.stepPeriod(r, p, 1);
      assert.equal(n.from, p.to, `${JSON.stringify(r)} ${p.to}`);
      assert.deepEqual(P.stepPeriod(r, n, -1), p);
      for (const d of [n.from, T.addDays(n.to, -1)]) assert.deepEqual(P.periodContaining(r, d), n);
      p = n;
    }
    assert.deepEqual(P.stepPeriod(r, P.stepPeriod(r, start, 7), -7), start);
  }
});

test('periods: totals per period follow the day each shift starts; weekly overtime still counts the whole week', () => {
  // Monday Dec 14 to Friday Dec 18, 10 hours a day, weekly overtime only, Sunday weeks, paid twice a month (1st and 16th).
  const shifts = days(5, 7 * 60, 17 * 60, 0, 'a', ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18']);
  const sp = PAY.splitShifts(shifts, rules({ weekly: true, daily: false }), 0, 0);
  const r = { kind: 'semimonthly', day: 1 };
  const first = P.periodContaining(r, '2026-12-15');
  const second = P.periodContaining(r, '2026-12-16');
  const a = PAY.totalsFor(shifts, sp, { a: 2000 }, 150, first.from, first.to);
  const b = PAY.totalsFor(shifts, sp, { a: 2000 }, 150, second.from, second.to);
  assert.deepEqual([a.regular, a.overtime], [1200, 0]);
  assert.deepEqual([b.regular, b.overtime], [1200, 600]);
  // A shift that starts on the last evening of a period stays in it.
  const late = shift('late', at(2026, 12, 15, 22), at(2026, 12, 16, 6));
  const lp = PAY.splitShifts([late], null, 0, 0);
  assert.equal(PAY.totalsFor([late], lp, { a: 1 }, 150, first.from, first.to).minutes, 480);
  assert.equal(PAY.totalsFor([late], lp, { a: 1 }, 150, second.from, second.to).minutes, 0);
});

// ---------- typing a time ----------

test('typing a time: the forms people type, 24 hour and with AM/PM', () => {
  const p = (s, pm) => T.parseClock(s, pm)?.min ?? null;
  assert.equal(p('8:30'), 510);
  assert.equal(p('830'), 510);
  assert.equal(p('8.30'), 510);
  assert.equal(p('16:30'), 990);
  assert.equal(p('1630'), 990);
  assert.equal(p('0'), 0);
  assert.equal(p('8'), 480);
  assert.equal(p('8:30 pm'), 1230);
  assert.equal(p('8:30PM'), 1230);
  assert.equal(p('8:30 p.m.'), 1230);
  assert.equal(p('8p'), 1200);
  assert.equal(p('12am'), 0);
  assert.equal(p('12:15 am'), 15);
  assert.equal(p('12 pm'), 720);
  // With the AM/PM switch beside the field.
  assert.equal(p('4:30', true), 990);
  assert.equal(p('4:30', false), 270);
  assert.equal(p('12:00', false), 0);
  assert.equal(p('12:00', true), 720);
  assert.equal(p('16:30', false), 990, 'a 24 hour time wins over the switch');
  assert.equal(p('08:30', true), 510, 'a leading zero reads as 24 hour');
  assert.equal(p('4:30 am', true), 270, 'typed AM wins over the switch');
  assert.equal(T.parseClock('16:30', false).fixed, true);
  assert.equal(T.parseClock('4:30', true).fixed, false);
  for (const bad of ['', '25:00', '8:60', '13pm', '0am', 'abc', '12345', '8:5']) assert.equal(p(bad), null, bad);
  assert.equal(T.clockText(990, true), '4:30 PM');
  assert.equal(T.clockText(0, true), '12:00 AM');
  assert.equal(T.clockText(990, false), '16:30');
  assert.deepEqual(T.fieldParts(990, true), { text: '4:30', pm: true });
  assert.deepEqual(T.fieldParts(30, false), { text: '00:30', pm: false });
});

test('dates: counted as dates, never as 24 hour blocks', () => {
  assert.equal(T.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(T.addDays('2028-03-01', -1), '2028-02-29');
  assert.equal(T.weekdayOf('2026-12-09'), 3);
  assert.equal(T.dayNumber('2026-12-09') - T.dayNumber('2026-11-29'), 10);
  assert.equal(T.parseDayKey('2027-02-29'), null);
  assert.equal(T.isDayKey('2026-13-01'), false);
  assert.equal(T.keyFromParts(2026, 13, 1), '2027-01-01');
  assert.equal(T.keyFromParts(2027, 0, 20), '2026-12-20');
});

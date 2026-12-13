// The pure logic around the time arithmetic: every free and Pro gate (the
// one job limit included), the rating rules, settings, the timesheet sheet,
// CSV output and escaping, the calculator, the plan order and disclosure,
// the sample week and the screen summaries. All of it is what the app runs.
import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.TZ = 'America/New_York';

const G = await import('../src/gates.ts');
const R = await import('../src/rules.ts');
const PR = await import('../src/prefs.ts');
const SHEET = await import('../src/sheet.ts');
const CSV = await import('../src/csv.ts');
const CALC = await import('../src/calc.ts');
const OFFER = await import('../src/offer.ts');
const SAMPLE = await import('../src/sample.ts');
const SUM = await import('../src/summary.ts');
const PAY = await import('../src/pay.ts');
const P = await import('../src/periods.ts');
const T = await import('../src/time.ts');
const F = await import('../src/format.ts');

const at = (y, mo, d, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();
const shift = (id, start, end, breakMin = 0, jobId = 'a', note = '') => ({ id, jobId, start, end, breakMin, note, sample: false, createdAt: start, updatedAt: start });
const job = (id = 'a', name = 'Cafe', rateCents = 1800) => ({ id, name, rateCents, color: 'slate', position: 0, createdAt: 0 });

// ---------- gates ----------

test('one job is free; the second opens the upgrade screen; Pro has no limit', () => {
  assert.equal(G.FREE_JOBS, 1);
  assert.equal(G.canAddJob(false, 0), true);
  assert.equal(G.canAddJob(false, 1), false);
  assert.equal(G.canAddJob(false, 5), false);
  assert.equal(G.canAddJob(true, 1), true);
  assert.equal(G.canAddJob(true, 40), true);
});

test('overtime rules are Pro, and pause without loss when Pro ends', () => {
  const rules = PAY.DEFAULT_OVERTIME;
  assert.equal(G.canOvertime(false), false);
  assert.equal(G.canOvertime(true), true);
  assert.equal(G.overtimeInUse(false, true, rules), null);
  assert.equal(G.overtimeInUse(true, false, rules), null);
  assert.deepEqual(G.overtimeInUse(true, true, rules), rules);
});

test('pay periods are Pro; free plan uses the week from the person’s week start', () => {
  const rule = { kind: 'semimonthly', day: 1 };
  assert.equal(G.canPayPeriods(false), false);
  assert.deepEqual(G.periodInUse(false, rule, 1), { kind: 'weekly', weekStart: 1 });
  assert.deepEqual(G.periodInUse(true, rule, 1), rule);
});

test('the current week or period is free; any past one is Pro', () => {
  assert.equal(G.canOpenPeriod(false, 0), true);
  assert.equal(G.canOpenPeriod(false, -1), false);
  assert.equal(G.canOpenPeriod(false, -12), false);
  assert.equal(G.canOpenPeriod(true, -12), true);
});

test('the first PDF is free; the second and every CSV are Pro', () => {
  assert.equal(G.FREE_PDFS, 1);
  assert.equal(G.canPdf(false, 0), true);
  assert.equal(G.canPdf(false, 1), false);
  assert.equal(G.canPdf(true, 99), true);
  assert.equal(G.canCsv(false), false);
  assert.equal(G.canCsv(true), true);
});

test('Face ID lock is Pro and stops if Pro ends, so nobody is locked out', () => {
  assert.equal(G.canLock(false), false);
  assert.equal(G.canLock(true), true);
  assert.equal(G.lockInUse(false, true), false);
  assert.equal(G.lockInUse(true, true), true);
  assert.equal(G.lockInUse(true, false), false);
});

// ---------- rating ----------

test('rating: after the first export, or a later-day launch with five shifts; one per launch; never mid-shift', () => {
  assert.equal(R.reviewAllowed({ askedThisLaunch: false, triggerUsed: false, running: false }), true);
  assert.equal(R.reviewAllowed({ askedThisLaunch: true, triggerUsed: false, running: false }), false);
  assert.equal(R.reviewAllowed({ askedThisLaunch: false, triggerUsed: true, running: false }), false);
  assert.equal(R.reviewAllowed({ askedThisLaunch: false, triggerUsed: false, running: true }), false);
  assert.equal(R.shouldAsk({ askedThisLaunch: false, triggerUsed: false, running: false, storeCanAsk: false }), false);
  assert.equal(R.fiveShiftsLaunch('2026-12-01', '2026-12-01', 9), false, 'same day as install');
  assert.equal(R.fiveShiftsLaunch('2026-12-01', '2026-12-02', 4), false, 'four shifts');
  assert.equal(R.fiveShiftsLaunch('2026-12-01', '2026-12-02', 5), true);
  assert.equal(R.fiveShiftsLaunch(null, '2026-12-02', 5), false);
  assert.equal(R.fiveShiftsLaunch('garbage', '2026-12-02', 5), false);
  assert.equal(R.afterOnboardingPaywall(true), 'app');
  assert.equal(R.afterOnboardingPaywall(false), 'claim');
});

// ---------- settings ----------

test('settings: defaults by region, and a damaged value never stops the app', () => {
  assert.equal(PR.defaultWeekStart('US'), 0);
  assert.equal(PR.defaultWeekStart('DE'), 1);
  assert.equal(PR.defaultWeekStart(null), 1);
  const d = PR.parsePrefs(null, 'US');
  assert.equal(d.weekStart, 0);
  assert.deepEqual(d.period, { kind: 'weekly', weekStart: 0 });
  assert.equal(d.overtimeOn, false);
  assert.deepEqual(PR.parsePrefs('{not json', 'US'), d);
  assert.deepEqual(PR.parsePrefs('42', 'US'), d);
  const p = PR.parsePrefs(JSON.stringify({ name: '  Dana   Ortiz ', weekStart: 9, period: { kind: 'monthly', day: 31 }, overtimeOn: true, overtime: { multiplier: 'x' }, hoursStyle: 'decimal', lock: 'yes', jobId: 7 }), 'US');
  assert.equal(p.name, 'Dana Ortiz');
  assert.equal(p.weekStart, 0);
  assert.deepEqual(p.period, { kind: 'monthly', day: 1 });
  assert.equal(p.overtimeOn, true);
  assert.equal(p.overtime.multiplier, 150);
  assert.equal(p.hoursStyle, 'decimal');
  assert.equal(p.lock, false);
  assert.equal(p.jobId, null);
});

// ---------- sheet and CSV ----------

function week() {
  const period = { from: '2026-12-06', to: '2026-12-13' };
  const shifts = [
    shift('1', at(2026, 12, 7, 8, 2), at(2026, 12, 7, 16, 31), 30, 'a', 'Opened, "front" counter'),
    shift('2', at(2026, 12, 8, 22, 0), at(2026, 12, 9, 6, 30), 30, 'a', '=SUM(A1:A9)'),
    shift('3', at(2026, 12, 10, 8, 0), at(2026, 12, 10, 12, 0), 0, 'b'),
    shift('4', at(2026, 12, 11, 8, 0), null, 0, 'a'),
    shift('5', at(2026, 12, 13, 8, 0), at(2026, 12, 13, 9, 0), 0, 'a'),
  ];
  return { period, shifts };
}

test('sheet: one job, finished shifts in the period only, running shift counted apart', () => {
  const { period, shifts } = week();
  const now = at(2026, 12, 11, 12, 0);
  const splits = PAY.splitShifts(shifts, null, 0, now);
  const sh = SHEET.buildSheet({ name: ' Dana Ortiz ', job: job(), period, shifts, splits, overtime: null, currency: 'USD', locale: 'en-US' });
  assert.equal(sh.name, 'Dana Ortiz');
  assert.deepEqual(sh.rows.map((r) => r.id), ['1', '2']);
  assert.equal(sh.running, 1);
  assert.equal(sh.rows[1].day, '2026-12-08', 'a night shift is on the day it starts');
  assert.equal(sh.totals.minutes, 8 * 60 + 29 - 30 + 8 * 60);
  assert.equal(sh.totals.cents, PAY.grossCents(sh.totals.minutes, 0, 1800, 100));
});

test('CSV: header with name and job, quoting, formula guard, CRLF, totals and the estimate line', () => {
  const { period, shifts } = week();
  const now = at(2026, 12, 12, 12, 0);
  const rules = { ...PAY.DEFAULT_OVERTIME, daily: true, dailyAfter: 480, weekly: false };
  const splits = PAY.splitShifts(shifts, rules, 0, now);
  const sh = SHEET.buildSheet({ name: 'Dana Ortiz', job: job(), period, shifts, splits, overtime: rules, currency: 'USD', locale: 'en-US' });
  const csv = CSV.sheetCsv(sh);
  assert.ok(csv.endsWith('\r\n'));
  assert.ok(!/[^\r]\n/.test(csv), 'every line ends CRLF');
  const lines = csv.split('\r\n');
  assert.equal(lines[0], 'Name,Dana Ortiz');
  assert.equal(lines[1], 'Job,Cafe');
  assert.equal(lines[2], 'Period,"Dec 6, 2026 to Dec 12, 2026"');
  assert.equal(lines[3], 'Hourly rate,18.00');
  assert.equal(lines[5], 'Date,Day,In,Out,Break (min),Hours,Hours (decimal),Regular,Overtime,Note');
  assert.equal(lines[6], '2026-12-07,Mon,8:02 AM,4:31 PM,30,7:59,7.98,7:59,0:00,"Opened, ""front"" counter"');
  assert.equal(lines[7], "2026-12-08,Tue,10:00 PM,6:30 AM,30,8:00,8.00,8:00,0:00,'=SUM(A1:A9)");
  assert.ok(lines.includes('Total hours,15:59,15.98'));
  assert.ok(lines.includes('Overtime hours (1.5x),0:00,0.00'));
  assert.ok(lines.includes('Gross pay (estimate),287.70'));
  assert.ok(csv.includes(SHEET.PAY_NOTE));
  assert.ok(!/Timesheet Pro|bkdigitalleads|github/i.test(csv), 'nothing of ours in the file');
});

test('CSV fields: commas, quotes, line breaks, formulas, negative numbers', () => {
  assert.equal(CSV.csvField('plain'), 'plain');
  assert.equal(CSV.csvField('a,b'), '"a,b"');
  assert.equal(CSV.csvField('say "hi"'), '"say ""hi"""');
  assert.equal(CSV.csvField('two\nlines'), '"two\nlines"');
  assert.equal(CSV.csvField('=1+1'), "'=1+1");
  assert.equal(CSV.csvField('+44 20'), "'+44 20");
  assert.equal(CSV.csvField('@home'), "'@home");
  assert.equal(CSV.csvField('-5'), '-5');
  assert.equal(CSV.csvField(null), '');
  assert.equal(CSV.csvField(0), '0');
});

test('file names are readable and safe', () => {
  const sh = { jobName: 'Mrs. Lee / nights: "B"', period: { from: '2026-12-06', to: '2026-12-13' } };
  assert.equal(CSV.sheetFileName(sh, 'pdf'), 'Timesheet Mrs. Lee nights B 2026-12-06.pdf');
  assert.equal(CSV.sheetFileName({ jobName: 'Cafe', period: sh.period }, 'csv'), 'Timesheet Cafe 2026-12-06.csv');
});

// ---------- calculator ----------

test('calculator: rows, next morning, breaks, bad input, AM/PM, totals and pay', () => {
  const row = (inText, outText, breakText = '', inPm = false, outPm = true) => ({ inText, inPm, outText, outPm, breakText });
  assert.deepEqual(CALC.calcRow(row('', ''), true), { state: 'empty' });
  assert.deepEqual(CALC.calcRow(row('8:30', '5', '30'), true), { state: 'ok', minutes: 8 * 60, nextDay: false });
  assert.deepEqual(CALC.calcRow(row('10p', '6:30a', '30'), true), { state: 'ok', minutes: 8 * 60, nextDay: true });
  assert.deepEqual(CALC.calcRow(row('22:00', '06:00'), false), { state: 'ok', minutes: 8 * 60, nextDay: true });
  assert.equal(CALC.calcRow(row('8', ''), true).state, 'bad');
  assert.equal(CALC.calcRow(row('8', '8', '', false, false), true).why, 'In and out are the same time.');
  assert.equal(CALC.calcRow(row('25:00', '5'), false).state, 'bad');
  assert.equal(CALC.calcRow(row('8', '9', '60', false, false), true).why, 'The break is as long as the shift.');
  assert.equal(CALC.calcRow(row('8', '5', 'lunch'), true).state, 'bad');
  assert.equal(CALC.parseBreak('1h'), 60);
  assert.equal(CALC.parseBreak('0.5h'), 30);
  assert.equal(CALC.parseBreak('1:15'), 75);
  assert.equal(CALC.parseBreak('45m'), 45);
  assert.equal(CALC.parseBreak(''), 0);
  const rows = [row('8:02', '4:31', '30'), row('8', '5', '30'), row('', ''), row('x', '5')];
  const t = CALC.calcTotal(rows, true, 1850);
  assert.equal(t.minutes, 7 * 60 + 59 + 8 * 60 + 30);
  assert.equal(t.days, 2);
  assert.equal(t.bad, 1);
  assert.equal(t.cents, PAY.grossCents(t.minutes, 0, 1850, 100));
  assert.equal(CALC.calcTotal(rows, true, null).cents, 0);
});

// ---------- plans ----------

test('upgrade screen: Yearly first and preselected, then Weekly, then Lifetime', () => {
  assert.deepEqual(OFFER.planOrder(true), ['ANNUAL', 'WEEKLY', 'LIFETIME']);
  assert.deepEqual(OFFER.planOrder(false), ['ANNUAL', 'WEEKLY', 'LIFETIME']);
  assert.equal(OFFER.preselect(['WEEKLY', 'LIFETIME', 'ANNUAL'], true), 'ANNUAL');
  assert.equal(OFFER.preselect(['WEEKLY', 'LIFETIME'], false), 'WEEKLY');
  assert.equal(OFFER.planTitle('ANNUAL'), 'Yearly');
  assert.equal(OFFER.planTypeOf('MONTHLY'), null);
});

test('first launch, both store states: Continue starts the trial the trial screen offered; the order never changes', () => {
  const all = ['ANNUAL', 'WEEKLY', 'LIFETIME'];
  // A: Yearly has 7 days free and Weekly 3 days free. The trial screen offers Yearly's; Yearly is preselected.
  const a = OFFER.trialPlan({ ANNUAL: true, WEEKLY: true });
  assert.equal(a, 'ANNUAL');
  assert.equal(OFFER.onboardingPreselect(all, a), 'ANNUAL');
  // B (the store today): only Weekly has a trial. The trial screen offers Weekly's; Weekly is preselected.
  const b = OFFER.trialPlan({ ANNUAL: false, WEEKLY: true });
  assert.equal(b, 'WEEKLY');
  assert.equal(OFFER.onboardingPreselect(all, b), 'WEEKLY');
  // No trial at all (or not eligible): no trial screen, Yearly as usual.
  assert.equal(OFFER.trialPlan({ ANNUAL: false, WEEKLY: false }), null);
  assert.equal(OFFER.onboardingPreselect(all, null), 'ANNUAL');
  // The offered plan missing from the store falls back to the usual first plan.
  assert.equal(OFFER.onboardingPreselect(['ANNUAL', 'LIFETIME'], 'WEEKLY'), 'ANNUAL');
  // The order stays Yearly, Weekly, Lifetime in both states, and the in-app screen still opens on Yearly.
  assert.deepEqual(OFFER.planOrder(true), all);
  assert.equal(OFFER.preselect(all, false), 'ANNUAL');
});

test('the pinned bar’s disclosure names the selected plan, its price and its trial', () => {
  assert.equal(OFFER.selectedDisclosure('ANNUAL', '$19.99', null), 'Yearly $19.99/year is an auto-renewing subscription billed once a year until cancelled. Cancel anytime in your Apple ID settings.');
  assert.match(OFFER.selectedDisclosure('WEEKLY', '$2.99', '3 days free'), /^Weekly \$2\.99\/week .*it starts with 3 days free and you are not charged until the trial ends\./);
  assert.match(OFFER.selectedDisclosure('LIFETIME', '$29.99', null), /^Lifetime \$29\.99 is a one-time purchase, not a subscription\./);
  assert.match(OFFER.selectedDisclosure(null, null, null), /yearly or weekly auto-renewing subscription, or a one-time lifetime purchase/);
  assert.equal(OFFER.trialLabelFrom({ price: 0, periodNumberOfUnits: 3, periodUnit: 'DAY' }, true), '3 days free');
  assert.equal(OFFER.trialLabelFrom({ price: 0, periodNumberOfUnits: 3, periodUnit: 'DAY' }, false), null);
});

// ---------- sample week and summaries ----------

test('sample week: Monday to Friday of this week, 42h 17m, all marked sample', () => {
  const wk = P.weekContaining(0, '2026-12-09');
  const s = SAMPLE.sampleWeek(wk, 'a', 0);
  assert.equal(s.length, 5);
  assert.ok(s.every((x) => x.sample && x.id.startsWith('sample-')));
  assert.deepEqual(s.map((x) => T.dayKeyOf(x.start)), ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']);
  const total = s.reduce((a, x) => a + T.workedMinutes(x, 0), 0);
  assert.equal(total, 42 * 60 + 17);
  const mon = P.weekContaining(1, '2026-12-09');
  assert.equal(SAMPLE.sampleWeek(mon, 'a', 0).length, 5);
});

test('summary: days, totals, weeks inside a month, a missing rate, today and the last shift', () => {
  const { shifts } = week();
  const now = at(2026, 12, 11, 12, 0);
  const jobs = [job('a', 'Cafe', 1800), job('b', 'Mrs. Lee', 0)];
  const rule = { kind: 'weekly', weekStart: 0 };
  const splits = SUM.allSplits(shifts, rule, 0, null, now);
  const p = SUM.periodAt(rule, '2026-12-11', 0);
  assert.deepEqual(p, { from: '2026-12-06', to: '2026-12-13' });
  const s = SUM.summarize({ shifts, jobs, splits, period: p, multiplier: 100, weekStart: 0, jobId: null, now });
  assert.equal(s.days.length, 7);
  assert.equal(s.days[2].minutes, 8 * 60);
  assert.equal(s.missingRate, true, 'Mrs. Lee has no rate');
  assert.equal(SUM.summarize({ shifts, jobs, splits, period: p, multiplier: 100, weekStart: 0, jobId: 'a', now }).missingRate, false);
  assert.equal(s.days[5].minutes, 4 * 60, 'the running shift counts up to now');
  assert.deepEqual(SUM.periodAt(rule, '2026-12-11', -1), { from: '2026-11-29', to: '2026-12-06' });
  const month = SUM.summarize({ shifts, jobs, splits, period: { from: '2026-12-01', to: '2027-01-01' }, multiplier: 100, weekStart: 0, jobId: null, now });
  assert.equal(month.weeks[0].from, '2026-12-01', 'a week cut by the period starts at the period');
  assert.equal(month.weeks.reduce((a, w) => a + w.minutes, 0), month.totals.minutes);
  assert.equal(SUM.todayMinutes(shifts, '2026-12-11', now), 4 * 60);
  assert.equal(SUM.lastFinished(shifts).id, '5');
});

test('overtime limits: whole hours as 8h and 40h, minutes only when not zero; worked time unchanged', () => {
  assert.equal(T.limitHours(480), '8h');
  assert.equal(T.limitHours(2400), '40h');
  assert.equal(T.limitHours(2250), '37h 30m');
  assert.equal(T.limitHours(600), '10h');
  assert.equal(T.limitHours(0), '0m');
  assert.equal(T.formatHours(480), '8h 00m');
});

test('a count and its word agree: 1 hour, 2 hours; 1 shift, 0 shifts; trials too', () => {
  assert.equal(F.countOf(1, 'shift'), '1 shift');
  assert.equal(F.countOf(2, 'shift'), '2 shifts');
  assert.equal(F.countOf(0, 'job'), '0 jobs');
  assert.equal(F.countOf(1, 'day'), '1 day');
  assert.equal(F.countOf(5, 'day'), '5 days');
  assert.equal(F.decimalHoursText(60), '1.00 hour');
  assert.equal(F.decimalHoursText(120), '2.00 hours');
  assert.equal(F.decimalHoursText(90), '1.50 hours');
  assert.equal(F.decimalHoursText(0), '0.00 hours');
  // Build 2: a one week trial reads 7 days everywhere (StoreKit says 1 WEEK).
  assert.equal(OFFER.trialLength({ price: 0, periodNumberOfUnits: 1, periodUnit: 'WEEK' }), '7 days');
  assert.equal(OFFER.trialLength({ price: 0, periodNumberOfUnits: 2, periodUnit: 'WEEK' }), '14 days');
  assert.equal(OFFER.trialLabelFrom({ price: 0, periodNumberOfUnits: 1, periodUnit: 'WEEK' }, true), '7 days free');
  assert.equal(OFFER.trialLength({ price: 0, periodNumberOfUnits: 1, periodUnit: 'MONTH' }), '1 month');
  assert.equal(OFFER.trialLength({ price: 0, periodNumberOfUnits: 3, periodUnit: 'DAY' }), '3 days');
  assert.equal(OFFER.trialLength({ price: 0, periodNumberOfUnits: 1, periodUnit: 'DAY' }), '1 day');
});

test('dates in the phone’s format', () => {
  assert.equal(F.formatRange('2026-12-06', '2026-12-13', 'en-US'), 'Dec 6 to 12');
  assert.equal(F.formatRange('2026-11-29', '2026-12-13', 'en-US', true), 'Nov 29 to Dec 12, 2026');
  assert.equal(F.formatDayName('2026-12-09', '2026-12-09'), 'Today');
  assert.equal(F.formatDayName('2026-12-08', '2026-12-09'), 'Yesterday');
  assert.equal(F.formatDayName('2026-12-07', '2026-12-09'), 'Mon, Dec 7');
  assert.equal(F.formatTime(at(2026, 12, 9, 8, 2), 'en-US'), '8:02 AM');
  assert.equal(F.uses12h('en-US'), true);
  assert.equal(F.uses12h('de-DE'), false);
});

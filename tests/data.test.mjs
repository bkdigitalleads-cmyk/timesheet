// The database layer on node:sqlite (the same SQL the app runs through
// expo-sqlite) and real PDF timesheets written with the app's fonts, read
// back from disk.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';

process.env.TZ = 'America/Chicago';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const S = await import('../src/db/schema.ts');
const repo = await import('../src/db/repo.ts');
const SH = await import('../src/shifts.ts');
const SHEET = await import('../src/sheet.ts');
const PAY = await import('../src/pay.ts');
const L = await import('../src/pdf/layout.ts');
const FONTS = await import('../src/pdf/fonts.ts');
const PDF = await import('../src/pdf/pdf.ts');
const SAMPLE = await import('../src/sample.ts');
const P = await import('../src/periods.ts');
const { PDFDocument } = await import('pdf-lib');

const at = (y, mo, d, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();
const shift = (id, start, end, breakMin = 0, jobId = 'a', note = '') => ({ id, jobId, start, end, breakMin, note, sample: false, createdAt: start, updatedAt: start });

function nodeDb() {
  const sq = new DatabaseSync(':memory:');
  return {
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

test('jobs and shifts: save, list, one running shift at most, delete a job with its shifts, the sample week comes out alone', async () => {
  const db = nodeDb();
  await S.migrate(db);
  await repo.saveJob(db, { id: 'a', name: '  Cafe  ', rateCents: 1850.4, color: 'moss', position: 0, createdAt: 1 });
  await repo.saveJob(db, { id: 'b', name: 'Mrs. Lee', rateCents: 0, color: 'nope', position: 1, createdAt: 2 });
  const jobs = await repo.listJobs(db);
  assert.deepEqual(jobs.map((j) => [j.name, j.rateCents, j.color]), [
    ['Cafe', 1850, 'moss'],
    ['Mrs. Lee', 0, 'slate'],
  ]);
  await assert.rejects(repo.saveJob(db, { id: 'c', name: '   ', rateCents: 0, color: 'slate', position: 2, createdAt: 3 }));

  await repo.saveShift(db, shift('r', at(2026, 12, 9, 8), null));
  await assert.rejects(repo.saveShift(db, shift('r2', at(2026, 12, 9, 9), null)), 'a second running shift is refused');
  assert.equal((await repo.runningShift(db)).id, 'r');
  await repo.saveShift(db, { ...shift('r', at(2026, 12, 9, 8), at(2026, 12, 9, 16, 30), 30), note: 'x'.repeat(500) });
  assert.equal(await repo.runningShift(db), null);
  assert.equal((await repo.allShifts(db))[0].note.length, SH.NOTE_MAX);

  for (const s of SAMPLE.sampleWeek(P.weekContaining(0, '2026-12-02'), 'b', 0)) await repo.saveShift(db, s);
  await repo.saveShift(db, shift('m', at(2026, 12, 3, 9), at(2026, 12, 3, 12), 0, 'b'));
  assert.equal(await repo.countShifts(db), 2, 'the sample week is not counted as saved shifts');
  await repo.deleteSample(db);
  assert.deepEqual((await repo.allShifts(db)).map((s) => s.id).sort(), ['m', 'r']);
  assert.equal(await repo.countShiftsForJob(db, 'b'), 1);
  await repo.deleteJob(db, 'b');
  assert.deepEqual((await repo.allShifts(db)).map((s) => s.id), ['r']);
  assert.deepEqual((await repo.listJobs(db)).map((j) => j.id), ['a']);

  await repo.kvSet(db, 'pdfsMade', '1');
  await repo.kvSet(db, 'pdfsMade', '2');
  assert.equal(await repo.kvGet(db, 'pdfsMade'), '2');
});

function kit() {
  const bytes = {};
  for (const [k, f] of Object.entries(FONTS.FONT_FILES)) bytes[k] = new Uint8Array(readFileSync(join(ROOT, 'assets/fonts', f)));
  return { bytes, measure: FONTS.makeMeasure(bytes) };
}

function pdfText(bytes) {
  const dir = mkdtempSync(join(tmpdir(), 'ts-pdf-'));
  const f = join(dir, 'sheet.pdf');
  writeFileSync(f, bytes);
  try {
    return execFileSync('pdftotext', ['-layout', f, '-'], { encoding: 'utf8' });
  } catch {
    return null; // pdftotext not installed: the text checks run on the layout instead
  }
}

test('a PDF timesheet: one page for a week, the name and job at top, totals, the estimate note, no app marks', async () => {
  const k = kit();
  const period = { from: '2026-12-06', to: '2026-12-13' };
  const shifts = [
    shift('1', at(2026, 12, 7, 8, 2), at(2026, 12, 7, 16, 31), 30, 'a', 'Opened'),
    shift('2', at(2026, 12, 8, 22, 0), at(2026, 12, 9, 7, 0), 30, 'a', 'Night inventory, then the truck was late so stayed for the delivery and the count'),
    shift('3', at(2026, 12, 10, 8, 0), at(2026, 12, 10, 20, 0), 30),
    shift('4', at(2026, 12, 11, 8, 0), at(2026, 12, 11, 18, 0), 0),
    shift('5', at(2026, 12, 12, 8, 0), at(2026, 12, 12, 16, 0), 0),
  ];
  const rules = { daily: true, dailyAfter: 480, weekly: true, weeklyAfter: 2400, multiplier: 150 };
  const splits = PAY.splitShifts(shifts, rules, 0, at(2026, 12, 13));
  const sh = SHEET.buildSheet({ name: 'Dana Ortiz', job: { id: 'a', name: 'Corner Bakery', rateCents: 1800, color: 'slate', position: 0, createdAt: 0 }, period, shifts, splits, overtime: rules, currency: 'USD', locale: 'en-US' });
  const pages = L.layoutSheet(k.measure, sh, 'letter');
  assert.equal(pages.length, 1);
  const words = pages[0].ops.filter((o) => o.k === 'text').map((o) => o.text).join('\n');
  for (const w of ['Dana Ortiz', 'Corner Bakery', 'Gross pay*', 'Signature']) assert.ok(words.includes(w), w);
  assert.ok(!/Timesheet Pro|github|bkdigitalleads|Page 1 of/i.test(words));
  for (const o of pages[0].ops) if (o.k === 'text') assert.ok(o.x >= 0 && o.x + k.measure.width(o.text, o.font, o.size) <= pages[0].width + 0.5 && o.y <= pages[0].height, `inside the page: ${o.text}`);

  const bytes = await PDF.writePdf(pages, k.bytes, { title: 'Dana Ortiz, Corner Bakery, Dec 6 to 12, 2026', subject: 'Timesheet' });
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  assert.equal(doc.getPageCount(), 1);
  assert.equal(doc.getCreator() ?? '', '');
  assert.equal(doc.getProducer() ?? '', '');
  assert.equal(doc.getTitle(), 'Dana Ortiz, Corner Bakery, Dec 6 to 12, 2026');
  const txt = pdfText(bytes);
  if (txt != null) {
    assert.match(txt, /Dana Ortiz/);
    assert.match(txt, /Corner Bakery/);
    assert.match(txt, /\+1/, 'the night shift ends the next day');
    assert.match(txt, /estimate/);
    assert.match(txt, /\$/);
  }
});

test('a long period with many notes runs to more pages, each numbered; a month of dates fits one', async () => {
  const k = kit();
  const period = { from: '2026-12-01', to: '2027-01-01' };
  const many = [];
  for (let d = 1; d <= 31; d++) {
    many.push(shift(`a${d}`, at(2026, 12, d, 6), at(2026, 12, d, 10), 0, 'a', 'A long note that wraps onto a second line on the printed timesheet, every single day'));
    many.push(shift(`b${d}`, at(2026, 12, d, 12), at(2026, 12, d, 18), 30, 'a', 'Second shift of the day with a note that also wraps onto the next line'));
  }
  const splits = PAY.splitShifts(many, null, 0, at(2027, 1, 2));
  const j = { id: 'a', name: 'Cafe', rateCents: 0, color: 'slate', position: 0, createdAt: 0 };
  const sh = SHEET.buildSheet({ name: '', job: j, period, shifts: many, splits, overtime: null, currency: 'EUR', locale: 'en-GB' });
  const pages = L.layoutSheet(k.measure, sh, 'a4');
  assert.ok(pages.length > 1);
  pages.forEach((p, i) => assert.ok(p.ops.some((o) => o.k === 'text' && o.text === `Page ${i + 1} of ${pages.length}`)));
  for (const p of pages) for (const o of p.ops) if (o.k === 'text') assert.ok(o.y > 0 && o.y < p.height, 'nothing off the page');
  const bytes = await PDF.writePdf(pages, k.bytes, { title: 'Cafe', subject: 'Timesheet' });
  assert.equal((await PDFDocument.load(bytes)).getPageCount(), pages.length);

  const plain = SHEET.buildSheet({ name: '', job: j, period, shifts: [], splits: new Map(), overtime: null, currency: 'EUR', locale: 'en-GB' });
  assert.equal(L.layoutSheet(k.measure, plain, 'a4').length, 1, 'a month of empty dates is one page');
});

// Writes the sample PDF timesheet with the app's own code and fonts, for
// looking at: docs/design/sample-timesheet.pdf, and a picture of its page,
// docs/design/sample-timesheet.png (needs pdftoppm). Build 2: every figure
// on it has the plain zero.
//   node store/sample-pdf.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SHEET = await import('../src/sheet.ts');
const PAY = await import('../src/pay.ts');
const L = await import('../src/pdf/layout.ts');
const FONTS = await import('../src/pdf/fonts.ts');
const PDF = await import('../src/pdf/pdf.ts');

const at = (y, mo, d, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();
const shift = (id, start, end, breakMin = 0, note = '') => ({ id, jobId: 'a', start, end, breakMin, note, sample: false, createdAt: start, updatedAt: start });
const shifts = [
  shift('1', at(2026, 12, 7, 8, 0), at(2026, 12, 7, 16, 30), 30, 'Opened'),
  shift('2', at(2026, 12, 8, 7, 58), at(2026, 12, 8, 16, 32), 30),
  shift('3', at(2026, 12, 9, 10, 0), at(2026, 12, 9, 20, 0), 30, 'Stayed for the delivery'),
  shift('4', at(2026, 12, 10, 8, 0), at(2026, 12, 10, 16, 0), 0),
  shift('5', at(2026, 12, 11, 22, 0), at(2026, 12, 12, 6, 30), 30, 'Night bake'),
];
const rules = { daily: true, dailyAfter: 480, weekly: true, weeklyAfter: 2400, multiplier: 150 };
const period = { from: '2026-12-06', to: '2026-12-13' };
const splits = PAY.splitShifts(shifts, rules, 0, at(2026, 12, 13));
const sheet = SHEET.buildSheet({ name: 'Dana Ortiz', job: { id: 'a', name: 'Bakery', rateCents: 1850, color: 'slate', position: 0, createdAt: 0 }, period, shifts, splits, overtime: rules, currency: 'USD', locale: 'en-US' });
const bytes = {};
for (const [k, f] of Object.entries(FONTS.FONT_FILES)) bytes[k] = new Uint8Array(readFileSync(join(ROOT, 'assets/fonts', f)));
const pages = L.layoutSheet(FONTS.makeMeasure(bytes), sheet, 'letter');
const pdf = await PDF.writePdf(pages, bytes, { title: 'Dana Ortiz, Bakery, Dec 6 to 12, 2026', subject: 'Timesheet' });
const out = join(ROOT, 'docs/design/sample-timesheet.pdf');
writeFileSync(out, pdf);
console.log('wrote docs/design/sample-timesheet.pdf');
try {
  execFileSync('pdftoppm', ['-png', '-r', '110', '-singlefile', out, join(ROOT, 'docs/design/sample-timesheet')]);
  console.log('wrote docs/design/sample-timesheet.png');
} catch {
  console.log('pdftoppm is not installed: no picture written');
}

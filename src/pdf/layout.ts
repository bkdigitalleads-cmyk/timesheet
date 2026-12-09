/**
 * The PDF timesheet: the person's name, the job, the period and the rate
 * at the top, every date in the period with its shifts (in, out, unpaid
 * break, hours, and regular and overtime when overtime is on), the totals,
 * the line that pay is an estimate, and lines to sign. Nothing else: no
 * app name, no logo, no link. Long periods run onto more pages, each with
 * the column heads. Laid out once as drawing operations in points,
 * top-left origin. Pure: the PDF writer (pdf.ts, pdf-lib) and the
 * on-screen preview (ui/PageView.tsx, react-native-svg) draw these same
 * operations with the same font files, so the preview is the PDF.
 * Checked by `npm test`.
 */
import type { Sheet, SheetRow } from '../sheet.ts';
import { PAY_NOTE } from '../sheet.ts';
import { addDays, colonHours, decimalHours, dayKeyOf } from '../time.ts';
import { periodDays } from '../periods.ts';
import { formatMoney, multiplierText } from '../pay.ts';
import { formatDate, formatShortDate, formatTime, formatWeekday } from '../format.ts';

export type FontKey = 'regular' | 'medium';

export interface Measure {
  /** Width of the text in points at this size, as the PDF will set it. */
  width(text: string, font: FontKey, size: number): number;
  /** The text with anything the font cannot draw replaced. */
  clean(text: string, font: FontKey): string;
}

export type Op =
  | { k: 'text'; x: number; y: number; text: string; font: FontKey; size: number; color: string }
  | { k: 'rect'; x: number; y: number; w: number; h: number; fill?: string; stroke?: string; lw?: number }
  | { k: 'line'; x1: number; y1: number; x2: number; y2: number; color: string; lw: number };

export interface Page {
  width: number;
  height: number;
  ops: Op[];
}

export type Paper = 'letter' | 'a4';

export const PAPER_SIZE: Record<Paper, { width: number; height: number }> = {
  letter: { width: 612, height: 792 },
  a4: { width: 595.28, height: 841.89 },
};

/** Letter in the US, Canada, Mexico and a few others; A4 elsewhere. */
export function paperForRegion(region: string | null): Paper {
  return region != null && ['US', 'CA', 'MX', 'PH', 'CL', 'CO', 'VE', 'GT', 'PR'].includes(region.toUpperCase()) ? 'letter' : 'a4';
}

export const PAGE_INK = '#16130F';
export const PAGE_SOFT = '#4E4840';
export const PAGE_FAINT = '#8A8278';
export const PAGE_RULE = '#D9D4CA';
/** Alternate weeks get the faintest band, so a long period reads by week. */
export const PAGE_BAND = '#F6F4EF';

const M = 40;
const SIZE = 9.5;
/** The extra height of a note's second line. */
const NOTE_LINE = 11;

function fit(m: Measure, text: string, font: FontKey, size: number, max: number): string {
  let t = m.clean(text, font);
  if (m.width(t, font, size) <= max) return t;
  while (t.length > 1 && m.width(`${t}...`, font, size) > max) t = t.slice(0, -1);
  return `${t.trimEnd()}...`;
}

/** Words onto lines no wider than `max`, at most `maxLines`; the last line is cut with "..." if the text runs on. */
export function wrap(m: Measure, text: string, font: FontKey, size: number, max: number, maxLines: number): string[] {
  const words = m.clean(text, font).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (!cur || m.width(next, font, size) <= max) cur = next;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length <= maxLines) return lines.map((l) => fit(m, l, font, size, max));
  const head = lines.slice(0, maxLines - 1);
  const rest = lines.slice(maxLines - 1).join(' ');
  return [...head, fit(m, rest, font, size, max)];
}

interface Col {
  key: string;
  head: string;
  w: number;
  right?: boolean;
}

export function layoutSheet(m: Measure, sh: Sheet, paper: Paper): Page[] {
  const { width: W, height: H } = PAPER_SIZE[paper];
  const loc = sh.locale;
  const ot = sh.overtime != null;
  const days = periodDays(sh.period);
  // A month of dates fits one page at a tighter row.
  const ROW = days.length > 16 ? 14 : 17;
  const pages: Page[] = [];
  let ops: Op[] = [];
  const text = (x: number, y: number, s: string, font: FontKey, size: number, color = PAGE_INK) => ops.push({ k: 'text', x, y, text: m.clean(s, font), font, size, color });
  const right = (x: number, y: number, s: string, font: FontKey, size: number, color = PAGE_INK) => text(x - m.width(m.clean(s, font), font, size), y, s, font, size, color);
  const rule = (y: number, color = PAGE_RULE, lw = 0.6) => ops.push({ k: 'line', x1: M, y1: y, x2: W - M, y2: y, color, lw });
  const newPage = () => {
    ops = [];
    pages.push({ width: W, height: H, ops });
  };

  // Columns
  const cols: Col[] = [
    { key: 'date', head: 'Date', w: 82 },
    { key: 'in', head: 'In', w: 62 },
    { key: 'out', head: 'Out', w: 78 },
    { key: 'break', head: 'Break', w: 44, right: true },
    { key: 'hours', head: 'Hours', w: 50, right: true },
    ...(ot ? [{ key: 'reg', head: 'Regular', w: 54, right: true }, { key: 'ot', head: 'Overtime', w: 60, right: true }] : []),
  ];
  const fixed = cols.reduce((a, c) => a + c.w, 0);
  cols.push({ key: 'note', head: 'Note', w: W - 2 * M - fixed });
  const colX: Record<string, number> = {};
  let cx = M;
  for (const c of cols) {
    colX[c.key] = cx;
    cx += c.w;
  }
  const cell = (c: Col, y: number, s: string, font: FontKey = 'regular', color = PAGE_INK) => {
    const pad = 6;
    if (c.right) right(colX[c.key] + c.w - pad, y, s, font, SIZE, color);
    else text(colX[c.key] + (c.key === 'date' ? 0 : pad), y, fit(m, s, font, SIZE, c.w - pad * 2), font, SIZE, color);
  };
  const heads = (y: number) => {
    for (const c of cols) cell(c, y, c.head.toUpperCase(), 'medium', PAGE_SOFT);
    rule(y + 6, PAGE_INK, 1);
    return y + 6;
  };

  // ---- head of the first page
  newPage();
  let y = M + 14;
  text(M, y, 'TIMESHEET', 'medium', 9, PAGE_SOFT);
  y += 26;
  if (sh.name) text(M, y, fit(m, sh.name, 'medium', 20, W - 2 * M - 200), 'medium', 20);
  else {
    text(M, y, 'Name', 'regular', 10, PAGE_SOFT);
    ops.push({ k: 'line', x1: M + 40, y1: y + 2, x2: M + 260, y2: y + 2, color: PAGE_SOFT, lw: 0.6 });
  }
  y += 22;
  const meta: [string, string][] = [
    ['Job', sh.jobName],
    ['Period', `${formatDate(sh.period.from, loc)} to ${formatDate(addDays(sh.period.to, -1), loc)}`],
    ['Rate', sh.rateCents > 0 ? `${formatMoney(sh.rateCents, sh.currency, loc)} an hour` : 'Not set'],
  ];
  for (const [k, v] of meta) {
    text(M, y, k, 'regular', 10, PAGE_SOFT);
    text(M + 52, y, fit(m, v, 'medium', 10, W - 2 * M - 260), 'medium', 10);
    y += 15;
  }

  // Totals box, top right
  const box = { w: 200, x: W - M - 200, y: M + 26 };
  const totals: [string, string][] = [
    ['Total hours', `${colonHours(sh.totals.minutes)}  (${decimalHours(sh.totals.minutes)})`],
    ...(ot
      ? ([
          ['Regular', `${colonHours(sh.totals.regular)}  (${decimalHours(sh.totals.regular)})`],
          [`Overtime ${multiplierText(sh.overtime!.multiplier)}`, `${colonHours(sh.totals.overtime)}  (${decimalHours(sh.totals.overtime)})`],
        ] as [string, string][])
      : []),
    ...(sh.rateCents > 0 ? ([['Gross pay*', formatMoney(sh.totals.cents, sh.currency, loc)]] as [string, string][]) : []),
  ];
  const boxH = 14 + totals.length * 17;
  ops.push({ k: 'rect', x: box.x, y: box.y, w: box.w, h: boxH, stroke: PAGE_INK, lw: 1 });
  totals.forEach(([k, v], i) => {
    const ty = box.y + 19 + i * 17;
    text(box.x + 10, ty, k, 'regular', 9.5, PAGE_SOFT);
    right(box.x + box.w - 10, ty, v, i === totals.length - 1 && sh.rateCents > 0 ? 'medium' : 'medium', 9.5);
  });
  y = Math.max(y, box.y + boxH) + 22;

  // ---- the table: every date in the period, its shifts under it
  y = heads(y);
  const byDay = new Map<string, SheetRow[]>();
  for (const r of sh.rows) byDay.set(r.day, [...(byDay.get(r.day) ?? []), r]);
  const signH = 92;
  const bottom = () => H - M - 18;
  let nextDays = false;
  const noteCol = cols[cols.length - 1];
  const noteLines = (r: SheetRow) => (r.note ? wrap(m, r.note, 'regular', SIZE, noteCol.w - 12, 2) : []);
  days.forEach((day, di) => {
    const rows = byDay.get(day) ?? [];
    const h = rows.length === 0 ? ROW : rows.reduce((a, r) => a + ROW + Math.max(0, noteLines(r).length - 1) * NOTE_LINE, 0);
    if (y + h > bottom()) {
      newPage();
      y = heads(M + 14);
    }
    const band = Math.floor(di / 7) % 2 === 1;
    if (band) ops.push({ k: 'rect', x: M, y: y + 1, w: W - 2 * M, h, fill: PAGE_BAND });
    const label = `${formatWeekday(day, loc)} ${formatShortDate(day, loc)}`;
    if (rows.length === 0) {
      y += ROW;
      cell(cols[0], y - 5, label, 'regular', PAGE_FAINT);
    }
    rows.forEach((r, i) => {
      y += ROW;
      const ty = y - 5;
      if (i === 0) cell(cols[0], ty, label, 'medium');
      const crosses = dayKeyOf(r.end) !== r.day;
      if (crosses) nextDays = true;
      cell(cols[1], ty, formatTime(r.start, loc));
      cell(cols[2], ty, `${formatTime(r.end, loc)}${crosses ? ' +1' : ''}`);
      cell(cols[3], ty, r.breakMin > 0 ? `${r.breakMin}m` : '');
      cell(cols[4], ty, colonHours(r.minutes), 'medium');
      if (ot) {
        cell(cols[5], ty, colonHours(r.regular));
        cell(cols[6], ty, r.overtime > 0 ? colonHours(r.overtime) : '');
      }
      noteLines(r).forEach((l, li) => text(colX.note + 6, ty + li * NOTE_LINE, l, 'regular', SIZE, PAGE_SOFT));
      y += Math.max(0, noteLines(r).length - 1) * NOTE_LINE;
    });
    rule(y + 1);
  });

  // ---- totals row
  if (y + ROW + 8 > bottom()) {
    newPage();
    y = heads(M + 14);
  }
  y += ROW + 2;
  rule(y - ROW + 1, PAGE_INK, 1);
  cell(cols[0], y - 3, 'Total', 'medium');
  cell(cols[4], y - 3, colonHours(sh.totals.minutes), 'medium');
  if (ot) {
    cell(cols[5], y - 3, colonHours(sh.totals.regular), 'medium');
    cell(cols[6], y - 3, colonHours(sh.totals.overtime), 'medium');
  }
  y += 8;

  // ---- the notes under the table, and the lines to sign
  const notes: string[] = [];
  if (nextDays) notes.push('+1: the shift ends the next day. Hours are counted on the day a shift starts.');
  if (sh.rateCents > 0) notes.push(`* ${PAY_NOTE}`);
  if (sh.running > 0) notes.push(`A shift still clocked in is not on this timesheet.`);
  const noteText = notes.flatMap((n) => wrap(m, n, 'regular', 8, W - 2 * M, 3));
  if (y + noteText.length * 11 + signH > H - M) {
    newPage();
    y = M + 6;
  }
  y += 2;
  for (const n of noteText) {
    y += 11;
    text(M, y, n, 'regular', 8, PAGE_SOFT);
  }
  y += 44;
  const half = (W - 2 * M - 24) / 2;
  const sign = (x: number, label: string) => {
    ops.push({ k: 'line', x1: x, y1: y, x2: x + half * 0.66, y2: y, color: PAGE_INK, lw: 0.7 });
    ops.push({ k: 'line', x1: x + half * 0.72, y1: y, x2: x + half, y2: y, color: PAGE_INK, lw: 0.7 });
    text(x, y + 12, label, 'regular', 8, PAGE_SOFT);
    text(x + half * 0.72, y + 12, 'Date', 'regular', 8, PAGE_SOFT);
  };
  sign(M, 'Signature');
  sign(M + half + 24, 'Approved by');

  // Page numbers, only when there is more than one page.
  if (pages.length > 1)
    pages.forEach((p, i) => {
      const s = `Page ${i + 1} of ${pages.length}`;
      p.ops.push({ k: 'text', x: W - M - m.width(s, 'regular', 8), y: H - M + 14, text: s, font: 'regular', size: 8, color: PAGE_FAINT });
    });
  return pages;
}

/**
 * The CSV timesheet: the person's name, the job and the period at the
 * top, then one line per shift, then the totals. Pure, checked by
 * `npm test`. UTF-8, comma separated, fields quoted when they hold a
 * comma, a quote or a line break (RFC 4180), lines ending CRLF. A field
 * that starts like a formula (= + - @) gets a leading quote mark so a
 * spreadsheet shows it as text.
 */
import type { Sheet } from './sheet.ts';
import { PAY_NOTE } from './sheet.ts';
import { colonHours, decimalHours } from './time.ts';
import { formatDate, formatTime, formatWeekday } from './format.ts';
import { multiplierText } from './pay.ts';

export function csvField(v: string | number | null | undefined): string {
  const s = v == null ? '' : String(v);
  const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s) ? `'${s}` : s;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

const money = (cents: number) => (Math.round(cents) / 100).toFixed(2);

export function sheetCsv(sh: Sheet): string {
  const loc = sh.locale;
  const ot = sh.overtime != null;
  const lines: (string | number)[][] = [];
  if (sh.name) lines.push(['Name', sh.name]);
  lines.push(['Job', sh.jobName]);
  lines.push(['Period', `${formatDate(sh.period.from, loc)} to ${formatDate(sh.period.to, loc, -1)}`]);
  lines.push(['Hourly rate', sh.rateCents > 0 ? money(sh.rateCents) : '']);
  lines.push([]);
  lines.push(['Date', 'Day', 'In', 'Out', 'Break (min)', 'Hours', 'Hours (decimal)', ...(ot ? ['Regular', 'Overtime'] : []), 'Note']);
  for (const r of sh.rows)
    lines.push([r.day, formatWeekday(r.day, loc), formatTime(r.start, loc), formatTime(r.end, loc), r.breakMin, colonHours(r.minutes), decimalHours(r.minutes), ...(ot ? [colonHours(r.regular), colonHours(r.overtime)] : []), r.note]);
  lines.push([]);
  lines.push(['Total hours', colonHours(sh.totals.minutes), decimalHours(sh.totals.minutes)]);
  if (ot) {
    lines.push(['Regular hours', colonHours(sh.totals.regular), decimalHours(sh.totals.regular)]);
    lines.push([`Overtime hours (${multiplierText(sh.overtime!.multiplier)})`, colonHours(sh.totals.overtime), decimalHours(sh.totals.overtime)]);
  }
  if (sh.rateCents > 0) lines.push(['Gross pay (estimate)', money(sh.totals.cents)]);
  lines.push([PAY_NOTE]);
  return lines.map((l) => l.map(csvField).join(',')).join('\r\n') + '\r\n';
}

/** "Timesheet Cafe 2026-12-06.csv" */
export function sheetFileName(sh: Sheet, ext: 'pdf' | 'csv'): string {
  const clean = ['Timesheet', sh.jobName, sh.period.from]
    .join(' ')
    .replace(/[\\/:*?"<>|,]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return `${clean || 'Timesheet'}.${ext}`;
}

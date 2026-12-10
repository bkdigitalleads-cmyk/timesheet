/**
 * The quick time card calculator: in and out times typed for each day,
 * with an unpaid break, to total hours and pay. Nothing is saved and no
 * date is involved, so it is wall-clock arithmetic: an out time earlier
 * than the in time is the next morning. Pure, checked by `npm test`.
 */
import { grossCents } from './pay.ts';
import { parseClock } from './time.ts';

export interface CalcRow {
  inText: string;
  inPm: boolean;
  outText: string;
  outPm: boolean;
  breakText: string;
}

export const emptyRow = (): CalcRow => ({ inText: '', inPm: false, outText: '', outPm: true, breakText: '' });

export type CalcResult = { state: 'empty' } | { state: 'bad'; why: string } | { state: 'ok'; minutes: number; nextDay: boolean };

/** Break minutes as typed: "30", "45m", "1h", "1:15", "0.5h". Null when it is not a length. */
export function parseBreak(text: string): number | null {
  const s = text.trim().toLowerCase().replace(/\s+/g, '');
  if (!s) return 0;
  let m: RegExpMatchArray | null;
  if ((m = s.match(/^(\d{1,3})m?(in)?$/))) return Number(m[1]);
  if ((m = s.match(/^(\d{1,2})[:.](\d{2})$/))) return Number(m[1]) * 60 + Number(m[2]);
  if ((m = s.match(/^(\d{1,2}(?:\.\d{1,2})?)h$/))) return Math.round(Number(m[1]) * 60);
  return null;
}

/** One day's row. `h12` reads the AM/PM switches for times typed without a suffix. */
export function calcRow(r: CalcRow, h12: boolean): CalcResult {
  const a = r.inText.trim();
  const b = r.outText.trim();
  if (!a && !b) return { state: 'empty' };
  if (!a) return { state: 'bad', why: 'Type the in time.' };
  if (!b) return { state: 'bad', why: 'Type the out time.' };
  const i = parseClock(a, h12 ? r.inPm : null);
  if (!i) return { state: 'bad', why: `${a} is not a time.` };
  const o = parseClock(b, h12 ? r.outPm : null);
  if (!o) return { state: 'bad', why: `${b} is not a time.` };
  if (i.min === o.min) return { state: 'bad', why: 'In and out are the same time.' };
  const brk = parseBreak(r.breakText);
  if (brk == null) return { state: 'bad', why: 'Type the break in minutes, like 30.' };
  const span = (o.min - i.min + 1440) % 1440;
  if (brk >= span) return { state: 'bad', why: 'The break is as long as the shift.' };
  return { state: 'ok', minutes: span - brk, nextDay: o.min < i.min };
}

export interface CalcTotal {
  minutes: number;
  days: number;
  cents: number;
  bad: number;
}

export function calcTotal(rows: CalcRow[], h12: boolean, rateCents: number | null): CalcTotal {
  let minutes = 0;
  let days = 0;
  let bad = 0;
  for (const r of rows) {
    const x = calcRow(r, h12);
    if (x.state === 'ok') {
      minutes += x.minutes;
      days += 1;
    } else if (x.state === 'bad') bad += 1;
  }
  return { minutes, days, bad, cents: rateCents && rateCents > 0 ? grossCents(minutes, 0, rateCents, 100) : 0 };
}

/**
 * What is free and what is Pro, as pure functions checked by `npm test`.
 *
 * Free forever: one job, clocking in and out, adding and editing shifts by
 * hand, this week's hours and pay, the quick time card calculator, and
 * the first PDF timesheet.
 *
 * Pro: more jobs, overtime rules, pay periods (every two weeks, twice a
 * month, monthly) and past weeks and periods, every PDF after the first,
 * all CSV export, and the Face ID lock.
 *
 * Nobody loses anything: every shift is kept on both plans. If Pro ends,
 * jobs already made keep working, older weeks come back with Pro, and the
 * overtime and pay period settings are kept for when it does.
 */
import type { OvertimeRules } from './pay.ts';
import type { PeriodRule } from './periods.ts';

/** Why the in-app upgrade screen opened. */
export type PaywallReason = 'job' | 'overtime' | 'past' | 'period' | 'pdf' | 'csv' | 'lock' | 'pro';

export const FREE_JOBS = 1;
export const FREE_PDFS = 1;

/** Adding a job: the first is free, the second opens the upgrade screen. */
export function canAddJob(isPro: boolean, jobCount: number): boolean {
  return isPro || jobCount < FREE_JOBS;
}

/** Turning on overtime rules. */
export function canOvertime(isPro: boolean): boolean {
  return isPro;
}

/** The overtime rules in force: none unless on and Pro. Turning Pro off pauses them without losing the setting. */
export function overtimeInUse(isPro: boolean, on: boolean, rules: OvertimeRules): OvertimeRules | null {
  return isPro && on ? rules : null;
}

/** Pay periods other than the week. */
export function canPayPeriods(isPro: boolean): boolean {
  return isPro;
}

/** The period rule in force: the person's own with Pro, else the week from their week start. */
export function periodInUse(isPro: boolean, rule: PeriodRule, weekStart: number): PeriodRule {
  return isPro ? rule : { kind: 'weekly', weekStart };
}

/** Opening a week or period: the current one is free, any other is Pro. `offset` 0 is the current one, -1 the one before. */
export function canOpenPeriod(isPro: boolean, offset: number): boolean {
  return isPro || offset === 0;
}

/** A PDF timesheet: the first is free, then Pro. */
export function canPdf(isPro: boolean, pdfsMade: number): boolean {
  return isPro || pdfsMade < FREE_PDFS;
}

export function canCsv(isPro: boolean): boolean {
  return isPro;
}

export function canLock(isPro: boolean): boolean {
  return isPro;
}

/** The lock is in force only with Pro, so nobody is locked out of their hours after Pro ends. */
export function lockInUse(isPro: boolean, on: boolean): boolean {
  return isPro && on;
}

/**
 * Whether the lock covers the app right now. Build 2: a phone with no
 * passcode and no Face ID cannot answer the lock, so Timesheet opens
 * without it rather than shut anyone out of their hours. `phoneHasLock`
 * is null when the phone did not say; then the lock stays, and Face ID's
 * own answer decides. The setting is kept, so the lock returns once the
 * phone has a passcode or Face ID again.
 */
export function lockApplies(isPro: boolean, on: boolean, phoneHasLock: boolean | null): boolean {
  return lockInUse(isPro, on) && phoneHasLock !== false;
}

/** Said once a launch when the lock is on but the phone cannot answer it. */
export const NO_PHONE_LOCK_NOTE = 'The lock is off because this iPhone has no passcode or Face ID.';

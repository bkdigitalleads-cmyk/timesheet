/**
 * Plan and trial rules as pure functions (no imports), checked by `npm test`.
 * The store objects come from RevenueCat; these only look at plain fields,
 * so prices and trial lengths always come from StoreKit.
 *
 * Engine copy (Barometer, from Signature Maker 1.0.2, Migraine Log, Image
 * to Text, Pumping and Odo 1.0.6): three rows, yearly ($rc_annual),
 * weekly ($rc_weekly) and lifetime ($rc_lifetime, a one-time
 * non-consumable). One change, from Attend 1.0.6 (its paywall is the
 * layout used here): yearly is listed first and preselected on both
 * upgrade screens, then weekly, then lifetime. A free trial shows on
 * whichever plan StoreKit says has one. trialLength, trialLabelFrom,
 * trialReminderAt and yearlySavingPct are unchanged.
 */

export interface IntroLike {
  price: number;
  periodNumberOfUnits: number;
  /** 'DAY' | 'WEEK' | 'MONTH' | 'YEAR' */
  periodUnit: string;
}

/**
 * "3 days" for a free trial, or null when the intro offer is not free.
 * StoreKit reports a one week trial as 1 WEEK; it reads "7 days" (build 2),
 * so it matches Weekly's "3 days free" everywhere it shows.
 */
export function trialLength(intro: IntroLike | null | undefined): string | null {
  if (!intro || intro.price !== 0 || !(intro.periodNumberOfUnits > 0)) return null;
  const unit = intro.periodUnit.toLowerCase();
  const n = unit === 'week' ? intro.periodNumberOfUnits * 7 : intro.periodNumberOfUnits;
  const word = unit === 'week' ? 'day' : unit;
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** "3 days free", only when the trial exists and this Apple ID can still get it. */
export function trialLabelFrom(intro: IntroLike | null | undefined, eligible: boolean): string | null {
  const len = eligible ? trialLength(intro) : null;
  return len ? `${len} free` : null;
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/**
 * When the "trial ends tomorrow" reminder fires: a day before the trial
 * ends. Sandbox trials last minutes, so when that is under an hour away
 * (or the end is unknown), 2 days from now instead; the foreground check
 * cancels it once the trial is over.
 */
export function trialReminderAt(expiresMs: number | null, now: number): number {
  const at = expiresMs != null ? expiresMs - DAY : now + 2 * DAY;
  return at < now + HOUR ? now + 2 * DAY : at;
}

export type PlanType = 'WEEKLY' | 'ANNUAL' | 'LIFETIME';

/** RevenueCat's packageType for the three packages; anything else is not shown. */
export function planTypeOf(packageType: string): PlanType | null {
  return packageType === 'WEEKLY' || packageType === 'ANNUAL' || packageType === 'LIFETIME' ? packageType : null;
}

/**
 * The plans shown, in order: yearly first and preselected, then weekly,
 * then lifetime, on the onboarding upgrade screen and in the app alike
 * (Attend's order since 1.0.6: there yearly was the plan that converted).
 */
export function planOrder(_onboarding: boolean): PlanType[] {
  return ['ANNUAL', 'WEEKLY', 'LIFETIME'];
}

/** The preselected plan among those the store returned. */
export function preselect(available: string[], onboarding: boolean): PlanType | null {
  for (const t of planOrder(onboarding)) if (available.includes(t)) return t;
  return null;
}

/**
 * The plan whose free trial the onboarding trial screen offers: Yearly's
 * when it has one (it leads the upgrade screen), else Weekly's, else none.
 */
export function trialPlan(hasTrial: { ANNUAL: boolean; WEEKLY: boolean }): PlanType | null {
  return hasTrial.ANNUAL ? 'ANNUAL' : hasTrial.WEEKLY ? 'WEEKLY' : null;
}

/**
 * The plan preselected on the onboarding upgrade screen. When the trial
 * screen just offered a plan's trial, that plan, so Continue starts the
 * trial that was offered (Weekly when only Weekly has one); otherwise the
 * usual first plan, Yearly. The order of the rows never changes.
 */
export function onboardingPreselect(available: string[], trialShown: PlanType | null): PlanType | null {
  if (trialShown && available.includes(trialShown)) return trialShown;
  return preselect(available, true);
}

/** The row title for a plan. */
export function planTitle(t: PlanType): string {
  return t === 'WEEKLY' ? 'Weekly' : t === 'ANNUAL' ? 'Yearly' : 'Lifetime';
}

/** Whole percent saved by paying yearly instead of 52 weeks, or null when it is not a saving. */
export function yearlySavingPct(weeklyPrice: number, yearlyPrice: number): number | null {
  if (!(weeklyPrice > 0) || !(yearlyPrice > 0)) return null;
  const pct = Math.floor((1 - yearlyPrice / (weeklyPrice * 52)) * 100);
  return pct > 0 ? pct : null;
}

/**
 * The always-visible 3.1.2(c) disclosure, from the prices StoreKit returned.
 * `trial` is "3 days free" or null.
 */
export function disclosureText(p: { weekly?: string | null; yearly?: string | null; lifetime?: string | null; trial?: string | null; yearlyTrial?: string | null }): string {
  const parts: string[] = [];
  const free = (t: string | null | undefined) => (t ? `; it starts with ${t} and you are not charged until the trial ends` : '');
  if (p.yearly) parts.push(`Yearly ${p.yearly}/year is an auto-renewing subscription billed once a year until cancelled${free(p.yearlyTrial)}.`);
  if (p.weekly) parts.push(`Weekly ${p.weekly}/week is an auto-renewing subscription billed once a week until cancelled${free(p.trial)}.`);
  if (p.lifetime) parts.push(`Lifetime ${p.lifetime} is a one-time purchase, not a subscription.`);
  const head = parts.length > 0 ? parts.join(' ') : 'Pro is offered as a weekly or yearly auto-renewing subscription, or a one-time lifetime purchase.';
  return `${head} Payment is charged to your Apple ID. Cancel a subscription anytime in your Apple ID settings at least 24 hours before the period ends.`;
}

/**
 * The 3.1.2(c) line in the upgrade screen's pinned bar, for the plan that
 * is selected (Attend's layout): its title, length and price, and the
 * trial when it has one. Prices come from StoreKit as `price`.
 */
export function selectedDisclosure(t: PlanType | null, price: string | null, trial: string | null, lifetimeFree = false): string {
  const free = trial ? `; it starts with ${trial} and you are not charged until the trial ends` : '';
  const head =
    t === 'ANNUAL' && price
      ? `Yearly ${price}/year is an auto-renewing subscription billed once a year until cancelled${free}.`
      : t === 'WEEKLY' && price
        ? `Weekly ${price}/week is an auto-renewing subscription billed once a week until cancelled${free}.`
        : t === 'LIFETIME'
          ? lifetimeFree
            ? 'Lifetime is a one-time purchase, free right now as a launch offer.'
            : `Lifetime${price ? ` ${price}` : ''} is a one-time purchase, not a subscription.`
          : 'Pro is offered as a yearly or weekly auto-renewing subscription, or a one-time lifetime purchase.';
  return `${head} Cancel anytime in your Apple ID settings.`;
}

/**
 * Small behavior rules as pure functions checked by `npm test`: when a
 * rating prompt may ask, and what follows the onboarding upgrade screen.
 */

/**
 * When the app asks for an App Store rating (SKStoreReviewController,
 * through expo-store-review), at a moment the person just got something:
 *  - fiveShifts: a launch on a later day than install, once five shifts
 *    are saved (the app has earned its place)
 *  - firstExport: right after the first PDF or CSV goes out
 * At most one prompt per launch, each trigger once ever, never while a
 * shift is running (someone mid-shift has better things to do), and
 * StoreKit still decides whether the prompt is shown (it caps it at 3 a
 * year).
 */
export type ReviewTrigger = 'fiveShifts' | 'firstExport';

export const REVIEW_SHIFTS = 5;

/** The guard for one ask: one per launch, each trigger once ever, and not mid-shift. */
export function reviewAllowed(opts: { askedThisLaunch: boolean; triggerUsed: boolean; running: boolean }): boolean {
  return !opts.askedThisLaunch && !opts.triggerUsed && !opts.running;
}

/** The whole decision for one ask: the guard above, and StoreKit able to show one at all. */
export function shouldAsk(opts: { askedThisLaunch: boolean; triggerUsed: boolean; running: boolean; storeCanAsk: boolean }): boolean {
  return reviewAllowed(opts) && opts.storeCanAsk;
}

/** A launch that earns the fiveShifts ask: a later calendar day than install, with five shifts saved. Days are "YYYY-MM-DD". */
export function fiveShiftsLaunch(installDay: string | null, today: string, savedShifts: number): boolean {
  if (installDay == null || !/^\d{4}-\d{2}-\d{2}$/.test(installDay)) return false;
  return today > installDay && savedShifts >= REVIEW_SHIFTS;
}

/**
 * When the onboarding upgrade screen closes: with Pro, straight into the
 * app; with the X, the small "Timesheet is free." sheet first.
 */
export function afterOnboardingPaywall(isPro: boolean): 'app' | 'claim' {
  return isPro ? 'app' : 'claim';
}

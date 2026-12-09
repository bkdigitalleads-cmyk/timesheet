/**
 * Which plan's free trial the onboarding trial screen showed, if any, so
 * the upgrade screen right after it can preselect that plan. Lives for
 * one launch; reset whenever the trial steps start.
 */
import type { PlanType } from './offer';

let shown: PlanType | null = null;

export function setTrialShown(plan: PlanType | null): void {
  shown = plan;
}

export function trialShown(): PlanType | null {
  return shown;
}

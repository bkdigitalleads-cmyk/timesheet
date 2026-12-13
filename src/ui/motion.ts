import * as Haptics from 'expo-haptics';

/**
 * Quiet motion: sheets and modals fade (no slides or bounces), and
 * feedback comes by touch.
 */
export const MODAL_ANIMATION = 'fade' as const;
/** The upgrade screen's fade, drawn in the app (Paywall.tsx). */
export const COVER_FADE_MS = 220;

/** A shift saved, a file out: a soft confirmation. */
export const savedHaptic = () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
/** Picking an option. */
export const tick = () => Haptics.selectionAsync().catch(() => {});
/** Clock in or out: a firm press, like a punch clock. */
export const punchHaptic = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});

import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Keyboard, Linking, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PurchasesOffering, PurchasesPackage } from 'react-native-purchases';
import { useTheme, radius, space, type } from '../theme';
import { useApp } from '../state';
import type { PaywallReason } from '../gates';
import { getOffering, purchasePackage, restorePurchases, isBillingAvailable } from '../purchases';
import { getTrialEligibleIds, trialLabel } from '../trial';
import { cancelTrialReminder, scheduleTrialReminderIfTrial } from '../reminder';
import { onboardingPreselect, planOrder, planTitle, planTypeOf, PlanType, preselect, selectedDisclosure } from '../offer';
import { trialShown } from '../onboardingTrial';
import { TERMS_URL } from '../links';
import Glyph, { GlyphName } from '../ui/Glyph';
import { Banner, Ghost, Main, Press, Round, useWork } from '../ui/Kit';
import { COVER_FADE_MS } from '../ui/motion';
import { STORE_WAIT_MS, withTimeout } from '../proGate';

/** On the first-launch upgrade screen the close button appears after this delay. */
const ONBOARDING_CLOSE_DELAY_MS = 3000;

/** Text in the pinned bar grows at most this much with large Dynamic Type, so the bar never pushes Continue off screen. */
export const BAR_TEXT_SCALE = 1.3;

/** The headline and one line, by why the upgrade screen opened. */
export const REASON: Record<PaywallReason, { title: string; line: string }> = {
  job: { title: 'Track every job you work.', line: 'Each job with its own hourly rate, color and totals.' },
  overtime: { title: 'Count your overtime.', line: 'After 8 hours in a day, 40 in a week, or both, at the rate you choose.' },
  past: { title: 'Look back at any week.', line: 'Every earlier week and pay period, with its hours and estimated pay.' },
  period: { title: 'Match your pay period.', line: 'Every two weeks, twice a month or every month, from your own start day.' },
  pdf: { title: 'Hand in every timesheet.', line: 'A clean PDF timesheet for any job and period, as often as you need one.' },
  csv: { title: 'Your hours in a spreadsheet.', line: 'A CSV of any job and period, ready to open in a spreadsheet.' },
  lock: { title: 'Keep your hours private.', line: 'Face ID each time Timesheet opens.' },
  pro: { title: 'Timesheet Pro.', line: 'More jobs, overtime, pay periods, past weeks and every export.' },
};

/** The word "free" sits next to what stays free. */
export const FEATURES: { glyph: GlyphName; title: string; sub: string; free?: boolean }[] = [
  { glyph: 'clock', title: 'Clock in and out', sub: 'One tap, a shift by hand, and this week’s hours and pay.', free: true },
  { glyph: 'job', title: 'More jobs', sub: 'Each with its own rate and color.' },
  { glyph: 'overtime', title: 'Overtime', sub: 'Daily, weekly or both, at your multiplier.' },
  { glyph: 'calendar', title: 'Pay periods and past weeks', sub: 'Weekly, every two weeks, twice a month or monthly.' },
  { glyph: 'file', title: 'Every PDF and CSV', sub: 'A timesheet for any job and period.' },
  { glyph: 'lock', title: 'Face ID lock', sub: 'Your hours stay your business.' },
];

/**
 * The upgrade screen, in Attend's layout (bkdigitalleads-cmyk/attend
 * main): only the headline and the feature list scroll; the plans, the
 * Continue button and the legal lines sit in a bar pinned outside the
 * scroll area, so they are always on screen. If the list overflows, the
 * scroll bar flashes once. Yearly is listed first and preselected, then
 * Weekly, then Lifetime (a launch offer with Lifetime at 0 leads, as in
 * Attend). On onboarding, when the trial screen just offered Weekly's
 * trial (Yearly has none), Weekly is preselected instead, so Continue
 * starts the trial that was offered; the order stays the same. Two uses:
 *  - onboarding: after the three intro screens and the trial screens; the
 *    close button appears after 3 seconds.
 *  - in the app: a second job, overtime, a past week or a pay period, a
 *    second PDF, any CSV, the lock, or Settings.
 * Prices and trial lengths always come from StoreKit. Restore on both.
 *
 * Build 2: a cover drawn inside the app, not an iOS modal. In the Inventory
 * app a modal that iOS refused to present (another sheet still on screen or
 * closing) stayed "shown" with nothing on screen, askPro waited forever, and
 * every later locked tap did nothing until a relaunch. A cover is only a
 * state change, so a locked tap always shows it. It is mounted last in
 * App.tsx, outside the padded view; the Face ID cover (LockGate) is drawn
 * after the app and stays on top. A Sheet is an iOS modal above the app, so
 * a locked tap inside a sheet closes the sheet first (Clock.tsx).
 */
export default function PaywallModal({ privacyUrl, onboarding = false }: { privacyUrl: string; onboarding?: boolean }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const compact = height < 700;
  const scrollRef = useRef<ScrollView>(null);
  const [scrollBox, setScrollBox] = useState({ view: 0, content: 0 });
  const { paywall, hidePaywall, setIsPro } = useApp();
  const visible = paywall != null;
  const reason: PaywallReason = onboarding ? 'pro' : paywall ?? 'pro';
  const [offering, setOffering] = useState<PurchasesOffering | null>(null);
  const [selected, setSelected] = useState<PurchasesPackage | null>(null);
  const [trialEligible, setTrialEligible] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [buyState, runBuy] = useWork();
  const [restoring, setRestoring] = useState(false);
  const [canClose, setCanClose] = useState(!onboarding);
  const [attempt, setAttempt] = useState(0);
  const [mounted, setMounted] = useState(visible);
  const fade = useRef(new Animated.Value(visible ? 1 : 0)).current;

  useEffect(() => {
    if (visible) {
      Keyboard.dismiss();
      setMounted(true);
      Animated.timing(fade, { toValue: 1, duration: COVER_FADE_MS, useNativeDriver: true }).start();
      return;
    }
    Animated.timing(fade, { toValue: 0, duration: COVER_FADE_MS, useNativeDriver: true }).start();
    // Gone after the fade by the clock, not by the animation's callback, so a closed cover never stays mounted (it would hide the app from VoiceOver).
    const t = setTimeout(() => setMounted(false), COVER_FADE_MS + 60);
    return () => clearTimeout(t);
  }, [visible, fade]);

  useEffect(() => {
    if (!visible || !onboarding) return;
    setCanClose(false);
    const t = setTimeout(() => setCanClose(true), ONBOARDING_CLOSE_DELAY_MS);
    return () => clearTimeout(t);
  }, [visible, onboarding]);

  useEffect(() => {
    if (!visible) return;
    let live = true;
    setLoading(true);
    (async () => {
      // Never wait forever: a slow or silent store ends in a plain message and Try again.
      const off = await withTimeout(getOffering(), STORE_WAIT_MS, null);
      const eligible = await withTimeout(getTrialEligibleIds(off?.availablePackages ?? []), STORE_WAIT_MS, new Set<string>());
      if (!live) return;
      setOffering(off);
      setTrialEligible(eligible);
      const freeLifetime = off?.lifetime && off.lifetime.product.price === 0 ? off.lifetime : null;
      const pkgs = (off?.availablePackages ?? []).filter((p) => planTypeOf(p.packageType) != null);
      // Onboarding: the plan whose trial the trial screen just offered, else Yearly. In the app: Yearly.
      const types = pkgs.map((p) => p.packageType);
      const pick = onboarding ? onboardingPreselect(types, trialShown()) : preselect(types, false);
      const first = pkgs.find((p) => p.packageType === pick) ?? null;
      setSelected(freeLifetime ?? first);
      setLoading(false);
    })();
    return () => {
      live = false;
    };
  }, [visible, onboarding, attempt]);

  const overflows = scrollBox.view > 0 && scrollBox.content > scrollBox.view + 1;
  useEffect(() => {
    if (!visible || loading || !overflows) return;
    const t = setTimeout(() => scrollRef.current?.flashScrollIndicators(), 500);
    return () => clearTimeout(t);
  }, [visible, loading, overflows]);

  const close = () => {
    if (canClose && buyState !== 'busy') hidePaywall();
  };

  const buy = () =>
    runBuy(async () => {
      if (!selected) return false;
      const res = await purchasePackage(selected);
      if (res.ok && res.isPro) {
        setIsPro(true);
        const reminded = await scheduleTrialReminderIfTrial();
        // A moment for the check mark, then the app.
        setTimeout(() => {
          hidePaywall();
          if (!onboarding) Alert.alert('Pro is on', `More jobs, overtime, pay periods, past weeks and every export are yours.${reminded ? ' You will get a reminder the day before the trial ends.' : ''}`);
        }, 700);
        return true;
      }
      if (res.ok) Alert.alert('Paid, but Pro is not showing', 'The App Store can lag a minute. Tap Restore purchases in a moment and it turns on.');
      else if (!res.userCancelled && res.error) Alert.alert('The purchase did not go through', res.error);
      return false;
    });

  const onRestore = async () => {
    if (restoring) return;
    setRestoring(true);
    const res = await restorePurchases();
    setRestoring(false);
    if (res.ok) cancelTrialReminder();
    if (res.ok && res.isPro) {
      setIsPro(true);
      hidePaywall();
      Alert.alert('Pro is back on', 'More jobs, overtime, pay periods, past weeks and every export are open again.');
    } else if (res.ok) {
      Alert.alert('Nothing to restore', 'This Apple ID has no Timesheet Pro purchase.');
    } else {
      Alert.alert('Restore did not work', res.error ?? 'Try once more.');
    }
  };

  const lifetimeFree = (offering?.lifetime?.product.price ?? 1) === 0;
  const order = planOrder(onboarding);
  const rank = (p: PurchasesPackage) => (p.packageType === 'LIFETIME' && lifetimeFree ? -1 : order.indexOf(p.packageType as PlanType));
  const packages = [...(offering?.availablePackages ?? [])].filter((p) => planTypeOf(p.packageType) != null).sort((a, b) => rank(a) - rank(b));
  const weeklyPkg = packages.find((p) => p.packageType === 'WEEKLY');
  const yearlyPkg = packages.find((p) => p.packageType === 'ANNUAL');
  const selectedTrial = selected ? trialLabel(selected, trialEligible) : null;
  const selectedType = selected ? planTypeOf(selected.packageType) : null;

  const money = (n: number, cur?: string) => n.toLocaleString(undefined, { style: 'currency', currency: cur ?? 'USD' });
  const yearlyPerWeek = yearlyPkg?.product.price ? `About ${money(yearlyPkg.product.price / 52, yearlyPkg.product.currencyCode)} a week` : null;
  const weeklyPerYear = weeklyPkg?.product.price ? `${money(weeklyPkg.product.price * 52, weeklyPkg.product.currencyCode)}/yr if kept all year` : null;

  const copy = REASON[reason];
  const sub = lifetimeFree ? 'Launch offer: Pro is free right now. Get it once and keep it.' : `${selectedTrial ? `Start with ${selectedTrial}. ` : ''}${copy.line}`;
  const disclosure = selectedDisclosure(selectedType, selected?.product.priceString ?? null, selectedTrial, lifetimeFree);

  if (!mounted) return null;
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.cover, { opacity: fade }]}
      pointerEvents={visible ? 'auto' : 'none'}
      accessibilityViewIsModal={visible}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'yes' : 'no-hide-descendants'}
      testID="paywall"
    >
      <View style={[styles.container, { backgroundColor: theme.bg, paddingTop: insets.top }]}>
        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={styles.scroll}
          onLayout={(e) => {
            const view = e.nativeEvent.layout.height;
            setScrollBox((b) => (b.view === view ? b : { ...b, view }));
          }}
          onContentSizeChange={(_w, content) => setScrollBox((b) => (b.content === content ? b : { ...b, content }))}
        >
          {/* Holds its space while hidden so nothing jumps when the close button appears. */}
          <View style={[styles.closeRow, { opacity: canClose ? 1 : 0 }]} accessibilityElementsHidden={!canClose} importantForAccessibility={canClose ? 'auto' : 'no-hide-descendants'}>
            <Round theme={theme} glyph="close" label="Close" onPress={close} disabled={!canClose} color={theme.inkSoft} />
          </View>

          <Text style={[type.title, compact && { fontSize: 26, lineHeight: 31 }, { color: theme.ink }]} accessibilityRole="header">
            {copy.title}
          </Text>
          <Text style={[type.body, styles.sub, { color: theme.inkSoft }]}>{sub}</Text>

          <View style={[styles.features, compact && { gap: space.s }]}>
            {FEATURES.map((f) => (
              <View key={f.title} style={styles.feature} accessible accessibilityLabel={`${f.title}${f.free ? ', free' : ''}. ${f.sub}`}>
                <View style={[styles.featureMark, { backgroundColor: theme.card, borderColor: theme.edge }]}>
                  <Glyph name={f.glyph} size={20} color={theme.ink} weight={2} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.featureTitleRow}>
                    <Text style={[type.strong, { color: theme.ink, fontSize: 16 }]}>{f.title}</Text>
                    {f.free ? (
                      <View style={[styles.freeTag, { borderColor: theme.ink }]}>
                        <Text style={[type.label, { color: theme.ink, fontSize: 10, lineHeight: 13 }]}>Free</Text>
                      </View>
                    ) : null}
                  </View>
                  {!compact ? <Text style={[type.small, { color: theme.inkSoft }]}>{f.sub}</Text> : null}
                </View>
              </View>
            ))}
          </View>
        </ScrollView>

        {/* The cover is above the app's own banner, so it shows one too (in its own space, over nothing). */}
        <Banner theme={theme} />
        {/*
          Pinned bar: the plans, Continue, then the App Review guideline
          3.1.2(c) lines (title, length, price and working Terms of Use (EULA)
          and Privacy Policy links). Outside the ScrollView on purpose, so the
          plans and the button are always on screen; the legal lines render
          even with no products.
        */}
        <View style={[styles.bottom, { borderTopColor: theme.rule, backgroundColor: theme.bg, paddingBottom: Math.max(insets.bottom, space.m) }]}>
          {loading ? (
            <ActivityIndicator style={{ marginVertical: space.xl }} color={theme.inkSoft} />
          ) : packages.length === 0 || !isBillingAvailable() ? (
            <View style={styles.unavailable}>
              <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={[type.body, { color: theme.inkSoft, textAlign: 'center' }]}>
                The App Store did not answer. Check the connection and try again.
              </Text>
              <Ghost theme={theme} label="Try again" onPress={() => setAttempt((n) => n + 1)} />
            </View>
          ) : (
            <View style={styles.plans} accessibilityRole="radiogroup">
              {packages.map((p) => {
                const t = p.packageType as PlanType;
                const on = selected?.identifier === p.identifier;
                const trial = trialLabel(p, trialEligible);
                const line =
                  t === 'ANNUAL'
                    ? trial
                      ? `${trial}, then ${p.product.priceString}/year`
                      : `${p.product.priceString}/year`
                    : t === 'WEEKLY'
                      ? trial
                        ? `${trial}, then ${p.product.priceString}/week`
                        : `${p.product.priceString}/week`
                      : lifetimeFree
                        ? 'Free right now, keep it for good'
                        : 'Pay once, keep it for good';
                const equiv = t === 'ANNUAL' ? yearlyPerWeek : t === 'WEEKLY' ? weeklyPerYear : null;
                const tag = lifetimeFree ? (t === 'LIFETIME' ? 'Launch offer' : null) : t === 'ANNUAL' ? 'Best value' : null;
                return (
                  <Press
                    key={p.identifier}
                    onPress={() => setSelected(p)}
                    style={[styles.plan, { borderColor: on ? theme.ink : theme.rule, backgroundColor: on ? theme.card : theme.well, borderWidth: on ? 2 : 1 }]}
                    pressedStyle={{ opacity: 0.8 }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={`${planTitle(t)}, ${line}${equiv ? `, ${equiv}` : ''}`}
                  >
                    <View style={[styles.radio, { borderColor: on ? theme.ink : theme.inkFaint }]}>{on ? <View style={[styles.radioDot, { backgroundColor: theme.ink }]} /> : null}</View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.planTitleRow}>
                        <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={[type.strong, { color: theme.ink, fontSize: 16 }]}>
                          {planTitle(t)}
                        </Text>
                        {tag ? (
                          <View style={[styles.tag, { backgroundColor: theme.accent }]}>
                            <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={[type.label, { color: theme.onAccent, fontSize: 9, lineHeight: 12 }]}>
                              {tag}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={[styles.planLine, { color: theme.inkSoft }]}>
                        {line}
                      </Text>
                      {equiv ? (
                        <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={[styles.planEquiv, { color: theme.inkFaint }]}>
                          {equiv}
                        </Text>
                      ) : null}
                    </View>
                    {/* Build 2: prices in the text face; the mono face set a wide gap around the point ($29 . 99). */}
                    <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={[styles.planPrice, { color: theme.ink }]}>
                      {t === 'LIFETIME' && lifetimeFree ? 'Free' : p.product.priceString}
                    </Text>
                  </Press>
                );
              })}
              {/* The button says Continue, never Subscribe. */}
              <Main
                theme={theme}
                label={lifetimeFree && selectedType === 'LIFETIME' ? 'Get Pro free' : selectedTrial ? `Continue with ${selectedTrial}` : 'Continue'}
                doneLabel="Pro is on"
                state={buyState}
                onPress={buy}
                disabled={!selected}
                why="Choose a plan first."
              />
              {selectedType === 'LIFETIME' ? (
                <CheckLine color={theme.ink} text={lifetimeFree ? 'Free, no subscription, yours for good' : 'One-time purchase, no subscription'} />
              ) : selectedTrial ? (
                <CheckLine color={theme.ink} text="No payment now" />
              ) : null}
            </View>
          )}
          <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={[styles.legalText, { color: theme.inkSoft }]}>
            Timesheet Pro. {disclosure}
          </Text>
          <View style={styles.legalLinks}>
            <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={[styles.legalLink, { color: theme.ink }]} onPress={onRestore} accessibilityRole="button">
              {restoring ? 'Restoring' : 'Restore purchases'}
            </Text>
            <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={[styles.legalLink, { color: theme.ink }]} onPress={() => Linking.openURL(TERMS_URL)} accessibilityRole="link">
              Terms of Use (EULA)
            </Text>
            <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={[styles.legalLink, { color: theme.ink }]} onPress={() => Linking.openURL(privacyUrl)} accessibilityRole="link">
              Privacy Policy
            </Text>
          </View>
        </View>
      </View>
    </Animated.View>
  );
}

function CheckLine({ color, text }: { color: string; text: string }) {
  return (
    <View style={styles.checkLine}>
      <Glyph name="check" size={16} color={color} weight={2.4} />
      <Text maxFontSizeMultiplier={BAR_TEXT_SCALE} style={[type.strong, { color, fontSize: 14 }]}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // Above every screen, the tab bar and the banner drawn in the app; the Face ID cover (LockGate) is drawn after the app and stays on top.
  cover: { zIndex: 100 },
  container: { flex: 1 },
  scroll: { paddingHorizontal: space.xl, paddingBottom: space.l },
  closeRow: { alignItems: 'flex-end', marginRight: -space.m, paddingTop: space.xs },
  sub: { marginTop: space.s, marginBottom: space.l },
  features: { gap: space.m },
  feature: { flexDirection: 'row', gap: space.m, alignItems: 'center' },
  featureMark: { width: 40, height: 40, borderRadius: radius.small, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  featureTitleRow: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  freeTag: { borderWidth: 1, borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1 },
  plans: { gap: space.s },
  plan: { flexDirection: 'row', alignItems: 'center', gap: space.m, borderRadius: radius.small + 2, paddingHorizontal: space.m, paddingVertical: 9, minHeight: 56 },
  planTitleRow: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  planLine: { fontSize: 13, fontWeight: '600', marginTop: 1 },
  planEquiv: { fontSize: 12, marginTop: 1 },
  planPrice: { fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  tag: { borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  unavailable: { gap: space.s, marginVertical: space.s },
  bottom: { borderTopWidth: 1, paddingHorizontal: space.l, paddingTop: space.m, gap: space.s },
  checkLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs },
  legalText: { fontSize: 11, lineHeight: 15, textAlign: 'center' },
  legalLinks: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: space.l },
  legalLink: { fontSize: 12, fontWeight: '600', textDecorationLine: 'underline', paddingVertical: space.xs },
});

import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, radius, space, Theme, type } from '../theme';
import { getOffering } from '../purchases';
import { getTrialEligibleIds, trialLabel } from '../trial';
import { requestReminderPermission } from '../reminder';
import { trialLength, trialPlan, type PlanType } from '../offer';
import { setTrialShown } from '../onboardingTrial';
import { STORE_WAIT_MS, withTimeout } from '../proGate';
import { useData } from '../data';
import { dayKeyOf, formatHours, runningText, weekdayOf } from '../time';
import { weekContaining } from '../periods';
import { splitShifts } from '../pay';
import { sampleWeek, SAMPLE_RATE_CENTS } from '../sample';
import { summarize } from '../summary';
import { buildSheet } from '../sheet';
import { formatMoney } from '../pay';
import { paperForRegion } from '../pdf/layout';
import { pageKit, sheetPages, type PageKit } from '../pageAssets';
import Bars from '../ui/Bars';
import PageView from '../ui/PageView';
import Glyph from '../ui/Glyph';
import { Card, Line, Main, Punch } from '../ui/Kit';

/**
 * First launch, in this order (App.tsx runs it):
 *   1-3. three short screens: clock in and out with one tap; see your hours and
 *        pay for the week; hand in a clean timesheet
 *   a.   TrialSteps "Try it free"            } only when RevenueCat says this
 *   b.   TrialSteps the reminder screen      } Apple ID can get the free trial
 *   then the onboarding upgrade screen (close button after 3 seconds).
 * No permission is asked on the way, except the trial reminder's
 * notification on screen b, and only when a free trial is on offer.
 */
export const PAGES: { title: string; line: string; show: 'punch' | 'week' | 'sheet' }[] = [
  { title: 'Clock in and out with one tap.', line: 'Tap when you start and again when you finish. Add an unpaid break with one more tap.', show: 'punch' },
  { title: 'See your hours and pay for the week.', line: 'Every day’s hours, any overtime and an estimate of gross pay, always up to date.', show: 'week' },
  { title: 'Hand in a clean timesheet.', line: 'A PDF or a spreadsheet with your name, the job and every shift. Everything stays on your iPhone.', show: 'sheet' },
];

interface TrialOffer {
  plan: PlanType;
  length: string;
  then: string;
}

let offerPromise: Promise<TrialOffer | null> | null = null;

async function loadTrialOffer(): Promise<TrialOffer | null> {
  const off = await getOffering();
  const pkgs = { ANNUAL: off?.annual ?? null, WEEKLY: off?.weekly ?? null };
  const has = async (pkg: (typeof pkgs)['ANNUAL']) => !!pkg && !!trialLabel(pkg, await getTrialEligibleIds([pkg])) && !!trialLength(pkg.product.introPrice);
  // Yearly leads on the upgrade screen, so its trial is the one offered first.
  const plan = trialPlan({ ANNUAL: await has(pkgs.ANNUAL), WEEKLY: await has(pkgs.WEEKLY) });
  const pkg = plan === 'ANNUAL' ? pkgs.ANNUAL : plan === 'WEEKLY' ? pkgs.WEEKLY : null;
  if (!plan || !pkg) return null;
  return { plan, length: trialLength(pkg.product.introPrice)!, then: `${pkg.product.priceString} a ${plan === 'ANNUAL' ? 'year' : 'week'}` };
}

/** Starts the eligibility check early; it is ready long before the trial screen. A store that does not answer in 10 seconds means no trial screen (build 2: never a spinner forever). */
function trialOffer(): Promise<TrialOffer | null> {
  if (!offerPromise) offerPromise = withTimeout(loadTrialOffer(), STORE_WAIT_MS, null);
  return offerPromise;
}

export default function Intro({ onDone }: { onDone: () => void }) {
  const theme = useTheme();
  const [step, setStep] = useState(0);
  useEffect(() => {
    trialOffer();
  }, []);
  const { width } = useWindowDimensions();
  const next = () => (step < PAGES.length - 1 ? setStep(step + 1) : onDone());
  const p = PAGES[step];
  const w = width - space.l * 2;
  const visual = p.show === 'punch' ? <PunchShow theme={theme} /> : p.show === 'week' ? <WeekShow theme={theme} /> : <SheetShow theme={theme} width={Math.min(w * 0.78, 300)} />;
  return <Page key={step} theme={theme} title={p.title} line={p.line} visual={visual} dots={{ count: PAGES.length, active: step }} button="Continue" onPress={next} />;
}

/** The Clock in button as on the Clock tab, with a running time over it. */
function PunchShow({ theme }: { theme: Theme }) {
  const [t0] = useState(() => Date.now() - (4 * 3600 + 12 * 60 + 9) * 1000);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, []);
  return (
    <View style={{ alignSelf: 'stretch', gap: space.l }} accessible accessibilityLabel="An example: clocked in for 4 hours 12 minutes, with the Clock out button.">
      <View style={{ alignItems: 'center' }}>
        <Text style={[type.clock, { color: theme.ink }]}>{runningText(now - t0)}</Text>
        <Text style={[type.body, { color: theme.inkSoft }]}>Clocked in at 8:02.</Text>
      </View>
      <View pointerEvents="none">
        <Punch theme={theme} clockedIn label="Clock out" sub="Cafe" onPress={() => {}} />
      </View>
    </View>
  );
}

function useSample() {
  const data = useData();
  return useMemo(() => {
    const now = Date.now();
    const today = dayKeyOf(now);
    const week = weekContaining(data.prefs.weekStart, today);
    // A whole sample week, even the days still to come: it is only a picture.
    const shifts = sampleWeek(week, 'sample-job', now);
    const later = Math.max(now, ...shifts.map((s) => s.end ?? 0)) + 1;
    const splits = splitShifts(shifts, { daily: false, dailyAfter: 480, weekly: true, weeklyAfter: 2400, multiplier: 150 }, weekdayOf(week.from), later);
    const job = { id: 'sample-job', name: 'Cafe', rateCents: SAMPLE_RATE_CENTS, color: 'slate' as const, position: 0, createdAt: now };
    return { week, shifts, splits, job, today, later };
  }, [data.prefs.weekStart]);
}

/** The week card: each day's hours, the total and the estimated pay. */
function WeekShow({ theme }: { theme: Theme }) {
  const data = useData();
  const s = useSample();
  const sum = summarize({ shifts: s.shifts, jobs: [s.job], splits: s.splits, period: s.week, multiplier: 150, weekStart: data.prefs.weekStart, jobId: null, now: s.later });
  return (
    <Card theme={theme} style={{ alignSelf: 'stretch', padding: space.l, gap: space.m }}>
      <Text style={[type.label, { color: theme.inkSoft }]}>This week</Text>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <Text style={[type.big, { color: theme.ink }]}>{formatHours(sum.totals.minutes)}</Text>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[type.figure, { color: theme.ink }]}>{formatMoney(sum.totals.cents, data.locale.currency, data.locale.tag)}</Text>
          <Text style={[type.small, { color: theme.inkSoft }]}>estimated gross</Text>
        </View>
      </View>
      <Text style={[type.small, { color: theme.inkSoft }]}>{`${formatHours(sum.totals.regular)} regular, ${formatHours(sum.totals.overtime)} overtime at 1.5x`}</Text>
      <Bars theme={theme} days={sum.days} today={s.today} locale={data.locale.tag} style="hm" height={80} />
    </Card>
  );
}

/** A timesheet page, drawn from the sample week. */
function SheetShow({ theme, width }: { theme: Theme; width: number }) {
  const data = useData();
  const s = useSample();
  const [kit, setKit] = useState<PageKit | null>(null);
  useEffect(() => {
    pageKit().then(setKit, () => {});
  }, []);
  const page = useMemo(() => {
    if (!kit) return null;
    const sheet = buildSheet({ name: 'Your name', job: s.job, period: s.week, shifts: s.shifts, splits: s.splits, overtime: { daily: false, dailyAfter: 480, weekly: true, weeklyAfter: 2400, multiplier: 150 }, currency: data.locale.currency, locale: data.locale.tag });
    return sheetPages(kit, sheet, paperForRegion(data.locale.region))[0];
  }, [kit, s, data.locale]);
  return (
    <View style={[styles.paper, { borderColor: theme.edge }]}>
      {page ? <PageView page={page} width={width} label="A sample timesheet: a week of shifts with the totals and gross pay" /> : <View style={{ width, height: width * 1.29, backgroundColor: theme.paper }} />}
    </View>
  );
}

/** The trial and reminder screens. Calls onDone right away when no trial is on offer. */
export function TrialSteps({ onDone }: { onDone: () => void }) {
  const theme = useTheme();
  const [offer, setOffer] = useState<TrialOffer | null | undefined>(undefined);
  const [step, setStep] = useState<'trial' | 'remind'>('trial');
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    let live = true;
    setTrialShown(null);
    trialOffer().then((o) => {
      if (!live) return;
      setTrialShown(o?.plan ?? null);
      if (o) setOffer(o);
      else onDone();
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!offer) {
    return (
      <View style={[styles.container, { justifyContent: 'center' }]}>
        <ActivityIndicator color={theme.inkSoft} />
      </View>
    );
  }

  if (step === 'trial') {
    return (
      <Page
        theme={theme}
        title={`Try Pro free for ${offer.length}.`}
        line={`Then ${offer.then}. Cancel in Settings any time before it ends.`}
        button="Try it free"
        onPress={() => setStep('remind')}
        noPayment
        visual={
          <Card theme={theme} style={{ alignSelf: 'stretch' }}>
            <Line theme={theme} first glyph="check" label="Today" sub="More jobs, overtime, pay periods, past weeks and every export." />
            <Line theme={theme} glyph="calendar" label="The day before it ends" sub="One reminder, so nothing surprises you." />
            <Line theme={theme} glyph="star" label={`After ${offer.length}`} sub={`${offer.then[0].toUpperCase()}${offer.then.slice(1)}. Cancel before then and pay nothing.`} />
          </Card>
        }
      />
    );
  }

  return (
    <Page
      theme={theme}
      title="One reminder the day before it ends."
      line="Timesheet sends no other notifications."
      button="Continue"
      waiting={waiting}
      onPress={async () => {
        setWaiting(true);
        try {
          await requestReminderPermission();
        } catch {
          // No reminder; the upgrade screen still comes next.
        } finally {
          setWaiting(false);
          onDone();
        }
      }}
    />
  );
}

/** One idea per screen: the product, one large line, one line under it, the dots and the button. */
function Page({
  theme,
  title,
  line,
  dots,
  button,
  onPress,
  waiting = false,
  noPayment = false,
  visual,
}: {
  theme: Theme;
  title: string;
  line?: string;
  visual?: React.ReactNode;
  dots?: { count: number; active: number };
  button: string;
  onPress: () => void;
  waiting?: boolean;
  noPayment?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, space.l) }]}>
      {visual ? <View style={styles.visual}>{visual}</View> : null}
      <View style={visual ? styles.wordsUnder : styles.words}>
        <Text style={[type.title, { color: theme.ink }]} accessibilityRole="header">
          {title}
        </Text>
        {line ? <Text style={[type.body, styles.line, { color: theme.inkSoft }]}>{line}</Text> : null}
      </View>
      {dots && (
        <View style={styles.dots} accessible accessibilityLabel={`Page ${dots.active + 1} of ${dots.count}`}>
          {Array.from({ length: dots.count }, (_, i) => (
            <View key={i} style={[styles.dot, { backgroundColor: i === dots.active ? theme.ink : theme.rule }, i === dots.active && styles.dotOn]} />
          ))}
        </View>
      )}
      <View style={styles.footer}>
        {waiting ? <ActivityIndicator color={theme.inkSoft} style={styles.waiting} /> : <Main theme={theme} label={button} onPress={onPress} />}
        {noPayment && (
          <View style={styles.noPaymentRow}>
            <Glyph name="check" size={18} color={theme.ink} weight={2.4} />
            <Text style={[type.strong, { color: theme.ink }]}>No payment now</Text>
          </View>
        )}
      </View>
    </View>
  );
}


const styles = StyleSheet.create({
  container: { flex: 1 },
  words: { flex: 1, justifyContent: 'center', paddingHorizontal: space.xl },
  visual: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.l, paddingTop: space.l },
  wordsUnder: { paddingHorizontal: space.xl, paddingTop: space.l, paddingBottom: space.l },
  line: { marginTop: space.m },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: space.s, marginBottom: space.l },
  dot: { width: space.s, height: space.s, borderRadius: 2 },
  dotOn: { width: space.xl },
  footer: { paddingHorizontal: space.l, gap: space.s, paddingTop: space.s },
  waiting: { height: 56 },
  noPaymentRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s },
  paper: { borderWidth: 1, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, borderRadius: radius.small / 4 },
});

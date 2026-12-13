import React, { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { useTheme, UI_FONT_FILES, space, type, lightTheme } from './src/theme';
import { AppProvider, useApp, ONBOARDED_KEY } from './src/state';
import { kvGet, kvSet, sweepCache } from './src/store';
import { afterOnboardingPaywall, fiveShiftsLaunch } from './src/rules';
import { maybeRequestReview } from './src/reviews';
import { PRIVACY_URL } from './src/links';
import { dayKeyOf } from './src/time';
import type { DayKey } from './src/time';
import type { Shift } from './src/shifts';
import { DataProvider, useData } from './src/data';
import { NavContext, type Nav, type Over } from './src/nav';
import LockGate from './src/LockGate';
import Clock from './src/screens/Clock';
import Hours from './src/screens/Hours';
import Calculator from './src/screens/Calculator';
import Settings from './src/screens/Settings';
import Jobs from './src/screens/Jobs';
import PayPeriod from './src/screens/PayPeriod';
import Overtime from './src/screens/Overtime';
import Export from './src/screens/Export';
import ShiftEditor from './src/screens/ShiftEditor';
import PaywallModal from './src/screens/Paywall';
import Intro, { TrialSteps } from './src/screens/Intro';
import TabBar, { Tab } from './src/ui/TabBar';
import { Banner, Fine, Main, NoticeContext, Sheet, WhyContext } from './src/ui/Kit';

function Shell() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { ready, isPro, askPro } = useApp();
  const data = useData();
  const [tab, setTab] = useState<Tab>('clock');
  const [stack, setStack] = useState<Over[]>([]);
  const [onboarded, setOnboarded] = useState<boolean | null>(null);
  // New installs: three screens, the trial and reminder screens (only with a trial on offer), then the upgrade screen.
  const [step, setStep] = useState<'intro' | 'trial' | 'paywall'>('intro');
  // After the onboarding upgrade screen is closed with the X: the small "Timesheet is free." sheet.
  const [claim, setClaim] = useState(false);
  const [editing, setEditing] = useState<{ shift: Shift | null; day: DayKey | null; open: boolean }>({ shift: null, day: null, open: false });
  const paywallOpened = useRef(false);
  const askedRating = useRef(false);

  useEffect(() => {
    sweepCache();
  }, []);

  useEffect(() => {
    if (!ready || !data.loaded || onboarded !== null) return;
    (async () => {
      if ((await kvGet(ONBOARDED_KEY)) === '1') return setOnboarded(true);
      // Anyone who is Pro, or already has shifts, has used the app: no onboarding.
      if (isPro || data.shifts.length > 0) {
        kvSet(ONBOARDED_KEY, '1').catch(() => {});
        return setOnboarded(true);
      }
      setOnboarded(false);
    })().catch(() => setOnboarded(true)); // fail open: never trap anyone
  }, [ready, data.loaded, onboarded, isPro, data.shifts.length]);

  // The rating ask: a launch on a later day than install, once five shifts are saved. Never mid-shift.
  useEffect(() => {
    if (!onboarded || askedRating.current || !data.loaded) return;
    if (fiveShiftsLaunch(data.installDay, dayKeyOf(Date.now()), data.savedShifts)) {
      askedRating.current = true;
      maybeRequestReview('fiveShifts', data.running != null);
    }
  }, [onboarded, data.loaded, data.installDay, data.savedShifts, data.running]);

  const openOnboardingPaywall = () => {
    if (paywallOpened.current) return;
    paywallOpened.current = true;
    setStep('paywall');
    askPro('pro').then((pro) => {
      if (afterOnboardingPaywall(pro) === 'claim') setTimeout(() => setClaim(true), 450);
      kvSet(ONBOARDED_KEY, '1').catch(() => {});
      setOnboarded(true);
      setTab('clock');
    });
  };

  const nav: Nav = {
    setTab: (t) => {
      setStack([]);
      setTab(t);
    },
    push: (o) => setStack((s) => [...s, o]),
    pop: () => setStack((s) => s.slice(0, -1)),
    openShift: (shift, day) => setEditing({ shift, day: day ?? null, open: true }),
  };

  if (!ready || !data.loaded || onboarded === null) return <View style={{ flex: 1, backgroundColor: theme.bg }} />;
  if (data.failed) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, padding: space.l, paddingTop: insets.top + space.xxl }}>
        <Text style={[type.title, { color: theme.ink }]}>Your hours did not open.</Text>
        <Text style={[type.body, { color: theme.inkSoft, marginTop: space.s }]}>Close the app and open it again. If it keeps happening, write to support from the App Store page. ({data.failed})</Text>
      </View>
    );
  }

  if (!onboarded) {
    // The upgrade screen is a cover drawn in the app (Paywall.tsx): mounted last, outside the padded view, so it covers everything.
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        <View style={{ flex: 1, paddingTop: insets.top }}>
          <StatusBar style={theme.isDark ? 'light' : 'dark'} />
          {step === 'intro' && <Intro onDone={() => setStep('trial')} />}
          {(step === 'trial' || step === 'paywall') && <TrialSteps onDone={openOnboardingPaywall} />}
        </View>
        <PaywallModal privacyUrl={PRIVACY_URL} onboarding />
      </View>
    );
  }

  const top = stack[stack.length - 1];
  let body: React.ReactNode;
  if (top?.name === 'jobs') body = <Jobs onBack={nav.pop} />;
  else if (top?.name === 'period') body = <PayPeriod onBack={nav.pop} />;
  else if (top?.name === 'overtime') body = <Overtime onBack={nav.pop} />;
  else if (top?.name === 'export') body = <Export onBack={nav.pop} period={top.period} jobId={top.jobId} />;
  else if (tab === 'clock') body = <Clock />;
  else if (tab === 'week') body = <Hours />;
  else if (tab === 'calc') body = <Calculator />;
  else
    body = (
      <Settings
        onReplayOnboarding={() => {
          paywallOpened.current = false;
          setStep('intro');
          setOnboarded(false);
        }}
      />
    );

  return (
    <NavContext.Provider value={nav}>
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        <View style={{ flex: 1, paddingTop: insets.top }}>
          <StatusBar style={theme.isDark ? 'light' : 'dark'} />
          <View style={{ flex: 1 }}>{body}</View>
          {/* In its own space between the screen and the tab bar: it never covers the header or a button (Kit.tsx Banner). */}
          <Banner theme={theme} bottom={top == null ? 0 : insets.bottom} />
          {top == null ? <TabBar theme={theme} tab={tab} onTab={nav.setTab} /> : null}
          <ShiftEditor shift={editing.shift} day={editing.day} visible={editing.open} onClose={() => setEditing((e) => ({ ...e, open: false }))} />
          <Sheet theme={theme} visible={claim} onClose={() => setClaim(false)} title="Timesheet is free.">
            <View style={{ gap: space.l, paddingBottom: space.s }}>
              <Fine theme={theme} style={{ fontSize: 17, lineHeight: 23 }}>
                Clocking in and out, shifts by hand, this week’s hours and pay, the calculator and your first PDF timesheet, for as long as you like. Pro adds more jobs, overtime, pay periods, past weeks and every export.
              </Fine>
              <Main theme={theme} label="Go to the clock" onPress={() => setClaim(false)} />
            </View>
          </Sheet>
        </View>
        {/* Last, outside the padded view: the upgrade screen covers every screen above (Paywall.tsx). The Face ID cover is drawn after the app (LockGate) and stays on top. */}
        <PaywallModal privacyUrl={PRIVACY_URL} />
      </View>
    </NavContext.Provider>
  );
}

/** Hands Pro and the notice line from the app state to the data layer and the buttons. */
function WithData({ children }: { children: React.ReactNode }) {
  const { isPro, say, notice, hush } = useApp();
  const banner = React.useMemo(() => ({ text: notice, dismiss: hush }), [notice, hush]);
  return (
    <NoticeContext.Provider value={banner}>
    <WhyContext.Provider value={say}>
      <DataProvider isPro={isPro}>
        <LockGate>{children}</LockGate>
      </DataProvider>
    </WhyContext.Provider>
    </NoticeContext.Provider>
  );
}

/** A failure while a screen renders: shown instead of a frozen screen. Nothing is lost on disk. */
class Guard extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <View style={{ flex: 1, backgroundColor: lightTheme.bg, padding: space.l, paddingTop: 80 }}>
        <Text style={[type.title, { color: lightTheme.ink }]}>Something went wrong on this screen.</Text>
        <Text style={[type.body, { color: lightTheme.ink, marginTop: space.s }]}>Close the app and open it again. Your shifts are kept, and a running shift keeps counting.</Text>
        <Text style={{ fontSize: 12, color: lightTheme.inkFaint, marginTop: space.l }}>{error.message}</Text>
      </View>
    );
  }
}

export default function App() {
  const theme = useTheme();
  const [fontsLoaded, fontError] = useFonts({ ...UI_FONT_FILES });
  // If the fonts are still not in after a few seconds, open anyway with the system font.
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setGaveUp(true), 6000);
    return () => clearTimeout(t);
  }, []);
  // The background color while fonts load, so launch never flashes white.
  if (!fontsLoaded && !fontError && !gaveUp) return <View style={{ flex: 1, backgroundColor: theme.bg }} />;
  return (
    <Guard>
      <SafeAreaProvider>
        <AppProvider>
          <WithData>
            <Shell />
          </WithData>
        </AppProvider>
      </SafeAreaProvider>
    </Guard>
  );
}

import React, { useRef, useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import Constants from 'expo-constants';
import * as LocalAuthentication from 'expo-local-authentication';
import { useTheme, space, type } from '../theme';
import { useData } from '../data';
import { useApp, ONBOARDED_KEY } from '../state';
import { useNav } from '../nav';
import { formatHours } from '../time';
import { PERIOD_KINDS } from '../periods';
import { canLock, canPayPeriods, lockInUse } from '../gates';
import { restorePurchases } from '../purchases';
import { cancelTrialReminder } from '../reminder';
import { kvSet } from '../store';
import { NAME_MAX } from '../shifts';
import { PRIVACY_URL, SUPPORT_EMAIL, SUPPORT_MAIL_URL, SUPPORT_URL, TERMS_URL } from '../links';
import Glyph from '../ui/Glyph';
import { Card, Fine, Flip, Heading, Input, Line, Switcher, Tag } from '../ui/Kit';
import { overtimeLine } from './Overtime';
import { ordinal } from './PayPeriod';

/** You, your work settings, privacy, export, Pro, help and About. Test tools behind seven taps on the version line, in test builds only. */
export default function Settings({ onReplayOnboarding }: { onReplayOnboarding: () => void }) {
  const theme = useTheme();
  const data = useData();
  const nav = useNav();
  const { isPro, setIsPro, askPro, testBuild, actFree, setActFree, say } = useApp();
  const [restoring, setRestoring] = useState(false);
  const [taps, setTaps] = useState(0);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const version = `${Constants.expoConfig?.version ?? '1.0.0'} (${Constants.expoConfig?.ios?.buildNumber ?? '1'})`;
  const p = data.prefs;
  const rule = p.period;

  const periodLine = (() => {
    if (!canPayPeriods(isPro) || rule.kind === 'weekly') return `Every week, from ${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][p.weekStart]}`;
    if (rule.kind === 'semimonthly') return `Twice a month, the ${ordinal(rule.day)} and ${ordinal(rule.day + 15)}`;
    if (rule.kind === 'monthly') return `Every month, from the ${ordinal(rule.day)}`;
    return PERIOD_KINDS.find((k) => k.id === rule.kind)!.label;
  })();

  const restore = async () => {
    if (restoring) return;
    setRestoring(true);
    const res = await restorePurchases();
    setRestoring(false);
    if (res.ok) cancelTrialReminder();
    if (res.ok && res.isPro) {
      setIsPro(true);
      Alert.alert('Pro is back on', 'More jobs, overtime, pay periods, past weeks, every export and the Face ID lock are open again.');
    } else if (res.ok) Alert.alert('Nothing to restore', 'This Apple ID has no Timesheet Pro purchase.');
    else Alert.alert('Restore did not work', res.error ?? 'Try once more.');
  };

  const setLock = async (v: boolean) => {
    if (v && !canLock(isPro) && !(await askPro('lock'))) return;
    if (v) {
      const has = await LocalAuthentication.hasHardwareAsync().catch(() => false);
      const enrolled = await LocalAuthentication.isEnrolledAsync().catch(() => false);
      if (!has || !enrolled) {
        Alert.alert('Face ID is not set up', 'Set up Face ID or a passcode in the iPhone Settings app first.');
        return;
      }
      const res = await LocalAuthentication.authenticateAsync({ promptMessage: 'Turn on the lock' }).catch(() => ({ success: false }));
      if (!res.success) return say('Face ID did not finish, so the lock stays off.');
    }
    data.setPrefs({ lock: v });
    say(v ? 'Lock on.' : 'Lock off.');
  };

  const versionTap = () => {
    if (!testBuild) return;
    if (tapTimer.current) clearTimeout(tapTimer.current);
    tapTimer.current = setTimeout(() => setTaps(0), 2000);
    setTaps((t) => t + 1);
  };

  const locked = (free: boolean) => (free ? undefined : <Glyph name="lock" size={18} color={theme.inkSoft} />);

  return (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <View style={{ minHeight: 48, justifyContent: 'center' }}>
        <Heading theme={theme}>Settings</Heading>
      </View>

      <View>
        <Tag theme={theme}>Your name</Tag>
        <Input theme={theme} value={p.name} onChangeText={(t) => data.setPrefs({ name: t.slice(0, NAME_MAX) })} placeholder="Printed at the top of your timesheet" maxLength={NAME_MAX} autoCapitalize="words" textContentType="name" accessibilityLabel="Your name" />
      </View>

      <View>
        <Tag theme={theme}>Work</Tag>
        <Card theme={theme}>
          <Line theme={theme} first glyph="job" label="Jobs" sub={data.jobs.map((j) => j.name).join(', ')} onPress={() => nav.push({ name: 'jobs' })} />
          <Line theme={theme} glyph="calendar" label="Pay period" sub={periodLine} onPress={() => nav.push({ name: 'period' })} />
          <Line theme={theme} glyph="overtime" label="Overtime" sub={isPro ? overtimeLine(p.overtimeOn, p.overtime) : 'Pro'} onPress={() => nav.push({ name: 'overtime' })} right={isPro ? undefined : locked(false)} />
        </Card>
      </View>

      <View>
        <Tag theme={theme}>Show hours as</Tag>
        <Switcher
          theme={theme}
          small
          label="Show hours as"
          value={p.hoursStyle}
          onChange={(v) => data.setPrefs({ hoursStyle: v })}
          options={[
            { id: 'hm', label: formatHours(510, 'hm') },
            { id: 'decimal', label: `${formatHours(510, 'decimal')} hours`, a11y: 'Decimal hours' },
          ]}
        />
      </View>

      <View>
        <Tag theme={theme}>Privacy</Tag>
        <Card theme={theme}>
          <Flip theme={theme} first glyph="lock" label="Face ID lock" sub={isPro ? 'Asks for Face ID each time Timesheet opens' : 'Pro. Asks for Face ID each time Timesheet opens'} value={lockInUse(isPro, p.lock)} onChange={setLock} />
        </Card>
      </View>

      <View>
        <Tag theme={theme}>Timesheet and data</Tag>
        <Card theme={theme}>
          <Line theme={theme} first glyph="share" label="Export timesheet" sub="PDF or CSV for a job and a period" onPress={() => nav.push({ name: 'export', period: null, jobId: null })} />
          {data.hasSample ? (
            <Line
              theme={theme}
              glyph="trash"
              label="Remove the sample week"
              sub="Takes out only the made-up shifts"
              onPress={() => data.removeSample().then(() => say('Sample week removed.'), () => say('The sample week was not removed. Try again.'))}
              right={<View />}
            />
          ) : (
            <Line
              theme={theme}
              glyph="week"
              label="Add a sample week"
              sub="Five made-up shifts this week, to try the app"
              onPress={() =>
                data.addSample().then(
                  () => {
                    say('Sample week added.');
                    nav.setTab('week');
                  },
                  () => say('The sample week was not added. Try again.')
                )
              }
              right={<View />}
            />
          )}
        </Card>
      </View>

      <View>
        <Tag theme={theme}>Pro</Tag>
        <Card theme={theme}>
          {isPro ? (
            <Line theme={theme} first glyph="check" label="Timesheet Pro is on" sub="More jobs, overtime, pay periods, past weeks, every export and the Face ID lock" />
          ) : (
            <Line theme={theme} first glyph="star" label="Timesheet Pro" sub="Clocking in, shifts, this week and the calculator are free. Pro adds more jobs, overtime, pay periods, past weeks and every export." onPress={() => askPro('pro')} />
          )}
          <Line theme={theme} glyph="undo" label={restoring ? 'Restoring' : 'Restore purchases'} onPress={restore} right={<View />} />
        </Card>
      </View>

      <View>
        <Tag theme={theme}>Help</Tag>
        <Card theme={theme}>
          <Line theme={theme} first label="Questions and answers" sub="Clocking in, breaks, overtime and export" onPress={() => Linking.openURL(SUPPORT_URL)} />
          <Line theme={theme} label="Email support" sub={SUPPORT_EMAIL} hint="Opens Mail with the subject Timesheet support" onPress={() => Linking.openURL(SUPPORT_MAIL_URL).catch(() => Alert.alert('Mail did not open', `Write to ${SUPPORT_EMAIL}.`))} />
          <Line theme={theme} label="Privacy Policy" onPress={() => Linking.openURL(PRIVACY_URL)} />
          <Line theme={theme} label="Terms of Use (EULA)" onPress={() => Linking.openURL(TERMS_URL)} />
        </Card>
      </View>

      <View>
        <Tag theme={theme}>About</Tag>
        <Card theme={theme} style={styles.about}>
          <Text style={[type.body, { color: theme.ink }]}>A time clock and timesheet for people paid by the hour.</Text>
          <Fine theme={theme}>No account and no sign-in. Your shifts stay on this iPhone and it works offline. Pay figures are estimates of gross pay from the hours and rate you enter.</Fine>
          <Text style={[type.small, { color: theme.inkFaint, paddingVertical: space.xs }]} onPress={versionTap}>
            Version {version}
          </Text>
        </Card>
      </View>

      {testBuild && taps >= 7 ? (
        <View>
          <Tag theme={theme}>Testing (test builds only)</Tag>
          <Card theme={theme}>
            <Line theme={theme} first label="Act as a free user" right={<Switch value={actFree} onValueChange={(v) => setActFree(v)} />} />
            <Line theme={theme} label="Add the sample week" onPress={() => data.addSample().then(() => say('Sample week added.'), () => say('The sample week was not added. Try again.'))} right={<View />} />
            <Line
              theme={theme}
              label="Reset the free PDF count"
              onPress={() => data.resetPdfs().then(() => say('The first PDF is free again.'), () => say('The count was not reset. Try again.'))}
              right={<View />}
            />
            <Line
              theme={theme}
              label="Delete every shift"
              onPress={() => Alert.alert('Delete every shift?', 'Test builds only. Jobs stay.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => data.clearShifts() }])}
              right={<View />}
            />
            <Line
              theme={theme}
              label="Show onboarding again"
              onPress={() => {
                kvSet(ONBOARDED_KEY, '0').catch(() => {});
                onReplayOnboarding();
              }}
              right={<View />}
            />
          </Card>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: space.l, paddingTop: space.s, gap: space.xl, paddingBottom: space.xxl },
  about: { padding: space.l, gap: space.s },
});

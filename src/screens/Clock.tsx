import React, { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme, radius, space, type } from '../theme';
import { useData } from '../data';
import { useApp } from '../state';
import { useNav } from '../nav';
import { dayKeyOf, formatHours, runningText, workedMinutes } from '../time';
import { formatDayName, formatLongDay, formatRange, formatTime } from '../format';
import { isLongRunning, JOB_COLORS } from '../shifts';
import { weekContaining } from '../periods';
import { formatMoney } from '../pay';
import { lastFinished, summarize } from '../summary';
import { canAddJob } from '../gates';
import Bars from '../ui/Bars';
import { Chips } from '../ui/Fields';
import { Card, Fine, Ghost, Line, Press, Punch, Sheet, Swatch, Tag } from '../ui/Kit';
import Glyph from '../ui/Glyph';
import { punchHaptic, savedHaptic } from '../ui/motion';

/** Unpaid break choices while clocked in, in minutes. */
export const BREAKS = [0, 15, 30, 45, 60];
export const breakLabel = (m: number) => (m === 0 ? 'None' : m === 60 ? '1h' : `${m}m`);

/**
 * Home. The Clock in button is the hero: one tap starts a shift, one tap
 * ends it. Clocked in, the running time sits over it with the time it
 * started and the unpaid break. Under it: the last shift and this week.
 */
export default function Clock() {
  const theme = useTheme();
  const data = useData();
  const { say, isPro, askPro } = useApp();
  const nav = useNav();
  const [picking, setPicking] = useState(false);
  const loc = data.locale.tag;
  const now = data.now;
  const today = dayKeyOf(now);
  const run = data.running;
  const job = data.job;
  const jobOf = (id: string) => data.jobs.find((j) => j.id === id) ?? null;
  const color = (id: string | undefined) => {
    const c = JOB_COLORS.find((x) => x.id === (id ? jobOf(id)?.color : job?.color)) ?? JOB_COLORS[0];
    return theme.isDark ? c.dark : c.light;
  };
  const style = data.prefs.hoursStyle;

  const week = weekContaining(data.prefs.weekStart, today);
  const sum = summarize({ shifts: data.shifts, jobs: data.jobs, splits: data.splits, period: week, multiplier: data.overtime?.multiplier ?? 100, weekStart: data.prefs.weekStart, jobId: null, now });
  const last = lastFinished(data.shifts);
  const showPay = !sum.missingRate && sum.totals.cents > 0;

  // One punch at a time; a write that fails says so (build 2: no tap ends in nothing).
  const punching = useRef(false);
  const punch = async () => {
    if (punching.current) return;
    punching.current = true;
    punchHaptic();
    try {
      if (run) {
        const saved = await data.clockOut();
        if (saved) {
          savedHaptic();
          say(`Clocked out. ${formatHours(workedMinutes(saved, saved.end!), style)} saved.`);
        } else say('Clocked out in the same minute, so nothing was saved.');
        return;
      }
      const r = await data.clockIn();
      if (!r.ok) say(r.why);
    } catch {
      say(run ? 'Clock out did not save. Try again.' : 'Clock in did not save. Try again.');
    } finally {
      punching.current = false;
    }
  };

  const runJob = run ? jobOf(run.jobId) : job;
  const startedDay = run ? dayKeyOf(run.start) : today;
  const startedLine = run ? (startedDay === today ? `Clocked in at ${formatTime(run.start, loc)}.` : `Clocked in ${formatDayName(startedDay, today, loc).toLowerCase()} at ${formatTime(run.start, loc)}.`) : '';

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <View style={styles.top}>
        <Text style={[type.label, { color: theme.inkSoft, flex: 1 }]} accessibilityRole="header" maxFontSizeMultiplier={1.3}>
          {formatLongDay(today, loc)}
        </Text>
        <Press
          onPress={() => (run ? say('Clock out to change the job.') : setPicking(true))}
          style={[styles.jobChip, { borderColor: theme.rule, backgroundColor: theme.card }]}
          accessibilityRole="button"
          accessibilityLabel={`Job: ${runJob?.name ?? 'none'}`}
          accessibilityHint={run ? 'Clock out to change the job' : 'Choose the job for Clock in'}
        >
          <Swatch color={color(runJob?.id)} size={10} />
          <Text style={[type.strong, { color: theme.ink, fontSize: 15, maxWidth: 160 }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
            {runJob?.name ?? 'Job'}
          </Text>
          <Glyph name="chevron" size={14} color={theme.inkFaint} weight={2.2} />
        </Press>
      </View>

      {run ? (
        <View style={styles.running} accessible accessibilityLabel={`Clocked in for ${formatHours(Math.floor((now - run.start) / 60000))}. ${startedLine}`} accessibilityLiveRegion="none">
          <Text style={[type.clock, { color: theme.ink }]} maxFontSizeMultiplier={1.2} numberOfLines={1} adjustsFontSizeToFit>
            {runningText(now - run.start)}
          </Text>
          <Text style={[type.body, { color: theme.inkSoft }]}>{startedLine}</Text>
        </View>
      ) : null}

      <Punch theme={theme} clockedIn={!!run} label={run ? 'Clock out' : 'Clock in'} sub={runJob?.name} onPress={punch} hint={run ? 'Ends the shift and saves it' : 'Starts a shift now'} />

      {run ? (
        <View style={{ gap: space.s }}>
          <Tag theme={theme} right={<Text style={[type.label, { color: theme.inkSoft }]}>{`Worked ${formatHours(workedMinutes(run, now), style)}`}</Text>}>
            Unpaid break
          </Tag>
          <Chips
            theme={theme}
            label="Unpaid break"
            value={BREAKS.includes(run.breakMin) ? run.breakMin : null}
            options={(BREAKS.includes(run.breakMin) ? BREAKS : [...BREAKS, run.breakMin].sort((a, b) => a - b)).map((m) => ({ id: m, label: breakLabel(m) }))}
            onChange={(m) => data.setBreak(m).catch(() => say('The break did not save. Try again.'))}
          />
          {isLongRunning(run, now) ? (
            <Card theme={theme} style={{ padding: space.l, gap: space.m, marginTop: space.s }}>
              <Text style={[type.strong, { color: theme.ink }]}>Still clocked in after {formatHours(Math.floor((now - run.start) / 60000))}.</Text>
              <Fine theme={theme}>If you forgot to clock out, type the time you finished.</Fine>
              <Ghost theme={theme} label="Fix the end time" glyph="pen" onPress={() => nav.openShift(run)} />
            </Card>
          ) : null}
        </View>
      ) : last == null ? (
        <Text style={[type.body, { color: theme.inkSoft, textAlign: 'center' }]}>Clock in to start your first shift.</Text>
      ) : (
        <Card theme={theme}>
          <Line
            theme={theme}
            first
            label="Last shift"
            sub={`${formatDayName(dayKeyOf(last.start), today, loc)}, ${formatTime(last.start, loc)} to ${formatTime(last.end!, loc)}${jobOf(last.jobId) && data.jobs.length > 1 ? `, ${jobOf(last.jobId)!.name}` : ''}`}
            value={formatHours(workedMinutes(last, last.end!), style)}
            onPress={() => nav.openShift(last)}
            hint="Opens the shift to change it"
          />
        </Card>
      )}

      <Press onPress={() => nav.setTab('week')} style={[styles.week, { backgroundColor: theme.card, borderColor: theme.edge }]} pressedStyle={{ opacity: 0.8 }} accessibilityRole="button" accessibilityHint="Opens your hours" accessibilityLabel={`This week, ${formatHours(sum.totals.minutes, style)}${showPay ? `, estimated gross pay ${formatMoney(sum.totals.cents, data.locale.currency, loc)}` : ''}`}>
        <View style={styles.weekHead}>
          <Text style={[type.label, { color: theme.inkSoft, flex: 1 }]}>This week</Text>
          <Text style={[type.label, { color: theme.inkSoft }]}>{formatRange(week.from, week.to, loc)}</Text>
        </View>
        <View style={styles.weekTotals}>
          <Text style={[type.big, { color: theme.ink }]} maxFontSizeMultiplier={1.2} numberOfLines={1} adjustsFontSizeToFit>
            {formatHours(sum.totals.minutes, style)}
          </Text>
          {showPay ? (
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[type.figure, { color: theme.ink }]} maxFontSizeMultiplier={1.2}>
                {formatMoney(sum.totals.cents, data.locale.currency, loc)}
              </Text>
              <Text style={[type.small, { color: theme.inkSoft }]}>estimated gross</Text>
            </View>
          ) : null}
        </View>
        {sum.totals.overtime > 0 ? <Fine theme={theme}>{`${formatHours(sum.totals.regular, style)} regular, ${formatHours(sum.totals.overtime, style)} overtime`}</Fine> : null}
        <Bars theme={theme} days={sum.days} today={today} locale={loc} style={style} height={56} />
      </Press>

      <Ghost theme={theme} label="Add a shift by hand" glyph="plus" onPress={() => nav.openShift(null, today)} />

      <Sheet theme={theme} visible={picking} onClose={() => setPicking(false)} title="Job for Clock in">
        <View style={{ gap: space.m, paddingBottom: space.s }}>
          <Card theme={theme}>
            {data.jobs.map((j, i) => (
              <Line
                key={j.id}
                theme={theme}
                first={i === 0}
                left={<Swatch color={color(j.id)} size={14} />}
                label={j.name}
                sub={j.rateCents > 0 ? `${formatMoney(j.rateCents, data.locale.currency, loc)} an hour` : 'No hourly rate yet'}
                onPress={() => {
                  data.setPrefs({ jobId: j.id });
                  setPicking(false);
                }}
                right={j.id === job?.id ? <Glyph name="check" size={22} color={theme.ink} weight={2.4} /> : <View />}
              />
            ))}
          </Card>
          <Ghost
            theme={theme}
            label="Add a job"
            glyph={canAddJob(isPro, data.jobs.length) ? 'plus' : 'lock'}
            onPress={async () => {
              // The sheet is an iOS modal above the app, so it closes first; the upgrade screen is drawn in the app (Paywall.tsx).
              setPicking(false);
              if (!canAddJob(isPro, data.jobs.length) && !(await askPro('job'))) return;
              nav.push({ name: 'jobs' });
            }}
          />
        </View>
      </Sheet>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: space.l, paddingTop: space.s, gap: space.l, paddingBottom: space.xxl },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 48 },
  jobChip: { flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 44, borderWidth: 1, borderRadius: radius.small, paddingHorizontal: space.m },
  running: { alignItems: 'center', gap: space.xs, paddingTop: space.s },
  week: { borderWidth: 1, borderRadius: radius.card, padding: space.l, gap: space.m },
  weekHead: { flexDirection: 'row', alignItems: 'center' },
  weekTotals: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.m },
});

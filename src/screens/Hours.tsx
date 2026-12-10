import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme, space, type } from '../theme';
import { useData } from '../data';
import { useApp } from '../state';
import { useNav } from '../nav';
import { dayKeyOf, formatHours, workedMinutes } from '../time';
import { formatDayName, formatRange, formatShortDate, formatTime } from '../format';
import type { PeriodRule } from '../periods';
import { PERIOD_KINDS } from '../periods';
import { formatMoney, multiplierText } from '../pay';
import { periodAt, summarize } from '../summary';
import { canOpenPeriod, canPayPeriods } from '../gates';
import { JOB_COLORS } from '../shifts';
import { PAY_NOTE } from '../sheet';
import Bars from '../ui/Bars';
import { Chips } from '../ui/Fields';
import { Card, Fine, Ghost, Heading, Line, Main, Round, Swatch, Switcher, Tag } from '../ui/Kit';

type Mode = 'week' | 'period';

/**
 * Your hours: this week (free) or the pay period (Pro), each day's hours,
 * the totals with regular, overtime and estimated gross pay, and every
 * shift to open and change. Earlier weeks and periods are Pro.
 */
export default function Hours() {
  const theme = useTheme();
  const data = useData();
  const { isPro, askPro, say } = useApp();
  const nav = useNav();
  const [mode, setMode] = useState<Mode>('week');
  const [offset, setOffset] = useState(0);
  const [jobFilter, setJobFilter] = useState<string>('all');
  const loc = data.locale.tag;
  const style = data.prefs.hoursStyle;
  const today = dayKeyOf(data.now);
  const usePeriod = mode === 'period' && canPayPeriods(isPro);
  const rule: PeriodRule = usePeriod ? data.rule : { kind: 'weekly', weekStart: data.prefs.weekStart };
  const period = periodAt(rule, today, offset);
  const jobId = data.jobs.length > 1 && jobFilter !== 'all' ? jobFilter : null;
  const sum = summarize({ shifts: data.shifts, jobs: data.jobs, splits: data.splits, period, multiplier: data.overtime?.multiplier ?? 100, weekStart: data.prefs.weekStart, jobId, now: data.now });
  const unit = usePeriod && data.rule.kind !== 'weekly' ? 'pay period' : 'week';
  const title = offset === 0 ? `This ${unit}` : offset === -1 ? `Last ${unit}` : formatRange(period.from, period.to, loc, true);
  const jobOf = (id: string) => data.jobs.find((j) => j.id === id);
  const colorOf = (id: string) => {
    const c = JOB_COLORS.find((x) => x.id === jobOf(id)?.color) ?? JOB_COLORS[0];
    return theme.isDark ? c.dark : c.light;
  };
  const showPay = !sum.missingRate || sum.totals.cents > 0;

  const pickMode = async (m: Mode) => {
    if (m === 'period' && !canPayPeriods(isPro) && !(await askPro('period'))) return;
    setMode(m);
    setOffset(0);
  };

  const back = async () => {
    if (!canOpenPeriod(isPro, offset - 1) && !(await askPro('past'))) return;
    setOffset((o) => o - 1);
  };
  const forward = () => {
    if (offset >= 0) return say(`This is the current ${unit}.`);
    setOffset((o) => o + 1);
  };

  const withShifts = [...sum.days].filter((d) => d.shifts.length > 0).reverse();

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <View style={{ minHeight: 48, justifyContent: 'center' }}>
        <Heading theme={theme}>Hours</Heading>
      </View>

      <Switcher
        theme={theme}
        label="Show"
        value={usePeriod ? 'period' : 'week'}
        onChange={pickMode}
        options={[
          { id: 'week', label: 'Week' },
          { id: 'period', label: 'Pay period', locked: !canPayPeriods(isPro) },
        ]}
      />

      {data.jobs.length > 1 ? (
        <Chips theme={theme} label="Job" value={jobFilter} onChange={setJobFilter} options={[{ id: 'all', label: 'All jobs' }, ...data.jobs.map((j) => ({ id: j.id, label: j.name, color: colorOf(j.id) }))]} />
      ) : null}

      <View style={styles.nav}>
        <Round theme={theme} glyph="left" label={`The ${unit} before`} onPress={back} size={48} filled />
        <View style={{ flex: 1, alignItems: 'center' }} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${title}, ${formatRange(period.from, period.to, loc, true)}`}>
          <Text style={[type.strong, { color: theme.ink }]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={[type.label, { color: theme.inkSoft }]} numberOfLines={1}>
            {formatRange(period.from, period.to, loc, offset !== 0)}
          </Text>
        </View>
        <Round theme={theme} glyph="right" label={`The ${unit} after`} onPress={forward} size={48} filled />
      </View>

      <Card theme={theme} style={styles.totals}>
        <Text style={[type.label, { color: theme.inkSoft }]}>Total hours</Text>
        <Text style={[type.big, { color: theme.ink }]} maxFontSizeMultiplier={1.2} numberOfLines={1} adjustsFontSizeToFit>
          {formatHours(sum.totals.minutes, style)}
        </Text>
        <View style={styles.figures}>
          <Figure theme={theme} label="Regular" value={formatHours(sum.totals.regular, style)} />
          {data.overtime ? <Figure theme={theme} label={`Overtime ${multiplierText(data.overtime.multiplier)}`} value={formatHours(sum.totals.overtime, style)} /> : null}
          {showPay ? <Figure theme={theme} label="Gross pay*" value={formatMoney(sum.totals.cents, data.locale.currency, loc)} /> : null}
        </View>
        {sum.missingRate ? <Fine theme={theme}>Add an hourly rate to the job to see pay.</Fine> : null}
        <Fine theme={theme} style={{ fontSize: 12, lineHeight: 16 }}>{`* ${PAY_NOTE}`}</Fine>
        {sum.missingRate ? <Ghost theme={theme} label="Add an hourly rate" onPress={() => nav.push({ name: 'jobs' })} /> : null}
      </Card>

      {sum.days.length <= 7 ? (
        <Bars theme={theme} days={sum.days} today={today} locale={loc} style={style} />
      ) : (
        <Card theme={theme}>
          {sum.weeks.map((w, i) => (
            <Line key={w.from} theme={theme} first={i === 0} label={`Week of ${formatShortDate(w.from, loc)}`} value={formatHours(w.minutes, style)} />
          ))}
        </Card>
      )}

      {withShifts.length === 0 ? (
        <Fine theme={theme} style={{ textAlign: 'center', paddingVertical: space.l }}>
          {offset === 0 ? 'No shifts yet. Clock in, or add one by hand.' : `No shifts this ${unit}.`}
        </Fine>
      ) : (
        withShifts.map((d) => (
          <View key={d.day}>
            <Tag theme={theme} right={<Text style={[type.label, { color: theme.ink }]}>{formatHours(d.minutes, style)}</Text>}>
              {formatDayName(d.day, today, loc)}
            </Tag>
            <Card theme={theme}>
              {d.shifts.map((s, i) => {
                const sp = data.splits.get(s.id);
                const bits = [s.breakMin > 0 ? `Break ${formatHours(s.breakMin)}` : '', sp && sp.overtime > 0 ? `${formatHours(sp.overtime, style)} overtime` : '', data.jobs.length > 1 && !jobId ? jobOf(s.jobId)?.name ?? '' : '', s.sample ? 'Sample' : '', s.note].filter(Boolean);
                return (
                  <Line
                    key={s.id}
                    theme={theme}
                    first={i === 0}
                    left={data.jobs.length > 1 ? <Swatch color={colorOf(s.jobId)} /> : undefined}
                    label={`${formatTime(s.start, loc)} to ${s.end != null ? formatTime(s.end, loc) : 'now'}`}
                    sub={bits.join(', ') || undefined}
                    value={formatHours(workedMinutes(s, data.now), style)}
                    onPress={() => nav.openShift(s)}
                    hint="Opens the shift to change it"
                  />
                );
              })}
            </Card>
          </View>
        ))
      )}

      <Ghost theme={theme} label="Add a shift" glyph="plus" onPress={() => nav.openShift(null, today < period.to && today >= period.from ? today : period.from)} />
      <Main theme={theme} label="Export timesheet" glyph="share" onPress={() => nav.push({ name: 'export', period, jobId })} />
      {usePeriod ? <Fine theme={theme} style={{ textAlign: 'center' }}>{`Pay period: ${PERIOD_KINDS.find((k) => k.id === data.rule.kind)?.label.toLowerCase()}. Change it in Settings.`}</Fine> : null}
    </ScrollView>
  );
}

function Figure({ theme, label, value }: { theme: ReturnType<typeof useTheme>; label: string; value: string }) {
  return (
    <View style={{ flex: 1, minWidth: 96 }} accessible accessibilityLabel={`${label.replace('*', '')}: ${value}`}>
      <Text style={[type.label, { color: theme.inkSoft, letterSpacing: 0.5 }]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[type.figure, { color: theme.ink, fontSize: 19 }]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: space.l, paddingTop: space.s, gap: space.l, paddingBottom: space.xxl },
  nav: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  totals: { padding: space.l, gap: space.s },
  figures: { flexDirection: 'row', flexWrap: 'wrap', gap: space.m, marginTop: space.xs, marginBottom: space.xs },
});

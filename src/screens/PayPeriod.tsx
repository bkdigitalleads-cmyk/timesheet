import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTheme, space } from '../theme';
import { useData } from '../data';
import { useApp } from '../state';
import { addDays, dayKeyOf } from '../time';
import { formatDate, formatRange, formatWeekday } from '../format';
import type { PeriodKind, PeriodRule } from '../periods';
import { MONTHLY_DAYS, PERIOD_KINDS, periodContaining, SEMIMONTHLY_DAYS, stepPeriod, weekContaining } from '../periods';
import { canPayPeriods } from '../gates';
import { WEEKDAYS } from '../prefs';
import Glyph from '../ui/Glyph';
import { Chips, DayStepper, Stepper } from '../ui/Fields';
import { Bar, Card, Fine, Line, Tag } from '../ui/Kit';

/** "1st", "16th". */
export function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th';
  return `${n}${s}`;
}

/** How pay periods run, and the day the week starts. Periods other than the week are Pro. */
export default function PayPeriod({ onBack }: { onBack: () => void }) {
  const theme = useTheme();
  const data = useData();
  const { isPro, askPro, say } = useApp();
  const loc = data.locale.tag;
  const today = dayKeyOf(data.now);
  const p = data.prefs;
  const rule = p.period;
  const shown: PeriodRule = canPayPeriods(isPro) ? rule : { kind: 'weekly', weekStart: p.weekStart };

  const defaultFor = (k: PeriodKind): PeriodRule => {
    if (k === 'weekly') return { kind: 'weekly', weekStart: p.weekStart };
    if (k === 'biweekly') return { kind: 'biweekly', anchor: weekContaining(p.weekStart, today).from };
    if (k === 'semimonthly') return { kind: 'semimonthly', day: 1 };
    return { kind: 'monthly', day: 1 };
  };

  const pick = async (k: PeriodKind) => {
    if (k !== 'weekly' && !canPayPeriods(isPro) && !(await askPro('period'))) return;
    if (k === shown.kind) return;
    data.setPrefs({ period: defaultFor(k) });
  };

  const setWeekStart = (d: number) => data.setPrefs({ weekStart: d, period: rule.kind === 'weekly' ? { kind: 'weekly', weekStart: d } : rule });

  const cur = periodContaining(shown, today);
  const next = stepPeriod(shown, cur, 1);

  return (
    <View style={{ flex: 1 }}>
      <Bar theme={theme} title="Pay period" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View>
          <Tag theme={theme}>Paid</Tag>
          <Card theme={theme}>
            {PERIOD_KINDS.map((k, i) => {
              const locked = k.id !== 'weekly' && !canPayPeriods(isPro);
              const on = shown.kind === k.id;
              return (
                <Line
                  key={k.id}
                  theme={theme}
                  first={i === 0}
                  label={k.label}
                  sub={locked ? 'Pro' : undefined}
                  onPress={() => pick(k.id)}
                  right={on ? <Glyph name="check" size={22} color={theme.ink} weight={2.4} /> : locked ? <Glyph name="lock" size={18} color={theme.inkSoft} /> : <View />}
                />
              );
            })}
          </Card>
        </View>

        {shown.kind === 'biweekly' ? (
          <View>
            <Tag theme={theme}>A first day of a pay period</Tag>
            <DayStepper
              theme={theme}
              text={formatDate(shown.anchor, loc)}
              a11y={`${formatWeekday(shown.anchor, loc)}, ${formatDate(shown.anchor, loc)}`}
              onPrev={() => data.setPrefs({ period: { kind: 'biweekly', anchor: addDays(shown.anchor, -1) } })}
              onNext={() => data.setPrefs({ period: { kind: 'biweekly', anchor: addDays(shown.anchor, 1) } })}
            />
            <Fine theme={theme} style={{ marginTop: space.xs }}>Any day a pay period started, from a pay stub or a schedule. Weekly overtime follows the same weeks.</Fine>
          </View>
        ) : null}
        {shown.kind === 'semimonthly' ? (
          <View>
            <Tag theme={theme}>Starts on</Tag>
            {/* At either end a tap says why instead of doing nothing (build 2). */}
            <Stepper
              theme={theme}
              label="Start days"
              text={`${ordinal(shown.day)} and ${ordinal(shown.day + 15)}`}
              onPrev={() => (shown.day <= SEMIMONTHLY_DAYS.min ? say(`The earliest start days are the ${ordinal(SEMIMONTHLY_DAYS.min)} and ${ordinal(SEMIMONTHLY_DAYS.min + 15)}.`) : data.setPrefs({ period: { kind: 'semimonthly', day: shown.day - 1 } }))}
              onNext={() => (shown.day >= SEMIMONTHLY_DAYS.max ? say(`The latest start days are the ${ordinal(SEMIMONTHLY_DAYS.max)} and ${ordinal(SEMIMONTHLY_DAYS.max + 15)}.`) : data.setPrefs({ period: { kind: 'semimonthly', day: shown.day + 1 } }))}
            />
          </View>
        ) : null}
        {shown.kind === 'monthly' ? (
          <View>
            <Tag theme={theme}>Starts on</Tag>
            <Stepper
              theme={theme}
              label="Start day"
              text={`The ${ordinal(shown.day)}`}
              onPrev={() => (shown.day <= MONTHLY_DAYS.min ? say(`The earliest start day is the ${ordinal(MONTHLY_DAYS.min)}.`) : data.setPrefs({ period: { kind: 'monthly', day: shown.day - 1 } }))}
              onNext={() => (shown.day >= MONTHLY_DAYS.max ? say(`The latest start day is the ${ordinal(MONTHLY_DAYS.max)}, so every month has it.`) : data.setPrefs({ period: { kind: 'monthly', day: shown.day + 1 } }))}
            />
          </View>
        ) : null}

        <View>
          <Tag theme={theme}>{shown.kind === 'weekly' ? 'Week starts on' : 'Week view starts on'}</Tag>
          {/* Build 2: all seven in one row (they wrapped and left Sat alone on a 393 point phone). */}
          <Chips theme={theme} fill label="Week starts on" value={p.weekStart} onChange={setWeekStart} options={WEEKDAYS.map((w, i) => ({ id: i, label: w.slice(0, 3), a11y: w }))} />
        </View>

        <Card theme={theme}>
          <Line theme={theme} first label="This period" value={formatRange(cur.from, cur.to, loc)} />
          <Line theme={theme} label="Next" value={formatRange(next.from, next.to, loc)} />
        </Card>
        <Fine theme={theme}>A shift counts in the day, week and period it starts in, so a night shift stays whole.</Fine>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: space.l, gap: space.xl, paddingBottom: space.xxl },
});

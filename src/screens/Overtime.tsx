import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTheme, space } from '../theme';
import { useData } from '../data';
import { useApp } from '../state';
import { formatHours } from '../time';
import { DAILY_AFTER_CHOICES, MULTIPLIERS, multiplierText, WEEKLY_AFTER_CHOICES } from '../pay';
import type { OvertimeRules } from '../pay';
import { canOvertime } from '../gates';
import { Chips } from '../ui/Fields';
import { Bar, Card, Fine, Flip, Tag } from '../ui/Kit';

/** "After 8 hours in a day", "After 40 hours in a week", or both, at a multiplier. Pro. */
export function overtimeLine(on: boolean, o: OvertimeRules): string {
  if (!on || (!o.daily && !o.weekly)) return 'Off';
  const parts = [o.daily ? `${formatHours(o.dailyAfter)} a day` : '', o.weekly ? `${formatHours(o.weeklyAfter)} a week` : ''].filter(Boolean);
  return `After ${parts.join(' or ')}, ${multiplierText(o.multiplier)}`;
}

export default function Overtime({ onBack }: { onBack: () => void }) {
  const theme = useTheme();
  const data = useData();
  const { isPro, askPro } = useApp();
  const p = data.prefs;
  const o = p.overtime;
  const on = p.overtimeOn && canOvertime(isPro);
  const set = (patch: Partial<OvertimeRules>) => {
    const next = { ...o, ...patch };
    // Both rules off is overtime off.
    data.setPrefs({ overtime: next, overtimeOn: next.daily || next.weekly ? p.overtimeOn : false });
  };

  const turn = async (v: boolean) => {
    if (v && !canOvertime(isPro) && !(await askPro('overtime'))) return;
    data.setPrefs({ overtimeOn: v, overtime: v && !o.daily && !o.weekly ? { ...o, weekly: true } : o });
  };

  return (
    <View style={{ flex: 1 }}>
      <Bar theme={theme} title="Overtime" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Card theme={theme}>
          <Flip theme={theme} first glyph="overtime" label="Count overtime" sub={isPro ? overtimeLine(on, o) : 'Pro'} value={on} onChange={turn} />
        </Card>

        {on ? (
          <>
            <Card theme={theme}>
              <Flip theme={theme} first label="After hours in a day" sub={o.daily ? `Over ${formatHours(o.dailyAfter)} in a day` : 'Off'} value={o.daily} onChange={(v) => set({ daily: v })} />
              <Flip theme={theme} label="After hours in a week" sub={o.weekly ? `Over ${formatHours(o.weeklyAfter)} in a week` : 'Off'} value={o.weekly} onChange={(v) => set({ weekly: v })} />
            </Card>
            {o.daily ? (
              <View>
                <Tag theme={theme}>Daily overtime after</Tag>
                <Chips theme={theme} label="Daily overtime after" value={o.dailyAfter} onChange={(m) => set({ dailyAfter: m })} options={DAILY_AFTER_CHOICES.map((m) => ({ id: m, label: formatHours(m) }))} />
              </View>
            ) : null}
            {o.weekly ? (
              <View>
                <Tag theme={theme}>Weekly overtime after</Tag>
                <Chips theme={theme} label="Weekly overtime after" value={o.weeklyAfter} onChange={(m) => set({ weeklyAfter: m })} options={WEEKLY_AFTER_CHOICES.map((m) => ({ id: m, label: formatHours(m) }))} />
              </View>
            ) : null}
            <View>
              <Tag theme={theme}>Overtime pay</Tag>
              <Chips theme={theme} label="Overtime pay" value={o.multiplier} onChange={(m) => set({ multiplier: m })} options={MULTIPLIERS.map((m) => ({ id: m, label: multiplierText(m) }))} />
            </View>
            <Fine theme={theme}>
              {o.daily && o.weekly
                ? 'Daily overtime is counted first; weekly overtime counts the regular hours left. No hour is counted twice.'
                : 'Overtime is counted for each job on its own.'}
            </Fine>
          </>
        ) : null}
        <Fine theme={theme}>These settings only shape your own estimate of hours and pay. The rules where you work may differ.</Fine>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: space.l, gap: space.xl, paddingBottom: space.xxl },
});

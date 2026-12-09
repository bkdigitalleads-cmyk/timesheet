import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Theme, space, type } from '../theme';
import type { DayKey } from '../time';
import { formatHours, type HoursStyle } from '../time';
import { formatWeekday } from '../format';

/**
 * A week as seven columns: the hours over each bar, the day under it,
 * today in the accent. Bars are scaled to the longest day or 10 hours,
 * whichever is more, so a light week looks light.
 */
export default function Bars({ theme, days, today, locale, style, height = 96, showHours = true }: { theme: Theme; days: { day: DayKey; minutes: number }[]; today: DayKey; locale: string; style: HoursStyle; height?: number; showHours?: boolean }) {
  const max = Math.max(600, ...days.map((d) => d.minutes));
  return (
    <View style={styles.row} accessible accessibilityLabel={days.map((d) => `${formatWeekday(d.day, locale)} ${d.minutes > 0 ? formatHours(d.minutes, style) : 'none'}`).join(', ')}>
      {days.map((d) => {
        const on = d.day === today;
        const h = d.minutes > 0 ? Math.max(4, Math.round((d.minutes / max) * height)) : 0;
        return (
          <View key={d.day} style={styles.col}>
            {showHours ? (
              <Text style={[type.label, styles.hours, { color: d.minutes > 0 ? theme.ink : theme.inkFaint }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                {d.minutes > 0 ? (style === 'decimal' ? formatHours(d.minutes, 'decimal') : `${Math.floor(d.minutes / 60)}:${String(d.minutes % 60).padStart(2, '0')}`) : '-'}
              </Text>
            ) : null}
            <View style={[styles.track, { height, backgroundColor: theme.raised }]}>
              <View style={{ height: h, backgroundColor: on ? theme.accent : theme.ink, borderRadius: 3 }} />
            </View>
            <Text style={[type.label, styles.day, { color: on ? theme.accent : theme.inkSoft }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              {formatWeekday(d.day, locale).slice(0, 3)}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.s },
  col: { flex: 1, alignItems: 'stretch', gap: space.xs },
  hours: { textAlign: 'center', letterSpacing: 0, fontSize: 11 },
  track: { borderRadius: 4, justifyContent: 'flex-end', overflow: 'hidden' },
  day: { textAlign: 'center', letterSpacing: 0.5, fontSize: 11 },
});

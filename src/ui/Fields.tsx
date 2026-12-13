/**
 * Fields for typing times and picking days, part of the kit:
 *
 *   TimeField   a time typed in the mono face, with an AM/PM switch on a
 *               12 hour phone ("830" and "8:30" both read as 8:30); the
 *               colon appears by itself as digits are typed (time.ts
 *               typeTime), in every time field
 *   DayStepper  ‹ Today › for the date of a shift; a tap on the date opens
 *               the month calendar (`onOpen`)
 *   MonthGrid   a month of dates drawn in the app, for an old date in a
 *               couple of taps; days after the last allowed one say why
 *   Chips       a row of small choices (break lengths, jobs); `fill` puts
 *               them all in one row of equal widths (the seven week days)
 *   Stepper     ‹ value › for a number in a range
 */
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Theme, TOUCH, fonts, radius, space, type } from '../theme';
import { addMonths, monthGrid, monthStart, typeTime, type DayKey } from '../time';
import { formatLongDay, formatMonth, formatWeekday } from '../format';
import Glyph from './Glyph';
import { Press, Round } from './Kit';
import { tick } from './motion';

export function TimeField({
  theme,
  label,
  text,
  onText,
  pm,
  onPm,
  h12,
  placeholder,
  fixed = false,
  compact = false,
  onSubmit,
}: {
  theme: Theme;
  label: string;
  text: string;
  onText: (t: string) => void;
  pm: boolean;
  onPm: (pm: boolean) => void;
  h12: boolean;
  placeholder: string;
  /** The typed text already says AM or PM (or is 24 hour), so the switch is dimmed. */
  fixed?: boolean;
  compact?: boolean;
  onSubmit?: () => void;
}) {
  return (
    <View style={[styles.time, { backgroundColor: theme.well, borderColor: theme.rule }, compact && styles.timeCompact]}>
      <TextInput
        value={text}
        onChangeText={(t) => onText(typeTime(text, t))}
        placeholder={placeholder}
        placeholderTextColor={theme.inkFaint}
        selectionColor={theme.accent}
        keyboardType="numbers-and-punctuation"
        returnKeyType="done"
        onSubmitEditing={onSubmit}
        maxLength={9}
        accessibilityLabel={label}
        style={[styles.timeInput, compact && styles.timeInputCompact, { color: theme.ink }]}
        maxFontSizeMultiplier={1.4}
      />
      {h12 ? (
        <Press
          onPress={() => {
            tick();
            onPm(!pm);
          }}
          style={[styles.ampm, compact && styles.ampmCompact, { backgroundColor: theme.raised, opacity: fixed ? 0.45 : 1 }]}
          accessibilityRole="button"
          accessibilityLabel={`${label}, ${pm ? 'PM' : 'AM'}`}
          accessibilityHint="Switches between AM and PM"
          hitSlop={4}
        >
          <Text style={[type.label, { color: theme.ink, letterSpacing: 0.5 }]} maxFontSizeMultiplier={1.3}>
            {pm ? 'PM' : 'AM'}
          </Text>
        </Press>
      ) : null}
    </View>
  );
}

export function DayStepper({ theme, text, onPrev, onNext, a11y, onOpen, open = false }: { theme: Theme; text: string; onPrev: () => void; onNext: () => void; a11y: string; onOpen?: () => void; open?: boolean }) {
  const label = (
    <Text style={[type.strong, { color: theme.ink, textAlign: 'center', flexShrink: 1 }]} numberOfLines={1}>
      {text}
    </Text>
  );
  return (
    <View style={[styles.stepper, { backgroundColor: theme.well, borderColor: theme.rule }]}>
      <Round theme={theme} glyph="left" label="The day before" onPress={onPrev} size={TOUCH} />
      {onOpen ? (
        <Press
          onPress={() => {
            tick();
            onOpen();
          }}
          style={styles.dayOpen}
          pressedStyle={{ opacity: 0.6 }}
          accessibilityRole="button"
          accessibilityLabel={a11y}
          accessibilityHint={open ? 'Closes the calendar.' : 'Opens a month calendar.'}
          accessibilityState={{ expanded: open }}
          accessibilityLiveRegion="polite"
        >
          <Glyph name="calendar" size={18} color={theme.inkSoft} weight={2} />
          {label}
        </Press>
      ) : (
        <View style={styles.dayOpen} accessible accessibilityLabel={a11y} accessibilityLiveRegion="polite">
          {label}
        </View>
      )}
      <Round theme={theme} glyph="right" label="The day after" onPress={onNext} size={TOUCH} />
    </View>
  );
}

/**
 * A month of dates, drawn in the app (no native picker): the month with
 * arrows, the days in weeks from `weekStart`, the picked date solid ink and
 * today ringed in the accent. Days after `last`, and the months after it,
 * stay on screen but faint, and a tap on one calls `onLate` to say why.
 */
export function MonthGrid({ theme, value, today, last, weekStart, locale, onPick, onLate }: { theme: Theme; value: DayKey; today: DayKey; last: DayKey; weekStart: number; locale: string; onPick: (d: DayKey) => void; onLate: () => void }) {
  const [month, setMonth] = useState(() => monthStart(value));
  useEffect(() => setMonth(monthStart(value)), [value]);
  const weeks = monthGrid(month, weekStart);
  const lastMonth = monthStart(last);
  const atEnd = month >= lastMonth;
  const heads = weeks[0].map((_, i) => formatWeekday(weekdayKey((weekStart + i) % 7), locale));
  return (
    <View style={[styles.month, { backgroundColor: theme.card, borderColor: theme.edge }]} testID="month-grid">
      <View style={styles.monthHead}>
        <Round theme={theme} glyph="left" label="The month before" onPress={() => setMonth(addMonths(month, -1))} size={TOUCH} />
        <Text style={[type.strong, { color: theme.ink, flex: 1, textAlign: 'center' }]} accessibilityRole="header" accessibilityLiveRegion="polite" maxFontSizeMultiplier={1.4}>
          {formatMonth(month, locale)}
        </Text>
        <Round theme={theme} glyph="right" label="The month after" color={atEnd ? theme.inkFaint : theme.ink} onPress={() => (atEnd ? onLate() : setMonth(addMonths(month, 1)))} size={TOUCH} />
      </View>
      <View style={styles.week} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {heads.map((h, i) => (
          <Text key={i} style={[type.label, styles.cell, { color: theme.inkSoft, minHeight: 0, letterSpacing: 0 }]} maxFontSizeMultiplier={1.2}>
            {h}
          </Text>
        ))}
      </View>
      {weeks.map((w, i) => (
        <View key={i} style={styles.week}>
          {w.map((d, j) => {
            if (!d) return <View key={j} style={styles.cell} />;
            const on = d === value;
            const late = d > last;
            const isToday = d === today;
            return (
              <Press
                key={j}
                onPress={() => {
                  if (late) return onLate();
                  tick();
                  onPick(d);
                }}
                style={styles.cell}
                pressedStyle={{ opacity: 0.6 }}
                accessibilityRole="button"
                accessibilityLabel={`${formatLongDay(d, locale)}${isToday ? ', today' : ''}`}
                accessibilityState={{ selected: on, disabled: late }}
              >
                <View style={[styles.dayDot, on && { backgroundColor: theme.picked }, !on && isToday && { borderWidth: 2, borderColor: theme.accent }]}>
                  <Text style={[styles.dayNum, { color: on ? theme.onPicked : late ? theme.inkFaint : theme.ink, opacity: late ? 0.6 : 1 }]} maxFontSizeMultiplier={1.2}>
                    {Number(d.slice(8))}
                  </Text>
                </View>
              </Press>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** A date on weekday `w` (0 Sunday), for the weekday headings: 2026-11-01 is a Sunday, and only the weekday matters. */
function weekdayKey(w: number): DayKey {
  return `2026-11-0${1 + w}`;
}

export function Stepper({ theme, text, onPrev, onNext, label }: { theme: Theme; text: string; onPrev: () => void; onNext: () => void; label: string }) {
  return (
    <View style={[styles.stepper, { backgroundColor: theme.well, borderColor: theme.rule }]}>
      <Round theme={theme} glyph="left" label={`${label}, less`} onPress={onPrev} size={TOUCH} />
      <Text style={[type.figure, { color: theme.ink, flex: 1, textAlign: 'center', fontSize: 18 }]} accessibilityLabel={`${label}: ${text}`} accessibilityLiveRegion="polite" numberOfLines={1}>
        {text}
      </Text>
      <Round theme={theme} glyph="right" label={`${label}, more`} onPress={onNext} size={TOUCH} />
    </View>
  );
}

export function Chips<T extends string | number>({ theme, options, value, onChange, label, fill = false }: { theme: Theme; options: { id: T; label: string; a11y?: string; color?: string; locked?: boolean }[]; value: T | null; onChange: (v: T) => void; label: string; fill?: boolean }) {
  return (
    <View style={[styles.chips, fill && styles.chipsFill]} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Press
            key={String(o.id)}
            onPress={() => {
              tick();
              onChange(o.id);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${o.a11y ?? o.label}${o.locked ? ', Pro' : ''}`}
            style={[styles.chip, fill && styles.chipFill, { backgroundColor: on ? theme.picked : theme.card, borderColor: on ? theme.picked : theme.rule }]}
            pressedStyle={{ opacity: 0.7 }}
          >
            {o.color ? <View style={[styles.dot, { backgroundColor: o.color }]} /> : null}
            {o.locked ? <Glyph name="lock" size={13} color={on ? theme.onPicked : theme.inkSoft} weight={2.2} /> : null}
            <Text style={[type.strong, { color: on ? theme.onPicked : theme.ink, fontSize: 15 }]} numberOfLines={1} adjustsFontSizeToFit={fill} minimumFontScale={0.8} maxFontSizeMultiplier={1.3}>
              {o.label}
            </Text>
          </Press>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  time: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.small, minHeight: 56, paddingRight: space.xs, flex: 1 },
  timeCompact: { minHeight: TOUCH, paddingRight: 3 },
  timeInput: { flex: 1, fontFamily: fonts.monoMedium, fontSize: 22, paddingHorizontal: space.m, paddingVertical: space.s, minWidth: 0 },
  timeInputCompact: { fontSize: 16, paddingHorizontal: space.s },
  ampm: { minWidth: 44, minHeight: 40, borderRadius: radius.small - 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s },
  ampmCompact: { minWidth: 34, minHeight: 36, paddingHorizontal: 4 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.small, minHeight: 56, paddingHorizontal: space.xs },
  dayOpen: { flex: 1, minHeight: TOUCH, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s },
  month: { marginTop: space.s, borderWidth: 1, borderRadius: radius.card, padding: space.xs, paddingBottom: space.s },
  monthHead: { flexDirection: 'row', alignItems: 'center', minHeight: TOUCH + 4 },
  week: { flexDirection: 'row' },
  cell: { flex: 1, minHeight: TOUCH, alignItems: 'center', justifyContent: 'center' },
  dayDot: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  dayNum: { fontFamily: fonts.monoMedium, fontSize: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  // One row, equal widths: seven days fit on a 375 point phone (about 45 points each).
  chipsFill: { flexWrap: 'nowrap', gap: space.xs },
  chip: { minHeight: 44, borderRadius: radius.small, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.m },
  chipFill: { flex: 1, minWidth: 0, justifyContent: 'center', paddingHorizontal: 0 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});

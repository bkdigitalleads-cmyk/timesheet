/**
 * Fields for typing times and picking days, part of the kit:
 *
 *   TimeField   a time typed in the mono face, with an AM/PM switch on a
 *               12 hour phone ("830" and "8:30" both read as 8:30)
 *   DayStepper  ‹ Today › for the date of a shift
 *   Chips       a row of small choices (break lengths, jobs)
 *   Stepper     ‹ value › for a number in a range
 */
import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Theme, TOUCH, fonts, radius, space, type } from '../theme';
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
        onChangeText={onText}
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

export function DayStepper({ theme, text, onPrev, onNext, a11y }: { theme: Theme; text: string; onPrev: () => void; onNext: () => void; a11y: string }) {
  return (
    <View style={[styles.stepper, { backgroundColor: theme.well, borderColor: theme.rule }]}>
      <Round theme={theme} glyph="left" label="The day before" onPress={onPrev} size={TOUCH} />
      <Text style={[type.strong, { color: theme.ink, flex: 1, textAlign: 'center' }]} accessibilityLabel={a11y} accessibilityLiveRegion="polite" numberOfLines={1}>
        {text}
      </Text>
      <Round theme={theme} glyph="right" label="The day after" onPress={onNext} size={TOUCH} />
    </View>
  );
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

export function Chips<T extends string | number>({ theme, options, value, onChange, label }: { theme: Theme; options: { id: T; label: string; color?: string; locked?: boolean }[]; value: T | null; onChange: (v: T) => void; label: string }) {
  return (
    <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={label}>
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
            accessibilityLabel={o.locked ? `${o.label}, Pro` : o.label}
            style={[styles.chip, { backgroundColor: on ? theme.picked : theme.card, borderColor: on ? theme.picked : theme.rule }]}
            pressedStyle={{ opacity: 0.7 }}
          >
            {o.color ? <View style={[styles.dot, { backgroundColor: o.color }]} /> : null}
            {o.locked ? <Glyph name="lock" size={13} color={on ? theme.onPicked : theme.inkSoft} weight={2.2} /> : null}
            <Text style={[type.strong, { color: on ? theme.onPicked : theme.ink, fontSize: 15 }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  chip: { minHeight: 44, borderRadius: radius.small, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.m },
  dot: { width: 10, height: 10, borderRadius: 5 },
});

/**
 * The component kit ("the time card"). Everything tappable goes through
 * Press, so it shows a pressed state; every control is at least 48
 * points. The accent (stamp vermilion) is on Punch (Clock in) and Main
 * only, among controls.
 *
 *   Press     a pressable with a pressed state
 *   Punch     the Clock in / Clock out slab: the hero of the app
 *   Main      the one main button on a screen; shows a spinner while it
 *             works and a check mark when done; when it cannot be used it
 *             still answers a tap by saying why
 *   Ghost     a secondary button outlined in ink, same rules as Main
 *   Round     a glyph-only button, always labeled for VoiceOver
 *   Switcher  a track of options; the picked one is solid ink
 *   Card      a card of rows with a 1 px edge
 *   Line      a row inside a Card
 *   Flip      a Line with a switch
 *   Heading   a screen title
 *   Fine      small secondary text
 *   Tag       spaced mono capitals over a group
 *   Input     a text field
 *   Bar       the bar of a screen pushed over the tabs
 *   Banner    a short line for a few seconds, in its own space above the
 *             tab bar (or a sheet's footer), never over a button; a tap
 *             dismisses it
 *   Sheet     a sheet from the bottom over a dimmed screen
 *   Swatch    a job's color dot
 */
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, KeyboardAvoidingView, Modal, Pressable, PressableProps, ScrollView, StyleProp, StyleSheet, Switch, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ACTION, TOUCH, Theme, radius, space, type } from '../theme';
import Glyph, { GlyphName } from './Glyph';
import { MODAL_ANIMATION, tick } from './motion';

/** Where a disabled button's reason goes when tapped (App.tsx hands in the Toast). */
export const WhyContext = createContext<(text: string) => void>(() => {});

/** The banner line and how to dismiss it (App.tsx hands in the app state's notice). */
export const NoticeContext = createContext<{ text: string | null; dismiss: () => void }>({ text: null, dismiss: () => {} });

/** Drawn over every Sheet (iOS puts a Modal above the root view): the Face ID lock screen, from LockGate. */
export const ModalCover = createContext<React.ComponentType | null>(null);

export type WorkState = 'idle' | 'busy' | 'done';

/** busy while `fn` runs, done (a check mark) for a moment after it succeeds, idle again after. */
export function useWork(): [WorkState, (fn: () => Promise<boolean | void>) => Promise<void>] {
  const [state, setState] = useState<WorkState>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const live = useRef(true);
  useEffect(
    () => () => {
      live.current = false;
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );
  const run = useCallback(async (fn: () => Promise<boolean | void>) => {
    if (timer.current) clearTimeout(timer.current);
    setState('busy');
    let ok = false;
    try {
      ok = (await fn()) !== false;
    } finally {
      if (live.current) {
        setState(ok ? 'done' : 'idle');
        if (ok) timer.current = setTimeout(() => live.current && setState('idle'), 1800);
      }
    }
  }, []);
  return [state, run];
}

export function Press({
  style,
  pressedStyle,
  children,
  ...rest
}: Omit<PressableProps, 'style' | 'children'> & { style?: StyleProp<ViewStyle>; pressedStyle?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  return (
    <Pressable {...rest} style={({ pressed }) => [style, pressed && (pressedStyle ?? { opacity: 0.55 })]}>
      {children}
    </Pressable>
  );
}

/** The Clock in / Clock out slab. In: the accent; out: solid ink, so the state can't be mistaken. */
export function Punch({ theme, clockedIn, label, sub, onPress, hint }: { theme: Theme; clockedIn: boolean; label: string; sub?: string; onPress: () => void; hint?: string }) {
  const bg = clockedIn ? theme.picked : theme.accent;
  const fg = clockedIn ? theme.onPicked : theme.onAccent;
  return (
    <Press onPress={onPress} accessibilityRole="button" accessibilityLabel={sub ? `${label}. ${sub}` : label} accessibilityHint={hint} style={[styles.punch, { backgroundColor: bg }]} pressedStyle={{ opacity: 0.82, transform: [{ scale: 0.985 }] }}>
      <View style={[styles.punchRing, { borderColor: fg }]}>
        <Glyph name={clockedIn ? 'check' : 'clock'} size={30} color={fg} weight={2.4} />
      </View>
      <Text style={[type.title, { color: fg, fontSize: 34, lineHeight: 40 }]} maxFontSizeMultiplier={1.3} numberOfLines={1}>
        {label}
      </Text>
      {sub ? (
        <Text style={[type.small, { color: fg, opacity: 0.85 }]} maxFontSizeMultiplier={1.3} numberOfLines={1}>
          {sub}
        </Text>
      ) : null}
    </Press>
  );
}

function useWhy(disabled: boolean, why: string | undefined, onPress: () => void) {
  const say = useContext(WhyContext);
  return () => {
    if (disabled) {
      if (why) say(why);
      return;
    }
    onPress();
  };
}

/**
 * The main action: a full-width accent slab, one per screen. `state` busy
 * shows a spinner, done a check mark (with `doneLabel`). Disabled, it
 * dims but still answers a tap with `why`.
 */
export function Main({ theme, label, onPress, disabled = false, why, state = 'idle', doneLabel, hint, glyph, tone = 'accent' }: { theme: Theme; label: string; onPress: () => void; disabled?: boolean; why?: string; state?: WorkState; doneLabel?: string; hint?: string; glyph?: GlyphName; tone?: 'accent' | 'ink' }) {
  const busy = state === 'busy';
  const tap = useWhy(disabled || busy || state === 'done', disabled ? why : undefined, onPress);
  const bg = tone === 'ink' ? theme.picked : theme.accent;
  const fg = tone === 'ink' ? theme.onPicked : theme.onAccent;
  return (
    <Press
      onPress={tap}
      accessibilityRole="button"
      accessibilityLabel={state === 'done' ? doneLabel ?? 'Done' : label}
      accessibilityHint={disabled && why ? why : hint}
      accessibilityState={{ disabled, busy }}
      style={[styles.main, { backgroundColor: bg, opacity: disabled ? 0.4 : 1 }]}
      pressedStyle={{ opacity: disabled ? 0.4 : 0.85 }}
    >
      {busy ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.row}>
          {state === 'done' ? <Glyph name="check" size={22} color={fg} weight={2.6} /> : glyph ? <Glyph name={glyph} size={20} color={fg} weight={2.2} /> : null}
          <Text style={[type.button, { color: fg }]} maxFontSizeMultiplier={1.3} numberOfLines={1}>
            {state === 'done' ? doneLabel ?? 'Done' : label}
          </Text>
        </View>
      )}
    </Press>
  );
}

/** A secondary button outlined in ink. Same spinner, check and why as Main. */
export function Ghost({ theme, label, onPress, glyph, disabled = false, why, state = 'idle', doneLabel, grow = false, hint }: { theme: Theme; label: string; onPress: () => void; glyph?: GlyphName; disabled?: boolean; why?: string; state?: WorkState; doneLabel?: string; grow?: boolean; hint?: string }) {
  const busy = state === 'busy';
  const tap = useWhy(disabled || busy || state === 'done', disabled ? why : undefined, onPress);
  return (
    <Press
      onPress={tap}
      accessibilityRole="button"
      accessibilityLabel={state === 'done' ? doneLabel ?? 'Done' : label}
      accessibilityHint={disabled && why ? why : hint}
      accessibilityState={{ disabled, busy }}
      style={[styles.ghost, grow && { flex: 1 }, { borderColor: theme.ink, opacity: disabled ? 0.4 : 1 }]}
      pressedStyle={{ backgroundColor: theme.raised }}
    >
      {busy ? (
        <ActivityIndicator color={theme.ink} />
      ) : (
        <>
          {state === 'done' ? <Glyph name="check" size={20} color={theme.ink} weight={2.6} /> : glyph ? <Glyph name={glyph} size={18} color={theme.ink} weight={2} /> : null}
          <Text style={[type.button, { color: theme.ink, fontSize: 16 }]} maxFontSizeMultiplier={1.4} numberOfLines={1}>
            {state === 'done' ? doneLabel ?? 'Done' : label}
          </Text>
        </>
      )}
    </Press>
  );
}

/** A glyph-only button. Always has a label for VoiceOver. */
export function Round({ theme, glyph, label, onPress, disabled = false, color, size = 44, filled = false }: { theme: Theme; glyph: GlyphName; label: string; onPress: () => void; disabled?: boolean; color?: string; size?: number; filled?: boolean }) {
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      hitSlop={size < 44 ? (44 - size) / 2 : 0}
      style={[styles.round, { width: size, height: size, opacity: disabled ? 0.3 : 1 }, filled && { backgroundColor: theme.card, borderColor: theme.edge, borderWidth: 1 }]}
      pressedStyle={{ backgroundColor: theme.raised }}
    >
      <Glyph name={glyph} size={Math.round(Math.min(size, 48) * 0.5)} color={color ?? theme.ink} weight={2} />
    </Press>
  );
}

/** A track of options; the picked one is solid ink. A locked option shows a lock. */
export function Switcher<T extends string>({ theme, options, value, onChange, label, small = false }: { theme: Theme; options: { id: T; label: string; locked?: boolean; a11y?: string }[]; value: T; onChange: (v: T) => void; label?: string; small?: boolean }) {
  return (
    <View style={[styles.switcher, { backgroundColor: theme.raised }]} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const on = o.id === value;
        const color = on ? theme.onPicked : theme.ink;
        return (
          <Press
            key={o.id}
            onPress={() => {
              tick();
              onChange(o.id);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={o.a11y ?? (o.locked ? `${o.label}, Pro` : o.label)}
            style={[styles.option, small && { minHeight: 36 }, { backgroundColor: on ? theme.picked : 'transparent' }]}
            pressedStyle={{ opacity: 0.7 }}
          >
            {o.locked ? <Glyph name="lock" size={13} color={on ? theme.onPicked : theme.inkSoft} weight={2.2} /> : null}
            <Text style={[type.button, { color, fontSize: small ? 14 : 15 }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
              {o.label}
            </Text>
          </Press>
        );
      })}
    </View>
  );
}

/** A card of rows with a 1 px edge. */
export function Card({ theme, children, style }: { theme: Theme; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.edge }, style]}>{children}</View>;
}

/** A row inside a Card. */
export function Line({ theme, label, sub, onPress, glyph, left, right, first = false, hint, value }: { theme: Theme; label: string; sub?: string; onPress?: () => void; glyph?: GlyphName; left?: React.ReactNode; right?: React.ReactNode; first?: boolean; hint?: string; value?: string }) {
  const body = (
    <>
      {left ?? (glyph ? <Glyph name={glyph} size={22} color={theme.ink} weight={1.8} /> : null)}
      <View style={{ flex: 1 }}>
        <Text style={[type.body, { color: theme.ink }]}>{label}</Text>
        {sub ? <Text style={[type.small, { color: theme.inkSoft, marginTop: 2 }]}>{sub}</Text> : null}
      </View>
      {value ? (
        <Text style={[type.body, { color: theme.inkSoft }]} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {right ?? (onPress ? <Glyph name="chevron" size={16} color={theme.inkFaint} weight={2.2} /> : null)}
    </>
  );
  const st = [styles.line, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.rule }];
  const a11y = [label, value, sub].filter(Boolean).join('. ');
  if (!onPress)
    return (
      <View style={st} accessible={!right} accessibilityLabel={a11y}>
        {body}
      </View>
    );
  return (
    <Press onPress={onPress} style={st} pressedStyle={{ backgroundColor: theme.raised }} accessibilityRole="button" accessibilityLabel={a11y} accessibilityHint={hint}>
      {body}
    </Press>
  );
}

/** A Line with a switch. A locked one still answers a tap (the caller opens the upgrade screen). */
export function Flip({ theme, label, sub, value, onChange, first = false, glyph }: { theme: Theme; label: string; sub?: string; value: boolean; onChange: (v: boolean) => void; first?: boolean; glyph?: GlyphName }) {
  return (
    <Line
      theme={theme}
      first={first}
      glyph={glyph}
      label={label}
      sub={sub}
      right={<Switch value={value} onValueChange={onChange} trackColor={{ true: theme.accent, false: theme.raised }} thumbColor="#FFFFFF" ios_backgroundColor={theme.raised} accessibilityLabel={label} accessibilityHint={sub} />}
    />
  );
}

export function Heading({ theme, children, style }: { theme: Theme; children: React.ReactNode; style?: any }) {
  return (
    <Text style={[type.title, { color: theme.ink }, style]} accessibilityRole="header" maxFontSizeMultiplier={1.4}>
      {children}
    </Text>
  );
}

export function Fine({ theme, children, style }: { theme: Theme; children: React.ReactNode; style?: any }) {
  return <Text style={[type.small, { color: theme.inkSoft }, style]}>{children}</Text>;
}

/** Spaced mono capitals over a group of controls. */
export function Tag({ theme, children, right, style }: { theme: Theme; children: React.ReactNode; right?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.tag, style]}>
      <Text style={[type.label, { color: theme.inkSoft, flex: 1 }]} accessibilityRole="header" maxFontSizeMultiplier={1.4}>
        {children}
      </Text>
      {right}
    </View>
  );
}

/** A text field. */
export function Input({ theme, style, ...rest }: TextInputProps & { theme: Theme }) {
  return <TextInput placeholderTextColor={theme.inkFaint} selectionColor={theme.accent} {...rest} style={[type.body, styles.input, { color: theme.ink, backgroundColor: theme.well, borderColor: theme.rule }, style]} />;
}

/** The top bar of a screen pushed over the tabs: back on the left, a title, an optional action. */
export function Bar({ theme, title, onBack, right }: { theme: Theme; title?: string; onBack?: () => void; right?: React.ReactNode }) {
  return (
    <View style={styles.bar}>
      <View style={styles.barSide}>{onBack ? <Round theme={theme} glyph="back" label="Back" onPress={onBack} size={48} /> : null}</View>
      <Text style={[type.button, styles.barTitle, { color: theme.ink }]} numberOfLines={1} accessibilityRole="header" maxFontSizeMultiplier={1.3}>
        {title ?? ''}
      </Text>
      <View style={[styles.barSide, { alignItems: 'flex-end' }]}>{right}</View>
    </View>
  );
}

/**
 * A short line for a few seconds ("Saved as PDF."). Build 2: in build 1 it
 * floated over the top of the screen and covered the back button until it
 * went away. Now it takes its own space in the layout (above the tab bar,
 * at the foot of a pushed screen, above a sheet's footer, above the upgrade
 * screen's plans), so it never covers the header or any button, and a tap
 * dismisses it. Nothing is drawn while there is no line.
 */
export function Banner({ theme, bottom = 0 }: { theme: Theme; bottom?: number }) {
  const { text, dismiss } = useContext(NoticeContext);
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!text) return;
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 180, useNativeDriver: true }).start();
  }, [text, fade]);
  if (!text) return null;
  return (
    <Animated.View style={{ opacity: fade, paddingHorizontal: space.l, paddingTop: space.s, paddingBottom: space.s + bottom }} accessibilityLiveRegion="polite">
      <Press onPress={dismiss} style={[styles.banner, { backgroundColor: theme.ink }]} pressedStyle={{ opacity: 0.8 }} accessibilityRole="button" accessibilityLabel={text} accessibilityHint="Closes this message." testID="banner">
        <Text style={[type.strong, { color: theme.bg, textAlign: 'center', fontSize: 15 }]} maxFontSizeMultiplier={1.4}>
          {text}
        </Text>
      </Press>
    </Animated.View>
  );
}

/** A sheet from the bottom over a dimmed screen. Fades in. Shrinks above the keyboard and scrolls. */
export function Sheet({ theme, visible, onClose, children, title, footer }: { theme: Theme; visible: boolean; onClose: () => void; children: React.ReactNode; title?: string; footer?: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const Cover = useContext(ModalCover);
  return (
    <Modal visible={visible} transparent animationType={MODAL_ANIMATION} onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: theme.scrim }]} onPress={onClose} accessibilityLabel="Close" accessibilityRole="button" />
        <View style={[styles.sheet, { backgroundColor: theme.bg, borderColor: theme.edge, paddingBottom: Math.max(insets.bottom, space.l) }]}>
          <View style={[styles.grip, { backgroundColor: theme.rule }]} />
          <View style={styles.sheetHead}>
            <Text style={[type.title, { color: theme.ink, flex: 1, fontSize: 22, lineHeight: 27 }]} accessibilityRole="header">
              {title ?? ''}
            </Text>
            <Round theme={theme} glyph="close" label="Close" onPress={onClose} size={44} filled />
          </View>
          <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
          {/* A sheet is an iOS modal above the app, so it shows its own banner (a reason for a dimmed button, a saved line). */}
          <View style={{ marginHorizontal: -space.l }}>
            <Banner theme={theme} />
          </View>
          {footer ? <View style={{ paddingTop: space.m }}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
      {Cover ? <Cover /> : null}
    </Modal>
  );
}

/** A job's color dot. */
export function Swatch({ color, size = 12 }: { color: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}

const styles = StyleSheet.create({
  punch: { minHeight: 188, borderRadius: radius.punch, alignItems: 'center', justifyContent: 'center', gap: space.s, padding: space.xl },
  punchRing: { width: 56, height: 56, borderRadius: 28, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center', marginBottom: space.xs },
  main: { minHeight: ACTION, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  ghost: { minHeight: TOUCH, borderRadius: radius.button, borderWidth: 1.5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s, paddingHorizontal: space.l },
  round: { borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  switcher: { flexDirection: 'row', borderRadius: radius.small + 2, padding: 3, gap: 2 },
  option: { flex: 1, minHeight: 40, borderRadius: radius.small, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: space.xs },
  card: { borderRadius: radius.card, borderWidth: 1, overflow: 'hidden' },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 56, paddingHorizontal: space.l, paddingVertical: space.m },
  tag: { flexDirection: 'row', alignItems: 'center', gap: space.s, marginBottom: space.s, minHeight: 18, paddingHorizontal: space.xs },
  input: { minHeight: TOUCH, borderRadius: radius.small, borderWidth: 1, paddingHorizontal: space.m },
  bar: { flexDirection: 'row', alignItems: 'center', minHeight: TOUCH + 4, paddingHorizontal: space.s },
  barSide: { minWidth: 88 },
  barTitle: { flex: 1, textAlign: 'center' },
  banner: { minHeight: TOUCH, justifyContent: 'center', borderRadius: radius.small, paddingVertical: space.s, paddingHorizontal: space.l },
  sheet: { borderTopLeftRadius: radius.card + 8, borderTopRightRadius: radius.card + 8, borderWidth: 1, paddingHorizontal: space.l, paddingTop: space.s, maxHeight: '94%' },
  grip: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, marginBottom: space.xs },
  sheetHead: { flexDirection: 'row', alignItems: 'center', minHeight: TOUCH + 4 },
});

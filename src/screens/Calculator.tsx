import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTheme, fonts, radius, space, type } from '../theme';
import { useData } from '../data';
import { decimalHours, formatHours, parseClock } from '../time';
import { uses12h } from '../format';
import { formatMoney, parseMoney } from '../pay';
import { WEEKDAYS } from '../prefs';
import type { CalcRow } from '../calc';
import { calcRow, calcTotal, emptyRow } from '../calc';
import { TimeField } from '../ui/Fields';
import { Card, Fine, Ghost, Heading, Input, Tag } from '../ui/Kit';

/** Kept while the app is open so switching tabs does not wipe it. Never written to the phone. */
let kept: { rows: CalcRow[]; rate: string } | null = null;

/**
 * The quick time card calculator: in and out for each day, the break,
 * and the total hours and pay. Needs no job and saves nothing.
 */
export default function Calculator() {
  const theme = useTheme();
  const data = useData();
  const loc = data.locale.tag;
  const h12 = uses12h(loc);
  const [rows, setRowsState] = useState<CalcRow[]>(() => kept?.rows ?? Array.from({ length: 7 }, emptyRow));
  const [rate, setRateState] = useState(kept?.rate ?? '');
  const setRows = (r: CalcRow[]) => {
    kept = { rows: r, rate };
    setRowsState(r);
  };
  const setRate = (v: string) => {
    kept = { rows, rate: v };
    setRateState(v);
  };
  const edit = (i: number, patch: Partial<CalcRow>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const rateCents = rate.trim() ? parseMoney(rate) : null;
  const total = calcTotal(rows, h12, rateCents);
  const dayName = (i: number) => WEEKDAYS[(data.prefs.weekStart + i) % 7].slice(0, 3);

  return (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <View style={{ minHeight: 48, justifyContent: 'center' }}>
        <Heading theme={theme}>Calculator</Heading>
      </View>
      <Fine theme={theme}>Type in and out times to total a time card. Nothing here is saved.</Fine>

      <Card theme={theme} style={styles.total}>
        <View style={{ flex: 1 }} accessible accessibilityLiveRegion="polite" accessibilityLabel={`Total ${formatHours(total.minutes)}, ${decimalHours(total.minutes)} hours${rateCents ? `, pay ${formatMoney(total.cents, data.locale.currency, loc)}` : ''}`}>
          <Text style={[type.label, { color: theme.inkSoft }]}>Total</Text>
          <Text style={[type.big, { color: theme.ink }]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>
            {formatHours(total.minutes)}
          </Text>
          <Text style={[type.small, { color: theme.inkSoft, fontFamily: fonts.mono }]}>{`${decimalHours(total.minutes)} hours, ${total.days} ${total.days === 1 ? 'day' : 'days'}`}</Text>
        </View>
        {rateCents ? (
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[type.label, { color: theme.inkSoft }]}>Pay</Text>
            <Text style={[type.figure, { color: theme.ink }]} maxFontSizeMultiplier={1.2}>
              {formatMoney(total.cents, data.locale.currency, loc)}
            </Text>
          </View>
        ) : null}
      </Card>

      <View>
        <Tag theme={theme}>Hourly rate</Tag>
        <Input theme={theme} value={rate} onChangeText={setRate} placeholder="Optional, like 18.50" keyboardType="decimal-pad" maxLength={10} accessibilityLabel="Hourly rate" />
      </View>

      <View style={{ gap: space.s }}>
        <View style={styles.head}>
          <Text style={[type.label, styles.dayCol, { color: theme.inkSoft }]}>Day</Text>
          <Text style={[type.label, { flex: 1, color: theme.inkSoft }]}>In</Text>
          <Text style={[type.label, { flex: 1, color: theme.inkSoft }]}>Out</Text>
          <Text style={[type.label, styles.breakCol, { color: theme.inkSoft }]}>Break</Text>
        </View>
        {rows.map((r, i) => {
          const x = calcRow(r, h12);
          // A time typed with its own AM or PM (or 24 hour) sets the switch it would otherwise follow.
          const shown = (text: string, pm: boolean) => {
            const c = text.trim() ? parseClock(text, h12 ? pm : null) : null;
            return c?.fixed ? { pm: c.min >= 720, fixed: true } : { pm, fixed: false };
          };
          const a = shown(r.inText, r.inPm);
          const b = shown(r.outText, r.outPm);
          return (
            <View key={i} style={{ gap: 2 }}>
              <View style={styles.row}>
                <Text style={[type.strong, styles.dayCol, { color: theme.ink, fontSize: 15 }]}>{dayName(i)}</Text>
                <TimeField compact theme={theme} label={`${WEEKDAYS[(data.prefs.weekStart + i) % 7]} in`} text={r.inText} onText={(t) => edit(i, { inText: t })} pm={a.pm} fixed={a.fixed} onPm={(v) => edit(i, { inPm: v })} h12={h12} placeholder={i === 0 ? (h12 ? '8:00' : '08:00') : ''} />
                <TimeField compact theme={theme} label={`${WEEKDAYS[(data.prefs.weekStart + i) % 7]} out`} text={r.outText} onText={(t) => edit(i, { outText: t })} pm={b.pm} fixed={b.fixed} onPm={(v) => edit(i, { outPm: v })} h12={h12} placeholder={i === 0 ? (h12 ? '4:30' : '16:30') : ''} />
                <TextInput
                  value={r.breakText}
                  onChangeText={(t) => edit(i, { breakText: t })}
                  placeholder={i === 0 ? '0' : ''}
                  placeholderTextColor={theme.inkFaint}
                  keyboardType="number-pad"
                  maxLength={4}
                  accessibilityLabel={`${WEEKDAYS[(data.prefs.weekStart + i) % 7]} break in minutes`}
                  style={[styles.breakCol, styles.breakInput, { color: theme.ink, backgroundColor: theme.well, borderColor: theme.rule }]}
                  maxFontSizeMultiplier={1.3}
                />
              </View>
              {x.state !== 'empty' ? (
                <Text style={[type.small, { color: x.state === 'ok' ? theme.inkSoft : theme.ink, textAlign: 'right', fontFamily: x.state === 'ok' ? fonts.mono : undefined }]} accessibilityLiveRegion="polite">
                  {x.state === 'ok' ? `${formatHours(x.minutes)}${x.nextDay ? ', ends next day' : ''}` : x.why}
                </Text>
              ) : null}
            </View>
          );
        })}
      </View>
      <Fine theme={theme}>Break is unpaid minutes. An out time earlier than the in time counts as the next morning.</Fine>
      <Ghost
        theme={theme}
        label="Clear"
        glyph="undo"
        onPress={() => {
          kept = null;
          setRowsState(Array.from({ length: 7 }, emptyRow));
          setRateState('');
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: space.l, paddingTop: space.s, gap: space.l, paddingBottom: space.xxl },
  total: { padding: space.l, flexDirection: 'row', alignItems: 'flex-end', gap: space.m },
  head: { flexDirection: 'row', gap: 6, paddingHorizontal: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dayCol: { width: 38 },
  breakCol: { width: 52 },
  breakInput: { minHeight: 48, borderRadius: radius.small, borderWidth: 1, textAlign: 'center', fontFamily: fonts.monoMedium, fontSize: 16 },
});

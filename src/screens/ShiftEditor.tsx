import React, { useEffect, useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useTheme, space, type } from '../theme';
import { useData } from '../data';
import { useApp } from '../state';
import type { DayKey } from '../time';
import { addDays, dayKeyOf, endsNextDay, fieldParts, formatHours, minuteOfDay, parseClock } from '../time';
import { formatDayName, formatLongDay, formatTime, uses12h } from '../format';
import type { Shift } from '../shifts';
import { checkDraft, cleanText, JOB_COLORS, newId, NOTE_MAX } from '../shifts';
import { parseBreak } from '../calc';
import { Chips, DayStepper, MonthGrid, TimeField } from '../ui/Fields';
import { Fine, Ghost, Input, Main, Sheet, Tag } from '../ui/Kit';
import { savedHaptic } from '../ui/motion';
import { BREAKS, breakLabel } from './Clock';

/**
 * Adding or changing a shift by hand: the job, the date, start and end,
 * the unpaid break and a note. An end earlier than the start is the next
 * morning. Every check says what to fix in plain words, and Save says it
 * too when tapped before the shift is right.
 */
export default function ShiftEditor({ shift, day, visible, onClose }: { shift: Shift | null; day: DayKey | null; visible: boolean; onClose: () => void }) {
  const theme = useTheme();
  const data = useData();
  const { say } = useApp();
  const loc = data.locale.tag;
  const h12 = uses12h(loc);
  const today = dayKeyOf(data.now);

  const [jobId, setJobId] = useState('');
  const [d, setD] = useState<DayKey>(today);
  const [startText, setStartText] = useState('');
  const [startPm, setStartPm] = useState(false);
  const [endText, setEndText] = useState('');
  const [endPm, setEndPm] = useState(true);
  const [breakText, setBreakText] = useState('');
  const [note, setNote] = useState('');
  const [cal, setCal] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setCal(false);
    setJobId(shift?.jobId ?? data.job?.id ?? data.jobs[0]?.id ?? '');
    setD(shift ? dayKeyOf(shift.start) : day ?? today);
    if (shift) {
      const a = fieldParts(minuteOfDay(shift.start), h12);
      setStartText(a.text);
      setStartPm(a.pm);
      if (shift.end != null) {
        const b = fieldParts(minuteOfDay(shift.end), h12);
        setEndText(b.text);
        setEndPm(b.pm);
      } else {
        setEndText('');
        setEndPm(true);
      }
      setBreakText(shift.breakMin > 0 ? String(shift.breakMin) : '');
      setNote(shift.note);
    } else {
      setStartText('');
      setStartPm(false);
      setEndText('');
      setEndPm(true);
      setBreakText('');
      setNote('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, shift?.id]);

  const isRunning = shift != null && shift.end == null;
  const start = startText.trim() ? parseClock(startText, h12 ? startPm : null) : null;
  const end = endText.trim() ? parseClock(endText, h12 ? endPm : null) : null;
  const breakMin = parseBreak(breakText);
  const running = isRunning && !endText.trim();

  const check = useMemo(() => {
    if (startText.trim() && !start) return { ok: false as const, why: `${startText.trim()} is not a time. Type it like 8:30.` };
    if (endText.trim() && !end) return { ok: false as const, why: `${endText.trim()} is not a time. Type it like 4:30.` };
    if (breakMin == null) return { ok: false as const, why: 'Type the break in minutes, like 30.' };
    if (!jobId) return { ok: false as const, why: 'Choose a job.' };
    return checkDraft(
      { id: shift?.id ?? null, jobId, day: d, startMin: start?.min ?? null, endMin: end?.min ?? null, running, breakMin, note },
      data.shifts,
      data.now,
      (s) => `your ${formatDayName(dayKeyOf(s.start), today, loc).replace(/^(Today|Yesterday)$/, (x) => x.toLowerCase())} shift, ${formatTime(s.start, loc)} to ${s.end != null ? formatTime(s.end, loc) : 'now'}`
    );
  }, [startText, endText, start, end, breakMin, jobId, d, running, note, shift?.id, data.shifts, data.now, today, loc]);

  const worked = check.ok ? Math.max(0, Math.floor((check.end ?? data.now) / 60000) - Math.floor(check.start / 60000) - check.breakMin) : null;
  const nextDay = start && end ? endsNextDay(start.min, end.min) : false;

  const save = async () => {
    if (!check.ok) return;
    const t = Date.now();
    try {
      await data.saveShift({
        id: shift?.id ?? newId(t),
        jobId,
        start: check.start,
        end: check.end,
        breakMin: check.breakMin,
        note: cleanText(note, NOTE_MAX),
        sample: shift?.sample ?? false,
        createdAt: shift?.createdAt ?? t,
        updatedAt: t,
      });
    } catch {
      return say('The shift did not save. Try again.');
    }
    savedHaptic();
    onClose();
    say(shift ? 'Shift saved.' : 'Shift added.');
  };

  const remove = () => {
    if (!shift) return;
    Alert.alert('Delete this shift?', `${formatLongDay(dayKeyOf(shift.start), loc)}, ${formatTime(shift.start, loc)}${shift.end != null ? ` to ${formatTime(shift.end, loc)}` : ''}. This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await data.deleteShift(shift.id);
          } catch {
            return say('The shift was not deleted. Try again.');
          }
          onClose();
          say('Shift deleted.');
        },
      },
    ]);
  };

  // The one rule on dates: a shift starts today at the latest. The arrows and the calendar both keep it.
  const late = () => say('A shift can start today at the latest.');
  const step = (n: number) => {
    const next = addDays(d, n);
    if (next > today) return late();
    setD(next);
  };

  const colorOf = (c: string) => {
    const x = JOB_COLORS.find((j) => j.id === c) ?? JOB_COLORS[0];
    return theme.isDark ? x.dark : x.light;
  };

  return (
    <Sheet
      theme={theme}
      visible={visible}
      onClose={onClose}
      title={shift ? (isRunning ? 'Running shift' : 'Shift') : 'Add a shift'}
      footer={<Main theme={theme} label={shift ? 'Save shift' : 'Add shift'} onPress={save} disabled={!check.ok} why={check.ok ? undefined : check.why} />}
    >
      <View style={{ gap: space.l, paddingBottom: space.s }}>
        {data.jobs.length > 1 ? (
          <View>
            <Tag theme={theme}>Job</Tag>
            <Chips theme={theme} label="Job" value={jobId} onChange={setJobId} options={data.jobs.map((j) => ({ id: j.id, label: j.name, color: colorOf(j.color) }))} />
          </View>
        ) : null}

        <View>
          <Tag theme={theme}>Date</Tag>
          <DayStepper theme={theme} text={formatDayName(d, today, loc)} a11y={formatLongDay(d, loc)} onPrev={() => step(-1)} onNext={() => step(1)} onOpen={() => setCal((c) => !c)} open={cal} />
          {/* Build 2: a tap on the date opens a month calendar here in the sheet (no second sheet on top), so an old date is a couple of taps. */}
          {cal ? (
            <MonthGrid
              theme={theme}
              value={d}
              today={today}
              last={today}
              weekStart={data.prefs.weekStart}
              locale={loc}
              onPick={(x) => {
                setD(x);
                setCal(false);
              }}
              onLate={late}
            />
          ) : null}
        </View>

        <View style={styles.times}>
          <View style={{ flex: 1 }}>
            <Tag theme={theme}>Start</Tag>
            <TimeField theme={theme} label="Start time" text={startText} onText={setStartText} pm={start?.fixed && start.min >= 720 ? true : start?.fixed ? false : startPm} onPm={setStartPm} fixed={!!start?.fixed} h12={h12} placeholder={h12 ? '8:00' : '08:00'} />
          </View>
          <View style={{ flex: 1 }}>
            <Tag theme={theme}>{isRunning ? 'End (open)' : 'End'}</Tag>
            <TimeField theme={theme} label={isRunning ? 'End time, empty while clocked in' : 'End time'} text={endText} onText={setEndText} pm={end?.fixed && end.min >= 720 ? true : end?.fixed ? false : endPm} onPm={setEndPm} fixed={!!end?.fixed} h12={h12} placeholder={isRunning ? 'Now' : h12 ? '4:30' : '16:30'} />
          </View>
        </View>
        {nextDay ? <Fine theme={theme}>Ends the next day.</Fine> : null}
        {isRunning ? <Fine theme={theme}>{endText.trim() ? 'Saving ends the shift at this time.' : 'Still clocked in. Type an end time to clock out at that time.'}</Fine> : null}

        <View>
          <Tag theme={theme}>Unpaid break</Tag>
          <Chips
            theme={theme}
            label="Unpaid break"
            value={breakMin != null && BREAKS.includes(breakMin) ? breakMin : null}
            onChange={(m) => setBreakText(m === 0 ? '' : String(m))}
            options={BREAKS.map((m) => ({ id: m, label: breakLabel(m) }))}
          />
          <Input theme={theme} value={breakText} onChangeText={setBreakText} placeholder="Or type minutes, like 20" keyboardType="number-pad" maxLength={4} accessibilityLabel="Break in minutes" style={{ marginTop: space.s }} />
        </View>

        <View>
          <Tag theme={theme}>Note</Tag>
          <Input theme={theme} value={note} onChangeText={setNote} placeholder="Optional, printed on the timesheet" maxLength={NOTE_MAX} accessibilityLabel="Note" />
        </View>

        <Text style={[type.figure, { color: check.ok ? theme.ink : theme.inkSoft }]} accessibilityLiveRegion="polite">
          {check.ok && worked != null ? `${formatHours(worked, data.prefs.hoursStyle)} worked` : check.ok ? "" : check.why}
        </Text>

        {shift ? <Ghost theme={theme} label="Delete shift" glyph="trash" onPress={remove} /> : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  times: { flexDirection: 'row', gap: space.m },
});

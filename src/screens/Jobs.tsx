import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme, space, type } from '../theme';
import { useData } from '../data';
import { useApp } from '../state';
import type { Job, JobColor } from '../shifts';
import { checkJob, JOB_COLORS, NAME_MAX } from '../shifts';
import { formatMoney, moneyField, parseMoney } from '../pay';
import { countOf } from '../format';
import { canAddJob } from '../gates';
import Glyph from '../ui/Glyph';
import { Bar, Card, Fine, Ghost, Input, Line, Main, Press, Sheet, Swatch, Tag } from '../ui/Kit';
import { savedHaptic } from '../ui/motion';

/** Your jobs: a name, an hourly rate and a color each. One job is free; more are Pro. */
export default function Jobs({ onBack }: { onBack: () => void }) {
  const theme = useTheme();
  const data = useData();
  const { isPro, askPro } = useApp();
  const [editing, setEditing] = useState<Job | null>(null);
  const [open, setOpen] = useState(false);
  const loc = data.locale.tag;
  const colorOf = (c: JobColor) => {
    const x = JOB_COLORS.find((j) => j.id === c) ?? JOB_COLORS[0];
    return theme.isDark ? x.dark : x.light;
  };

  const add = async () => {
    if (!canAddJob(isPro, data.jobs.length) && !(await askPro('job'))) return;
    setEditing(null);
    setOpen(true);
  };

  return (
    <View style={{ flex: 1 }}>
      <Bar theme={theme} title="Jobs" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Card theme={theme}>
          {data.jobs.map((j, i) => (
            <Line
              key={j.id}
              theme={theme}
              first={i === 0}
              left={<Swatch color={colorOf(j.color)} size={16} />}
              label={j.name}
              sub={j.rateCents > 0 ? `${formatMoney(j.rateCents, data.locale.currency, loc)} an hour` : 'No hourly rate yet'}
              onPress={() => {
                setEditing(j);
                setOpen(true);
              }}
              hint="Change the name, rate or color"
            />
          ))}
        </Card>
        <Ghost theme={theme} label="Add a job" glyph={canAddJob(isPro, data.jobs.length) ? 'plus' : 'lock'} onPress={add} />
        <Fine theme={theme}>{isPro ? 'Each job keeps its own rate, color and totals. Clock in uses the job picked on the Clock tab.' : 'One job is free. Timesheet Pro adds more, each with its own rate and color.'}</Fine>
      </ScrollView>
      <JobEditor job={editing} visible={open} onClose={() => setOpen(false)} />
    </View>
  );
}

export function JobEditor({ job, visible, onClose }: { job: Job | null; visible: boolean; onClose: () => void }) {
  const theme = useTheme();
  const data = useData();
  const { say } = useApp();
  const [name, setName] = useState('');
  const [rate, setRate] = useState('');
  const [color, setColor] = useState<JobColor>('slate');

  useEffect(() => {
    if (!visible) return;
    setName(job?.name ?? '');
    setRate(job ? moneyField(job.rateCents) : '');
    setColor(job?.color ?? data.newJob('', 0).color);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, job?.id]);

  const rateCents = rate.trim() ? parseMoney(rate) : 0;
  const why = checkJob(name, data.jobs, job?.id ?? null) ?? (rateCents == null ? 'Type the rate as a number, like 18.50.' : null);

  const save = async () => {
    if (why || rateCents == null) return;
    const base = job ?? data.newJob(name, rateCents);
    let saved;
    try {
      saved = await data.saveJob({ ...base, name, rateCents, color });
    } catch {
      return say('The job did not save. Try again.');
    }
    if (!job) data.setPrefs({ jobId: saved.id });
    savedHaptic();
    onClose();
    say(job ? 'Job saved.' : 'Job added.');
  };

  const remove = async () => {
    if (!job) return;
    const n = data.shifts.filter((s) => s.jobId === job.id).length;
    Alert.alert(`Delete ${job.name}?`, n > 0 ? `Its ${n} ${n === 1 ? 'shift is' : 'shifts are'} deleted too. This cannot be undone.` : 'It has no shifts.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await data.deleteJob(job.id);
          } catch {
            return say('The job was not deleted. Try again.');
          }
          onClose();
          say('Job deleted.');
        },
      },
    ]);
  };

  const onlyJob = data.jobs.length <= 1;
  const running = job != null && data.running?.jobId === job.id;

  return (
    <Sheet theme={theme} visible={visible} onClose={onClose} title={job ? 'Job' : 'Add a job'} footer={<Main theme={theme} label={job ? 'Save job' : 'Add job'} onPress={save} disabled={!!why} why={why ?? undefined} />}>
      <View style={{ gap: space.l, paddingBottom: space.s }}>
        <View>
          <Tag theme={theme}>Name</Tag>
          <Input theme={theme} value={name} onChangeText={setName} placeholder="Like Cafe or Mrs. Lee" maxLength={NAME_MAX} accessibilityLabel="Job name" autoCapitalize="words" />
        </View>
        <View>
          <Tag theme={theme}>Hourly rate</Tag>
          <Input theme={theme} value={rate} onChangeText={setRate} placeholder="Like 18.50" keyboardType="decimal-pad" maxLength={10} accessibilityLabel="Hourly rate" />
          <Fine theme={theme} style={{ marginTop: space.xs }}>
            Used only to estimate gross pay. Leave it empty to track hours only.
          </Fine>
        </View>
        <View>
          <Tag theme={theme}>Color</Tag>
          <View style={styles.colors} accessibilityRole="radiogroup" accessibilityLabel="Color">
            {JOB_COLORS.map((c) => {
              const on = c.id === color;
              return (
                <Press key={c.id} onPress={() => setColor(c.id)} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={c.label} style={[styles.color, { borderColor: on ? theme.ink : 'transparent' }]}>
                  <View style={[styles.colorFill, { backgroundColor: theme.isDark ? c.dark : c.light }]}>{on ? <Glyph name="check" size={18} color="#FFFFFF" weight={2.6} /> : null}</View>
                </Press>
              );
            })}
          </View>
        </View>
        {job ? (
          <Ghost
            theme={theme}
            label="Delete job"
            glyph="trash"
            onPress={remove}
            disabled={onlyJob || running}
            why={onlyJob ? 'Timesheet keeps one job. Rename this one instead.' : 'Clock out of this job first.'}
          />
        ) : null}
        {job ? <Text style={[type.small, { color: theme.inkFaint }]}>{countOf(data.shifts.filter((s) => s.jobId === job.id).length, 'shift')}</Text> : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: space.l, gap: space.l, paddingBottom: space.xxl },
  colors: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  color: { width: 52, height: 52, borderRadius: 26, borderWidth: 2.5, padding: 3 },
  colorFill: { flex: 1, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
});

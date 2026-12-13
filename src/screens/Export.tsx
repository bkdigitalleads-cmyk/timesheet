import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useTheme, space, type } from '../theme';
import { useData } from '../data';
import { useApp } from '../state';
import { dayKeyOf, dayNumber, weekdayOf } from '../time';
import { formatRange } from '../format';
import type { Period, PeriodRule } from '../periods';
import { periodContaining, stepPeriod } from '../periods';
import { canCsv, canOpenPeriod, canPdf, FREE_PDFS } from '../gates';
import { buildSheet } from '../sheet';
import { sheetCsv, sheetFileName } from '../csv';
import { paperForRegion } from '../pdf/layout';
import { pageKit, sheetPages, sheetPdf, type PageKit } from '../pageAssets';
import { printPdf, shareFileAt, writeCsvFile, writePdfFile } from '../exporting';
import { maybeRequestReview } from '../reviews';
import { JOB_COLORS, NAME_MAX } from '../shifts';
import PageView from '../ui/PageView';
import { Chips } from '../ui/Fields';
import { Bar, Fine, Ghost, Input, Main, Round, Tag, useWork } from '../ui/Kit';
import { savedHaptic } from '../ui/motion';

/**
 * A timesheet for one job and one period, as a PDF (share or print) or a
 * CSV for a spreadsheet. The person's own name and the job are at the
 * top, and nothing else of ours is on it. The first PDF is free; more
 * PDFs and every CSV are Pro.
 */
export default function Export({ onBack, period: given, jobId: givenJob }: { onBack: () => void; period: Period | null; jobId: string | null }) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const data = useData();
  const { isPro, askPro, say } = useApp();
  const loc = data.locale.tag;
  const today = dayKeyOf(data.now);
  const [kit, setKit] = useState<PageKit | null>(null);
  const [failed, setFailed] = useState(false);
  const [jobId, setJobId] = useState(givenJob ?? data.job?.id ?? data.jobs[0]?.id ?? '');
  // Steps like the view it came from: a week from the week view, else the pay period.
  const stepRule: PeriodRule = useMemo(
    () => (given && dayNumber(given.to) - dayNumber(given.from) === 7 ? { kind: 'weekly', weekStart: weekdayOf(given.from) } : data.rule),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const [base] = useState<Period>(() => given ?? periodContaining(data.rule, today));
  const [offset, setOffset] = useState(0);
  const period = stepPeriod(stepRule, base, offset);
  const [pdfState, runPdf] = useWork();
  const [printState, runPrint] = useWork();
  const [csvState, runCsv] = useWork();

  useEffect(() => {
    pageKit().then(setKit, () => setFailed(true));
  }, []);

  const job = data.jobs.find((j) => j.id === jobId) ?? data.jobs[0] ?? null;
  const sheet = useMemo(
    () => (job ? buildSheet({ name: data.prefs.name, job, period, shifts: data.shifts, splits: data.splits, overtime: data.overtime, currency: data.locale.currency, locale: loc }) : null),
    // Laid out again when the inputs change, not every second.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [job, period.from, period.to, data.shifts, data.prefs.name, data.overtime, loc]
  );
  const pages = useMemo(() => (kit && sheet ? sheetPages(kit, sheet, paperForRegion(data.locale.region)) : null), [kit, sheet, data.locale.region]);
  const empty = !sheet || sheet.rows.length === 0;
  const emptyWhy = 'No finished shifts for this job in this period.';

  const back = async () => {
    if (!canOpenPeriod(isPro, offset - 1) && !(await askPro('past'))) return;
    setOffset((o) => o - 1);
  };
  const forward = () => {
    if (period.to > today) return say('This is the current period.');
    setOffset((o) => o + 1);
  };

  const after = () => {
    savedHaptic();
    maybeRequestReview('firstExport', data.running != null);
  };

  const makePdf = async (how: 'share' | 'print') => {
    if (!canPdf(isPro, data.pdfsMade) && !(await askPro('pdf'))) return false;
    if (!kit || !pages || !sheet) return false;
    try {
      const bytes = await sheetPdf(kit, pages, [sheet.name, sheet.jobName, formatRange(period.from, period.to, loc, true)].filter(Boolean).join(', '));
      const uri = writePdfFile(sheetFileName(sheet, 'pdf'), bytes);
      if (how === 'print') await printPdf(uri);
      else await shareFileAt(uri, 'pdf', 'Timesheet');
      await data.notePdf();
      say('Saved as PDF.');
      after();
      return true;
    } catch {
      Alert.alert('The PDF did not go out', 'Try once more. If it keeps happening, close the app and open it again.');
      return false;
    }
  };

  const makeCsv = async () => {
    if (!canCsv(isPro) && !(await askPro('csv'))) return false;
    if (!sheet) return false;
    try {
      const uri = writeCsvFile(sheetFileName(sheet, 'csv'), sheetCsv(sheet));
      await shareFileAt(uri, 'csv', 'Timesheet');
      say('Saved as CSV.');
      after();
      return true;
    } catch {
      Alert.alert('The spreadsheet did not go out', 'Try once more. If it keeps happening, close the app and open it again.');
      return false;
    }
  };

  const colorOf = (c: string) => {
    const x = JOB_COLORS.find((j) => j.id === c) ?? JOB_COLORS[0];
    return theme.isDark ? x.dark : x.light;
  };
  const w = Math.min(width - space.l * 2, 420);
  const freeLeft = Math.max(0, FREE_PDFS - data.pdfsMade);

  return (
    <View style={{ flex: 1 }}>
      <Bar theme={theme} title="Export timesheet" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {data.jobs.length > 1 ? (
          <View>
            <Tag theme={theme}>Job</Tag>
            <Chips theme={theme} label="Job" value={job?.id ?? null} onChange={setJobId} options={data.jobs.map((j) => ({ id: j.id, label: j.name, color: colorOf(j.color) }))} />
          </View>
        ) : null}

        <View style={styles.nav}>
          <Round theme={theme} glyph="left" label="The period before" onPress={back} size={48} filled />
          <Text style={[type.strong, { color: theme.ink, flex: 1, textAlign: 'center' }]} accessibilityLiveRegion="polite">
            {formatRange(period.from, period.to, loc, true)}
          </Text>
          <Round theme={theme} glyph="right" label="The period after" onPress={forward} size={48} filled />
        </View>

        <View>
          <Tag theme={theme}>Your name on the timesheet</Tag>
          <Input theme={theme} value={data.prefs.name} onChangeText={(t) => data.setPrefs({ name: t.slice(0, NAME_MAX) })} placeholder="Leave empty for a line to sign" maxLength={NAME_MAX} autoCapitalize="words" textContentType="name" accessibilityLabel="Your name on the timesheet" />
        </View>

        <View style={[styles.paper, { borderColor: theme.edge }]}>
          {pages ? (
            <PageView page={pages[0]} width={w} label={`The timesheet for ${job?.name ?? 'the job'}, ${formatRange(period.from, period.to, loc, true)}`} />
          ) : failed ? (
            <Fine theme={theme} style={{ padding: space.l }}>
              The timesheet could not be drawn. Close the app and open it again.
            </Fine>
          ) : (
            <View style={{ width: w, height: w * 1.29, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.paper }}>
              <ActivityIndicator color="#4E4840" />
            </View>
          )}
        </View>
        <Fine theme={theme}>
          {`${paperForRegion(data.locale.region) === 'letter' ? 'US Letter' : 'A4'}, ${pages && pages.length > 1 ? `${pages.length} pages` : 'one page'}.${sheet && sheet.running > 0 ? ' The running shift is left off until you clock out.' : ''}`}
        </Fine>
      </ScrollView>
      <View style={[styles.foot, { borderTopColor: theme.rule, backgroundColor: theme.card }]}>
        {/* Build 2: said on the screen while it is empty, not only after a tap on a dimmed button. */}
        {empty ? (
          <Text style={[type.strong, { color: theme.ink, textAlign: 'center' }]} accessibilityLiveRegion="polite" testID="export-empty">
            {emptyWhy}
          </Text>
        ) : null}
        <Main theme={theme} label="Share PDF" glyph="share" doneLabel="Saved as PDF" state={pdfState} onPress={() => runPdf(() => makePdf('share'))} disabled={empty || !pages} why={empty ? emptyWhy : 'The page is still being drawn.'} />
        <View style={styles.row}>
          <Ghost theme={theme} grow label="Print" glyph="print" state={printState} doneLabel="Sent" onPress={() => runPrint(() => makePdf('print'))} disabled={empty || !pages} why={empty ? emptyWhy : 'The page is still being drawn.'} />
          <Ghost theme={theme} grow label="Share CSV" glyph={canCsv(isPro) ? 'sheet' : 'lock'} state={csvState} doneLabel="Saved" onPress={() => runCsv(makeCsv)} disabled={empty} why={emptyWhy} />
        </View>
        {!isPro ? <Fine theme={theme} style={{ textAlign: 'center' }}>{freeLeft > 0 ? 'Your first PDF is free. More PDFs and CSV are part of Pro.' : 'More PDFs and CSV are part of Pro.'}</Fine> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: space.l, gap: space.l, paddingBottom: space.xl },
  nav: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  paper: { borderWidth: 1, alignSelf: 'center', shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10, shadowOffset: { width: 0, height: 3 } },
  foot: { borderTopWidth: 1, padding: space.l, paddingBottom: space.m, gap: space.s },
  row: { flexDirection: 'row', gap: space.s },
});

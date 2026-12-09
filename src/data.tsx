/**
 * The app's data, held in memory over the SQLite file: jobs, every shift,
 * the running one, the settings, and a clock that ticks once a second
 * while a shift runs. A person's whole record is a few thousand rows at
 * most, so all of it is read at launch and after every change, and every
 * screen works from the same lists.
 *
 * A running shift is written the moment someone clocks in, so closing the
 * app, a restart of the phone or a crash never loses it: the next launch
 * reads it back and the clock keeps counting from the stored start.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState as RNAppState } from 'react-native';
import { getDb } from './db/native';
import * as repo from './db/repo';
import type { Job, Shift } from './shifts';
import { clockIn as startShift, clockOut as endShift, cleanBreak, newId, nextColor } from './shifts';
import type { Prefs } from './prefs';
import { parsePrefs, PREFS_KEY } from './prefs';
import { phoneLocale, PhoneLocale } from './locale';
import { dayKeyOf } from './time';
import type { PeriodRule } from './periods';
import { weekContaining } from './periods';
import type { OvertimeRules, Split } from './pay';
import { overtimeInUse, periodInUse } from './gates';
import { allSplits } from './summary';
import { sampleWeek, SAMPLE_RATE_CENTS } from './sample';

const INSTALL_KEY = 'installDay';
const PDFS_KEY = 'pdfsMade';

export interface Data {
  loaded: boolean;
  failed: string | null;
  locale: PhoneLocale;
  prefs: Prefs;
  setPrefs: (patch: Partial<Prefs>) => void;
  jobs: Job[];
  /** The job Clock in uses: the picked one, or the first. */
  job: Job | null;
  shifts: Shift[];
  running: Shift | null;
  /** Now, ticking each second while a shift runs and each half minute otherwise. */
  now: number;
  installDay: string | null;
  /** Finished shifts the person saved (the sample week not counted). */
  savedShifts: number;
  pdfsMade: number;
  notePdf: () => Promise<void>;
  /** Test builds: the first PDF is free again. */
  resetPdfs: () => Promise<void>;
  /** The overtime rules and the pay period in force on this plan. */
  overtime: OvertimeRules | null;
  rule: PeriodRule;
  /** Regular and overtime minutes for every shift. */
  splits: Map<string, Split>;
  clockIn: () => Promise<{ ok: true; shift: Shift } | { ok: false; why: string }>;
  clockOut: () => Promise<Shift | null>;
  setBreak: (min: number) => Promise<void>;
  saveShift: (s: Shift) => Promise<void>;
  deleteShift: (id: string) => Promise<void>;
  saveJob: (j: Job) => Promise<Job>;
  deleteJob: (id: string) => Promise<void>;
  newJob: (name: string, rateCents: number) => Job;
  hasSample: boolean;
  addSample: () => Promise<void>;
  removeSample: () => Promise<void>;
  clearShifts: () => Promise<void>;
  refresh: () => Promise<void>;
}

const Ctx = createContext<Data | null>(null);

export function DataProvider({ isPro, children }: { isPro: boolean; children: React.ReactNode }) {
  const locale = useMemo(phoneLocale, []);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [prefs, setPrefsState] = useState<Prefs>(() => parsePrefs(null, locale.region));
  const [jobs, setJobs] = useState<Job[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [installDay, setInstallDay] = useState<string | null>(null);
  const [pdfsMade, setPdfsMade] = useState(0);
  const [now, setNow] = useState(Date.now());
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  const reload = useCallback(async () => {
    const db = await getDb();
    let js = await repo.listJobs(db);
    // Everyone has one job from the start, so Clock in works on the first tap.
    if (js.length === 0) {
      const t = Date.now();
      await repo.saveJob(db, { id: newId(t), name: 'My job', rateCents: 0, color: 'slate', position: 0, createdAt: t });
      js = await repo.listJobs(db);
    }
    setJobs(js);
    setShifts(await repo.allShifts(db));
    setNow(Date.now());
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const db = await getDb();
        setPrefsState(parsePrefs(await repo.kvGet(db, PREFS_KEY), locale.region));
        let install = await repo.kvGet(db, INSTALL_KEY);
        if (!install) {
          install = dayKeyOf(Date.now());
          await repo.kvSet(db, INSTALL_KEY, install);
        }
        setInstallDay(install);
        setPdfsMade(Number(await repo.kvGet(db, PDFS_KEY)) || 0);
        await reload();
      } catch (e: any) {
        setFailed(String(e?.message ?? e));
      }
      setLoaded(true);
    })();
  }, [locale.region, reload]);

  const running = useMemo(() => shifts.find((s) => s.end == null) ?? null, [shifts]);

  // The clock: each second while a shift runs, each half minute otherwise (for "today").
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), running ? 1000 : 30_000);
    return () => clearInterval(t);
  }, [running]);

  // Back from the background: the clock jumps to now and the lists are read again.
  useEffect(() => {
    const sub = RNAppState.addEventListener('change', (s) => {
      if (s === 'active') reload().catch(() => {});
    });
    return () => sub.remove();
  }, [reload]);

  const setPrefs = useCallback((patch: Partial<Prefs>) => {
    const next = { ...prefsRef.current, ...patch };
    prefsRef.current = next;
    setPrefsState(next);
    getDb()
      .then((db) => repo.kvSet(db, PREFS_KEY, JSON.stringify(next)))
      .catch(() => {});
  }, []);

  const job = jobs.find((j) => j.id === prefs.jobId) ?? jobs[0] ?? null;

  const clockIn = useCallback(async () => {
    const t = Date.now();
    if (!job) return { ok: false as const, why: 'Add a job first.' };
    const r = startShift(running, job.id, t, newId(t));
    if (!r.ok) return r;
    const db = await getDb();
    await repo.saveShift(db, r.shift);
    await reload();
    return r;
  }, [job, running, reload]);

  const clockOut = useCallback(async () => {
    if (!running) return null;
    const r = endShift(running, Date.now());
    const db = await getDb();
    if (r.keep) await repo.saveShift(db, r.shift);
    else await repo.deleteShift(db, running.id);
    await reload();
    return r.keep ? r.shift : null;
  }, [running, reload]);

  const setBreak = useCallback(
    async (min: number) => {
      if (!running) return;
      const db = await getDb();
      await repo.saveShift(db, { ...running, breakMin: cleanBreak(min), updatedAt: Date.now() });
      await reload();
    },
    [running, reload]
  );

  const saveShift = useCallback(
    async (s: Shift) => {
      await repo.saveShift(await getDb(), { ...s, updatedAt: Date.now() });
      await reload();
    },
    [reload]
  );

  const deleteShift = useCallback(
    async (id: string) => {
      await repo.deleteShift(await getDb(), id);
      await reload();
    },
    [reload]
  );

  const newJob = useCallback(
    (name: string, rateCents: number): Job => {
      const t = Date.now();
      return { id: newId(t), name, rateCents, color: nextColor(jobs), position: jobs.length, createdAt: t };
    },
    [jobs]
  );

  const saveJob = useCallback(
    async (j: Job) => {
      const saved = await repo.saveJob(await getDb(), j);
      await reload();
      return saved;
    },
    [reload]
  );

  const deleteJob = useCallback(
    async (id: string) => {
      await repo.deleteJob(await getDb(), id);
      if (prefsRef.current.jobId === id) setPrefs({ jobId: null });
      await reload();
    },
    [reload, setPrefs]
  );

  const hasSample = shifts.some((s) => s.sample);

  const addSample = useCallback(async () => {
    const db = await getDb();
    const t = Date.now();
    const j = job ?? (await repo.listJobs(db))[0];
    if (!j) return;
    if (j.rateCents <= 0) await repo.saveJob(db, { ...j, rateCents: SAMPLE_RATE_CENTS });
    const week = weekContaining(prefsRef.current.weekStart, dayKeyOf(t));
    const others = shifts.filter((s) => !s.sample);
    for (const s of sampleWeek(week, j.id, t)) {
      // Never on top of a real shift.
      if (others.some((o) => o.start < (s.end ?? t) && (o.end ?? t) > s.start)) continue;
      if (s.start > t) continue;
      await repo.saveShift(db, s);
    }
    await reload();
  }, [job, shifts, reload]);

  const removeSample = useCallback(async () => {
    await repo.deleteSample(await getDb());
    await reload();
  }, [reload]);

  const clearShifts = useCallback(async () => {
    await repo.clearShifts(await getDb());
    await reload();
  }, [reload]);

  const notePdf = useCallback(async () => {
    const n = pdfsMade + 1;
    setPdfsMade(n);
    await repo.kvSet(await getDb(), PDFS_KEY, String(n)).catch(() => {});
  }, [pdfsMade]);

  const resetPdfs = useCallback(async () => {
    setPdfsMade(0);
    await repo.kvSet(await getDb(), PDFS_KEY, '0').catch(() => {});
  }, []);

  const overtime = overtimeInUse(isPro, prefs.overtimeOn, prefs.overtime);
  const rule = periodInUse(isPro, prefs.period, prefs.weekStart);
  const splits = useMemo(() => allSplits(shifts, rule, prefs.weekStart, overtime, now), [shifts, rule, prefs.weekStart, overtime, now]);
  const savedShifts = shifts.filter((s) => s.end != null && !s.sample).length;

  const value: Data = {
    loaded,
    failed,
    locale,
    prefs,
    setPrefs,
    jobs,
    job,
    shifts,
    running,
    now,
    installDay,
    savedShifts,
    pdfsMade,
    notePdf,
    resetPdfs,
    overtime,
    rule,
    splits,
    clockIn,
    clockOut,
    setBreak,
    saveShift,
    deleteShift,
    saveJob,
    deleteJob,
    newJob,
    hasSample,
    addSample,
    removeSample,
    clearShifts,
    refresh: reload,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData(): Data {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}

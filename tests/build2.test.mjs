// Build 2 checks: the upgrade screen as a cover in the app with a gate that
// can never leave a tap waiting, the banner in its own space, time typed
// without a colon, the month calendar, plain zeros and trial wording.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url).pathname;
const read = (f) => readFileSync(`${ROOT}${f}`, 'utf8');

test('a locked tap always shows the upgrade screen, even after one that never appeared; it always closes; Pro answers at once', async () => {
  const P = await import('../src/proGate.ts');
  let pro = false;
  const shown = [];
  const gate = P.createProGate({ isPro: () => pro, show: (r) => shown.push(r) });
  // The Inventory build 1 failure: the first ask's screen never appeared, so nobody closed it.
  const stuck = gate.ask('job');
  assert.equal(gate.open, 'job');
  // The next locked tap still shows the screen, with its own reason, and the stuck tap gets its answer.
  const second = gate.ask('overtime');
  assert.equal(gate.open, 'overtime');
  assert.deepEqual(shown, ['job', 'overtime']);
  assert.equal(await stuck, false);
  // Every reason shows, in turn.
  for (const r of ['period', 'past', 'pdf', 'csv', 'lock', 'pro']) {
    gate.ask(r);
    assert.equal(gate.open, r);
  }
  assert.equal(await second, false);
  // Closing answers the tap that opened it, after a purchase has had its tick to set Pro.
  const last = gate.ask('lock');
  pro = true;
  gate.closed();
  assert.equal(gate.open, null);
  assert.equal(shown.at(-1), null);
  assert.equal(await last, true);
  // Closing twice is harmless.
  gate.closed();
  // With Pro, no screen.
  const n = shown.length;
  assert.equal(await gate.ask('csv'), true);
  assert.equal(shown.length, n);
  // A store that never answers ends in the fallback; one that throws too.
  assert.equal(await P.withTimeout(new Promise(() => {}), 20, null), null);
  assert.equal(await P.withTimeout(Promise.reject(new Error('x')), 1000, 'none'), 'none');
  assert.equal(await P.withTimeout(Promise.resolve('plans'), 1000, null), 'plans');
});

test('the upgrade screen is a cover drawn in the app (no iOS modal to refuse it), mounted last, under the Face ID cover, and never waits on the store past 10 seconds', () => {
  const pw = read('src/screens/Paywall.tsx');
  assert.doesNotMatch(pw, /<Modal\b/);
  assert.doesNotMatch(pw, /\bModal\b[^\n]*from 'react-native'/);
  assert.match(pw, /StyleSheet\.absoluteFill, styles\.cover/);
  assert.match(pw, /accessibilityViewIsModal=\{visible\}/);
  assert.match(read('src/proGate.ts'), /STORE_WAIT_MS = 10000;/);
  assert.match(read('src/screens/Intro.tsx'), /withTimeout\(loadTrialOffer\(\), STORE_WAIT_MS, null\)/);
  assert.match(pw, /withTimeout\(getOffering\(\), STORE_WAIT_MS, null\)/);
  assert.match(pw, /label="Try again"/);
  const st = read('src/state.tsx');
  assert.match(st, /createProGate<PaywallReason>/);
  assert.match(st, /askPro = useCallback\(\(reason: PaywallReason\) => gate\.ask\(reason\)/);
  const app = read('App.tsx');
  // Both branches: the cover is the last child of the outer view, after the padded one.
  assert.match(app, /<\/View>\s*<PaywallModal privacyUrl=\{PRIVACY_URL\} onboarding \/>\s*<\/View>\s*\);/);
  assert.match(app, /<\/View>\s*\{\/\*[^*]*\*\/\}\s*<PaywallModal privacyUrl=\{PRIVACY_URL\} \/>\s*<\/View>\s*<\/NavContext\.Provider>/);
  assert.equal((app.match(/<PaywallModal /g) ?? []).length, 2);
  // The Face ID cover is drawn after the app, so it stays above the upgrade screen.
  assert.match(app, /<LockGate>\{children\}<\/LockGate>/);
  const lock = read('src/LockGate.tsx');
  assert.match(lock, /<\/ModalCover\.Provider>\s*<LockOverlay \/>/);
  // Every gate site, with its own reason.
  const sites = [
    ['src/screens/Clock.tsx', "askPro('job')"],
    ['src/screens/Jobs.tsx', "askPro('job')"],
    ['src/screens/Overtime.tsx', "askPro('overtime')"],
    ['src/screens/PayPeriod.tsx', "askPro('period')"],
    ['src/screens/Hours.tsx', "askPro('period')"],
    ['src/screens/Hours.tsx', "askPro('past')"],
    ['src/screens/Export.tsx', "askPro('past')"],
    ['src/screens/Export.tsx', "askPro('pdf')"],
    ['src/screens/Export.tsx', "askPro('csv')"],
    ['src/screens/Settings.tsx', "askPro('lock')"],
    ['src/screens/Settings.tsx', "onPress={() => askPro('pro')}"],
    ['App.tsx', "askPro('pro')"],
  ];
  for (const [f, s] of sites) assert.ok(read(f).includes(s), `${f}: ${s}`);
  // A locked tap inside a sheet (an iOS modal, above the app) closes the sheet before it asks.
  assert.match(read('src/screens/Clock.tsx'), /setPicking\(false\);\s*if \(!canAddJob\(isPro, data\.jobs\.length\) && !\(await askPro\('job'\)\)\) return;/);
  // askPro is called from no sheet anywhere else.
  for (const f of ['src/screens/ShiftEditor.tsx']) assert.doesNotMatch(read(f), /askPro/);
});

test('every reason has its own headline', async () => {
  // Paywall.tsx imports React Native, so read the table as text.
  const pw = read('src/screens/Paywall.tsx');
  const titles = [...pw.matchAll(/^\s+(\w+): \{ title: '([^']+)'/gm)].map((m) => [m[1], m[2]]);
  assert.deepEqual(titles.map((t) => t[0]).sort(), ['csv', 'job', 'lock', 'overtime', 'past', 'pdf', 'period', 'pro']);
  assert.equal(new Set(titles.map((t) => t[1])).size, titles.length);
});

test('the banner takes its own space: never over the header or a button, a tap dismisses it, shown in sheets and on the upgrade screen too', () => {
  const kit = read('src/ui/Kit.tsx');
  assert.doesNotMatch(kit, /export function Toast/);
  assert.doesNotMatch(kit, /position: 'absolute'[^\n]*\n?[^\n]*banner/);
  assert.match(kit, /export function Banner/);
  assert.match(kit, /onPress=\{dismiss\}/);
  // Inside every Sheet, before its footer.
  assert.match(kit, /<Banner theme=\{theme\} \/>[\s\S]*\{footer \?/);
  const app = read('App.tsx');
  assert.doesNotMatch(app, /Toast/);
  // Between the screen and the tab bar, in the layout.
  assert.match(app, /<View style=\{\{ flex: 1 \}\}>\{body\}<\/View>\s*\{\/\*[^*]*\*\/\}\s*<Banner /);
  assert.match(read('src/screens/Paywall.tsx'), /<Banner theme=\{theme\} \/>/);
  assert.match(read('src/state.tsx'), /hush/);
});

test('a plain zero in every face the app, the PDF and the website use; the slashed source stays out of the app', async () => {
  const fontkit = (await import('@pdf-lib/fontkit')).default;
  const closes = (file) => {
    const f = fontkit.create(readFileSync(`${ROOT}${file}`));
    const path = f.glyphForCodePoint(0x30).path;
    return path.commands.filter((c) => c.command === 'closePath').length;
  };
  // The released DM Mono: an oval and two half counters (the slash).
  assert.equal(closes('store/fonts/DMMono-Regular.ttf'), 3);
  assert.equal(closes('store/fonts/DMMono-Medium.ttf'), 3);
  // Build 2: an oval and one whole counter.
  for (const f of ['assets/fonts/DMMonoPlainZero-Regular.ttf', 'assets/fonts/DMMonoPlainZero-Medium.ttf', 'docs/fonts/DMMonoPlainZero-Medium.ttf']) assert.equal(closes(f), 2, f);
  // Same width as every other figure, so columns still line up.
  const f = fontkit.create(readFileSync(`${ROOT}assets/fonts/DMMonoPlainZero-Regular.ttf`));
  assert.equal(f.glyphForCodePoint(0x30).advanceWidth, f.glyphForCodePoint(0x38).advanceWidth);
  assert.equal(f.familyName, 'DM Mono Plain Zero');
  // The app, the PDF and the site load only the plain zero faces.
  for (const file of ['src/theme.ts', 'src/pageAssets.ts', 'src/pdf/fonts.ts', 'docs/style.css']) {
    assert.match(read(file), /DMMonoPlainZero-/, file);
    assert.doesNotMatch(read(file), /DMMono-(Regular|Medium)/, file);
  }
});

test('a one week trial reads 7 days on every screen that shows it', async () => {
  const O = await import('../src/offer.ts');
  const week = { price: 0, periodNumberOfUnits: 1, periodUnit: 'WEEK' };
  const label = O.trialLabelFrom(week, true);
  assert.equal(label, '7 days free');
  // The upgrade screen's lines and the legal line, as Paywall.tsx builds them.
  assert.equal(`Start with ${label}.`, 'Start with 7 days free.');
  assert.equal(`${label}, then $29.99/year`, '7 days free, then $29.99/year');
  assert.equal(`Continue with ${label}`, 'Continue with 7 days free');
  assert.match(O.selectedDisclosure('ANNUAL', '$29.99', label), /starts with 7 days free/);
  // The trial screen: Try Pro free for 7 days. After 7 days.
  assert.equal(O.trialLength(week), '7 days');
  const intro = read('src/screens/Intro.tsx');
  assert.match(intro, /title=\{`Try Pro free for \$\{offer\.length\}\.`\}/);
  assert.match(intro, /label=\{`After \$\{offer\.length\}`\}/);
  assert.match(intro, /length: trialLength\(pkg\.product\.introPrice\)/);
  for (const f of ['src/screens/Paywall.tsx', 'src/screens/Intro.tsx', 'src/reminder.ts', 'src/trial.ts']) assert.doesNotMatch(read(f), /\b1 week\b|one week/i, f);
});

test('times type without a colon: the colon shows as digits go in, 8, 815, 8:15, 1230 and 12:30 all work, and deleting works', async () => {
  const T = await import('../src/time.ts');
  const typeAll = (keys) => {
    let v = '';
    const seen = [];
    for (const k of keys) {
      v = T.typeTime(v, v + k);
      seen.push(v);
    }
    return seen;
  };
  const back = (v) => {
    const seen = [];
    while (v) {
      v = T.typeTime(v, v.slice(0, -1));
      seen.push(v);
    }
    return seen;
  };
  assert.deepEqual(typeAll('815'), ['8', '8:1', '8:15']);
  assert.deepEqual(typeAll('8:15'), ['8', '8:', '8:1', '8:15']);
  assert.deepEqual(typeAll('1230'), ['1', '12', '1:23', '12:30']);
  assert.deepEqual(typeAll('12:30'), ['1', '12', '12:', '12:3', '12:30']);
  assert.deepEqual(typeAll('1645'), ['1', '16', '16:4', '16:45']);
  assert.deepEqual(typeAll('0830'), ['0', '08', '08:3', '08:30']);
  assert.deepEqual(typeAll('630p'), ['6', '6:3', '6:30', '6:30p']);
  assert.deepEqual(typeAll('8'), ['8']);
  // What the field shows is what parseClock reads, on a 12 hour phone (AM) and a 24 hour one.
  const minOf = (keys, pm) => T.parseClock(typeAll(keys).at(-1), pm)?.min;
  assert.equal(minOf('8', false), 8 * 60);
  assert.equal(minOf('815', false), 8 * 60 + 15);
  assert.equal(minOf('8:15', false), 8 * 60 + 15);
  assert.equal(minOf('1230', true), 12 * 60 + 30);
  assert.equal(minOf('12:30', true), 12 * 60 + 30);
  assert.equal(minOf('1645', null), 16 * 60 + 45);
  assert.equal(minOf('430', true), 16 * 60 + 30);
  // Backspace one character at a time, colon and all, down to empty.
  assert.deepEqual(back('8:15'), ['8:1', '8:', '8', '']);
  assert.deepEqual(back('12:30'), ['12:3', '12:', '12', '1', '']);
  // Backspace over a colon in the middle takes the digit before it (never stuck).
  assert.equal(T.typeTime('8:15', '815'), '15');
  assert.equal(T.typeTime('12:30', '1230'), '1:30');
  // More than four digits stop at four.
  assert.equal(T.typeTime('12:30', '12:305'), '12:30');
  // In every time field: the kit's TimeField shapes what is typed.
  assert.match(read('src/ui/Fields.tsx'), /onChangeText=\{\(t\) => onText\(typeTime\(text, t\)\)\}/);
  assert.equal((read('src/screens/ShiftEditor.tsx').match(/<TimeField /g) ?? []).length, 2);
  assert.equal((read('src/screens/Calculator.tsx').match(/<TimeField /g) ?? []).length, 2);
  for (const f of ['src/screens/ShiftEditor.tsx', 'src/screens/Calculator.tsx', 'src/screens/Clock.tsx', 'src/screens/Export.tsx']) assert.doesNotMatch(read(f), /<TextInput[^>]*(Start|End|in`|out`)/, f);
});

test('the shift editor date opens a month calendar drawn in the app; the arrows stay; today is the last date allowed', async () => {
  const T = await import('../src/time.ts');
  // December 2026 from Sunday: the 1st is a Tuesday, five weeks.
  const dec = T.monthGrid('2026-12-11', 0);
  assert.equal(dec.length, 5);
  assert.deepEqual(dec[0], [null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
  assert.deepEqual(dec.at(-1), ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null]);
  // From Monday.
  assert.deepEqual(T.monthGrid('2026-12-11', 1)[0], [null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
  // February 2026 from Sunday: starts on a Sunday, exactly four weeks; a leap February has 29.
  assert.equal(T.monthGrid('2026-02-10', 0).length, 4);
  assert.equal(T.monthGrid('2028-02-10', 0).flat().filter(Boolean).length, 29);
  // Every month, every week start: each date once, in order, seven to a week.
  for (let m = 1; m <= 12; m++)
    for (let w = 0; w < 7; w++) {
      const g = T.monthGrid(`2027-${String(m).padStart(2, '0')}-15`, w);
      const days = g.flat().filter(Boolean);
      assert.ok(g.every((row) => row.length === 7));
      assert.equal(days.length, T.daysInMonth(2027, m));
      assert.equal(T.weekdayOf(days[0]), (w + g[0].indexOf(days[0])) % 7);
    }
  assert.equal(T.addMonths('2026-12-11', 1), '2027-01-01');
  assert.equal(T.addMonths('2026-01-31', -1), '2025-12-01');
  assert.equal(T.monthStart('2026-12-11'), '2026-12-01');
  const ed = read('src/screens/ShiftEditor.tsx');
  assert.match(ed, /onOpen=\{\(\) => setCal\(\(c\) => !c\)\}/);
  assert.match(ed, /<MonthGrid[\s\S]*last=\{today\}[\s\S]*onLate=\{late\}/);
  assert.match(ed, /onPrev=\{\(\) => step\(-1\)\} onNext=\{\(\) => step\(1\)\}/);
  // The same rule for the arrows and the calendar.
  assert.match(ed, /if \(next > today\) return late\(\);/);
  const pkg = JSON.parse(read('package.json'));
  assert.ok(!Object.keys(pkg.dependencies).some((d) => /date|calendar|picker/i.test(d)), 'no date picker module');
  const f = read('src/ui/Fields.tsx');
  assert.match(f, /if \(late\) return onLate\(\);/);
  assert.match(f, /atEnd \? onLate\(\)/);
});

test('build 2 screens: the week start in one row, the empty export said on screen, the calculator without example times, intro page 1 says in and out, prices in the text face', () => {
  const pp = read('src/screens/PayPeriod.tsx');
  assert.match(pp, /<Chips theme=\{theme\} fill label="Week starts on"/);
  const f = read('src/ui/Fields.tsx');
  assert.match(f, /chipsFill: \{ flexWrap: 'nowrap'/);
  assert.match(f, /chipFill: \{ flex: 1, minWidth: 0/);
  // Seven chips with 4 point gaps on a 393 point phone, 16 points of margin each side: each about 48 points, wider than "Wed" at 15 points.
  assert.ok((393 - 32 - 6 * 4) / 7 >= 44);
  const ex = read('src/screens/Export.tsx');
  assert.match(ex, /\{empty \? \(\s*<Text[^>]*>\s*\{emptyWhy\}/);
  assert.match(ex, /const emptyWhy = 'No finished shifts for this job in this period\.';/);
  const calc = read('src/screens/Calculator.tsx');
  assert.doesNotMatch(calc, /placeholder=\{i === 0/);
  assert.doesNotMatch(calc, /'8:00'|'4:30'|'08:00'|'16:30'/);
  assert.match(calc, /like 8 or 815 for 8:15/);
  const intro = read('src/screens/Intro.tsx');
  assert.match(intro, /title: 'Clock in and out with one tap\.'/);
  assert.match(intro, /label="Clock out"/);
  const pw = read('src/screens/Paywall.tsx');
  assert.doesNotMatch(pw, /monoMedium/);
  assert.match(pw, /planPrice: \{ fontSize: 17, fontWeight: '700', fontVariant: \['tabular-nums'\] \}/);
});

test('no tap ends in nothing: failed writes, Face ID, the day steppers at their ends and the trial screen all answer', () => {
  const clock = read('src/screens/Clock.tsx');
  assert.match(clock, /Clock in did not save\. Try again\./);
  assert.match(clock, /The break did not save\. Try again\./);
  assert.match(read('src/screens/ShiftEditor.tsx'), /The shift did not save\. Try again\./);
  assert.match(read('src/screens/ShiftEditor.tsx'), /The shift was not deleted\. Try again\./);
  assert.match(read('src/screens/Jobs.tsx'), /The job did not save\. Try again\./);
  assert.match(read('src/screens/Settings.tsx'), /Face ID did not finish, so the lock stays off\./);
  assert.match(read('src/LockGate.tsx'), /Face ID did not open Timesheet\. Try again\./);
  const pp = read('src/screens/PayPeriod.tsx');
  assert.doesNotMatch(pp, /Math\.(max|min)\((SEMI)?MONTHLY_DAYS/);
  assert.match(pp, /The latest start day is the/);
  const intro = read('src/screens/Intro.tsx');
  assert.match(intro, /finally \{\s*setWaiting\(false\);\s*onDone\(\);/);
});

test('the lock never shuts anyone out: a phone with no passcode and no Face ID opens without it, says so once, and keeps the setting', async () => {
  const G = await import('../src/gates.ts');
  // In force with Pro, the setting on, and a phone that can answer it (or did not say: then Face ID decides).
  assert.equal(G.lockApplies(true, true, true), true);
  assert.equal(G.lockApplies(true, true, null), true);
  // No passcode and no Face ID: open.
  assert.equal(G.lockApplies(true, true, false), false);
  // Unchanged: off, or no Pro, no lock.
  assert.equal(G.lockApplies(true, false, true), false);
  assert.equal(G.lockApplies(false, true, true), false);
  assert.equal(G.NO_PHONE_LOCK_NOTE, 'The lock is off because this iPhone has no passcode or Face ID.');
  const lock = read('src/LockGate.tsx');
  // The phone is asked before Face ID, on launch and on every return from the background.
  assert.match(lock, /getEnrolledLevelAsync\(\)\) !== LocalAuthentication\.SecurityLevel\.NONE/);
  assert.match(lock, /if \(!lockApplies\(isPro, data\.prefs\.lock, await phoneHasLock\(\)\)\) return openWithoutLock\(\);/);
  assert.equal((lock.match(/if \(on\) guard\(\);/g) ?? []).length, 2);
  assert.doesNotMatch(lock, /if \(on\) unlock\(\);/);
  // Face ID's own "no passcode" answer opens too, once the phone confirms it has none.
  assert.match(lock, /if \(\(await phoneHasLock\(\)\) === false\) openWithoutLock\(\);/);
  // Said once a launch, and the setting is never touched, so the lock returns with a passcode.
  assert.match(lock, /if \(!noted\.current\) \{\s*noted\.current = true;\s*say\(NO_PHONE_LOCK_NOTE\);/);
  assert.doesNotMatch(lock, /setPrefs/);
  assert.doesNotMatch(lock, /Turn one on in the Settings app to open Timesheet/);
});

// Checks for the engine, the config, the copy and review-safety rules, the
// upgrade screen triggers, the store text, the site and the design files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';

const O = await import('../src/offer.ts');

const ROOT = new URL('..', import.meta.url).pathname;
const read = (f) => readFileSync(`${ROOT}${f}`, 'utf8');

function walk(dir, ext) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((f) => {
    const p = `${dir}/${f}`;
    if (f === 'node_modules' || f === '.git') return [];
    return statSync(p).isDirectory() ? walk(p, ext) : ext.some((e) => p.endsWith(e)) ? [p] : [];
  });
}

/** The rule lines that quote the banned words, so they are not counted as using them. */
const RULES = /^(Everything here is pasted|- Guardrail|- Copy voice).*$/gm;

/** Every file with words a person can see: app source, store text and the website. */
function visibleSources() {
  return [...walk(`${ROOT}src`, ['.ts', '.tsx']), `${ROOT}App.tsx`, `${ROOT}index.ts`, `${ROOT}store/metadata.md`, ...walk(`${ROOT}docs`, ['.html'])];
}

/** The strings in a file: quoted text in code, all of Markdown and HTML. */
function stringsOf(f) {
  const s = readFileSync(f, 'utf8');
  if (f.endsWith('.md') || f.endsWith('.html')) return [s.replace(RULES, '')];
  return s.match(/'[^'\n]*'|"[^"\n]*"|`[^`]*`|>[^<>{}\n]+</g) ?? [];
}

// ---------- engine ----------

test('purchases.ts is the engine copy; the foreground Pro re-check never takes Pro away on an error; a placeholder key turns billing off', () => {
  const p = read('src/purchases.ts');
  assert.match(p, /export const ENTITLEMENT_ID = 'pro';/);
  assert.match(p, /!apiKey\.startsWith\('appl_'\)/);
  assert.match(p, /offerings\.current/);
  const st = read('src/state.tsx');
  assert.match(st, /checkPro\(\)\.then\(\(v\) => \{\s*if \(v !== null\) setStorePro\(v\);/);
  assert.match(st, /onProChange\(/);
});

test('the hidden test menu: seven taps on the version line, test builds only (development or sandbox Pro)', () => {
  const s = read('src/screens/Settings.tsx');
  assert.match(s, /testBuild && taps >= 7/);
  assert.match(read('src/state.tsx'), /const testBuild = __DEV__ \|\| sandbox;/);
  assert.match(read('src/testing.ts'), /isSandbox === true/);
});

test('the pressure, altitude, chart and background modules are gone, the Swift module too', () => {
  for (const f of ['modules', 'src/alerts.ts', 'src/readings.ts', 'src/chart.ts', 'src/background.ts', 'src/ui/Chart.tsx', 'plugins/withBackgroundReadings.js', 'src/screens/Altimeter.tsx', 'src/screens/History.tsx', 'src/screens/AlertSetting.tsx'])
    assert.ok(!existsSync(`${ROOT}${f}`), f);
  const pkg = JSON.parse(read('package.json'));
  for (const d of Object.keys(pkg.dependencies)) assert.doesNotMatch(d, /expo-sensors|expo-location|expo-background-task|expo-task-manager|baro/);
  for (const f of [...walk(`${ROOT}src`, ['.ts', '.tsx']), `${ROOT}App.tsx`]) {
    assert.doesNotMatch(readFileSync(f, 'utf8'), /from '\.\.?\/(alerts|readings|chart|background)'/, f);
    for (const t of stringsOf(f)) assert.doesNotMatch(t, /Barometer|\bhPa\b|pressure|altitude/i, `${f}: ${t}`);
  }
});

test('the upgrade screen opens on a second job, overtime, a past period, pay periods, a second PDF, any CSV, the lock, and from Settings', () => {
  assert.match(read('src/screens/Jobs.tsx'), /!canAddJob\(isPro, data\.jobs\.length\) && !\(await askPro\('job'\)\)/);
  assert.match(read('src/screens/Clock.tsx'), /!canAddJob\(isPro, data\.jobs\.length\) && !\(await askPro\('job'\)\)/);
  assert.match(read('src/screens/Overtime.tsx'), /v && !canOvertime\(isPro\) && !\(await askPro\('overtime'\)\)/);
  assert.match(read('src/screens/Hours.tsx'), /!canOpenPeriod\(isPro, offset - 1\) && !\(await askPro\('past'\)\)/);
  assert.match(read('src/screens/Export.tsx'), /!canOpenPeriod\(isPro, offset - 1\) && !\(await askPro\('past'\)\)/);
  assert.match(read('src/screens/Hours.tsx'), /m === 'period' && !canPayPeriods\(isPro\) && !\(await askPro\('period'\)\)/);
  assert.match(read('src/screens/PayPeriod.tsx'), /k !== 'weekly' && !canPayPeriods\(isPro\) && !\(await askPro\('period'\)\)/);
  assert.match(read('src/screens/Export.tsx'), /!canPdf\(isPro, data\.pdfsMade\) && !\(await askPro\('pdf'\)\)/);
  assert.match(read('src/screens/Export.tsx'), /!canCsv\(isPro\) && !\(await askPro\('csv'\)\)/);
  assert.match(read('src/screens/Settings.tsx'), /v && !canLock\(isPro\) && !\(await askPro\('lock'\)\)/);
  assert.match(read('src/screens/Settings.tsx'), /askPro\('pro'\)/);
  const pw = read('src/screens/Paywall.tsx');
  for (const r of ['job', 'overtime', 'past', 'period', 'pdf', 'csv', 'lock', 'pro']) assert.match(pw, new RegExp(`\\b${r}: \\{`), r);
  assert.match(pw, /Restore purchases/);
  assert.match(pw, /ONBOARDING_CLOSE_DELAY_MS = 3000/);
});

test('upgrade screen layout from the brief: Yearly, Weekly, Lifetime, Yearly preselected, plans and Continue in a pinned bar', () => {
  assert.deepEqual(O.planOrder(true), ['ANNUAL', 'WEEKLY', 'LIFETIME']);
  assert.deepEqual(O.planOrder(false), ['ANNUAL', 'WEEKLY', 'LIFETIME']);
  assert.equal(O.preselect(['LIFETIME', 'WEEKLY', 'ANNUAL'], true), 'ANNUAL');
  const pw = read('src/screens/Paywall.tsx');
  assert.match(pw, /Pinned bar/);
  // The onboarding screen preselects the plan whose trial was just offered; the in-app one stays on Yearly.
  assert.match(pw, /const pick = onboarding \? onboardingPreselect\(types, trialShown\(\)\) : preselect\(types, false\);/);
  const intro = read('src/screens/Intro.tsx');
  assert.match(intro, /setTrialShown\(null\);/);
  assert.match(intro, /setTrialShown\(o\?\.plan \?\? null\);/);
  assert.match(intro, /trialPlan\(\{ ANNUAL: await has\(pkgs\.ANNUAL\), WEEKLY: await has\(pkgs\.WEEKLY\) \}\)/);
  assert.match(pw, /maxFontSizeMultiplier=\{BAR_TEXT_SCALE\}/);
});

test('rating: once per launch, never mid-shift; triggers are five shifts on a later day and the first export', () => {
  assert.match(read('App.tsx'), /maybeRequestReview\('fiveShifts', data\.running != null\)/);
  assert.match(read('src/screens/Export.tsx'), /maybeRequestReview\('firstExport', data\.running != null\)/);
  assert.match(read('src/reviews.ts'), /if \(launchState !== 'idle' \|\| running\) return;/);
});

test('buttons: Main and Ghost dim when disabled but still say why when tapped; both show a spinner then a check', () => {
  const kit = read('src/ui/Kit.tsx');
  assert.match(kit, /function useWhy\(disabled: boolean, why: string \| undefined, onPress: \(\) => void\)/);
  assert.match(kit, /if \(why\) say\(why\);/);
  assert.match(kit, /ActivityIndicator/);
  const ex = read('src/screens/Export.tsx');
  assert.match(ex, /doneLabel="Saved as PDF"/);
  assert.match(read('src/screens/Paywall.tsx'), /useWork|state=\{/);
  // Every disabled Main or Ghost in the screens carries a why.
  for (const f of [...walk(`${ROOT}src/screens`, ['.tsx']), `${ROOT}App.tsx`]) {
    const s = readFileSync(f, 'utf8');
    for (const m of s.matchAll(/<(Main|Ghost)\b[^>]*\bdisabled=\{[^>]*>/g)) assert.match(m[0], /\bwhy=/, `${f}: ${m[0].slice(0, 90)}`);
  }
});

test('no count is written next to a fixed plural: every "${n} hours/shifts/jobs/days" goes through countOf or is always more than one', () => {
  const allowed = ['`${pages.length} pages`', '`${formatHours(510, \'decimal\')} hours`'];
  for (const f of [...walk(`${ROOT}src`, ['.ts', '.tsx']), `${ROOT}App.tsx`]) {
    const s = readFileSync(f, 'utf8');
    for (const m of s.matchAll(/`?\$\{[^{}]*(\{[^{}]*\}[^{}]*)*\}\s(hours|shifts|jobs|days|minutes|weeks|pages|PDFs)\b`?/g))
      assert.ok(allowed.some((a) => m[0].includes(a.slice(1, -1))), `${f}: ${m[0]}`);
  }
  assert.match(read('src/screens/Export.tsx'), /pages && pages\.length > 1 \? `\$\{pages\.length\} pages` : 'one page'/);
});

// ---------- config ----------

test('app.json: identity, iPhone only, push entitlement plugin last, Face ID the one usage string, placeholders marked', () => {
  const app = JSON.parse(read('app.json')).expo;
  assert.equal(app.name, 'Timesheet');
  assert.equal(app.slug, 'timesheet');
  assert.equal(app.ios.bundleIdentifier, 'com.bwk.timesheet');
  assert.equal(app.version, '1.0.0');
  assert.equal(app.ios.buildNumber, '2', 'build 2');
  assert.equal(app.ios.supportsTablet, false);
  assert.equal(app.owner, 'bkdeveloper123');
  assert.equal(app.ios.infoPlist.LSApplicationCategoryType, 'public.app-category.productivity');
  assert.equal(JSON.parse(read('package.json')).version, app.version);
  assert.equal(app.plugins[app.plugins.length - 1], './plugins/withoutPushEntitlement');
  assert.ok(!/Camera|Microphone|Contacts|Photo|Location|image-picker|expo-camera|background-task|UIBackgroundModes/i.test(JSON.stringify(app)));
  const plist = JSON.stringify(app.ios.infoPlist);
  assert.doesNotMatch(plist, /UsageDescription/);
  // From Cowork, Dec 10, 2026: the public RevenueCat iOS SDK key (purchases turn on because it starts with appl_)
  // and the Expo project bkdeveloper123/timesheet.
  assert.equal(app.extra.revenueCatApiKeyIos, 'appl_DisltOCzhmdRrUEWYosyrikqioR');
  assert.match(app.extra.revenueCatApiKeyIos, /^appl_/);
  assert.equal(app.extra.eas.projectId, '314033a5-5099-42ea-ad8d-705746116aa7');
  assert.equal(app.owner, 'bkdeveloper123');
  assert.equal(app.slug, 'timesheet');
  const eas = JSON.parse(read('eas.json'));
  assert.equal(eas.cli.appVersionSource, 'local');
  assert.equal(eas.build.production.autoIncrement, false);
  // From App Store Connect, Dec 9, 2026.
  assert.equal(eas.submit.production.ios.ascAppId, '6844835745');
  assert.match(read('docs/index.html'), /href="https:\/\/apps\.apple\.com\/app\/id6844835745"/);
  const deploy = read('.eas/workflows/deploy.yml');
  for (const p of ['app.json', 'src/**', 'assets/**']) assert.ok(deploy.includes(`'${p}'`), p);
  assert.doesNotMatch(deploy, /modules\/\*\*/);
});

test('placeholders: none left anywhere in the repo (app, plugins, docs, store, notes, tests, workflows)', () => {
  const mark = new RegExp(['TODO', 'COWORK'].join('_'));
  const files = [
    ...['app.json', 'eas.json', 'package.json', 'App.tsx', 'index.ts', 'CLAUDE.md', 'NOTES.md', 'README.md', 'AGENTS.md'].map((f) => `${ROOT}${f}`),
    ...walk(`${ROOT}src`, ['.ts', '.tsx']),
    ...walk(`${ROOT}plugins`, ['.js']),
    ...walk(`${ROOT}docs`, ['.html', '.md', '.xml', '.txt']),
    ...walk(`${ROOT}store`, ['.md', '.js', '.py']),
    ...walk(`${ROOT}tests`, ['.mjs']),
    ...walk(`${ROOT}.eas`, ['.yml']),
  ];
  for (const f of files) assert.doesNotMatch(readFileSync(f, 'utf8'), mark, f);
});

test('RevenueCat: the app reads entitlement pro, the current offering, and the three packages by their types', () => {
  const p = read('src/purchases.ts');
  assert.match(p, /export const ENTITLEMENT_ID = 'pro';/);
  assert.match(p, /info\.entitlements\.active\[ENTITLEMENT_ID\]/);
  assert.match(p, /return offerings\.current \?\? null;/);
  assert.match(p, /Constants\.expoConfig\?\.extra\?\.revenueCatApiKeyIos/);
  // $rc_annual, $rc_weekly and $rc_lifetime are RevenueCat's ANNUAL, WEEKLY and LIFETIME package types.
  assert.equal(O.planTypeOf('ANNUAL'), 'ANNUAL');
  assert.equal(O.planTypeOf('WEEKLY'), 'WEEKLY');
  assert.equal(O.planTypeOf('LIFETIME'), 'LIFETIME');
  assert.equal(O.planTypeOf('MONTHLY'), null);
  assert.equal(O.planTypeOf('CUSTOM'), null);
  // No product id is written into the app; RevenueCat maps ts_pro_* to the packages.
  for (const f of [...walk(`${ROOT}src`, ['.ts', '.tsx']), `${ROOT}App.tsx`]) assert.doesNotMatch(readFileSync(f, 'utf8'), /ts_pro_/, f);
});

test('products: ids, packages, entitlement and offering as briefed', () => {
  const m = read('store/metadata.md');
  for (const s of ['ts_pro_yearly', 'ts_pro_weekly', 'ts_pro_lifetime', '$rc_annual', '$rc_weekly', '$rc_lifetime', 'entitlement `pro`', 'offering `default`']) assert.ok(m.includes(s), s);
  const off = read('src/offer.ts');
  for (const s of ['$rc_annual', '$rc_weekly', '$rc_lifetime']) assert.ok(off.includes(s) || read('src/purchases.ts').includes(s) || /ANNUAL|WEEKLY|LIFETIME/.test(off), s);
});

test('no network calls of the app\'s own: no fetch, XMLHttpRequest or WebSocket; no analytics; no location', () => {
  for (const f of [...walk(`${ROOT}src`, ['.ts', '.tsx']), `${ROOT}App.tsx`]) {
    const s = readFileSync(f, 'utf8');
    assert.doesNotMatch(s, /\bfetch\(|XMLHttpRequest|WebSocket|analytics|firebase|amplitude|mixpanel|sentry|expo-location/i, f);
  }
  const pkg = JSON.parse(read('package.json'));
  for (const d of Object.keys(pkg.dependencies)) assert.doesNotMatch(d, /analytics|firebase|sentry|amplitude|mixpanel|location|cloud|sync/);
});

// ---------- copy and review safety ----------

test('copy voice: no banned words, exclamation marks or em dashes in anything a person sees', () => {
  const banned = new RegExp(`\\b(Unlock|Premium|Seamless|Effortless|${['Wel', 'come'].join('')}|Let's)\\b`);
  for (const f of visibleSources()) {
    assert.ok(!readFileSync(f, 'utf8').includes('—'), `em dash in ${f}`);
    for (const t of stringsOf(f)) {
      assert.doesNotMatch(t, banned, `${f}: ${t}`);
      assert.doesNotMatch(t.replace(/!==?|!\w|\w!|<!|!\[|!\(/g, ''), /[A-Za-z.] *!(\s|'|"|`|<|$)/, `exclamation mark in ${f}: ${t}`);
    }
  }
});

test('copy from the brief: the empty state, the export toast and the running shift', () => {
  const clock = read('src/screens/Clock.tsx');
  assert.ok(clock.includes('Clock in to start your first shift.'));
  assert.match(clock, /Clocked in at \$\{/);
  assert.ok(read('src/screens/Export.tsx').includes("'Saved as PDF.'"));
});

test('review safety: no brand names; tax, payroll and law only in a "not" sentence; pay always called an estimate', () => {
  const brands = /\b(Excel|Google|Sheets app|QuickBooks|ADP|Gusto|Homebase|Clockify|Toggl|Harvest|Deputy|When I Work|Square|Dropbox|iCloud|Uber|DoorDash|Lyft|Starbucks|Walmart|Target|Corner Bakery|Instacart|Indeed)\b/;
  for (const f of visibleSources()) {
    for (const t of stringsOf(f)) {
      assert.doesNotMatch(t, brands, `${f}: ${t.slice(0, 80)}`);
      for (const sentence of t.replace(/https?:\/\/\S+/g, '').split(/(?<=[.:;])\s+/)) {
        if (/\b(tax|taxes|payroll|labor law|legal|lawyer|wage law|FLSA|IRS|employer owes)\b/i.test(sentence))
          assert.match(sentence, /\b(not|no|nothing|never|without|may differ|makes no)\b|n't\b/i, `${f}: ${sentence.slice(0, 120)}`);
      }
    }
  }
  const note = read('src/sheet.ts');
  assert.match(note, /PAY_NOTE = 'Gross pay is an estimate from the hours and rate entered\. It is not a payslip and does not include tax or deductions\.'/);
  assert.match(read('src/screens/Hours.tsx'), /PAY_NOTE/);
  assert.match(read('src/pdf/layout.ts'), /PAY_NOTE/);
  assert.match(read('src/csv.ts'), /PAY_NOTE/);
  assert.match(read('src/screens/Overtime.tsx'), /The rules where you work may differ\./);
});

test('no employer or team features and no claim of them', () => {
  for (const f of visibleSources()) for (const t of stringsOf(f)) assert.doesNotMatch(t, /\b(your team|manage (staff|employees)|for employers|team members|invite)\b/i, `${f}: ${t.slice(0, 80)}`);
});

test('no permission prompt in onboarding except the trial reminder; Face ID asked only from the lock switch', () => {
  assert.doesNotMatch(read('src/screens/Intro.tsx'), /requestPermissions|authenticateAsync/);
  const auth = walk(`${ROOT}src`, ['.ts', '.tsx']).filter((f) => /authenticateAsync/.test(readFileSync(f, 'utf8'))).map((f) => f.slice(ROOT.length)).sort();
  assert.deepEqual(auth, ['src/LockGate.tsx', 'src/screens/Settings.tsx']);
});

// ---------- store text ----------

const section = (m, head) => {
  const i = m.indexOf(`## ${head}`);
  return m.slice(m.indexOf('\n', i) + 1).split('\n')[0];
};
const wordsOf = (s) => new Set(s.toLowerCase().split(/[^a-z]+/).filter(Boolean));

test('store: name, subtitle and keywords within the limits, no word of the name or subtitle in the keywords', () => {
  const m = read('store/metadata.md');
  const name = section(m, 'Name');
  const sub = section(m, 'Subtitle');
  const kw = section(m, 'Keywords, English');
  // Set in App Store Connect Dec 14, 2026; Apple refused "Timesheet: Work Hours Tracker" as already used.
  assert.equal(name, 'Timesheet & Work Hours Tracker');
  assert.equal(sub, 'Time Clock & Card Calculator');
  assert.equal(kw, 'in,out,shift,log,hourly,employee,pay,wage,paycheck,job,break,overtime,salary,freelance,contractor');
  assert.equal(name.length, 30);
  assert.equal(sub.length, 28);
  assert.ok(m.includes('Apple refused "Timesheet: Work Hours Tracker" as already used'));
  assert.doesNotMatch(kw, /\b(punch|timecard|schedule|payroll)\b/);
  assert.ok(Buffer.byteLength(kw) <= 100 && !/\s/.test(kw));
  const taken = wordsOf(`${name} ${sub}`);
  for (const w of kw.split(',')) assert.ok(!taken.has(w), w);
  assert.equal(new Set(kw.split(',')).size, kw.split(',').length);
  for (const [label, text] of [['Name', name], ['Subtitle', sub]]) assert.ok(m.includes(`## ${label} (${text.length}/30)`));
  assert.ok(m.includes(`(${Buffer.byteLength(kw)}/100)`));
  const promo = section(m, 'Promotional text');
  assert.ok(promo.length <= 170);
  assert.ok(m.includes(`## Promotional text (${promo.length}/170)`));
});

test('store: the nine more US-indexed listings, each within the limits, no word repeated across its fields, no spaces', () => {
  const m = read('store/metadata.md');
  const table = m.slice(m.indexOf('## Extra listings indexed for US search'), m.indexOf('## Promotional text'));
  const rows = table.split('\n').filter((l) => /^\| [A-Z]/.test(l) && !l.startsWith('| Listing'));
  assert.equal(rows.length, 9);
  const langs = ['Spanish (Mexico)', 'Arabic', 'French', 'Korean', 'Portuguese (Brazil)', 'Russian', 'Vietnamese', 'Chinese (Simplified)', 'Chinese (Traditional)'];
  const names = new Set([section(m, 'Name')]);
  const english = new Set([...wordsOf(`${section(m, 'Name')} ${section(m, 'Subtitle')}`), ...section(m, 'Keywords, English').split(',')]);
  for (const r of rows) {
    const [lang, nameCell, subCell, kwCell] = r.split('|').slice(1, -1).map((c) => c.trim());
    assert.ok(langs.includes(lang), lang);
    const strip = (c) => {
      const mm = /^(.*) \((\d+)\/(\d+)\)$/.exec(c);
      assert.ok(mm, c);
      return [mm[1], Number(mm[2]), Number(mm[3])];
    };
    const [name, nl] = strip(nameCell);
    const [sub, sl] = strip(subCell);
    const [kw, kl] = strip(kwCell);
    assert.equal(name.length, nl, lang);
    assert.equal(sub.length, sl, lang);
    assert.equal(Buffer.byteLength(kw), kl, lang);
    assert.ok(nl <= 30 && sl <= 30 && kl <= 100 && !/\s/.test(kw), lang);
    const words = kw.split(',');
    assert.equal(new Set(words).size, words.length, `${lang}: a repeated keyword`);
    const nw = wordsOf(name);
    const sw = wordsOf(sub);
    for (const w of sw) assert.ok(!nw.has(w) || w === 'and', `${lang}: ${w} in both name and subtitle`);
    for (const w of words) assert.ok(!nw.has(w) && !sw.has(w), `${lang}: ${w} is already in the name or subtitle`);
    assert.ok(!names.has(name), `${lang}: name repeats another listing`);
    names.add(name);
    assert.doesNotMatch(`${name} ${sub} ${kw}`, /schedule|payroll|tax|punch|timecard/i, lang);
    for (const w of words) assert.ok(!english.has(w), `${lang}: ${w} is already in an English (U.S.) field`);
  }
});

test('store: description leads with outcomes; category; privacy label Purchases only; 4+; six screenshots; the review note covers the brief', () => {
  const m = read('store/metadata.md');
  const desc = m.slice(m.indexOf('## Description'), m.indexOf('## What\'s New'));
  const lead = desc.slice(0, desc.indexOf('THE CLOCK'));
  for (const s of ['Clock in and out with one tap', 'hours and estimated pay for the week', 'overtime and unpaid breaks', 'time card in seconds', 'PDF or a spreadsheet', 'Nothing leaves the phone']) assert.ok(lead.includes(s), s);
  assert.match(m, /Primary: Productivity\. Secondary: Business\./);
  assert.match(m, /Purchases \(Purchase History\), used for App Functionality, not linked to the user's identity, not used for tracking\./);
  assert.match(m, /^4\+/m);
  assert.ok(m.includes("## What's New (1.0.0)"));
  const shots = m.slice(m.indexOf('## Screenshots')).split('\n').filter((l) => /^\d\. /.test(l));
  assert.equal(shots.length, 6);
  for (const k of ['02-home-clocked-in', '03-week', '08-pdf-timesheet', '07-calculator', '17-overtime', '05-job']) {
    assert.ok(shots.some((l) => l.includes(k)), k);
    assert.ok(existsSync(`${ROOT}docs/design/after/${k}-light.png`), k);
  }
  // The files: six at 6.9 and six at 6.3 inch, in order, and the purchase review screenshot; RGB, no alpha; md5s in the README.
  const readme = read('store/screenshots/README.md');
  const files = [];
  for (const [dir, w, h] of [['6.9', 1320, 2868], ['6.3', 1206, 2622]]) {
    const pngs = readdirSync(`${ROOT}store/screenshots/${dir}`).filter((f) => f.endsWith('.png')).sort();
    assert.equal(pngs.length, 6, dir);
    pngs.forEach((f, i) => { assert.ok(shots[i].includes(`\`${f}\``), `${dir}/${f}`); files.push([`${dir}/${f}`, w, h]); });
  }
  assert.match(shots[0], /^1\. "Hours Tracker & Timesheet"/);
  files.push(['review/upgrade-screen.png', 1179, 2556]);
  for (const [f, w, h] of files) {
    const b = readFileSync(`${ROOT}store/screenshots/${f}`);
    assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20), b[25]], [w, h, 2], `${f}: size, or not RGB without alpha`);
    assert.ok(readme.includes(`| ${f} | ${w}x${h} | ${createHash('md5').update(b).digest('hex')} |`), `${f}: md5 in the README`);
  }
  for (const s of ['$29.99 a year with 7 days free', '$4.99 a week with 3 days free', '$59.99 once']) assert.ok(m.slice(m.indexOf('Purchase review screenshot')).includes(s), s);
  assert.ok(existsSync(`${ROOT}store/fonts/OFL-Inter.txt`) && existsSync(`${ROOT}store/fonts/InterDisplay-Bold.otf`));
  const review = m.slice(m.indexOf('## App Review note'), m.indexOf('## Screenshots')).toLowerCase();
  for (const s of ['free:', 'pro adds', 'close button', 'no account', 'restore purchases', 'add a sample week', 'no location']) assert.ok(review.includes(s), s);
});

// ---------- site and design ----------

test('website: landing, privacy, support with an FAQ led by the brief\'s question; sitemap and robots; the support email only', () => {
  for (const f of ['index.html', 'privacy.html', 'support.html', 'sitemap.xml', 'robots.txt', 'style.css', 'og-image.png', 'icon-512.png', 'apple-touch-icon.png', 'fonts/OFL-DMMono.txt'])
    assert.ok(existsSync(`${ROOT}docs/${f}`), f);
  const sup = read('docs/support.html');
  assert.match(sup, /FAQPage/);
  assert.ok((sup.match(/<details[ >]/g) ?? []).length >= 15);
  const firstQ = /<summary>([^<]+)<\/summary>/.exec(sup)[1];
  assert.equal(firstQ, 'How do I keep track of my work hours on iPhone?');
  assert.match(sup, /"mainEntity": \[\s*\{ "@type": "Question", "name": "How do I keep track of my work hours on iPhone\?"/);
  assert.match(sup, /no account, no sign-in, no cloud, no location and no sync/i);
  for (const f of ['index.html', 'privacy.html', 'support.html']) {
    const html = read(`docs/${f}`);
    for (const e of html.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? []) assert.equal(e, 'bkdigitalleads@gmail.com');
    for (const img of html.match(/src="([^"]+)"/g) ?? []) assert.ok(existsSync(`${ROOT}docs/${img.slice(5, -1)}`), img);
  }
  assert.match(read('docs/privacy.html'), /Purchases, not linked to you, not used for tracking/);
  assert.match(read('docs/robots.txt'), /timesheet\/sitemap\.xml/);
  for (const p of ['', 'support.html', 'privacy.html']) assert.ok(read('docs/sitemap.xml').includes(`https://bkdigitalleads-cmyk.github.io/timesheet/${p}<`), p);
  const links = read('src/links.ts');
  assert.match(links, /bkdigitalleads-cmyk\.github\.io\/timesheet\/privacy\.html/);
  assert.match(links, /bkdigitalleads-cmyk\.github\.io\/timesheet\/support\.html/);
});

test('design: every brief screen rendered at 393x852 points (2x), light and dark; icon rounds 1 and 2, round 2b picked', () => {
  const need = ['01-home-clocked-out', '02-home-clocked-in', '03-week', '04-add-shift', '05-job', '06-pay-period', '07-calculator', '08-pdf-timesheet', '09-upgrade-onboarding', '10-upgrade-in-app', '11-settings', '12-onboarding-1', '13-onboarding-2', '14-onboarding-3', '17-overtime'];
  for (const n of need)
    for (const s of ['light', 'dark']) {
      const f = `${ROOT}docs/design/after/${n}-${s}.png`;
      assert.ok(existsSync(f), f);
      const b = readFileSync(f);
      assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20)], [786, 1704], f);
    }
  for (const st of ['A-yearly-7-days-free', 'B-yearly-no-trial'])
    for (const n of ['1-trial', '2-upgrade-onboarding', '3-upgrade-in-app'])
      for (const s of ['light', 'dark']) assert.ok(existsSync(`${ROOT}docs/design/after/18-store-${st}-${n}-${s}.png`), `${st} ${n} ${s}`);
  assert.ok(existsSync(`${ROOT}docs/design/icon-options.png`));
  assert.ok(existsSync(`${ROOT}docs/design/icon-options-round1.png`), 'round 1 kept');
  const iconJs = read('store/icon.js');
  for (const k of ['shift: () =>', 'sheet: () =>', 'punched: () =>', 'const ROUND1 = {']) assert.ok(iconJs.includes(k), k);
  for (const s of ['light', 'dark']) assert.ok(existsSync(`${ROOT}docs/design/after/11-settings-pro-${s}.png`));
  assert.match(read('src/screens/Overtime.tsx'), /limitHours\(o\.dailyAfter\)/);
  assert.doesNotMatch(read('src/screens/Overtime.tsx'), /formatHours/);
  // Brian's pick, Dec 10, 2026: round 2b, Clock on the timesheet.
  assert.match(read('store/icon.js'), /const CHOSEN = 'sheet';/);
  const icon = readFileSync(`${ROOT}assets/icon.png`);
  assert.deepEqual([icon.readUInt32BE(16), icon.readUInt32BE(20), icon[24], icon[25]], [1024, 1024, 8, 2], 'the app icon: 1024 square RGB, no alpha');
  const app = JSON.parse(read('app.json')).expo;
  assert.equal(app.icon, './assets/icon.png');
  assert.equal(app.android.adaptiveIcon.backgroundColor, '#C2361B', 'the adaptive background is the tile color');
  assert.match(read('store/icon.js'), /sheet: \(\) => \{[\s\S]*?<rect width="1024" height="1024" fill="\$\{STAMP\}"\/>/);
  const touch = readFileSync(`${ROOT}docs/apple-touch-icon.png`);
  assert.deepEqual([touch.readUInt32BE(16), touch[25]], [180, 2]);
  const logo = readFileSync(`${ROOT}docs/icon-512.png`);
  assert.deepEqual([logo.readUInt32BE(16), logo[25]], [512, 6], 'the website logo keeps an alpha channel for its rounded corners');
  for (const f of ['index.html', 'privacy.html', 'support.html']) assert.match(read(`docs/${f}`), /alt="Timesheet app icon: a clock at five on the corner of a ruled timesheet"/);
});

test('fonts: only SIL OFL, with the licence', () => {
  assert.match(read('assets/fonts/OFL-DMMono.txt'), /SIL Open Font License/);
  assert.deepEqual(readdirSync(`${ROOT}assets/fonts`).filter((f) => f.endsWith('.ttf')).sort(), ['DMMonoPlainZero-Medium.ttf', 'DMMonoPlainZero-Regular.ttf']);
});

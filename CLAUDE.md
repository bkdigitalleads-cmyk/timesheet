@AGENTS.md

# Timesheet (timesheet)

App #23 in Brian's iOS app portfolio (seller bkdigitalleads-cmyk). Expo SDK 57, React Native 0.86, TypeScript, expo-sqlite (jobs, shifts and settings), pdf-lib with @pdf-lib/fontkit (the PDF timesheet), react-native-svg (glyphs, the week bars, and the on-screen PDF preview drawn from the same layout), expo-local-authentication (the Face ID lock), RevenueCat, expo-notifications (local only: the trial reminder). Engine forked from Barometer (barometer main at 6e42cc7, Dec 9, 2026). The pressure, altitude, chart, alert, note and background-reading modules and the local Swift module were dropped.

- App Store name: "Timesheet: Work Log & Hours" (accepted by Apple). Subtitle "Time Card Calculator, Tracker". Nine more US-indexed listings in store/metadata.md. Home screen and in-app name: "Timesheet". Category Productivity, secondary Business. Bundle ID com.bwk.timesheet. Expo slug and scheme: timesheet. Owner bkdeveloper123. GitHub: bkdigitalleads-cmyk/timesheet.
- Set up (values from App Store Connect and Cowork): eas.json `ascAppId` 6844835745 (Dec 9, 2026); the website's App Store button links to it. app.json `extra.revenueCatApiKeyIos` is the public RevenueCat iOS SDK key (starts with `appl_`, so purchases are on; the app runs with purchases off whenever it does not) and `extra.eas.projectId` is 314033a5-5099-42ea-ad8d-705746116aa7 (Expo project bkdeveloper123/timesheet), both Dec 10, 2026. RevenueCat: entitlement `pro`, offering `default` (it must stay the current offering: the app reads `offerings.current`) with `$rc_annual` (ts_pro_yearly), `$rc_weekly` (ts_pro_weekly) and `$rc_lifetime` (ts_pro_lifetime). The store is set to state A: Yearly 7 days free, Weekly 3 days free. No placeholders are left; a check looks for one across the repo. The app icon is round 2b, Clock on the timesheet (Brian's pick, Dec 10, 2026).
- What it is: a time clock and timesheet for one person paid by the hour. Clock in and out with one big button, shifts by hand (date, start, end, unpaid break, note), jobs with an hourly rate and a color, this week at a glance, pay periods, overtime rules, a quick time card calculator, and a PDF and CSV timesheet with the person's name and the job and nothing else of ours. No account, no server, no location, no sync.
- Guardrail, always: pay is an estimate of gross pay from the hours and rate the person typed, and every pay figure says so (src/sheet.ts `PAY_NOTE` on the Hours tab, the PDF and the CSV). Never a claim about tax, payroll, labor law, legal overtime or what an employer owes. Overtime rules are the person's own setting. No employer or team features and no claim of them. No brand names of other companies or products anywhere, including sample data.

## Time and pay (read before touching src/time.ts, periods.ts, pay.ts, shifts.ts or summary.ts)

- A shift's start and end are instants (epoch ms), so a length is the real time that passed; clock changes come out right in both directions. Lengths come from the minutes the clock shows (8:02:59 to 4:31:00 is 8h 29m); seconds never add up. Days, weeks and periods are counted as calendar dates, never as 24 hour blocks.
- A typed end that is not after its start is the next day. A shift counts on the day, in the week and in the period it starts. The unpaid break comes off the minutes, never below zero.
- A running shift is a row with no end, written at clock in, at most one (a unique index), so closing the app or a restart loses nothing.
- Overtime: daily first, then weekly on the regular minutes left, so no minute is paid twice; each job counted on its own; one multiplier in hundredths. Pay is whole cents, rounded half up once per job per period.
- Periods: weekly from a weekday, every two weeks from an anchor date, twice a month from day N and N + 15 (N 1 to 13), monthly from day N (1 to 28). Periods touch end to start with no gap or overlap.
- tests/time.test.mjs is the proof (three time zones, both clock changes, a real SQLite file closed and reopened). Do not do this math anywhere else, and do not change a rule without Brian.

## How shipping works (read before every push)

- A push to `main` that touches app.json, eas.json, package*.json, App.tsx, index.ts, src/ or assets/ starts an EAS workflow (.eas/workflows/deploy.yml) once the Expo project is connected. It builds iOS in the cloud and uploads the build to App Store Connect / TestFlight. Every such push costs a paid build credit.
- Never merge to `main` without Brian. Work on a branch and open a PR.
- Pushes that only change Markdown files (CLAUDE.md, NOTES.md, README.md, store/metadata.md), store/ or docs/ do not build.
- Version numbers are local (`appVersionSource: local`, no auto-increment). Before any push that builds: raise `ios.buildNumber` in app.json by 1, and raise `version` when it will become a new App Store release. A build number that was already used makes the upload fail.
- Before every commit: run `npx tsc --noEmit` and `npm test`, and fix every error.
- Batch the changes for one app into one push. Ask Brian before any push that builds, and say what is in it.
- Submitting for App Review, release dates, prices, the subtitle, keywords, the age rating and screenshots all happen in App Store Connect. Brian and his Cowork session handle that side. Do not try to do it from here.

## Rules

- Brian handles every credential and sign-in. Never type, paste, print or store passwords, tokens or API keys (the RevenueCat key in app.json is the public SDK key and belongs there). If git push asks for credentials, stop and tell Brian.
- No spending (paid services, EAS builds beyond what Brian approved, ASO tools that spend tokens) without Brian saying go.
- Never change the RevenueCat entitlement id `pro`, the offering `default`, the product ids (ts_pro_yearly, ts_pro_weekly, ts_pro_lifetime), the packages ($rc_annual, $rc_weekly, $rc_lifetime) or the logic in src/purchases.ts (a copy of the engine's, with the foreground Pro re-check in state.tsx) without Brian asking. Paying users must never lose Pro. Prices and trial text on screen always come from StoreKit through RevenueCat.
- Free forever (src/gates.ts holds the rules, with checks): one job, clocking in and out, shifts by hand, this week's hours and pay, the quick calculator, and the first PDF. Pro: more jobs, overtime rules, pay periods and past weeks and periods, every PDF after the first, all CSV export, and the Face ID lock. The upgrade screen opens on a second job, turning on overtime, a past week or period, choosing a pay period, a second PDF, any CSV, turning on the lock, and from Settings. Losing Pro pauses overtime, periods and the lock without deleting the settings; never delete what someone made.
- Upgrade screen (src/screens/Paywall.tsx, attend's layout; a cover drawn in the app, never an iOS Modal, mounted last in App.tsx with the Face ID cover above it; the gate is src/proGate.ts, where a newer locked tap answers an older one; the plans wait at most 10 seconds for the App Store, then say so with Try again. A locked tap inside a Sheet closes the sheet first): Yearly first and preselected, then Weekly, then Lifetime (right after the first-launch trial screen offered Weekly's trial, because Yearly has none, Weekly is preselected so Continue starts that trial; src/offer.ts `onboardingPreselect`); the plans, Continue and the legal lines in a bar pinned outside the scroll area; Restore purchases on every upgrade screen; the onboarding one shows its X after 3 seconds.
- The database only ever gains migrations (src/db/schema.ts `MIGRATIONS`). Never edit or reorder a shipped migration; add a new one. Old rows must still read.
- Do not change the app name, subtitle, keywords or the rating-prompt triggers (the first export, or a later-day launch once five shifts are saved; at most one per launch, each once ever, never while a shift is running) without asking.
- Keep changes small. Fix what the task needs and tidy only the files you already touch. List anything else you notice in NOTES.md under "Noticed, not changed" instead of fixing it. No broad refactors, dependency upgrades or Expo SDK upgrades unless Brian asks.
- Copy voice: plain, short. No "Unlock", "Premium", "Seamless", "Effortless", "Welcome", "Let's", exclamation marks or em dashes in any user-facing text (app, PDFs, store text, website), in commits or pull requests. Examples: "Clock in to start your first shift.", "Saved as PDF.", "Clocked in at 8:02." Support email bkdigitalleads@gmail.com only.
- Disabled buttons say why when tapped (`why` on Main and Ghost in src/ui/Kit.tsx). Continue on the upgrade screen and the export buttons show a spinner while working and a check when done.
- Design (docs/design/NOTES.md) uses the theme's tokens, never ad hoc values. One accent, stamp vermilion, for Clock in, the main button and today; job colors are data. Glyphs are drawn in src/ui/Glyph.tsx. No icon pack.
- Fonts: only SIL OFL fonts, each with its licence in assets/fonts (DM Mono Plain Zero for times and figures: DM Mono with a plain zero, built by store/plainzero.py from store/fonts, renamed because it is modified; sentences and the upgrade screen's prices use the system font). Never the slashed zero in the app, the PDF or the site.
- plugins/withoutPushEntitlement.js stays last in app.json plugins. After touching plugins, check `npx expo config --type introspect` still shows `ios.entitlements` as `{}`, NSFaceIDUsageDescription as the only usage string, and no UIBackgroundModes.
- Shifts stay on the device unless the person shares a PDF or a CSV. Never add analytics, a server, sync, location or a network call.

## Logging (so Brian's Cowork session can follow along)

- With every commit, add an entry at the top of NOTES.md in the same commit: date, version/build, what changed and why, and how it was checked.

## Testing

- Type check: `npx tsc --noEmit`. Unit checks: `npm test` (tests/time.test.mjs is the time arithmetic proof; logic, data and engine checks beside it). Bundle check: `npx expo export --platform ios`. Config: `npx expo config --type introspect`.
- Pure logic has no React or native imports (it imports with a `.ts` extension so Node runs it directly), so `npm test` checks exactly what the app runs. tests/data.test.mjs runs the real repo on node:sqlite and writes real PDFs (pdftotext checks them when installed).
- Icon: `node store/icon.js` writes the shipped icon files from `CHOSEN`, which is `'sheet'`: round 2b, Clock on the timesheet, Brian's pick of Dec 10, 2026, from the three round 2 concepts in docs/design/icon-options.png; change it only when Brian picks again (round 1, all passed on, is icon-options-round1.png; `node store/icon.js options round1` redraws it). `node store/icon.js options` redraws the option sheet. Both use the preinstalled Playwright and Chromium.
- Simulator (needs Xcode): Expo Go does not work (RevenueCat needs a development build). The simulator has no Face ID unless enrolled from its menu.
- Real-device check: TestFlight build from the EAS workflow, on Brian's iPhone. NOTES.md has the TestFlight checklist. The hidden test menu (seven taps on the version line in Settings) shows in development or once this phone's Pro is a sandbox (TestFlight) purchase.

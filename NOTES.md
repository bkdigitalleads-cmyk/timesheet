# Timesheet change log

Newest first. One entry per commit: date, version/build, what changed and why, and how it was checked.

- 2026-12-09: 1.0.0 build 1, three changes from Cowork after the first push (same branch and PR, not merged, no EAS).
  - First launch, consistent trial: the store has a free trial on Weekly only (3 days). The trial screen offered Weekly's trial and the upgrade screen after it preselected Yearly, which charges at once. Now, when the trial screen was shown for Weekly, that upgrade screen opens with Weekly selected, so Continue starts the trial just offered. With a Yearly trial nothing changes (Yearly's trial is offered and Yearly preselected). The order stays Yearly, Weekly, Lifetime, and the in-app upgrade screen still opens on Yearly. src/offer.ts `trialPlan` and `onboardingPreselect` (pure, checked for both store states), src/onboardingTrial.ts remembers which trial was shown for this launch, Intro.tsx sets it, Paywall.tsx reads it on the onboarding screen only.
  - Renders with the real prices ($29.99 a year, $4.99 a week with 3 days free, $59.99 once) in two store states, light and dark: `18-store-A-yearly-7-days-free-*` (Yearly also has 7 days free) and `18-store-B-yearly-no-trial-*` (the store today), each the trial screen, the onboarding upgrade screen and the in-app one. Brian picks A or B. The other upgrade and trial renders (09, 10, 15, 16) are redone with the real prices in state B.
  - A count and its word agree: the job editor's shift count ("1 shift") and the calculator's decimal hours ("1.00 hour") and days now go through src/format.ts `countOf` and `decimalHoursText`. Every other count was already right or always more than one ("2 pages" only past one page).
  - Checked: `npx tsc --noEmit` clean; `npm test` 73 passing (new: both store states and the fallbacks, counts and words, no count beside a fixed plural anywhere in src, the onboarding preselect wiring, the 18-store renders); `npx expo export --platform ios` bundles. Looked at: all twelve store-state renders.

- 2026-12-09: 1.0.0 build 1, the store and site files, the renders and the checks (branch claude/timesheet-1.0.0, PR, not merged; nothing built with EAS).
  - docs/: landing page (index.html, with the App Store link to id6844835745 and six screenshots), privacy.html, support.html (an FAQ of 24 questions; the first is "How do I keep track of my work hours on iPhone?", and it says plainly: no account, no cloud, no location, no sync), style.css (the app's card stock and vermilion, DM Mono for labels), sitemap.xml, robots.txt, og-image.png.
  - store/metadata.md: the ten listings, promo, description, What's New, review note with the sample week, screenshot plan (six, all from renders), category, privacy label and pricing. The promotional text count was 152 and is 153.
  - Renders redone after inkFaint went to #6E665C (5:1 on the card), with a new 17-overtime (Pro) for screenshot 5. The sample job in the renders is now "Bakery": "Corner Bakery" is the name of a restaurant chain. The web copy drew the switch thumb in the web default teal; Kit's switch now asks for a white thumb (the iOS default, so nothing changes on a phone) and the renders show it.
  - tests/engine.test.mjs (22 checks): identity, the placeholders and the app id, the push entitlement plugin last, no usage string in infoPlist, the dropped modules gone, every upgrade screen trigger and Restore, the plan order, the rating triggers, disabled buttons with a why, copy voice, the brief's three lines of copy, no brand names, tax, payroll and law only in a "not" sentence, the estimate note on Hours, PDF and CSV, no team features, no permission prompt in onboarding but the reminder, the ten listings, the description, the site and FAQ, the renders and the fonts.
  - CLAUDE.md and README.md for Timesheet.
  - Checked: `npx tsc --noEmit` clean; `npm test` 70 passing (27 time proof, 18 logic, 3 data, 22 engine); `npx expo export --platform ios` bundles; `npx expo config --type introspect` shows `ios.entitlements` `{}` and NSFaceIDUsageDescription as the one usage string (see Noticed, not changed).

- 2026-12-09: 1.0.0 build 1, the app (same branch). Data layer, Clock, Hours, the shift editor, jobs, pay period, overtime, the quick calculator, export (PDF and CSV), Settings with the hidden test menu, the upgrade screen in attend's layout, onboarding (three value screens, then the engine's trial, reminder and upgrade screens, then "Timesheet is free."), and the Face ID lock. 32 renders in docs/design/after, three icon options in docs/design/icon-options.png (none picked; assets hold a plain stand-in). Checked: tsc clean, logic and data tests passing, `npx expo export --platform ios` bundles.

- 2026-12-09: 1.0.0 build 1, the time arithmetic proof, before any screen (same branch). src/time.ts, periods.ts, pay.ts and shifts.ts, and tests/time.test.mjs: across midnight, unpaid breaks, a running shift across an app restart (a real SQLite file closed and reopened), both clock changes in New York, London and Sydney, lengths from the minutes shown, weekly overtime over 40 and daily over 8 with a multiplier, and pay periods weekly, every two weeks, twice a month and monthly walked two years each way. Checked: 27 passing.

- 2026-12-09: engine fork point. Files from barometer main (6e42cc7), unchanged, so the diff of the next commits shows exactly what Timesheet changed.

## TestFlight checklist (1.0.0 build 1)

Before the build: Cowork fills app.json `extra.revenueCatApiKeyIos` and `extra.eas.projectId`. With the placeholder key the app runs with purchases off.

1. Fresh install: three short screens (Clock in with one tap; See your hours and pay for the week; Hand in a clean timesheet). If the Apple ID can get a trial, the trial and reminder screens (the reminder screen is the only place notifications are asked for), then the upgrade screen: Yearly, then Weekly, then Lifetime, prices and trial from the store, with the plan whose trial was just offered preselected (today Weekly, 3 days free, so Continue says Continue with 3 days free; Yearly if it has a trial; Yearly with no trial screen), the plans and Continue pinned at the bottom, X after 3 seconds, Restore purchases. Close it: "Timesheet is free." and Go to the clock. No other permission prompt.
2. The real case, part 1: Clock in. The clock runs, "Clocked in at 8:02." (your time). Swipe the app away in the app switcher. About an hour later open it: the clock shows the hour, still running. Tap 30m under Unpaid break, then Clock out. Hours: today shows the shift, about 30 minutes, and the week total includes it.
3. Part 2: Clock tab, Add a shift by hand. Day: yesterday (the left arrow). Start 9:00 AM, end 5:30 PM, break 45m, a note. It shows "7h 45m worked" before saving. Save. Hours: yesterday shows 7h 45m.
4. Part 3: add up this week's shifts on a calculator (end minus start minus break, each day) and check the Hours total and the Clock tab's week card. Set a rate in Settings, Jobs (for example $18.00) and check the estimated gross pay: hours times rate, to the cent. The note under it says it is an estimate and not a payslip.
5. A night shift: add one from 10:00 PM to 6:30 AM; it shows 8h 30m and sits on the day it started.
6. Part 4: Hours, Export timesheet. Type your name. Share PDF: a spinner, then a check and "Saved as PDF."; the share sheet opens. Open the PDF: your name and the job at the top, every date of the week, in, out, break, hours, totals, the estimate note, lines to sign, nothing else. Print shows the same page. After the first export, the rating prompt may show (StoreKit decides); it never shows while clocked in.
7. Part 5, every upgrade screen on a free Apple ID: Settings, Jobs, Add a job (second job); Settings, Overtime, Count overtime; Hours, the left arrow (last week); Hours, Pay period; Export, Share PDF a second time; Export, Share CSV; Settings, Face ID lock; Settings, Timesheet Pro; and the onboarding one again (test menu, Show onboarding again). Each has the right title, Restore purchases and a close button. Tap Restore on one with no purchase: it says nothing was found. Buy in the sandbox, then delete and reinstall and Restore: Pro comes back.
8. With Pro: a second job with another color and rate; overtime after 8 a day or 40 a week at 1.5x (the sample week, Settings, Add a sample week, gives 42h 17m, so 2h 17m of overtime); pay period every two weeks and twice a month, step back through past periods; Share CSV and open it in a spreadsheet app; turn on the Face ID lock (Face ID asks), close and reopen the app: it asks again.
9. Disabled buttons: in the shift editor with an end time missing, tap Save: it says why. Delete on the only job: it says why.
10. Dark mode, the largest Dynamic Type size (the upgrade screen's pinned bar still shows Continue), VoiceOver on the Clock tab (the big button reads Clock in or Clock out and the running time).
11. Daylight saving cannot be waited for; the proof covers it. If a test falls on a change weekend, a night shift across it should be an hour shorter in spring and longer in autumn.

## What cannot be checked without a device

- Purchases, restore, the trial screens and the real prices and trials (RevenueCat needs the real key and StoreKit; the renders use the real prices from a stubbed store).
- Face ID and the lock overlay; the Face ID usage text.
- The share sheet, Save to Files and the print sheet; how the PDF looks in the iOS viewer and on paper.
- The rating prompt (StoreKit decides if it shows).
- A running shift across a real app kill and a phone restart (the proof does it with a real SQLite file closed and reopened, not with iOS).
- Haptics, the iOS switch, Dynamic Type at the largest sizes, VoiceOver order, and the keyboard over the shift editor.
- The trial reminder notification.
- The renders come from a react-native-web copy with a drawn status bar; fonts and switches differ slightly on a phone.

## Noticed, not changed

- The brief asks for introspect to show no usage strings, and also for a Face ID lock. iOS requires NSFaceIDUsageDescription for Face ID, so it is the one usage string ("Timesheet uses Face ID only when you turn on the lock in Settings, so only you can open your hours."). It is asked only when the lock is turned on. Removing it would mean dropping the lock.
- Notifications: the engine's trial reminder screen asks for notification permission during onboarding, only when a free trial is on offer. The brief says no permission prompts are needed; this is the one, from the engine, kept as it is.
- The hidden test menu: Barometer found TestFlight builds through its Swift module's receipt check, which was dropped with the module. In a TestFlight build the menu now shows only once this phone's Pro is a sandbox purchase (or in development).
- Overtime is counted per job (two employers each count their own week). Someone with two jobs for one employer would see less overtime than they might expect; the FAQ says each job counts its own.
- The PDF has the word "TIMESHEET" as its title above the name. It is not the app name or a mark, but it is our word on the page; remove it if "nothing else of ours" should be read strictly.
- The quick calculator has no overtime (it is a plain time card total). Pro users with overtime on may expect it there.
- The icon in assets is a plain stand-in (card stock with a vermilion square) until Brian picks from docs/design/icon-options.png. Do not build before then.
- Keywords: from the brief's starting list, `schedule` is out (the app makes no schedules) and `payroll` is out (no payroll claims); `out` and `hourly` are in. No keyword research tool was run (it spends tokens); a volume check before release would be worth it.
- The RevenueCat key and the Expo project id are placeholders; the app runs with purchases off until the key starts with `appl_`.
- The privacy page names RevenueCat (needed to say who keeps the purchase record), and the site and app name iPhone, App Store and Face ID (Apple's features the app uses). No other company or product is named.

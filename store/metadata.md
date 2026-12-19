# Timesheet, App Store metadata (1.0.0)

Everything here is pasted into App Store Connect by Brian and Cowork. No em dashes anywhere, no brand names of other companies or products, no "Unlock", "Premium", "Seamless", "Effortless", "Welcome", "Let's" or exclamation marks. Pay is always "estimated gross pay"; nothing about tax, payroll, what overtime the law requires or what an employer owes, and no employer or team features.

App record: bundle id com.bwk.timesheet, SKU timesheet, ASC app id 6844835745 (eas.json `ascAppId`; the record exists and Apple accepted the name, Dec 9, 2026). RevenueCat public iOS SDK key in app.json `extra.revenueCatApiKeyIos` (starts with `appl_`) and Expo project bkdeveloper123/timesheet in `extra.eas.projectId` (314033a5-5099-42ea-ad8d-705746116aa7), both from Cowork, Dec 10, 2026.

## Name (30/30)
Timesheet & Work Hours Tracker

Home screen and in-app name (app.json `name`): Timesheet.

Set in App Store Connect on Dec 14, 2026. Apple refused "Timesheet: Work Hours Tracker" as already used and accepted this one, with an ampersand. The name before was "Timesheet: Work Log & Hours" (accepted Dec 9, 2026).

## Subtitle (28/30)
Time Clock & Card Calculator

Accepted in App Store Connect, Dec 14, 2026.

## Keywords, English (U.S.) (97/100)
in,out,shift,log,hourly,employee,pay,wage,paycheck,job,break,overtime,salary,freelance,contractor

Rule: no word from the name or the subtitle (timesheet, work, hours, tracker, time, clock, card, calculator), no repeats, no brand names, nothing for a feature the app lacks (so no `schedule`), and no payroll or tax claims (so no `payroll`).

Keyword volume check, US App Store, Dec 13, 2026: hours tracker 1169, time clock 902, timesheet 654, time tracker 533, clock in 459, hours calculator 436, work log 413, time card calculator 318, shift tracker 311, work hours 266, hourly 215. Near zero: punch clock, timecard, overtime calculator, pay calculator. So `punch` and `timecard` are out of every field.

Every measured term forms inside the English (U.S.) listing alone: hours tracker and work hours (name), time clock and time card calculator (subtitle), timesheet (name), time tracker (time + tracker), clock in (clock + in), hours calculator (hours + calculator), work log (work + log), shift tracker (shift + tracker), hourly (keywords). Long-tail phrases it also forms include clock in and out, employee timesheet, overtime tracker, wage calculator, paycheck calculator, shift log, break tracker, freelance hours and contractor timesheet (unmeasured).

## Extra listings indexed for US search
Apple also reads these nine localizations for searches in the US store. Each holds its own English name, subtitle and keyword field, and the English description and promotional text (the app's own text is in English). Phrases form only inside one listing, so the plan is:

- Names and subtitles carry the measured terms again, each listing led by a different one, because a name weighs more than a keyword field and a phrase needs all its words in the same listing. Their words are the English listing's words; that is the point of them, not waste.
- Keyword fields never repeat a word from the English (U.S.) name, subtitle or keywords. They hold only new words that make longer phrases with their own listing's name and subtitle: hours worked, hour tracker, weekly timesheet, biweekly timesheet, time sheet, timesheet pdf, work hours total, night shift, shift wages, hourly rate, gross earnings, hours counter, time keeper, work timer, and the people this app is for, paid by the hour (nanny, babysitter, caregiver, nurse, tutor, cleaner, handyman).

| Listing | Name | Subtitle | Keywords |
|---|---|---|---|
| Spanish (Mexico) | Hours Tracker & Time Clock (26/30) | Hourly Shift & Work Log (23/30) | hour,worked,working,weekly,biweekly,sheet,keeper,counter,total,minutes,daily,nanny,caregiver,tutor (98/100) |
| Arabic | Clock In & Out: Hours Log (25/30) | Time Tracker for Shift Work (27/30) | hour,worked,timer,weekly,daily,logbook,earnings,gross,rate,babysitter,nurse,cleaner,night,minutes (97/100) |
| French | Work Hours Calculator & Log (27/30) | Time Card, Timesheet & Shifts (29/30) | hour,worked,calc,calculate,total,minutes,monthly,night,earnings,gross,rate,wages,pdf,biweekly,daily (99/100) |
| Korean | Time Card Calculator: Hours (27/30) | Shift Tracker & Work Log (24/30) | hour,worked,sheet,total,counter,minutes,weekly,biweekly,monthly,period,wages,earnings,nanny,nurse (97/100) |
| Portuguese (Brazil) | Shift Tracker: Hourly Work (26/30) | Time Clock & Hours Log (22/30) | hour,worked,working,shifts,night,daily,weekly,timer,wages,income,caregiver,cleaner,handyman,tutor (97/100) |
| Russian | Work Log & Time Tracker (23/30) | Hourly Shifts, Clock In & Out (29/30) | hour,worked,timer,tracking,track,logbook,sheet,weekly,daily,earnings,nurse,babysitter,period,counter (100/100) |
| Vietnamese | Timesheet & Hours Calculator (28/30) | Time Clock for Shift Work (25/30) | hour,worked,weekly,biweekly,monthly,period,pdf,export,total,calc,wages,gross,rate,keeper,nanny,daily (100/100) |
| Chinese (Simplified) | Time Tracker: Work Hours (24/30) | Clock In, Timesheet & Shifts (28/30) | hour,worked,working,tracking,track,timer,counter,total,minutes,period,weekly,daily,wages,tutor,nanny (100/100) |
| Chinese (Traditional) | Hourly Work Log & Timesheet (27/30) | Time Clock, Shift Tracker (25/30) | hour,worked,weekly,biweekly,period,sheet,calc,total,earnings,income,rate,babysitter,cleaner,monthly (99/100) |

French (fr-FR) name: Apple refused "Work Hours Calculator", which this file had until Dec 19, 2026. The name live in the store for French is "Work Hours Calculator & Log", and the table now says so. The French subtitle and keywords are unchanged.

Every name and subtitle is at most 30 characters, every keyword field at most 100 bytes with no spaces. No keyword repeats a word from its own listing's name or subtitle or from any English (U.S.) field, and no word is in both a listing's name and its subtitle (`npm test` checks all ten listings).

Measured and unmeasured, from the Dec 13 check:
- Every name is built from measured terms, but no name was measured as a whole string. Five are measured terms and nothing else: Hours Tracker & Time Clock (hours tracker 1169, time clock 902), Time Tracker: Work Hours (time tracker 533, work hours 266), Work Log & Time Tracker (work log 413, time tracker 533), Timesheet & Hours Calculator (timesheet 654, hours calculator 436) and Hourly Work Log & Timesheet (hourly 215, work log 413, timesheet 654).
- Four names have an unmeasured part: Clock In & Out: Hours Log (clock in 459; "out" and "hours log" unmeasured), Work Hours Calculator & Log (work hours 266 and hours calculator 436 overlap; the three words together and the whole name unmeasured; work and log are both in it, as in work log 413), Time Card Calculator: Hours (time card calculator 318; hours calculator 436 only in the other order), Shift Tracker: Hourly Work (shift tracker 311, hourly 215; "hourly work" unmeasured).
- Every keyword field word is unmeasured: the check covered none of them. Worth a volume check before the next listing change.

## Promotional text (153/170)
Clock in with one tap, see your hours and estimated pay for the week, and hand in a clean timesheet as a PDF. No account, and nothing leaves your iPhone.

## Description
Clock in and out with one tap. Timesheet keeps your hours, works out the week, and gives you a clean timesheet to hand in.

WHAT YOU GET
• Clock in and out with one tap; a running shift keeps counting even if you close the app
• See your hours and estimated pay for the week, day by day
• Add overtime and unpaid breaks
• Work out a time card in seconds with the quick calculator
• Hand in a timesheet as a PDF or a spreadsheet
• Nothing leaves the phone: no account, no sign-in, no cloud

THE CLOCK
• One big button: Clock in, then Clock out
• An unpaid break is one more tap: 15, 30, 45 minutes or an hour
• Forgot to clock out? Type the time you finished
• Add or fix a shift by hand: the date, start, end, break and a note
• Night shifts are fine: an end time after midnight counts as the next morning

YOUR HOURS
• This week at a glance: hours each day, the total, regular and overtime hours, and estimated gross pay
• Hours as 8h 30m or 8.50
• Pay periods every week, every two weeks, twice a month or every month, from your own start day
• Overtime after 8 hours in a day, after 40 in a week, or both, at the multiplier you choose
• Jobs, each with its own hourly rate and color

THE TIMESHEET
• A one-page PDF with your name and the job at the top, every date in the period, the in and out times, breaks, hours and totals, and lines to sign
• A CSV for any spreadsheet
• Share, save to Files or print

THE CALCULATOR
• Type in and out times for each day and get the total hours and pay
• No job or saved data needed

PRIVATE
• No account, no sign-in, no location, no sync
• Your shifts stay on your iPhone, and it works offline
• Face ID lock with Pro

Pay figures are estimates of gross pay from the hours and hourly rate you enter. They are not a payslip and do not include tax or deductions.

TIMESHEET PRO
Free forever: one job, clocking in and out, shifts by hand, this week's hours and pay, the quick calculator and your first PDF timesheet. Pro adds more jobs, overtime rules, pay periods and past weeks and periods, every PDF after the first, CSV export and the Face ID lock: yearly, weekly or lifetime with one payment, with a free trial for new subscribers where the store offers one.

Terms of Use (EULA): https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Privacy Policy: https://bkdigitalleads-cmyk.github.io/timesheet/privacy.html

## What's New (1.0.0)
First version. Clock in and out with one tap, see your hours and estimated pay for the week, and hand in a clean timesheet as a PDF.

## Category
Primary: Productivity. Secondary: Business.

## Age rating
4+. Every content question is None.

## App Privacy (nutrition label)
Purchases (Purchase History), used for App Functionality, not linked to the user's identity, not used for tracking. RevenueCat keeps the purchase history under an anonymous app user id to confirm Pro. Nothing else is collected: jobs, shifts and settings stay in SQLite on the device. No account, no analytics, no location, no network calls of the app's own. The privacy page says exactly this.

Permissions: Face ID, asked only when the person turns on the lock in Settings (Pro); this is the app's one usage string (NSFaceIDUsageDescription). Notifications, asked only on the onboarding reminder screen and only when a free trial is on offer, for one reminder the day before the trial ends. No camera, microphone, contacts, photos, location or background modes.

## Pricing and RevenueCat
- Subscription group "Timesheet Pro".
- `ts_pro_yearly`: auto-renewing yearly. RevenueCat package `$rc_annual`. Listed first on both upgrade screens and preselected (with 7 days free, store state A). If only Weekly has a trial, the upgrade screen right after the first-launch trial screen preselects Weekly.
- `ts_pro_weekly`: auto-renewing weekly. RevenueCat package `$rc_weekly`.
- `ts_pro_lifetime`: non-consumable, one time. RevenueCat package `$rc_lifetime`.
- RevenueCat: entitlement `pro` (attach all three products), offering `default` with the three packages.
- The three products exist in App Store Connect (Dec 9, 2026). Prices and any free trial are set there; the app always shows the price and trial text StoreKit returns through RevenueCat. A free trial shows on whichever plan has one. Brian chose store state A (Dec 9, 2026): Yearly has a 7 day free trial and Weekly a 3 day one, and the store is being set that way. On first launch the trial screen then offers Yearly's 7 days and Yearly is preselected. The app still handles state B (Weekly the only trial): the trial screen offers Weekly's trial and the upgrade screen after it preselects Weekly, so Continue starts that trial. The design renders use the real prices: $29.99 a year with 7 days free, $4.99 a week with 3 days free, $59.99 once; the main renders are state A, and docs/design/after/18-store-* has both states.

## App Review contact and support
- Support URL: https://bkdigitalleads-cmyk.github.io/timesheet/support.html
- Marketing URL: https://bkdigitalleads-cmyk.github.io/timesheet/
- Privacy Policy URL: https://bkdigitalleads-cmyk.github.io/timesheet/privacy.html
- Contact email: bkdigitalleads@gmail.com. Settings in the app has "Email support", which opens Mail with the subject "Timesheet support".

## App Review note (paste into ASC, Notes)
Timesheet is a time clock and timesheet for one person paid by the hour. Tap Clock in at the start of a shift and Clock out at the end; shifts can also be added and changed by hand. The app totals hours by day, week and pay period, splits regular and overtime hours by the rules the user sets, and estimates gross pay from the hourly rate the user types. It is not payroll software, makes no claims about tax, labor law or what an employer owes, and has no employer or team features. There is no account, sign-in or server, no location, and the app makes no network calls of its own (RevenueCat confirms purchases). Everything is stored in SQLite on the device and leaves it only when the user shares or prints a PDF or CSV.

Free: one job, clocking in and out, adding and editing shifts by hand, this week's hours and estimated pay, the quick time card calculator, and the first PDF timesheet. Pro adds more jobs, overtime rules, pay periods and past weeks and periods, every PDF after the first, all CSV export, and the Face ID lock. The upgrade screen opens on adding a second job, turning on overtime, going back to an earlier week or choosing a pay period, a second PDF, any CSV, turning on the lock, and from Settings. Every upgrade screen has a close button (X, top right; on the first-launch one it appears after 3 seconds) and Restore purchases; Restore is also in Settings.

First launch: three short screens, then, only if the Apple ID can still get a free trial, a trial screen and a reminder screen (which asks for notifications for that one reminder), then the upgrade screen. Closing it shows a short sheet ("Timesheet is free.") and the app opens on the Clock tab.

How to test with the bundled sample week: Settings, Add a sample week. It adds five made-up weekday shifts this week (42 hours 17 minutes with unpaid breaks; it sets the job's rate to $18.00 if none is set) and opens the Hours tab. Settings, Remove the sample week takes out exactly those shifts. Then: Clock tab, Clock in, wait a minute, Clock out. Add a shift by hand. Hours, Export timesheet, Share PDF (the first PDF is free). Settings, Overtime, turn it on to see the upgrade screen.

## Screenshots (6.9 inch at 1320x2868 and 6.3 inch at 1206x2622, six each)
Made Dec 15, 2026, from build 2's screens: store/screenshots/6.9 and store/screenshots/6.3, in this order, RGB with no alpha; sizes and md5s in store/screenshots/README.md. A caption at the top on the card stock in Inter Display Bold (SIL OFL, store/fonts), the screen under it with rounded corners, no device frames, no emoji, US dollars and 12 hour times, made-up shifts (a job called Bakery at $18.50 an hour and a second, Mrs. Lee, at $22.00, Dec 7 to 11, 2026), plain zeros. `node store/screenshots.js <dir>` composes them from the app's screens rendered at 1179x2556 in light mode.
1. "Hours Tracker & Timesheet": the Clock tab clocked in, the running time and Clocked in at 8:02 AM (docs/design/after/02-home-clocked-in), `01-hours-tracker-timesheet.png`
2. "Your Week and Your Pay": Hours with this week's bars, regular and overtime hours and estimated gross pay (03-week), `02-week-and-pay.png`
3. "Hand In a Clean Timesheet": Export with the PDF timesheet preview, with Pro (08-pdf-timesheet, Pro), `03-clean-timesheet.png`
4. "A Time Card in Seconds": the quick calculator with five days and the total (07-calculator), `04-time-card-calculator.png`
5. "Overtime Your Way": the Overtime setting, after 8 hours a day or 40 a week at 1.5x (17-overtime), `05-overtime.png`
6. "Every Job, Its Own Rate": the Jobs list and a job with its rate and color (05-job), `06-jobs-and-rates.png`

Purchase review screenshot (for the in-app purchases in App Store Connect): store/screenshots/review/upgrade-screen.png, 1179x2556, the in-app upgrade screen alone (10-upgrade-in-app) with the real prices: $29.99 a year with 7 days free, $4.99 a week with 3 days free, $59.99 once.

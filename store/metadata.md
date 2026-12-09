# Timesheet, App Store metadata (1.0.0)

Everything here is pasted into App Store Connect by Brian and Cowork. No em dashes anywhere, no brand names of other companies or products, no "Unlock", "Premium", "Seamless", "Effortless", "Welcome", "Let's" or exclamation marks. Pay is always "estimated gross pay"; nothing about tax, payroll, what overtime the law requires or what an employer owes, and no employer or team features.

App record: bundle id com.bwk.timesheet, SKU timesheet, ASC app id 6844835745 (eas.json `ascAppId`; the record exists and Apple accepted the name, Dec 9, 2026). RevenueCat public iOS key in app.json `extra.revenueCatApiKeyIos`: placeholder `TODO_COWORK_REVENUECAT_IOS_KEY` until Cowork sends it. Expo project bkdeveloper123/timesheet: app.json `extra.eas.projectId` is the placeholder `TODO_COWORK_EAS_PROJECT_ID` until Cowork sends it.

## Name (27/30)
Timesheet: Work Log & Hours

Home screen name and in-app name (app.json `name`): Timesheet.

## Subtitle (29/30)
Time Card Calculator, Tracker

## Keywords, English (U.S.) (92/100)
clock,in,out,punch,shift,overtime,pay,wage,paycheck,job,employee,timecard,sheet,hourly,break

Rule: no word from the name or the subtitle (timesheet, work, log, hours, time, card, calculator, tracker), no repeats, no brand names. From the starting list in the brief, `schedule` is out (the app does not make schedules, so it would be a keyword for a feature it lacks), `payroll` is out (the app makes no payroll claims), and `out` and `hourly` are in. With the name and subtitle Apple can form: timesheet, time card, time card calculator, hours tracker, work hours, work log, clock in, clock in and out, punch clock, time clock, time sheet, timecard, shift tracker, overtime tracker, overtime calculator, hourly pay, pay calculator, wage calculator, paycheck calculator, work hours tracker, employee timesheet, break tracker.

No keyword research tool was run for this listing (the brief says spend nothing); the fields follow the rules above only. Running the names through a search-volume check before release would be worth it.

## Extra listings indexed for US search
Apple also reads these nine localizations for searches in the US store. Each holds its own English name, subtitle and keyword field, and the English description and promotional text (the app's own text is in English); phrases form only inside one listing.

| Listing | Name | Subtitle | Keywords |
|---|---|---|---|
| Spanish (Mexico) | Hours Tracker: Clock In & Out (29/30) | Shift Log, Overtime and Pay (27/30) | punch,shifts,wage,wages,paycheck,job,employee,timecard,timesheet,sheet,time,card,hour,work,worked (97/100) |
| Arabic | Time Clock: Punch In & Out (26/30) | Work Hours, Breaks, Overtime (28/30) | shift,shifts,pay,wage,wages,paycheck,job,employee,timecard,timesheet,sheet,card,hour,worked,log,calc (100/100) |
| French | Work Hours: Shift Tracker (25/30) | Timesheet, Overtime & Pay Log (29/30) | clock,in,out,punch,shifts,wage,wages,paycheck,job,employee,timecard,sheet,time,card,hour,worked,calc (100/100) |
| Korean | Time Card: Hours Calculator (27/30) | Clock In, Overtime, Gross Pay (29/30) | out,punch,shift,shifts,wage,wages,paycheck,job,employee,timecard,timesheet,sheet,hour,work,worked (97/100) |
| Portuguese (Brazil) | Hours Worked: Time Calculator (29/30) | Timesheet & Shift Pay Tracker (29/30) | clock,in,out,punch,shifts,overtime,wage,wages,paycheck,job,employee,timecard,sheet,card,hour,work (97/100) |
| Russian | Shift Tracker: Work Hours Log (29/30) | Time Clock, Breaks & Overtime (29/30) | in,out,punch,shifts,pay,wage,wages,paycheck,job,employee,timecard,timesheet,sheet,card,hour,worked (98/100) |
| Vietnamese | Overtime Tracker: Hours & Pay (29/30) | Weekly Timesheet, Time Clock (28/30) | in,out,punch,shift,shifts,wage,wages,paycheck,job,employee,timecard,sheet,card,hour,work,worked,log (99/100) |
| Chinese (Simplified) | Punch Clock: Timesheet App (26/30) | Track Work Hours and Wages (26/30) | in,out,shift,shifts,overtime,pay,wage,paycheck,job,employee,timecard,sheet,time,card,hour,worked,log (100/100) |
| Chinese (Traditional) | Hourly Pay: Work Hours Log (26/30) | Time Card, Timesheet & Shifts (29/30) | clock,in,out,punch,shift,overtime,wage,wages,paycheck,job,employee,timecard,sheet,hour,worked,break (99/100) |

Every name and subtitle is at most 30 characters, every keyword field at most 100 bytes with no spaces, and no keyword repeats a word from its own listing's name or subtitle, and no word is in both a listing's name and its subtitle (`npm test` checks all ten listings).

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
Plan; not made yet. A caption at the top on the card stock background in the app's type, the screen under it with rounded corners, no device frames, no emoji, US dollars and 12 hour times, made-up shifts. The purchase review screenshot is the in-app upgrade screen alone at 1179x2556.
1. "Clock In With One Tap": the Clock tab clocked in, the running time and Clocked in at 8:02 AM (docs/design/after/02-home-clocked-in)
2. "Your Week and Your Pay": Hours with this week's bars, regular and overtime hours and estimated gross pay (03-week)
3. "Hand In a Clean Timesheet": Export with the PDF timesheet preview (08-pdf-timesheet)
4. "A Time Card in Seconds": the quick calculator with five days and the total (07-calculator)
5. "Overtime Your Way": the Overtime setting, after 8 hours a day or 40 a week at 1.5x (17-overtime)
6. "Every Job, Its Own Rate": the Jobs list and a job with its rate and color (05-job)

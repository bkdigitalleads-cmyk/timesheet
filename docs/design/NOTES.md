# Timesheet design notes (1.0.0, Dec 9, 2026; build 2, Dec 13, 2026)

## Concept: the time card

The person opening this app is on their way in or out of a shift, often with a coat half on: a barista, a home aide, a warehouse temp, a sitter, a tutor paid by the hour. They open it for five seconds at the start and five at the end, and once a week to see the total and hand in a timesheet. The model is the paper time card in the rack by the door and the clock that stamps it: plain card stock, black ink, times printed in a mono face, and one stamp of red on the thing to do. Every text color is at least 4.5:1 on its background in both themes.

- The screen is card stock, #F4F1EA. Cards (grouped rows, sheets) are a lighter stock, #FFFDF8, with a 1 px edge and 14 point corners, cut like card rather than rounded like pills. Ink is #16130F.
- One accent, stamp vermilion (#C2361B, white lettering at about 5.5:1), and it means "do this": the Clock in button, the one main button on a screen, and today's bar. Picked options are solid ink. Clocked in, the big button turns solid ink with a check mark, so "in" and "out" cannot be mistaken at a glance. Job colors (slate, moss, plum, ochre, lagoon, clay) are data: a dot or a bar, never decoration. There is no warning color; a problem is said in words.
- Type: DM Mono Plain Zero for every time, total and label, so a running clock never jitters sideways and columns line up like a time clock's print. It is DM Mono (SIL OFL, assets/fonts) with a plain zero since build 2, because the slashed zero read as another character in 8:00, 0m and $0.00 on screen and on the PDF; DM Mono has no plain alternate, so store/plainzero.py rebuilds the zero from the font's own outlines and renames the font (the released files are in store/fonts, for the record and for the icon, which keeps its capital O). Prices on the upgrade screen are in the system font, bold with tabular figures, because the mono face set a wide gap around the point ($29 . 99). Titles and sentences are the system font, which follows Dynamic Type. Labels over groups are spaced mono capitals, like the printed headings on a card.
- The Clock in button is the hero: a 188 point slab across the screen. Clocked in, the running time sits over it at 64 points with "Clocked in at 8:02 AM." under it, and the unpaid break is one tap on a row of chips below.
- Hours, the week: seven bars scaled to the longest day or 10 hours, whichever is more, so a light week looks light; today's bar is vermilion. Totals are Regular, Overtime (with the multiplier) and Gross pay with an asterisk and the estimate line under it.
- The PDF timesheet is a plain ruled form: the person's name, the job, the period and the rate at the top left, a totals box top right, every date of the period in rows (empty dates stay as empty rows, so a missing day is visible), alternate weeks banded, a +1 on an end time that falls the next day, the notes wrapped to two lines, the estimate note, and lines to sign. Nothing of ours is on it: no app name in the page, the file's creator and producer are empty. The preview on screen is the same drawing (src/ui/PageView.tsx) with the same fonts.
- The banner ("Saved as PDF.") takes its own space between the screen and the tab bar (at the foot of a pushed screen, above a sheet's footer, above the upgrade screen's plans), so it never covers the header or a button; a tap dismisses it. Build 1 floated it over the top and covered the back arrow.
- The upgrade screen is a cover drawn in the app, not an iOS modal (build 2): mounted last, it fades in over everything but the Face ID cover.
- Times type without a colon (815 shows 8:15 as it is typed). A tap on the date in the shift editor opens a month grid drawn in the app, under the date; the day arrows stay.
- Controls: every control is at least 48 points, the main button 56. A disabled button still answers a tap by saying why ("No finished shifts for this job in this period.", "Timesheet keeps one job. Rename this one instead."). The Continue button on the upgrade screen and the export buttons show a spinner while they work and a check mark when done ("Saved as PDF").
- Dark follows the system: a night shift board. The stock goes to #12100D, cards to #1C1915, ink to warm #F3EEE4, and the vermilion lifts to #FF7452 with dark lettering. The PDF preview stays white, because that is what prints.
- Motion is quiet: sheets fade; a firm tap on Clock in and out, a light one on picks, a success tap on saves.

Nothing here is Barometer's or an account app's: no enamel dial, no teal, no Archivo, no pills, no ledger greens. The kit has its own names (src/ui/Kit.tsx: Press, Punch, Main, Ghost, Round, Switcher, Card, Line, Flip, Heading, Fine, Tag, Input, Bar, Banner, Sheet, Swatch; src/ui/Fields.tsx: TimeField, DayStepper, MonthGrid, Stepper, Chips; plus Bars, PageView and Glyph).

## Renders

`after/` holds the screens the brief asks for, 393x852 points at 2x, light and dark, from a throwaway web copy of the app (not in the repo): the real App.tsx, screens, kit and PDF layout on react-native-web, with the database swapped for an in-memory copy of src/db/repo.ts seeded with a made-up week (a job called Bakery at $18.50 an hour, Monday to Thursday, Dec 7 to 10, 2026, and for the Pro screens a second job, Mrs. Lee at $22.00, overtime after 8 hours a day or 40 a week at 1.5x, and pay periods twice a month), a stubbed store with the real App Store prices, $29.99 a year, $4.99 a week with 3 days free and $59.99 once, in store state A (Yearly 7 days free and Weekly 3 days free, Brian's choice of Dec 9, 2026) unless the name says B (Yearly has no trial), a drawn status bar and the clock starting at Friday, Dec 11, 2026, 9:41 AM in New York (it runs, so the fades show; a pinned clock froze them). The stubbed store reports Yearly's trial as StoreKit does, one week, so the renders show how it reads: 7 days. Haptics, Dynamic Type, VoiceOver, Face ID, the iOS switch and the share and print sheets are not visible in them.

1. `01-home-clocked-out`: Clock in, the last shift, this week with estimated gross
2. `02-home-clocked-in`: the running time, Clocked in at 8:02 AM, Clock out, the unpaid break chips
3. `03-week`: Hours on Pro, this week, all jobs, regular, overtime and gross pay with the estimate line
4. `04-add-shift`: adding a shift by hand, 7:30 AM to 3:45 PM with a 30 minute break and a note
5. `05-job`: a job, its name, rate and color
6. `06-pay-period`: pay period, twice a month on the 1st and 16th, with this period and the next
7. `07-calculator`: the quick calculator with five days, one ending the next morning, and the rate
8. `08-pdf-timesheet`: Export with the PDF timesheet preview, the first PDF free
9. `09-upgrade-onboarding`: the onboarding upgrade screen, close button showing (it appears after 3 seconds)
10. `10-upgrade-in-app`: the in-app upgrade screen opened by turning on overtime
11. `11-settings`: Settings on the free plan (locks on the Pro rows)
    `11-settings-pro`: Settings on Pro, with the overtime summary "After 8h a day or 40h a week, 1.5x"
12. `12` to `14`: onboarding, the three value screens; `15-trial`: the trial screen
13. `16-week-free-past`: the upgrade screen opened by going back a week on the free plan
14. `17-overtime`: Overtime on Pro, after 8h a day or 40h a week at 1.5x (screenshot 5); limits show whole hours as 8h and 40h, minutes only when not zero (37h 30m)
15. `18-store-A-yearly-7-days-free-*` and `18-store-B-yearly-no-trial-*`: for Brian to pick the store state. Each has `1-trial` (the first-launch trial screen), `2-upgrade-onboarding` (the upgrade screen right after it) and `3-upgrade-in-app` (opened by turning on overtime). A: the trial screen offers Yearly's 7 days and Yearly is preselected. B: the trial screen offers Weekly's 3 days and the onboarding upgrade screen preselects Weekly, so Continue starts the trial just offered; the in-app screen still opens on Yearly. The order is Yearly, Weekly, Lifetime in both. `09`, `10`, `15` and `16` are store state A, the main ones. Brian chose A on Dec 9, 2026; the B set stays because the code still handles B.
16. Build 2 (Dec 13, 2026). Every scene re-rendered, light and dark (the plain zero changes every screen; 7 days in place of 1 week; prices in the text face; the week start in one row; intro page 1 says Clock in and out with one tap), plus new ones: `07-calculator-empty` (no example times in the first row; the format in the line above), `19-banner-pushed-screen`, `19-banner-tab` and `19-banner-sheet` (the banner in its own space, the back arrow and every button clear), `20-month-calendar` (the shift editor's date open on November with the 16th picked), `21-time-typed-815` (815 and 430 typed, showing 8:15 and 4:30), `22-export-empty` (No finished shifts for this job in this period. on the screen) and `23-store-no-answer` (after 10 seconds with no App Store: the message and Try again). The website's screenshots follow. `sample-timesheet.pdf` and `.png` are the real PDF from the app's code and fonts (`node store/sample-pdf.mjs`).

The upgrade screen is Attend's layout (bkdigitalleads-cmyk/attend main): only the headline and the feature list scroll; the plans, Continue and the legal lines are in a bar pinned outside the scroll area, Yearly first and preselected, then Weekly, then Lifetime. If the list runs past the fold the scroll bar flashes once; text in the bar grows at most 1.3 times with large Dynamic Type.

## Icon

**Chosen (Dec 10, 2026): round 2b, Clock on the timesheet.** `docs/design/icon-options.png` is round 2: three concepts, each large and at 60 px on a light and a dark wallpaper. `CHOSEN = 'sheet'` in `store/icon.js`, and `node store/icon.js` writes it to every shipped file (with `CHOSEN = null` it would write the old plain stand-in tile):

- `assets/icon.png`: 1024x1024, RGB with no alpha channel, square corners (iOS rounds them)
- `assets/android-icon-foreground.png`
- `assets/splash-icon.png` and `splash-icon-dark.png`: the tile with rounded corners on the card stock (light) or near-black (dark) splash
- `assets/favicon.png`, `docs/apple-touch-icon.png` (180, square) and `docs/icon-512.png` (rounded with clear corners), the logo on every website page

Round 2 (Dec 9, 2026) is built on one idea, "the hours I worked". Bold and flat, three colors each (ink, card stock, stamp vermilion), no gradients, and nothing finer than the hour marks so it holds at 60 px:

- a. Nine to five (`shift`): a card-stock face on ink with the stretch from 9 to 5 filled as one solid vermilion wedge and four hour marks. No hands; the shift is the mark, so it does not read as a stock clock or alarm.
- b. Clock on the timesheet (`sheet`): a ruled card-stock sheet on vermilion with an ink clock at five o'clock sitting on its lower right corner.
- c. In and out (`punched`): a time card on ink with two punched times in large DM Mono numerals, 9:00 in ink and 5:00 in vermilion. DM Mono's zero is slashed, so its capital O stands in for the zeros; at 60 px they read as zeros, not as a crossed-out sign.

Round 1 (`docs/design/icon-options-round1.png`, redrawn by `node store/icon.js options round1`): Time card, Punch clock and The week. Brian passed on all three: the card read as a notes app, the punch clock as an alarm or timer, the week as a stocks or analytics app.

No letters, no other app's clock or brand mark. The Android adaptive icon background is the tile's vermilion, #C2361B. The og-image does not show the icon (a title, three lines and two screens), so it is unchanged.

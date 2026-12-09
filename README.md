# Timesheet

A time clock and timesheet for iPhone for people paid by the hour: clock in and out with one tap, shifts by hand with unpaid breaks, jobs with their own rate and color, this week's hours and estimated gross pay, pay periods, overtime rules, a quick time card calculator, and a PDF and CSV timesheet. No account, no server, no sync.

Expo SDK 57, React Native, TypeScript. See CLAUDE.md for how it is built and shipped, NOTES.md for the change log and the TestFlight checklist, docs/design/NOTES.md for the design, and store/metadata.md for the App Store listing.

    npm install
    npx tsc --noEmit
    npm test
    npx expo export --platform ios

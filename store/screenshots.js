// App Store screenshots for Timesheet, composed with Playwright (Chromium).
// `node store/screenshots.js <raw dir>` reads the app's screens, rendered at
// 393x852 points at 3x (1179x2556) in light mode from the web copy of the app
// (made-up shifts, the real App Store prices), and writes:
//   store/screenshots/6.9/  six at 1320x2868 (6.9 inch)
//   store/screenshots/6.3/  six at 1206x2622 (6.3 inch)
//   store/screenshots/review/upgrade-screen.png  the in-app upgrade screen alone, 1179x2556
// A caption on the card stock at the top in Inter Display Bold (SIL OFL,
// store/fonts), the screen under it with rounded corners and a 1 point edge,
// no device frame. Every file is RGB with no alpha (checked after writing).
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'store/screenshots');
const STOCK = '#F4F1EA';
const INK = '#16130F';
const RULE = '#DDD7CB';

/** Caption, raw screen, file name. Caption 1 carries the main keyword. */
const SHOTS = [
  ['Hours Tracker & Timesheet', '02-home-clocked-in-light.png', '01-hours-tracker-timesheet.png'],
  ['Your Week and Your Pay', '03-week-light.png', '02-week-and-pay.png'],
  ['Hand In a Clean Timesheet', '08-pdf-timesheet-pro-light.png', '03-clean-timesheet.png'],
  ['A Time Card in Seconds', '07-calculator-light.png', '04-time-card-calculator.png'],
  ['Overtime Your Way', '17-overtime-light.png', '05-overtime.png'],
  ['Every Job, Its Own Rate', '05-job-light.png', '06-jobs-and-rates.png'],
];
const SIZES = [['6.9', 1320, 2868], ['6.3', 1206, 2622]];
const REVIEW = '10-upgrade-in-app-light.png';

const font = fs.readFileSync(path.join(ROOT, 'store/fonts/InterDisplay-Bold.otf')).toString('base64');

/** One screenshot, laid out on a 1320 wide grid and scaled to the width asked. */
function page(caption, png, w, h) {
  const k = w / 1320;
  const shotW = 1000 * k;
  const shotH = (shotW * 852) / 393;
  const top = h - shotH - 100 * k;
  return `<!doctype html><html><head><style>
@font-face { font-family: Caption; src: url(data:font/otf;base64,${font}); }
html, body { margin: 0; width: ${w}px; height: ${h}px; background: ${STOCK}; overflow: hidden; }
h1 { position: absolute; left: ${80 * k}px; right: ${80 * k}px; top: 0; height: ${top}px; margin: 0;
  display: flex; align-items: center; justify-content: center; text-align: center; text-wrap: balance;
  font: ${124 * k}px/1.04 Caption; letter-spacing: ${-2.5 * k}px; color: ${INK}; padding-top: ${20 * k}px; box-sizing: border-box; }
img { position: absolute; left: ${(w - shotW) / 2}px; top: ${top}px; width: ${shotW}px; height: ${shotH}px;
  border-radius: ${140 * k}px; outline: ${3 * k}px solid ${RULE}; box-shadow: 0 ${30 * k}px ${80 * k}px rgba(22, 19, 15, 0.14); }
</style></head><body><h1>${caption.replace('&', '&amp;')}</h1><img src="data:image/png;base64,${png.toString('base64')}"></body></html>`;
}

/** Width, height and color type from a PNG header: 2 is RGB, 6 is RGB with alpha. */
function pngInfo(file) {
  const b = fs.readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), colorType: b[25] };
}

(async () => {
  const raw = process.argv[2];
  if (!raw) throw new Error('Usage: node store/screenshots.js <dir of 1179x2556 screens>');
  const b = await chromium.launch();
  const written = [];
  for (const [dir, w, h] of SIZES) {
    fs.mkdirSync(path.join(OUT, dir), { recursive: true });
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const p = await ctx.newPage();
    for (const [caption, src, name] of SHOTS) {
      await p.setContent(page(caption, fs.readFileSync(path.join(raw, src)), w, h));
      await p.evaluate(() => document.fonts.ready);
      const file = path.join(OUT, dir, name);
      await p.screenshot({ path: file });
      written.push([file, w, h]);
    }
    await ctx.close();
  }
  fs.mkdirSync(path.join(OUT, 'review'), { recursive: true });
  const review = path.join(OUT, 'review/upgrade-screen.png');
  fs.copyFileSync(path.join(raw, REVIEW), review);
  written.push([review, 1179, 2556]);
  await b.close();
  for (const [file, w, h] of written) {
    const i = pngInfo(file);
    if (i.w !== w || i.h !== h || i.colorType !== 2) throw new Error(`${file}: ${i.w}x${i.h}, color type ${i.colorType}`);
    console.log(path.relative(ROOT, file), `${i.w}x${i.h} RGB`);
  }
})();

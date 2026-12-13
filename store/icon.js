// Icon concepts for Timesheet, drawn as SVG and rendered with Playwright
// (Chromium). `node store/icon.js options` writes docs/design/icon-options.png
// (round 2): each concept large, and at 60 px on a light and a dark
// wallpaper. `node store/icon.js options round1` redraws the first round,
// docs/design/icon-options-round1.png (all three passed on, Dec 9, 2026:
// the card read as a notes app, the punch clock as an alarm or timer, the
// week as a stocks app).
// `node store/icon.js` writes the shipped icon files from CHOSEN: 'sheet',
// round 2b, Clock on the timesheet (Brian's pick, Dec 10, 2026). With CHOSEN
// null a plain stand-in tile (card stock with a vermilion square) is written.
// Round 2 is built on one idea, "the hours I worked": bold and flat, two or
// three colors, no gradients, nothing that turns to mush at 60 px, and not a
// stock clock or alarm. No letters, no brand marks; round 2c has numerals.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const CHOSEN = 'sheet';

const ROOT = path.join(__dirname, '..');
const STOCK = '#F4F1EA';
const CARD = '#FFFDF8';
const INK = '#16130F';
const STAMP = '#C2361B';
const NIGHT = '#12100D';

const ROUND1 = {
  // 1. Time card: a card in the rack, ruled rows, today's row stamped in vermilion, the notch at the top.
  card: () => `
    <rect width="1024" height="1024" fill="${INK}"/>
    <g transform="rotate(-6 512 540)">
      <path d="M262 150 H762 V900 H262 Z" fill="${CARD}"/>
      <path d="M452 150 a60 60 0 0 0 120 0 Z" fill="${INK}"/>
      ${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="322" y="${330 + i * 90}" width="380" height="14" rx="3" fill="#D9D3C6"/>`).join('')}
      <rect x="310" y="${330 + 3 * 90 - 26}" width="404" height="66" rx="8" fill="${STAMP}"/>
      <rect x="322" y="236" width="180" height="22" rx="4" fill="${INK}"/>
    </g>`,
  // 2. Punch clock: a vermilion tile, a cream face with two ink hands at eight o'clock, and the slot the card goes in.
  punch: () => `
    <rect width="1024" height="1024" fill="${STAMP}"/>
    <circle cx="512" cy="430" r="285" fill="${CARD}"/>
    ${Array.from({ length: 12 }, (_, i) => {
      const a = (i * 30 * Math.PI) / 180;
      const r1 = i % 3 === 0 ? 205 : 230;
      return `<line x1="${512 + r1 * Math.sin(a)}" y1="${430 - r1 * Math.cos(a)}" x2="${512 + 255 * Math.sin(a)}" y2="${430 - 255 * Math.cos(a)}" stroke="${INK}" stroke-width="${i % 3 === 0 ? 22 : 12}" stroke-linecap="square"/>`;
    }).join('')}
    <line x1="512" y1="430" x2="${512 + 150 * Math.sin((240 * Math.PI) / 180)}" y2="${430 - 150 * Math.cos((240 * Math.PI) / 180)}" stroke="${INK}" stroke-width="34" stroke-linecap="square"/>
    <line x1="512" y1="430" x2="512" y2="225" stroke="${INK}" stroke-width="22" stroke-linecap="square"/>
    <circle cx="512" cy="430" r="30" fill="${INK}"/>
    <rect x="292" y="790" width="440" height="56" rx="10" fill="${INK}"/>`,
  // 3. The week: seven ink bars on card stock, the last one stamped, like the Hours tab.
  week: () => `
    <rect width="1024" height="1024" fill="${STOCK}"/>
    ${[300, 420, 360, 470, 330, 150, 520]
      .map((h, i) => `<rect x="${172 + i * 100}" y="${800 - h}" width="64" height="${h}" rx="10" fill="${i === 6 ? STAMP : INK}"/>`)
      .join('')}
    <rect x="152" y="836" width="720" height="18" rx="4" fill="${INK}"/>`,
};

const RULE = '#D9D3C6';
/** A point on a clock face: hours clockwise from 12. */
const at = (cx, cy, r, hour) => {
  const a = (hour * 30 * Math.PI) / 180;
  return [cx + r * Math.sin(a), cy - r * Math.cos(a)];
};
const ticks = (cx, cy, r1, r2, major, color, w1, w2) =>
  Array.from({ length: 12 }, (_, i) => {
    const big = i % 3 === 0;
    const [x1, y1] = at(cx, cy, big ? major : r1, i);
    const [x2, y2] = at(cx, cy, r2, i);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${big ? w1 : w2}" stroke-linecap="butt"/>`;
  }).join('');

const CONCEPTS = {
  // a. Nine to five: a card-stock face on ink, the stretch from 9 to 5 one solid vermilion wedge, hour marks round the rim. No hands: the shift is the mark.
  shift: () => {
    const [x9, y9] = at(512, 512, 318, 9);
    const [x5, y5] = at(512, 512, 318, 5);
    return `
    <rect width="1024" height="1024" fill="${INK}"/>
    <circle cx="512" cy="512" r="400" fill="${CARD}"/>
    <path d="M512 512 L${x9} ${y9} A318 318 0 1 1 ${x5} ${y5} Z" fill="${STAMP}"/>
    ${ticks(512, 512, 372, 378, 336, INK, 30, 0.001)}
    <circle cx="512" cy="512" r="34" fill="${INK}"/>`;
  },
  // b. Clock on the timesheet: a ruled sheet on vermilion, an ink clock with card-stock hands at five sitting on its lower right corner.
  sheet: () => {
    const [hx, hy] = at(690, 690, 105, 5);
    const [mx, my] = at(690, 690, 150, 0);
    return `
    <rect width="1024" height="1024" fill="${STAMP}"/>
    <g transform="rotate(-5 470 470)">
      <rect x="168" y="150" width="584" height="660" rx="22" fill="${CARD}"/>
      <rect x="228" y="226" width="230" height="34" rx="6" fill="${INK}"/>
      ${[0, 1, 2, 3].map((i) => `<rect x="228" y="${330 + i * 96}" width="${i % 2 ? 300 : 380}" height="30" rx="6" fill="${INK}"/>`).join('')}
    </g>
    <circle cx="690" cy="690" r="252" fill="${STAMP}"/>
    <circle cx="690" cy="690" r="224" fill="${INK}"/>
    ${ticks(690, 690, 188, 204, 174, CARD, 18, 0.001)}
    <line x1="690" y1="690" x2="${hx}" y2="${hy}" stroke="${CARD}" stroke-width="32" stroke-linecap="round"/>
    <line x1="690" y1="690" x2="${mx}" y2="${my}" stroke="${CARD}" stroke-width="22" stroke-linecap="round"/>
    <circle cx="690" cy="690" r="26" fill="${CARD}"/>`;
  },
  // c. In and out: a time card on ink with two punched times in large mono numerals, in at 9:00 in ink, out at 5:00 in vermilion.
  // DM Mono's zero is slashed; its capital O stands in for the zeros so they read as zeros at 60 px, not as a crossed-out sign.
  punched: () => `
    <rect width="1024" height="1024" fill="${INK}"/>
    <rect x="150" y="118" width="724" height="788" rx="30" fill="${CARD}"/>
    <path d="M452 118 a60 60 0 0 0 120 0 Z" fill="${INK}"/>
    <rect x="214" y="250" width="596" height="10" rx="4" fill="${RULE}"/>
    <text x="512" y="490" text-anchor="middle" font-family="IconMono" font-size="236" fill="${INK}" letter-spacing="-8">9:OO</text>
    <rect x="214" y="560" width="596" height="10" rx="4" fill="${RULE}"/>
    <text x="512" y="800" text-anchor="middle" font-family="IconMono" font-size="236" fill="${STAMP}" letter-spacing="-8">5:OO</text>`,
};

/** DM Mono Medium as released (SIL OFL, store/fonts; the icon keeps its slashed-zero source, and uses capital O), inlined so the numerals render the same everywhere. */
const FONT = `<style>@font-face{font-family:IconMono;src:url(data:font/ttf;base64,${fs.readFileSync(path.join(__dirname, '..', 'store/fonts/DMMono-Medium.ttf')).toString('base64')}) format('truetype')}</style>`;

/** Until Brian picks: card stock with a plain vermilion square. Not a concept, just something to build with. */
const STAND_IN = () => `<rect width="1024" height="1024" fill="${STOCK}"/><rect x="312" y="312" width="400" height="400" rx="48" fill="${STAMP}"/>`;

const svg = (inner, size = 1024, round = 0) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024"><defs><clipPath id="c"><rect width="1024" height="1024" rx="${round}"/></clipPath></defs><g clip-path="url(#c)">${inner}</g></svg>`;

async function shoot(page, html, w, h, out, transparent = false) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<html><head>${FONT}</head><body style="margin:0;background:${transparent ? 'transparent' : '#FFFFFF'}">${html}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: out, omitBackground: transparent });
}

async function options(page, round1 = false) {
  const set = round1 ? ROUND1 : CONCEPTS;
  const names = Object.keys(set);
  const title = round1
    ? { card: '1. Time card', punch: '2. Punch clock', week: '3. The week' }
    : { shift: 'a. Nine to five', sheet: 'b. Clock on the timesheet', punched: 'c. In and out' };
  const cell = (n) => `
    <div style="width:420px;display:flex;flex-direction:column;align-items:center;gap:18px;font:600 22px -apple-system,Helvetica,Arial;color:#16130F">
      ${svg(set[n](), 360, 230)}
      <div>${title[n]}</div>
      <div style="display:flex;gap:16px">
        <div style="background:#DDE3E8;padding:22px;border-radius:18px">${svg(set[n](), 60, 230)}</div>
        <div style="background:#1C1F24;padding:22px;border-radius:18px">${svg(set[n](), 60, 230)}</div>
      </div>
    </div>`;
  const html = `<div style="display:flex;gap:20px;padding:40px;background:#F6F4EF;width:1340px">${names.map(cell).join('')}</div>`;
  await shoot(page, html, 1420, 640, path.join(ROOT, round1 ? 'docs/design/icon-options-round1.png' : 'docs/design/icon-options.png'));
}

async function shipped(page) {
  const inner = CHOSEN ? CONCEPTS[CHOSEN]() : STAND_IN();
  await shoot(page, svg(inner, 1024, 0), 1024, 1024, path.join(ROOT, 'assets/icon.png'));
  await shoot(page, svg(inner, 1024, 0), 1024, 1024, path.join(ROOT, 'assets/android-icon-foreground.png'));
  await shoot(page, `<div style="width:512px;height:512px;background:${STOCK};display:flex;align-items:center;justify-content:center">${svg(inner, 320, 72)}</div>`, 512, 512, path.join(ROOT, 'assets/splash-icon.png'));
  await shoot(page, `<div style="width:512px;height:512px;background:${NIGHT};display:flex;align-items:center;justify-content:center">${svg(inner, 320, 72)}</div>`, 512, 512, path.join(ROOT, 'assets/splash-icon-dark.png'));
  await shoot(page, svg(inner, 48, 0), 48, 48, path.join(ROOT, 'assets/favicon.png'));
  await shoot(page, svg(inner, 180, 0), 180, 180, path.join(ROOT, 'docs/apple-touch-icon.png'));
  // The website logo: rounded, with clear corners so it sits on the light and the dark page.
  await shoot(page, svg(inner, 512, 112), 512, 512, path.join(ROOT, 'docs/icon-512.png'), true);
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  if (process.argv[2] === 'options') await options(page, process.argv[3] === 'round1');
  else await shipped(page);
  await browser.close();
})();

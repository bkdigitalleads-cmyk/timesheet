// Icon concepts for Timesheet, drawn as SVG and rendered with Playwright
// (Chromium). `node store/icon.js options` writes docs/design/icon-options.png:
// each concept large, and at 60 px on a light and a dark wallpaper.
// `node store/icon.js` writes the shipped icon files from CHOSEN. Brian picks;
// until then CHOSEN is null and a plain stand-in tile (card stock with a
// vermilion square) is written, so the project builds.
// No letters, no numbers, no brand marks, no other app's clock.
const path = require('path');
const { chromium } = require('playwright');

const CHOSEN = null;

const ROOT = path.join(__dirname, '..');
const STOCK = '#F4F1EA';
const CARD = '#FFFDF8';
const INK = '#16130F';
const STAMP = '#C2361B';
const NIGHT = '#12100D';

const CONCEPTS = {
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

/** Until Brian picks: card stock with a plain vermilion square. Not a concept, just something to build with. */
const STAND_IN = () => `<rect width="1024" height="1024" fill="${STOCK}"/><rect x="312" y="312" width="400" height="400" rx="48" fill="${STAMP}"/>`;

const svg = (inner, size = 1024, round = 0) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024"><defs><clipPath id="c"><rect width="1024" height="1024" rx="${round}"/></clipPath></defs><g clip-path="url(#c)">${inner}</g></svg>`;

async function shoot(page, html, w, h, out, transparent = false) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<html><body style="margin:0;background:${transparent ? 'transparent' : '#FFFFFF'}">${html}</body></html>`);
  await page.screenshot({ path: out, omitBackground: transparent });
}

async function options(page) {
  const names = Object.keys(CONCEPTS);
  const title = { card: '1. Time card', punch: '2. Punch clock', week: '3. The week' };
  const cell = (n) => `
    <div style="width:420px;display:flex;flex-direction:column;align-items:center;gap:18px;font:600 22px -apple-system,Helvetica,Arial;color:#16130F">
      ${svg(CONCEPTS[n](), 360, 230)}
      <div>${title[n]}</div>
      <div style="display:flex;gap:16px">
        <div style="background:#DDE3E8;padding:22px;border-radius:18px">${svg(CONCEPTS[n](), 60, 230)}</div>
        <div style="background:#1C1F24;padding:22px;border-radius:18px">${svg(CONCEPTS[n](), 60, 230)}</div>
      </div>
    </div>`;
  const html = `<div style="display:flex;gap:20px;padding:40px;background:#F6F4EF;width:1340px">${names.map(cell).join('')}</div>`;
  await shoot(page, html, 1420, 640, path.join(ROOT, 'docs/design/icon-options.png'));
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
  if (process.argv[2] === 'options') await options(page);
  else await shipped(page);
  await browser.close();
})();

// Dev helper: screenshots the page at scroll stops. node scripts/shots.mjs <out> <w> <h> [reduced] [stops...]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const [,, out = 'lab/desk', w = '1440', h = '900', rm = '0', ...stopsArg] = process.argv;
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const mobile = +w < 800;
const ctx = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, reducedMotion: rm === '1' ? 'reduce' : 'no-preference', hasTouch: mobile, isMobile: mobile });
const p = await ctx.newPage();
const errs = [];
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
await p.goto('http://localhost:5173/', { waitUntil: 'load' });
await p.waitForTimeout(rm === '1' ? 800 : 1200);
await p.screenshot({ path: `${out}/00-loader.png` });
await p.waitForTimeout(rm === '1' ? 200 : +(process.env.WAIT || 6500));
const H = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
const stops = stopsArg.length ? stopsArg.map(Number) : Array.from({ length: 24 }, (_, i) => i / 23);
let i = 1;
for (const s of stops) {
  const y = Math.round(s * H);
  await p.evaluate((y) => (window.__scroll ? window.__scroll(y) : window.scrollTo(0, y)), y);
  await p.waitForTimeout(900);
  await p.screenshot({ path: `${out}/${String(i++).padStart(2, '0')}-${y}.png` });
}
console.log('height', H, 'errors:', errs.length ? errs.join('\n') : 'none');
await b.close();

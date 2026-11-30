// Renders og.jpg + PNG icons via headless Chrome. Needs the dev server running on :5173.
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.goto('http://localhost:5173/scripts/og.html', { waitUntil: 'networkidle' });
await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
await p.locator('.og').screenshot({ path: 'public/og.jpg', type: 'jpeg', quality: 88 });
for (const [size, name] of [[180, 'apple-touch-icon.png'], [32, 'favicon-32.png'], [512, 'icon-512.png']]) {
  await p.setViewportSize({ width: size, height: size });
  await p.setContent(`<html><body style="margin:0;background:transparent"><img src="http://localhost:5173/favicon.svg" style="width:${size}px;height:${size}px;display:block"></body></html>`);
  await p.waitForTimeout(200);
  await p.screenshot({ path: 'public/' + name, omitBackground: true });
}
await b.close(); console.log('ok');

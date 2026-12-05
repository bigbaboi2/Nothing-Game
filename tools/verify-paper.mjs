import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync } from 'node:fs';

const candidates = [process.env.PAPER_BROWSER, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const executablePath = candidates.find(existsSync);
if (!executablePath) throw new Error('Set PAPER_BROWSER to a Chrome or Edge executable.');
const server = await createServer({ configFile: 'vite.config.js', server: { host: '127.0.0.1', port: 0, open: false } });
let browser;
try {
  await server.listen();
  const port = server.httpServer.address().port;
  browser = await chromium.launch({ executablePath, headless: true, args: ['--enable-webgl', '--ignore-gpu-blocklist', '--mute-audio'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${port}/?quality=med&capture=1`, { timeout: 90000 });
  await page.waitForFunction(() => window.__paperCapture, { timeout: 120000 });
  await page.evaluate(() => window.__paperCapture.settle());
  mkdirSync('report/paper-visual', { recursive: true });
  await page.screenshot({ path: 'report/paper-visual/day.png', timeout: 120000 });
  const before = await page.evaluate(() => window.__paperCapture.getState());
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(3000);
  await page.keyboard.up('ArrowUp');
  await page.waitForFunction(() => window.__paperCapture.getState().audio === 'running', { timeout: 15000 });
  const after = await page.evaluate(() => window.__paperCapture.getState());
  if (Math.hypot(after.traveller.x - before.traveller.x, after.traveller.z - before.traveller.z) < 0.1) throw new Error('Traveller did not move.');
  await page.evaluate(() => window.__paperCapture.setNight(true));
  await page.screenshot({ path: 'report/paper-visual/night.png', timeout: 120000 });
  await page.keyboard.press('F4');
  if (!(await page.locator('#pt-settings-backdrop').evaluate(el => el.classList.contains('open')))) throw new Error('Settings did not open.');
  await page.keyboard.press('F4');
  await page.keyboard.press('Tab');
  if (!(await page.evaluate(() => window.__paperCapture.getState().mapOpen))) throw new Error('Map did not open.');
  await page.keyboard.press('Tab');
  if (await page.evaluate(() => window.__paperCapture.getState().mapOpen)) throw new Error('Map did not close.');
  await page.keyboard.press('F4');
  await page.locator('#pt-grove-btn').click();
  await page.waitForSelector('html[data-grove=ready]');
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>Boolean(window.__paperCapture));
  if (errors.length) throw new Error(errors.join('\n'));
  console.log('Visual check passed: day, night, walking, audio context, map and settings; no browser errors.');
} finally {
  if (browser) await browser.close();
  await server.close();
}


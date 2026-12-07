import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..', '..');
const PORT = 4193, BASE = `http://127.0.0.1:${PORT}`;
const DB = { schemaVersion: 6, profile: { sex: 'm', age: 30, w: 80, h: 180, goal: 'gain', act: 1.375 }, settings: { mode: 'auto', maxR: 16, pct: 2, deload: 0, rest: 90, theme: 'light', hintLevel: 'short' }, kcalGoal: null, progStart: '2026-11-01', activeDay: 0, lastBackupAt: null, program: { name: 'T', id: 't', days: [{ n: 'A', ex: [{ n: 'Жим', eq: 'bar', sets: 3, minR: 8, maxR: 10, w: 60 }] }] }, log: [], foods: [], diary: {}, bw: [], notes: {}, swaps: {}, onb: { quiz: 1, prog: 1, food: 1, work: 1 } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function wait() { for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE + '/healthz')).ok) return; } catch {} await sleep(150); } throw new Error('no server'); }
const server = spawn(process.execPath, [path.join(ROOT, 'scripts/serve.js')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
let browser;
try {
  await wait(); browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ru-RU' });
  await ctx.addInitScript(db => localStorage.setItem('gymbook.v1', JSON.stringify(db)), DB);
  const page = await ctx.newPage();
  const t0 = Date.now();
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  const load = Date.now() - t0;
  const nav = await page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return { domContentLoaded: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), transfer: n.transferSize }; });
  const tabSwitch = [];
  for (const t of ['work', 'food', 'stat', 'prog', 'home']) {
    const s = Date.now();
    await page.locator(`.bnav button:has-text("${t === 'home' ? 'Главная' : t === 'work' ? 'Тренировка' : t === 'food' ? 'Питание' : t === 'stat' ? 'Прогресс' : 'Программы'}")`).click();
    await page.waitForTimeout(30);
    tabSwitch.push({ tab: t, ms: Date.now() - s });
  }
  // localStorage размер для ~1000 тренировок с подходами
  const log = Array.from({ length: 1000 }, (_, i) => ({ d: `2025-${String(1 + (i % 12)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`, day: 'A', finished: true, items: [{ n: 'Жим', w: 60, r: 8, s: 3, done: true, k: 'k' + i, setsLog: [{ w: 60, r: 8 }, { w: 60, r: 8 }, { w: 60, r: 8 }] }] }));
  const bytes = new TextEncoder().encode(JSON.stringify({ ...DB, log })).length;
  fs.writeFileSync(path.join(ROOT, 'docs/audit/perf-probe.json'), JSON.stringify({ loadMs: load, nav, tabSwitch, storage1000WorkoutsKB: +(bytes / 1024).toFixed(1) }, null, 2));
  console.log(JSON.stringify({ loadMs: load, nav, tabSwitch, storage1000WorkoutsKB: +(bytes / 1024).toFixed(1) }));
} finally { if (browser) await browser.close(); server.kill(); }

#!/usr/bin/env node
/**
 * Скриншоты основных экранов GymBook (для дизайн-ревью и сравнения с конкурентами).
 * Запуск после `npm run build`: node scripts/screenshots.mjs
 * Результат: docs/screenshots/<screen>-<theme>.png (viewport 390×844, mobile).
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'docs', 'screenshots');
const PORT = 4192;
const BASE = `http://127.0.0.1:${PORT}`;

const DB = {
  schemaVersion: 2,
  profile: { sex: 'm', age: 30, w: 82, h: 180, goal: 'gain', act: 1.375 },
  settings: { mode: 'auto', maxR: 16, pct: 2, deload: 0, rest: 90, theme: 'light', showHint: 1 },
  kcalGoal: null,
  progStart: '2026-11-01',
  activeDay: 0,
  lastBackupAt: '2026-11-20',
  program: {
    name: 'Верх/Низ',
    id: 'ul',
    days: [
      {
        n: 'Верх',
        ex: [
          { n: 'Жим штанги лёжа', eq: 'bar', sets: 3, minR: 8, maxR: 10, w: 60 },
          { n: 'Тяга штанги в наклоне', eq: 'bar', sets: 3, minR: 8, maxR: 10, w: 50 },
          { n: 'Жим гантелей сидя', eq: 'db', sets: 3, minR: 10, maxR: 12, w: 20 },
          { n: 'Планка', eq: 'bw', sets: 3, minR: 30, maxR: 45, w: 0 },
        ],
      },
      { n: 'Низ', ex: [{ n: 'Приседания со штангой', eq: 'bar', sets: 4, minR: 5, maxR: 8, w: 90 }] },
    ],
  },
  log: Array.from({ length: 26 }, (_, i) => ({
    d: new Date(Date.UTC(2026, 9, 1 + Math.floor(i / 2))).toISOString().slice(0, 10),
    day: 'Верх',
    finished: true,
    items: [
      { n: 'Жим штанги лёжа', w: 60 + Math.floor(i / 8) * 2.5, r: 8, s: 3, done: true },
      { n: 'Тяга штанги в наклоне', w: 50 + Math.floor(i / 8) * 2.5, r: 9, s: 3, done: true },
    ],
  })),
  foods: [],
  diary: {
    '2026-12-07': {
      b: [{ n: 'Овсянка на воде', g: 250, k: 220, p: 7.5, f: 4.2, c: 37.5 }],
      l: [{ n: 'Куриная грудка (готовая)', g: 200, k: 330, p: 62, f: 7.2, c: 0 }],
      d: [],
      s: [],
    },
  },
  bw: [],
  onb: { quiz: 1, prog: 1, food: 1, work: 1 },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Скриншот под нагрузкой (параллельные Chromium-прогоны) успевал поймать кадр
// до конца анимации появления экрана — карточки выходили полупрозрачными.
// Ждём не только таймер, но и фактическое завершение CSS-анимаций.
async function settle(page) {
  await sleep(600);
  await page
    .waitForFunction(
      () => document.getAnimations().every((a) => a.playState === 'finished' || a.playState === 'idle'),
      null,
      { timeout: 5000 },
    )
    .catch(() => {});
}
async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(BASE + '/healthz')).ok) return;
    } catch {
      /* not yet */
    }
    await sleep(150);
  }
  throw new Error('server did not start');
}

fs.mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, [path.join(__dirname, 'serve.js')], {
  env: { ...process.env, PORT: String(PORT) },
  stdio: 'ignore',
});
let browser;
try {
  await waitForServer();
  browser = await chromium.launch();
  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      locale: 'ru-RU',
      colorScheme: theme,
      deviceScaleFactor: 2,
    });
    await context.addInitScript(
      ({ db, theme }) => {
        localStorage.setItem('gymbook.v1', JSON.stringify({ ...db, settings: { ...db.settings, theme } }));
      },
      { db: DB, theme },
    );
    const page = await context.newPage();
    for (const [hash, name] of [
      ['home', 'home'],
      ['work', 'workout'],
      ['food', 'nutrition'],
      ['stat', 'progress'],
      ['prog', 'programs'],
    ]) {
      await page.goto(`${BASE}/#${hash}`, { waitUntil: 'networkidle' });
      await settle(page);
      await page.screenshot({ path: path.join(OUT, `${name}-${theme}.png`), fullPage: true });
    }
    // Настройки и лист упражнения — как оверлеи.
    await page.goto(`${BASE}/#home`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Настройки', exact: true }).click();
    await settle(page);
    await page.screenshot({ path: path.join(OUT, `settings-${theme}.png`) });
    await page.keyboard.press('Escape');
    await page.goto(`${BASE}/#work`, { waitUntil: 'networkidle' });
    await page.locator('.ex-name').first().click();
    await settle(page);
    await page.screenshot({ path: path.join(OUT, `exercise-sheet-${theme}.png`) });
    await context.close();
  }
  console.log('Скриншоты: ' + OUT);
} finally {
  if (browser) await browser.close();
  server.kill();
}

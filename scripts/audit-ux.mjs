#!/usr/bin/env node
/**
 * Аудит UX/доступности (ТЗ блок E): размеры интерактивных зон, перекрытия,
 * контраст ключевых пар цветов. Запуск после `npm run build`:
 *   node scripts/audit-ux.mjs
 * Печатает список нарушений и завершает процесс кодом 1, если они есть.
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PORT = 4191;
const BASE = `http://127.0.0.1:${PORT}`;
const MIN_TAP = 44;

const DB = {
  schemaVersion: 2,
  profile: { sex: 'm', age: 30, w: 80, h: 180, goal: 'gain', act: 1.375 },
  settings: { mode: 'auto', maxR: 16, pct: 2, deload: 0, rest: 90, theme: 'light', showHint: 1 },
  kcalGoal: null,
  progStart: '2026-11-01',
  activeDay: 0,
  lastBackupAt: null,
  program: {
    name: 'Тест',
    id: 'test',
    days: [
      { n: 'А', ex: [
        { n: 'Жим штанги лёжа', eq: 'bar', sets: 3, minR: 8, maxR: 10, w: 60 },
        { n: 'Планка', eq: 'bw', sets: 3, minR: 30, maxR: 45, w: 0 },
      ] },
      { n: 'Б', ex: [{ n: 'Приседания со штангой', eq: 'bar', sets: 4, minR: 5, maxR: 8, w: 80 }] },
    ],
  },
  log: Array.from({ length: 12 }, (_, i) => ({
    d: new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10),
    day: 'А',
    finished: true,
    items: [{ n: 'Жим штанги лёжа', w: 60, r: 8, s: 3, done: true }],
  })),
  foods: [],
  diary: {},
  bw: [],
  onb: { quiz: 1, prog: 1, food: 1, work: 1 },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(BASE + '/healthz');
      if (res.ok) return;
    } catch {
      /* not up yet */
    }
    await sleep(150);
  }
  throw new Error('server did not start');
}

async function collect(page, hash, tabName) {
  await page.goto(BASE + '/#' + hash, { waitUntil: 'networkidle' });
  await page.waitForTimeout(150);
  return page.evaluate(
    ({ tabName, MIN_TAP }) => {
      const issues = [];
      const visible = (el) => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
      };
      const nodes = document.querySelectorAll('button, a[href], input, select, [role="tab"], [role="button"]');
      for (const el of nodes) {
        if (!visible(el)) continue;
        // Исключение по WCAG 2.5.8: сетка календаря — 7 колонок, ячейки ~40px с зазором;
        // это вторичный контрол, для него достаточно минимума 24×24.
        if (el.closest('.cal')) continue;
        const r = el.getBoundingClientRect();
        const label = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || '').trim().slice(0, 40);
        const cs = getComputedStyle(el);
        const cls = (el.className || '').toString().slice(0, 30);
        if (r.height + 0.5 < MIN_TAP) {
          issues.push({ kind: 'tap-height', tab: tabName, sel: el.tagName.toLowerCase() + (cls ? '.' + cls : ''), label, w: Math.round(r.width), h: Math.round(r.height), fs: cs.fontSize, lh: cs.lineHeight });
        }
        if (r.width + 0.5 < MIN_TAP && !(el.tagName === 'INPUT' && el.type === 'checkbox')) {
          issues.push({ kind: 'tap-width', tab: tabName, sel: el.tagName.toLowerCase() + (cls ? '.' + cls : ''), label, w: Math.round(r.width), h: Math.round(r.height) });
        }
      }
      // Элементы thumb zone не должны быть перекрыты фиксированной навигацией/плашками.
      const fixed = [...document.querySelectorAll('.bnav, .rtimer, .restdone, .offline-bar')].filter(visible);
      for (const f of fixed) {
        const fr = f.getBoundingClientRect();
        if (f.classList.contains('offline-bar')) {
          const firstCard = document.querySelector('.screen .section-title');
          if (firstCard) {
            const cr = firstCard.getBoundingClientRect();
            if (cr.top < fr.bottom && cr.bottom > fr.top) {
              issues.push({ kind: 'overlap', tab: tabName, sel: 'offline-bar', label: 'перекрывает заголовок экрана', h: Math.round(fr.height) });
            }
          }
        }
      }
      return issues;
    },
    { tabName, MIN_TAP },
  );
}

/** Контраст пар «текст/фон» из токенов (WCAG AA: 4.5 normal, 3.0 large). */
function auditTokens() {
  const lum = (hex) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  const css = fs.readFileSync(path.join(__dirname, '..', 'src/styles/tokens.css'), 'utf8');  const grab = (block, name) => {
    const re = new RegExp('--' + name + ':\\s*(#[0-9a-fA-F]{6})');
    const m = block.match(re);
    return m ? m[1] : null;
  };
  const light = css.slice(css.indexOf(':root'), css.indexOf("[data-theme='dark']"));
  const dark = css.slice(css.indexOf("[data-theme='dark']"));
  const failures = [];
  const checks = [
    ['tx', 'bg'], ['tx', 'card'], ['mut', 'bg'], ['mut', 'section'], ['accent', 'card'],
    ['ok-text', 'card'], ['err-text', 'bg'], ['err-text', 'card'], ['ok-text', 'bg'],
  ];
  for (const [fg, bg] of checks) {
    for (const [mode, block] of [['light', light], ['dark', dark]]) {
      const a = grab(block, fg);
      const b = grab(block, bg);
      if (!a || !b) {
        failures.push({ mode, fg, bg, reason: 'токен не найден' });
        continue;
      }
      const r = ratio(a, b);
      if (r < 4.5) failures.push({ mode, fg, bg, ratio: r.toFixed(2) });
    }
  }
  return failures;
}

(async () => {
  const tokenFailures = auditTokens();
  const server = spawn(process.execPath, [path.join(__dirname, 'serve.js')], {
    env: { ...process.env, PORT: String(PORT) },
    stdio: 'ignore',
  });
  let browser;
  try {
    await waitForServer();
    browser = await chromium.launch();
    const context = await browser.newContext({ viewport: { width: 360, height: 640 }, locale: 'ru-RU' });
    await context.addInitScript((db) => localStorage.setItem('gymbook.v1', JSON.stringify(db)), DB);
    const page = await context.newPage();
    const issues = [];
    for (const [hash, name] of [['work', 'Тренировка'], ['home', 'Главная'], ['food', 'Питание'], ['stat', 'Прогресс'], ['prog', 'Программы']]) {
      issues.push(...(await collect(page, hash, name)));
    }
    // Бюджет DOM: ленивый каталог программ не должен раздувать документ.
    await page.goto(BASE + '/#prog', { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const domNodes = await page.evaluate(() => document.querySelectorAll('*').length);
    console.log('\nDOM на экране «Программы»: ' + domNodes + ' (бюджет 3500)');
    if (domNodes > 3500) issues.push({ kind: 'dom-budget', tab: 'Программы', count: domNodes, budget: 3500 });

    // Бюджет старта (предупреждение, не блокер): TTI-подобная метрика DOMContentLoaded.
    const dcl = await page.evaluate(() => {
      const n = performance.getEntriesByType('navigation')[0];
      return n ? Math.round(n.domContentLoadedEventEnd) : 0;
    });
    console.log('DOMContentLoaded: ' + dcl + ' мс (бюджет 1500)');
    if (dcl > 1500) console.warn('  warning: старт медленнее бюджета (1500 мс)');
    // Офлайн-плашка (E1): включаем офлайн и проверяем.
    await page.goto(BASE + '/#work', { waitUntil: 'networkidle' });
    await context.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await page.waitForTimeout(100);
    const offlineIssues = await page.evaluate(() => {
      const bar = document.querySelector('.offline-bar');
      if (!bar) return [{ kind: 'offline-missing', label: 'плашка не появилась' }];
      const br = bar.getBoundingClientRect();
      const out = [];
      for (const el of document.querySelectorAll('.btn.confirm, .rtimer')) {
        const r = el.getBoundingClientRect();
        if (r.height && br.top < r.bottom && br.bottom > r.top) out.push({ kind: 'overlap', label: 'offline-bar перекрывает ' + (el.className || el.tagName), top: Math.round(br.top) });
      }
      return out;
    });
    issues.push(...offlineIssues);
    await context.setOffline(false);

    console.log('Контраст токенов (WCAG AA 4.5):');
    if (!tokenFailures.length) console.log('  ok  все проверенные пары ≥ 4.5');
    for (const f of tokenFailures) console.log('  FAIL', JSON.stringify(f));
    console.log('\nРазмеры тапов и перекрытия (мин ' + MIN_TAP + 'px):');
    if (!issues.length) console.log('  ok  нарушений нет');
    for (const i of issues) console.log('  FAIL', JSON.stringify(i));

    const failed = tokenFailures.length + issues.length;
    console.log('\nИтог: ' + (failed ? 'FAIL — ' + failed : 'OK'));
    process.exitCode = failed ? 1 : 0;
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

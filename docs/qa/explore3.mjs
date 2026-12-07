#!/usr/bin/env node
/**
 * QA-исследование №3: a11y нижних листов, дробные числа в отображении,
 * граничные значения, повреждённая база, импорт новой схемы, снимки и часовой пояс.
 *
 * Запуск: node docs/qa/explore3.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const SHOTS = path.join(HERE, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const PORT = 4201;
const BASE = `http://127.0.0.1:${PORT}`;
const facts = [];
const problems = [];
const add = (scenario, kind, data) => problems.push({ scenario, kind, ...data });
const fact = (scenario, data) => facts.push({ scenario, ...data });
const log = (s) => console.log(s);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = spawn(process.execPath, [path.join(ROOT, 'scripts/serve.js')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
for (let i = 0; i < 80; i++) { try { if ((await fetch(BASE + '/healthz')).ok) break; } catch { /* */ } await sleep(120); }
const browser = await chromium.launch();

const seedDB = () => ({
  schemaVersion: 6,
  profile: { sex: 'm', age: 30, w: 80, h: 180, goal: 'gain', act: 1.375 },
  settings: { mode: 'auto', maxR: 16, pct: 2, deload: 0, rest: 0, theme: 'auto', hintLevel: 'explain', smartStep: 1, returnAfterBreak: 0, microDeload: 1, beep: 0, wakeLock: 0, rir: 0 },
  kcalGoal: null,
  progStart: '2026-11-01',
  activeDay: 0,
  lastBackupAt: null,
  program: { name: 'Тест', id: 'test', days: [{ n: 'А', ex: [{ n: 'Жим штанги лёжа', eq: 'bar', sets: 3, minR: 8, maxR: 10, w: 30 }] }] },
  log: [{ d: '2026-11-20', day: 'А', finished: true, items: [{ n: 'Жим штанги лёжа', w: 55, r: 9, s: 3, done: true }] }],
  foods: [],
  diary: {},
  bw: [],
  notes: {},
  swaps: {},
  onb: { quiz: 1, prog: 1, food: 1, work: 1 },
});

async function makeCtx(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, locale: 'ru-RU', ...opts });
  await ctx.addInitScript((db) => { try { if (!localStorage.getItem('gymbook.v1')) localStorage.setItem('gymbook.v1', JSON.stringify(db)); } catch { /* */ } }, seedDB());
  return ctx;
}
const newPage = async (ctx) => {
  const page = await ctx.newPage();
  page.errors = [];
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
  page.on('pageerror', (e) => page.errors.push('PAGEERROR: ' + String(e)));
  return page;
};
const getDB = (p) => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('gymbook.v1')); } catch { return null; } });
const shot = (p, n) => p.screenshot({ path: path.join(SHOTS, n + '.png') }).catch(() => {});

// ===== C1: дробный вес из базы отображается с точкой в RU =====
log('C1: отображение 12,5 в RU');
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, locale: 'ru-RU' });
  const db = seedDB();
  db.log.push({ d: '2026-12-06', day: 'А', finished: true, items: [{ n: 'Жим штанги лёжа', w: 13, r: 8, s: 1, done: true, setsLog: [{ w: 12.5, r: 8 }] }] });
  db.log.push({ d: '2026-12-07', day: 'А', finished: false, items: [{ n: 'Жим штанги лёжа', w: 12.5, r: 8, s: 1, done: true, setsLog: [{ w: 12.5, r: 8 }] }] });
  await ctx.addInitScript((value) => localStorage.setItem('gymbook.v1', JSON.stringify(value)), db);
  const page = await newPage(ctx);
  await page.goto(BASE + '/#work', { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  const inputVal = await page.locator('.set-row input[type="text"]').first().inputValue().catch(() => null);
  const addText = await page.locator('.ex .btn.confirm').first().innerText().catch(() => '');
  const weightLabel = await page.locator('.ex-last').innerText().catch(() => '');
  fact('C1', { setInput: inputVal, addButton: addText.trim(), lastTime: weightLabel });
  if (inputVal && inputVal.includes('.')) add('C1', 'decimal-dot-in-ru', { value: inputVal });
  if (addText.includes('12.5')) add('C1', 'decimal-dot-in-add-button', { text: addText.trim() });
  await shot(page, '50-decimal-ru');
  await ctx.close();
}

// ===== C2: a11y нижнего листа (упражнение, настройки) =====
log('C2: a11y листов');
{
  const ctx = await makeCtx();
  const page = await newPage(ctx);
  await page.goto(BASE + '/#work', { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  await page.locator('.ex .ex-name').first().click();
  await page.waitForTimeout(300);
  const sheet = await page.evaluate(() => {
    const d = document.querySelector('[role="dialog"]');
    const active = document.activeElement;
    return {
      dialog: !!d, name: d?.getAttribute('aria-label') || d?.getAttribute('aria-labelledby') || null, modal: d?.getAttribute('aria-modal'),
      focusInside: !!active?.closest('.sheet'), focusTag: active?.tagName, focusCls: String(active?.className || ''),
      heading: document.querySelector('.sheet .headline')?.textContent,
      backgroundAriaHidden: [...document.querySelectorAll('main, header, nav.bnav')].map((e) => ({ tag: e.tagName, hidden: e.getAttribute('aria-hidden'), inert: e.hasAttribute('inert') })),
      focusablesOutside: [...document.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((n) => !document.querySelector('.sheet')?.contains(n) && !n.disabled && n.offsetParent !== null).length,
    };
  });
  fact('C2', { exerciseSheet: sheet });
  if (!sheet.name) add('C2', 'dialog-no-accessible-name', { heading: sheet.heading });
  if (sheet.focusablesOutside > 0) add('C2', 'modal-background-still-focusable', { count: sheet.focusablesOutside });
  // Tab: уйдёт ли фокус
  let escapedAt = null;
  for (let i = 0; i < 15; i++) {
    await page.keyboard.press('Tab');
    const inside = await page.evaluate(() => !!document.activeElement?.closest('.sheet'));
    if (!inside) { escapedAt = i; break; }
  }
  fact('C2', { tabEscapedAt: escapedAt });
  if (escapedAt !== null) add('C2', 'no-focus-trap', { escapedAfterTabs: escapedAt });
  // Esc + возврат фокуса
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  const afterEsc = await page.evaluate(() => ({ sheet: !!document.querySelector('.sheet'), active: document.activeElement?.tagName + '.' + String(document.activeElement?.className || '') }));
  fact('C2', { afterEsc });
  if (afterEsc.active.startsWith('BODY')) add('C2', 'focus-not-restored-after-close', afterEsc);

  // настройки: то же
  await page.locator('header .icon-btn').nth(1).click();
  await page.waitForTimeout(250);
  const settingsSheet = await page.evaluate(() => {
    const d = document.querySelector('[role="dialog"]');
    return { name: d?.getAttribute('aria-label') || d?.getAttribute('aria-labelledby') || null, heading: document.querySelector('.sheet .headline')?.textContent, handleLabel: document.querySelector('.sheet-handle')?.getAttribute('aria-label'), handleRole: document.querySelector('.sheet-handle')?.getAttribute('role') };
  });
  fact('C2', { settingsSheet });
  if (!settingsSheet.name) add('C2', 'settings-dialog-no-name', settingsSheet);
  await page.keyboard.press('Escape');
  await ctx.close();
}

// ===== C3: aria-live / тосты / таймер =====
log('C3: aria-live и таймер');
{
  const ctx = await makeCtx({ timezoneId: 'Europe/Moscow' });
  const page = await newPage(ctx);
  await page.goto(BASE + '/#work', { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  // добавляем подход, отдых 0 → таймера нет; проверим restdone через настройки rest=1
  const db = await getDB(page);
  db.settings.rest = 1;
  await page.evaluate((d) => localStorage.setItem('gymbook.v1', JSON.stringify(d)), db);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  await page.locator('.ex .btn.confirm').first().click();
  await page.waitForTimeout(300);
  const timer = await page.evaluate(() => { const t = document.querySelector('.rtimer'); return t ? { role: t.getAttribute('role'), live: t.getAttribute('aria-live'), label: t.getAttribute('aria-label'), text: t.textContent.trim().slice(0, 40), buttons: [...t.querySelectorAll('button')].map((b) => b.getAttribute('aria-label') || b.textContent.trim()) } : null; });
  fact('C3', { restTimer: timer });
  await page.waitForTimeout(1800);
  const done = await page.evaluate(() => { const d = document.querySelector('.restdone'); return d ? { role: d.getAttribute('role'), live: d.getAttribute('aria-live'), text: d.textContent.trim() } : null; });
  fact('C3', { restDone: done });
  // undo-тост
  const del = page.locator('.ex .link', { hasText: 'Удалить запись' }).first();
  if (await del.count()) {
    await del.click();
    await page.waitForTimeout(250);
    const toast = await page.evaluate(() => { const t = document.querySelector('.undo-toast'); return t ? { role: t.getAttribute('role'), live: t.getAttribute('aria-live'), text: t.textContent.trim().slice(0, 40) } : null; });
    fact('C3', { undoToast: toast });
    await page.locator('.undo-toast .link').click().catch(() => {});
  }
  fact('C3', { consoleErrors: page.errors.slice(0, 5) });
  await ctx.close();
}

// ===== C4: граничные значения: отрицательный вес, огромные повторы, завершение =====
log('C4: граничные числа');
{
  const ctx = await makeCtx();
  const page = await newPage(ctx);
  await page.goto(BASE + '/#work', { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  await page.locator('.ex .btn.confirm').first().click();
  await page.waitForTimeout(200);
  const w = page.locator('.set-row input[type="text"]').first();
  await w.fill('-5');
  await page.waitForTimeout(150);
  fact('C4', { negativeWeight: { shown: await w.inputValue(), db: (await getDB(page))?.log?.slice(-1)[0]?.items?.[0] } });
  const r = page.locator('.set-row input[type="number"]').first();
  await r.fill('999999999');
  await page.waitForTimeout(200);
  fact('C4', { hugeReps: { shown: await r.inputValue(), db: (await getDB(page))?.log?.slice(-1)[0]?.items?.[0]?.setsLog } });
  await shot(page, '51-huge-values');
  const layout = await page.evaluate(() => ({ docW: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth }));
  fact('C4', layout);
  if (layout.docW > layout.vw + 1) add('C4', 'horizontal-overflow-huge-values', layout);
  // завершение с огромным объёмом
  const finish = page.locator('.screen > button.btn.block').last();
  await finish.click().catch(() => {});
  await page.waitForTimeout(300);
  const summary = await page.locator('.card.summary').innerText().catch(() => null);
  fact('C4', { summary });
  // после финиша набор ещё доступен?
  const addSetAfterFinish = await page.locator('.ex .btn.confirm').first().isVisible().catch(() => null);
  fact('C4', { addSetAfterFinish });
  await ctx.close();
}

// ===== C5: повреждённая localStorage =====
log('C5: повреждённая база');
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, locale: 'ru-RU' });
  await ctx.addInitScript(() => localStorage.setItem('gymbook.v1', '{"profile": "broken"'));
  const page = await newPage(ctx);
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  const state = await page.evaluate(() => ({ screen: !!document.querySelector('.screen'), title: document.querySelector('.section-title')?.textContent, storage: localStorage.getItem('gymbook.v1')?.slice(0, 30) }));
  fact('C5', { corruptedJson: state, errors: page.errors.slice(0, 5) });
  await ctx.close();

  // структурно невалидная база (валидный JSON)
  const ctx2 = await browser.newContext({ viewport: { width: 360, height: 640 }, locale: 'ru-RU' });
  await ctx2.addInitScript(() => localStorage.setItem('gymbook.v1', JSON.stringify({ schemaVersion: 6, profile: {}, settings: {}, program: { days: 'oops' }, log: [], foods: [], diary: {}, bw: [] })));
  const page2 = await newPage(ctx2);
  await page2.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page2.waitForTimeout(400);
  fact('C5', { structurallyInvalid: await page2.evaluate(() => ({ screen: !!document.querySelector('.screen'), title: document.querySelector('.section-title')?.textContent })), errors: page2.errors.slice(0, 5) });
  await ctx2.close();
}

// ===== C6: импорт backup со схемой новее / старее =====
log('C6: импорт схем');
{
  const ctx = await makeCtx();
  const page = await newPage(ctx);
  const dialogs = [];
  page.on('dialog', async (d) => { dialogs.push({ type: d.type(), message: d.message() }); await d.accept().catch(() => {}); });
  await page.goto(BASE + '/#work', { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  await page.locator('header .icon-btn').nth(1).click();
  await page.waitForSelector('.sheet');
  const base = await getDB(page);
  // новая схема
  await page.locator('#settingsImport').setInputFiles({ name: 'newer.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...base, schemaVersion: 99 })) });
  await page.waitForTimeout(300);
  fact('C6', { newerSchemaMsg: (await page.locator('.sheet').innerText()).match(/⚠️[^\n]*/)?.[0] || null });
  // старая схема (v1 без schemaVersion)
  const old = { ...base };
  delete old.schemaVersion;
  delete old.notes;
  delete old.swaps;
  old.profile = { sex: 'f', age: 22, w: 60, h: 165, goal: 'loss', act: 1.2 };
  await page.locator('#settingsImport').setInputFiles({ name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(old)) });
  await page.waitForTimeout(400);
  const pendingOld = await page.locator('.sheet .note.b').innerText().catch(() => '');
  fact('C6', { oldSchemaPending: pendingOld.slice(0, 100) });
  const replace = page.locator('.sheet .note.b button', { hasText: 'Заменить' });
  if (await replace.count()) {
    await replace.click();
    await page.waitForTimeout(400);
    const db = await getDB(page);
    fact('C6', { afterReplace: { schemaVersion: db?.schemaVersion, profile: db?.profile, notes: db?.notes, settingsHintLevel: db?.settings?.hintLevel } });
  }
  if (page.errors.length) add('C6', 'console-errors', { errors: page.errors.slice(0, 5) });
  await ctx.close();
}

// ===== C7: снимки и часовой пояс (UTC vs локальная дата) =====
log('C7: снимки/часовой пояс');
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, locale: 'ru-RU', timezoneId: 'Europe/Moscow' });
  const page = await newPage(ctx);
  // локальное 8 декабря 01:30 MSK = 2026-12-07T22:30Z
  await page.clock.install({ time: new Date('2026-12-07T22:30:00Z') });
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const snaps = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('gymbook.snaps.v1') || '[]').map((s) => s.at); } catch { return null; } });
  const localToday = await page.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
  const snapUi = async () => {
    await page.locator('header .icon-btn').nth(1).click();
    await page.waitForSelector('.sheet');
    const rows = await page.evaluate(() => [...document.querySelectorAll('.sheet .row .rn')].map((e) => e.textContent.trim()));
    await page.keyboard.press('Escape');
    return rows;
  };
  fact('C7', { localToday, snapAt: snaps, snapshotRows: await snapUi() });
  if (snaps?.length && localToday !== snaps[0].slice(0, 10)) add('C7', 'snapshot-utc-vs-local-date', { localToday, snapAt: snaps[0] });
  await ctx.close();
}

// ===== C8: тёмная тема (свежий контекст) =====
log('C8: тёмная тема');
{
  const ctx = await makeCtx();
  const page = await newPage(ctx);
  await page.goto(BASE + '/#home', { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  await page.locator('header .icon-btn').first().click();
  await page.waitForTimeout(300);
  const theme = await page.evaluate(() => ({ attr: document.documentElement.dataset.theme, stored: JSON.parse(localStorage.getItem('gymbook.v1')).settings.theme, bg: getComputedStyle(document.body).backgroundColor }));
  for (const id of ['home', 'work', 'food', 'stat', 'prog']) {
    await page.goto(BASE + '/#' + id, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);
    await shot(page, '52-dark-' + id);
  }
  fact('C8', { theme });
  await ctx.close();
}

// ===== C9: precache/sw — что попало в офлайн =====
{
  const sw = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
  const jsonAssets = [...sw.matchAll(/assets\/[^"']*\.json/g)].map((m) => m[0]);
  const workboxLib = fs.readdirSync(path.join(ROOT, 'public')).find((f) => /^workbox-.*\.js$/.test(f));
  fact('C9', { swSize: sw.length, jsonInSw: jsonAssets, workbox: workboxLib, hasExercisesJsonInPrecache: sw.includes('exercises') });
}

// ===== C10: автозаполнение предупреждений, вкладка «База упражнений» онлайн =====
log('C10: каталог онлайн');
{
  const ctx = await makeCtx();
  const page = await newPage(ctx);
  await page.goto(BASE + '/#prog', { waitUntil: 'networkidle' });
  await page.locator('.segmented button', { hasText: 'База упражнений' }).click();
  await page.waitForTimeout(1500);
  const cat = await page.evaluate(() => ({ caption: [...document.querySelectorAll('.caption')].map((e) => e.textContent).find((t) => t.includes('упражнен')) || null, rows: document.querySelectorAll('.screen .row').length, error: !!document.querySelector('.card.empty') }));
  fact('C10', { catalog: cat, errors: page.errors.slice(0, 5) });
  await ctx.close();
}

await browser.close();
server.kill();
fs.writeFileSync(path.join(HERE, 'explore3-results.json'), JSON.stringify({ generatedAt: new Date().toISOString(), facts, problems }, null, 2), 'utf8');
log('\n=== ФАКТЫ ===');
for (const f of facts) log(JSON.stringify(f));
log('\n=== ПРОБЛЕМЫ ===');
for (const p of problems) log(JSON.stringify(p));
log('\nJSON: docs/qa/explore3-results.json');

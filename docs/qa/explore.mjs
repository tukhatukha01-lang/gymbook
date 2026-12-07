#!/usr/bin/env node
/**
 * Ручное исследование приложения GymBook через Playwright (QA, вне src/).
 * Гоняет основные сценарии на собранной версии из public/ и собирает факты:
 * ошибки консоли, верстка 360×640, форматы чисел, localStorage, i18n, a11y.
 *
 * Запуск: node docs/qa/explore.mjs
 * Результат: docs/qa/explore-results.json + скриншоты в docs/qa/shots/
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
const PORT = 4199;
const BASE = `http://127.0.0.1:${PORT}`;
const results = [];
const facts = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (s) => console.log(s);
const add = (scenario, kind, data) => { results.push({ scenario, kind, ...data }); };

const server = spawn(process.execPath, [path.join(ROOT, 'scripts/serve.js')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
for (let i = 0; i < 80; i++) {
  try { const r = await fetch(BASE + '/healthz'); if (r.ok) break; } catch { /* not up */ }
  await sleep(120);
}
const browser = await chromium.launch();

const run = async (name, fn) => { try { await fn(); } catch (e) { add(name, 'scenario-crash', { error: String(e).slice(0, 500) }); log('CRASH ' + name + ': ' + String(e).slice(0, 300)); } };

const newCtx = async (opts = {}) => browser.newContext({ viewport: { width: 360, height: 640 }, locale: 'ru-RU', ...opts });

async function newPage(ctx) {
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + String(e)));
  page.errors = errors;
  return page;
}

const getDB = (page) => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('gymbook.v1')); } catch { return null; } });

async function layoutAudit(page, label) {
  const r = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const issues = [];
    const nodes = [...document.querySelectorAll('section.screen *')];
    for (const el of nodes) {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const b = el.getBoundingClientRect();
      if (b.width < 1 || b.height < 1) continue;
      if (el.tagName === 'svg' || el.tagName === 'polyline' || el.tagName === 'circle' || el.tagName === 'line') continue;
      const text = (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40);
      const cls = String(el.className || '').slice(0, 30);
      if (b.right > vw + 1 || b.left < -1) issues.push({ kind: 'outside-viewport', tag: el.tagName.toLowerCase(), cls, text, left: Math.round(b.left), right: Math.round(b.right), vw });
      if (el.children.length === 0 && text && el.scrollWidth > el.clientWidth + 1 && cs.overflow !== 'visible' && cs.textOverflow === 'ellipsis') {
        issues.push({ kind: 'truncated', tag: el.tagName.toLowerCase(), cls, text, scrollW: el.scrollWidth, clientW: el.clientWidth });
      }
      if (['BUTTON', 'A', 'INPUT', 'SELECT'].includes(el.tagName)) {
        if (b.height + 0.5 < 24 || (b.width + 0.5 < 24 && el.tagName !== 'INPUT')) {
          issues.push({ kind: 'tiny-tap<24', tag: el.tagName.toLowerCase(), cls, text, w: Math.round(b.width), h: Math.round(b.height) });
        }
      }
    }
    return { vw, docScrollWidth: document.documentElement.scrollWidth, issues };
  });
  if (r.issues.length) add(label, 'layout', r);
  return r;
}

async function tapTab(page, id) {
  await page.locator(`.bnav button[role="tab"]`).nth(['home', 'work', 'prog', 'food', 'stat'].indexOf(id)).click();
  await page.waitForTimeout(120);
}

async function shot(page, name, fullPage = false) {
  try { await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage }); } catch { /* ignore */ }
}

// ============ S1
await run('S1', async () => {
  const ctx = await newCtx();
  const page = await newPage(ctx);
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.screen');
  const home = await page.evaluate(() => ({ title: document.querySelector('.section-title')?.textContent, hasEmpty: !!document.querySelector('.card.empty'), nav: document.querySelectorAll('.bnav button').length }));
  facts.push({ scenario: 'S1', home });
  await layoutAudit(page, 'S1 Home');
  await shot(page, '01-home-empty');
  for (const id of ['work', 'prog', 'food', 'stat']) {
    await tapTab(page, id);
    await page.waitForTimeout(200);
    const l = await layoutAudit(page, 'S1 ' + id);
    await shot(page, '02-tab-' + id);
    const t = await page.evaluate(() => ({ screenTitle: document.querySelector('.screen .section-title')?.textContent, scrollH: document.querySelector('main')?.scrollHeight, docW: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth }));
    facts.push({ scenario: 'S1', tab: id, ...t, layoutIssues: l.issues.length });
  }
  if (page.errors.length) add('S1', 'console-errors', { errors: page.errors.slice(0, 10) });

  // пустая тренировка без программы
  await tapTab(page, 'work');
  const noProg = await page.evaluate(() => document.querySelector('.screen')?.innerText.slice(0, 160));
  facts.push({ scenario: 'S1', noProgram: noProg });
  await ctx.close();
});

// ============ S2
await run('S2', async () => {
  const ctx = await newCtx();
  const page = await newPage(ctx);
  await page.goto(BASE + '/#prog', { waitUntil: 'networkidle' });
  await page.waitForSelector('.screen');
  // анкета: заполняем поля по aria-label/порядку
  const quizInputs = page.locator('.card input[type="number"]');
  await quizInputs.nth(0).fill('30');
  await quizInputs.nth(1).fill('80');
  await quizInputs.nth(2).fill('180');
  await page.locator('.card .btn.block').first().click(); // «Подобрать программу»
  await page.waitForTimeout(300);
  const rec = await page.evaluate(() => document.querySelector('.pcard.hot')?.innerText.slice(0, 300) || null);
  facts.push({ scenario: 'S2', rec });
  await shot(page, '03-quiz-rec');
  // старт рекомендованной
  const startBtns = page.locator('.pcard.hot .pcard-acts button');
  if (await startBtns.count()) { await startBtns.first().click(); await page.waitForTimeout(300); }
  let db = await getDB(page);
  facts.push({ scenario: 'S2', program: db?.program?.name, days: db?.program?.days?.length, quizOnb: db?.onb });
  await tapTab(page, 'work');
  await page.waitForTimeout(300);
  const work = await page.evaluate(() => ({
    sub: document.querySelector('.screen .section-sub')?.textContent,
    day: document.querySelector('.card .headline')?.textContent,
    exs: [...document.querySelectorAll('.ex .ex-name')].map((e) => e.textContent),
    progress: document.querySelector('.card .caption')?.textContent,
    btns: [...document.querySelectorAll('.ex .btn.confirm')].map((b) => b.textContent.trim()),
  }));
  facts.push({ scenario: 'S2', work });
  await shot(page, '04-workout');
  await layoutAudit(page, 'S2 workout');

  // добавить подход: кнопка «Подход» у первого упражнения
  const addBtn = page.locator('.ex .btn.confirm').first();
  const before = await getDB(page);
  await addBtn.click();
  await page.waitForTimeout(300);
  db = await getDB(page);
  const item = db?.log?.[0]?.items?.[0];
  facts.push({ scenario: 'S2', afterAddSet: { item, restTimer: await page.locator('.rtimer').count(), progress: await page.evaluate(() => document.querySelector('.card .caption')?.textContent) } });
  await shot(page, '05-workout-set');

  // таймер отдыха: переживает reload
  const restExists = await page.locator('.rtimer').count();
  if (restExists) {
    const restText = await page.locator('.rtimer').innerText();
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    const afterReload = { timer: await page.locator('.rtimer').count(), text: await page.locator('.rtimer').innerText().catch(() => ''), restKey: await page.evaluate(() => localStorage.getItem('gymbook.rest')) };
    facts.push({ scenario: 'S2', timerBeforeReload: restText, afterReload });
    // стоп
    if (afterReload.timer) await page.locator('.rtimer button').last().click();
  }

  // ввод дробного веса «12,5» посимвольно
  const setInput = page.locator('.set-row input[type="text"]').first();
  if (await setInput.count()) {
    await setInput.click();
    await setInput.press('Control+a');
    await setInput.pressSequentially('12,5', { delay: 60 });
    await page.waitForTimeout(200);
    const shown = await setInput.inputValue();
    db = await getDB(page);
    facts.push({ scenario: 'S2', commaInput: { shown, stored: db?.log?.[0]?.items?.[0]?.setsLog } });
    // огромное значение
    await setInput.fill('999999999');
    await page.waitForTimeout(150);
    const shownHuge = await setInput.inputValue();
    db = await getDB(page);
    facts.push({ scenario: 'S2', hugeWeight: { shownHuge, stored: db?.log?.[0]?.items?.[0]?.setsLog } });
    await layoutAudit(page, 'S2 huge weight');
    // 0 повторов
    const repsInput = page.locator('.set-row input[type="number"]').first();
    await repsInput.fill('0');
    await page.waitForTimeout(150);
    db = await getDB(page);
    facts.push({ scenario: 'S2', zeroReps: { shown: await repsInput.inputValue(), stored: db?.log?.[0]?.items?.[0]?.setsLog } });
    await shot(page, '06-workout-edit-set');
    // удалить подход
    await page.locator('.set-row .x').first().click();
    await page.waitForTimeout(150);
    db = await getDB(page);
    facts.push({ scenario: 'S2', afterDeleteSet: { log: db?.log?.length, items: db?.log?.[0]?.items?.length } });
  }

  // завершить тренировку
  // после удаления подхода вернём его, чтобы тренировку можно было завершить
  await page.locator('.ex .btn.confirm').first().click();
  await page.waitForTimeout(200);
  const finish = page.locator('.screen > button.btn.block').last();
  facts.push({ scenario: 'S2', finishDisabled: await finish.isDisabled(), finishText: (await finish.innerText()).trim() });
  await finish.click();
  await page.waitForTimeout(300);
  db = await getDB(page);
  const summary = await page.locator('.card.summary').innerText().catch(() => null);
  facts.push({ scenario: 'S2', finished: { finished: db?.log?.[0]?.finished, summary } });
  await shot(page, '07-workout-finish');
  if (page.errors.length) add('S2', 'console-errors', { errors: page.errors.slice(0, 10) });
  await ctx.close();
});

// ============ S3
await run('S3', async () => {
  const ctx = await newCtx();
  const page = await newPage(ctx);
  await page.goto(BASE + '/#food', { waitUntil: 'networkidle' });
  await page.waitForSelector('.screen');
  await layoutAudit(page, 'S3 nutrition');
  // добавить продукт в первый приём
  await page.locator('.meal .link').first().click();
  await page.waitForSelector('.sheet');
  const search = page.locator('.sheet input.search');
  await search.fill('банан');
  await page.waitForTimeout(200);
  const first = page.locator('.sheet .pick').first();
  const firstText = await first.innerText();
  await first.click();
  await page.waitForTimeout(150);
  const gInput = page.locator('.sheet input.ginput');
  await gInput.click();
  await gInput.pressSequentially('150,5', { delay: 50 }).catch((e) => add('S3', 'grams-comma-typing', { error: String(e).slice(0, 200) }));
  const gVal = await gInput.inputValue();
  await page.locator('.sheet .btn.block').first().click();
  await page.waitForTimeout(250);
  let db = await getDB(page);
  const today = await page.evaluate(() => new Date().toISOString().slice(0, 10));
  const diary = db?.diary?.[Object.keys(db.diary)[0]];
  facts.push({ scenario: 'S3', addFood: { firstText, gramsTyped: '150,5', gramsShown: gVal, diary } });
  // кнопка удаления записи
  await page.locator('.meal .row .x').first().click();
  await page.waitForTimeout(150);
  db = await getDB(page);
  facts.push({ scenario: 'S3', afterDelete: { items: db?.diary?.[Object.keys(db.diary)[0]]?.b?.length } });

  // готовый рацион
  const showBtn = page.locator('.card .link', { hasText: 'Показать' }).first();
  if (await showBtn.count()) await showBtn.click();
  await page.waitForTimeout(150);
  const planBtn = page.locator('.plan-row .btn').first();
  if (await planBtn.count()) {
    await planBtn.click();
    await page.waitForTimeout(300);
    db = await getDB(page);
    const msg = await page.evaluate(() => [...document.querySelectorAll('.caption')].map((e) => e.textContent).filter((x) => x.includes('Добавлен')).join(' | '));
    facts.push({ scenario: 'S3', plan: { msg, diaryItems: Object.values(db?.diary || {})[0]?.b?.length + Object.values(db?.diary || {})[0]?.l?.length } });
    await shot(page, '08-nutrition-plan');
  }
  await layoutAudit(page, 'S3 nutrition plan');
  if (page.errors.length) add('S3', 'console-errors', { errors: page.errors.slice(0, 10) });
  await ctx.close();
});

// ============ S4
await run('S4', async () => {
  const ctx = await newCtx();
  const page = await newPage(ctx);
  const dialogs = [];
  page.on('dialog', async (d) => { dialogs.push({ type: d.type(), message: d.message() }); await d.accept().catch(() => {}); });
  await page.goto(BASE + '/#work', { waitUntil: 'networkidle' });
  await page.waitForSelector('.screen');
  // чтобы было что бэкапить — стартуем программу через #prog
  await page.goto(BASE + '/#prog', { waitUntil: 'networkidle' });
  await page.locator('.pcard-acts button', { hasText: 'Начать программу' }).first().click();
  await page.waitForTimeout(300);

  const gear = page.locator('button[aria-label="Настройки"]');
  await gear.click();
  await page.waitForSelector('.sheet');
  await page.waitForTimeout(150);
  const dialogInfo = await page.evaluate(() => {
    const d = document.querySelector('[role="dialog"]');
    return { role: d?.getAttribute('role'), ariaLabel: d?.getAttribute('aria-label'), ariaLabelledby: d?.getAttribute('aria-labelledby'), ariaModal: d?.getAttribute('aria-modal'), activeInside: !!document.activeElement?.closest('.sheet') };
  });
  facts.push({ scenario: 'S4', dialogInfo });
  await shot(page, '09-settings');

  // фокус-трап / Tab
  const tabProbe = await page.evaluate(async () => {
    const outside = [];
    for (let i = 0; i < 40; i++) {
      document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
      // не эмулируем реальный Tab — считаем элементы вне листа фокусируемыми
    }
    return outside;
  });
  const focusablesOutside = await page.evaluate(() => {
    const sheet = document.querySelector('.sheet');
    const nodes = [...document.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')];
    return nodes.filter((n) => !sheet?.contains(n) && !n.disabled && n.offsetParent !== null).length;
  });
  facts.push({ scenario: 'S4', focus: { activeInsideOnOpen: dialogInfo.activeInside, focusablesOutsideSheet: focusablesOutside } });

  // Esc закрывает
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  facts.push({ scenario: 'S4', escClosed: (await page.locator('.sheet').count()) === 0 });

  // язык EN
  await gear.click();
  await page.waitForSelector('.sheet');
  await page.locator('.sheet .segmented button', { hasText: 'English' }).click();
  await page.waitForTimeout(300);
  const en = await page.evaluate(() => ({
    htmlLang: document.documentElement.lang,
    nav: [...document.querySelectorAll('.bnav button')].map((b) => b.textContent.trim()),
    sheetTitle: document.querySelector('.sheet .headline')?.textContent,
    segmented: [...document.querySelectorAll('.sheet .segmented button')].map((b) => b.textContent.trim()).slice(0, 6),
  }));
  await shot(page, '10-settings-en');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  await page.goto(BASE + '/#work', { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  const enWorkout = await page.evaluate(() => {
    const el = document.querySelector('.screen');
    const txt = el?.innerText || '';
    const cyr = (txt.match(/[А-Яа-яЁё][А-Яа-яЁё\s.,%-]{1,40}/g) || []).slice(0, 15);
    return { sample: txt.slice(0, 400), cyrillicChunks: cyr };
  });
  await page.locator('.ex .btn.confirm').first().click().catch(() => {});
  await page.waitForTimeout(200);
  const enAddSet = await page.evaluate(() => {
    const b = [...document.querySelectorAll('.ex .btn.confirm')].map((x) => x.textContent.trim());
    const hint = [...document.querySelectorAll('.ex-hint .link')].map((x) => x.textContent.trim());
    return { addSetButtons: b.slice(0, 3), applyHints: hint.slice(0, 3) };
  });
  facts.push({ scenario: 'S4', en, enWorkout, enAddSet });
  await shot(page, '11-workout-en');
  // вернуть RU
  await page.locator('button[aria-label="Settings"], button[aria-label="Настройки"]').first().click();
  await page.waitForSelector('.sheet');
  await page.locator('.sheet .segmented button', { hasText: 'Русский' }).click();
  await page.waitForTimeout(250);
  await page.keyboard.press('Escape');

  // профиль: 0 и огромные числа
  await gear.click();
  await page.waitForSelector('.sheet');
  const profInputs = page.locator('.sheet .fld input[type="number"]');
  await profInputs.nth(1).fill('0'); // вес
  await profInputs.nth(2).fill('9999'); // рост? порядок: age,w,h
  await page.locator('.sheet .btn.block', { hasText: 'Сохранить' }).click();
  await page.waitForTimeout(200);
  let db = await getDB(page);
  facts.push({ scenario: 'S4', profileClamp: { age: db?.profile?.age, w: db?.profile?.w, h: db?.profile?.h } });

  // тема
  await page.locator('button[aria-label="Настройки"]').click();
  await page.waitForTimeout(100);
  await page.keyboard.press('Escape');
  const themeBefore = await page.evaluate(() => document.documentElement.dataset.theme);
  await page.locator('header .icon-btn').first().click();
  await page.waitForTimeout(200);
  const themeAfter = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, stored: JSON.parse(localStorage.getItem('gymbook.v1')).settings.theme }));
  facts.push({ scenario: 'S4', theme: { themeBefore, themeAfter } });

  // экспорт бэкапа
  await gear.click();
  await page.waitForSelector('.sheet');
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }).catch(() => null), page.locator('.sheet .btn.sm', { hasText: 'Экспорт' }).first().click()]);
  let backup = null;
  if (download) {
    const p = await download.path();
    const txt = fs.readFileSync(p, 'utf8');
    try { const j = JSON.parse(txt); backup = { name: download.suggestedFilename(), schemaVersion: j.schemaVersion, keys: Object.keys(j), logLen: j.log.length, program: j.program?.name }; } catch { backup = { parseError: true }; }
  }
  facts.push({ scenario: 'S4', backup });

  // импорт битого файла
  const fileInput = page.locator('#settingsImport');
  await fileInput.setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{oops') });
  await page.waitForTimeout(300);
  const importError = await page.evaluate(() => document.querySelector('.sheet')?.innerText.match(/⚠️[^\n]*/)?.[0] || null);
  facts.push({ scenario: 'S4', importError });

  // импорт валидного бэкапа (экспорт же) → merge
  if (backup) {
    const p = await download.path();
    const txt = fs.readFileSync(p, 'utf8');
    await fileInput.setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(txt) });
    await page.waitForTimeout(400);
    const pending = await page.evaluate(() => document.querySelector('.note.b')?.innerText.slice(0, 120) || null);
    const mergeBtn = page.locator('.note.b button', { hasText: 'Объединить' });
    let mergeMsg = null;
    if (await mergeBtn.count()) {
      await mergeBtn.click();
      await page.waitForTimeout(300);
      mergeMsg = await page.evaluate(() => document.querySelector('.sheet')?.innerText.match(/Объединено[^\n]*/)?.[0] || null);
    }
    facts.push({ scenario: 'S4', importPending: pending, mergeMsg, dialogs: dialogs.slice(-5) });
  }

  // снимки: есть ли авто-снимок и восстановление
  const snaps = await page.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('gymbook.snaps.v1') || '[]').map((s) => ({ at: s.at, logLen: s.db?.log?.length })); } catch { return null; }
  });
  facts.push({ scenario: 'S4', snapshots: snaps });

  // квота localStorage: saveDB падает → alert
  dialogs.length = 0;
  await page.keyboard.press('Escape');
  await page.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'gymbook.v1') throw new DOMException('QuotaExceededError', 'QuotaExceededError');
      return orig.call(this, k, v);
    };
  });
  const dbBeforeQuota = await getDB(page);
  await page.locator('header .icon-btn').first().click();
  await page.waitForTimeout(400);
  const dbAfterQuota = await getDB(page);
  facts.push({ scenario: 'S4', quota: { dialogs: dialogs.slice(-3), dbUnchanged: JSON.stringify(dbBeforeQuota) === JSON.stringify(dbAfterQuota) } });
  if (page.errors.length) add('S4', 'console-errors', { errors: page.errors.slice(0, 10) });
  await ctx.close();
});

// ============ S5
await run('S5', async () => {
  const ctx = await newCtx();
  const page = await newPage(ctx);
  await page.goto(BASE + '/#prog', { waitUntil: 'networkidle' });
  await page.locator('.pcard-acts button', { hasText: 'Начать программу' }).first().click();
  await page.waitForTimeout(250);
  await page.goto(BASE + '/#stat', { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  const before = await page.evaluate(() => ({ labels: [...document.querySelectorAll('.wb .lb')].map((e) => e.textContent), month: document.querySelector('.mnav span')?.textContent }));
  await page.locator('button[aria-label="Настройки"]').click();
  await page.waitForSelector('.sheet');
  await page.locator('.sheet .segmented button', { hasText: 'English' }).click();
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  const after = await page.evaluate(() => ({ labels: [...document.querySelectorAll('.wb .lb')].map((e) => e.textContent), month: document.querySelector('.mnav span')?.textContent, title: document.querySelector('.screen .section-title')?.textContent }));
  facts.push({ scenario: 'S5', progressLocale: { before, after } });
  await shot(page, '12-progress-en');
  await ctx.close();
});

// ============ S6
await run('S6', async () => {
  const ctx = await newCtx();
  const page = await newPage(ctx);
  await page.goto(BASE + '/#work', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const sw = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return { supported: false };
    const reg = await navigator.serviceWorker.ready;
    return { supported: true, active: !!reg.active, controller: !!navigator.serviceWorker.controller };
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  const swAfter = await page.evaluate(() => ({ controller: !!navigator.serviceWorker.controller }));
  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'networkidle' }).catch((e) => add('S6', 'offline-reload-failed', { error: String(e).slice(0, 200) }));
  await page.waitForTimeout(500);
  const off = await page.evaluate(() => ({
    screen: !!document.querySelector('.screen'),
    title: document.querySelector('.screen .section-title')?.textContent,
    offlineBar: document.querySelector('.offline-bar')?.textContent,
    nav: !!document.querySelector('.bnav'),
  })).catch((e) => ({ evalError: String(e).slice(0, 120) }));
  facts.push({ scenario: 'S6', sw, swAfter, offline: off });
  await shot(page, '13-offline');
  // действие офлайн: старт программы не нужен — просто данные из demo?
  if (off.screen) {
    await page.goto(BASE + '/#food', { waitUntil: 'networkidle' }).catch(() => {});
    await page.waitForTimeout(300);
    const food = await page.evaluate(() => ({ screen: !!document.querySelector('.screen'), plansBtn: [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter((x) => x.includes('Показать')).length }));
    facts.push({ scenario: 'S6', offlineFood: food });
    // офлайн-каталог упражнений (fetch json)
    await page.goto(BASE + '/#prog', { waitUntil: 'networkidle' }).catch(() => {});
    await page.waitForTimeout(300);
    const cat = await page.evaluate(() => {
      const btns = [...document.querySelectorAll('.segmented button')].map((b) => b.textContent.trim());
      return { segmented: btns };
    });
    const catBtn = page.locator('.segmented button', { hasText: 'База упражнений' });
    if (await catBtn.count()) {
      await catBtn.click();
      await page.waitForTimeout(600);
      const catState = await page.evaluate(() => ({ text: document.querySelector('.screen')?.innerText.slice(0, 200), error: !!document.querySelector('.card.empty') }));
      facts.push({ scenario: 'S6', offlineCatalog: catState, cat });
    }
  }
  await ctx.setOffline(false);
  await ctx.close();
});

// ============ S7
await run('S7', async () => {
  const ctx = await newCtx();
  const page = await newPage(ctx);
  await ctx.setOffline(true);
  const resp = await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' }).catch((e) => ({ err: String(e).slice(0, 120) }));
  const state = await page.evaluate(() => ({ title: document.title, hasScreen: !!document.querySelector('.screen') })).catch(() => ({}));
  facts.push({ scenario: 'S7', firstVisitOffline: { failed: !!resp?.err, err: resp?.err, state } });
  await ctx.close();
});

// ============ S8
await run('S8', async () => {
  const ctx = await newCtx();
  const page = await newPage(ctx);
  await page.goto(BASE + '/#work', { waitUntil: 'networkidle' });
  await page.locator('.pcard-acts button', { hasText: 'Начать программу' }).first().click().catch(() => {});
  await page.waitForTimeout(200);
  await page.goto(BASE + '/#work', { waitUntil: 'networkidle' });
  await page.locator('.ex .btn.confirm').first().click().catch(() => {});
  await page.waitForTimeout(300);
  const a11y = await page.evaluate(() => {
    const live = [...document.querySelectorAll('[aria-live]')].map((e) => ({ live: e.getAttribute('aria-live'), role: e.getAttribute('role'), text: e.textContent.trim().slice(0, 60), visible: e.offsetParent !== null }));
    const imgNoAlt = [...document.querySelectorAll('img')].filter((i) => !i.hasAttribute('alt')).length;
    const btnNoName = [...document.querySelectorAll('button')].filter((b) => !b.textContent.trim() && !b.getAttribute('aria-label') && !b.getAttribute('title')).length;
    const inputsNoLabel = [...document.querySelectorAll('input, select, textarea')].filter((i) => !i.getAttribute('aria-label') && !i.closest('label') && !document.querySelector('label[for="' + i.id + '"]')).length;
    const tabs = [...document.querySelectorAll('[role="tab"]')].map((t) => ({ label: t.getAttribute('aria-label'), selected: t.getAttribute('aria-selected') }));
    return { live, imgNoAlt, btnNoName, inputsNoLabel, tabs, tablistLabel: document.querySelector('[role="tablist"]')?.getAttribute('aria-label') };
  });
  facts.push({ scenario: 'S8', a11y });
  // exercise sheet: aria-dialog + dialog из Workout
  await page.locator('.ex .ex-name').first().click();
  await page.waitForTimeout(200);
  const sheetA11y = await page.evaluate(() => {
    const d = document.querySelector('[role="dialog"]');
    return { role: d?.role, ariaLabel: d?.getAttribute('aria-label'), ariaModal: d?.getAttribute('aria-modal'), activeEl: document.activeElement?.tagName + '.' + (document.activeElement?.className || ''), inside: !!document.activeElement?.closest('.sheet') };
  });
  facts.push({ scenario: 'S8', sheetA11y });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  facts.push({ scenario: 'S8', sheetEscClosed: (await page.locator('.sheet').count()) === 0 });
  // после закрытия фокус возвращается?
  const focusAfterClose = await page.evaluate(() => ({ tag: document.activeElement?.tagName, cls: document.activeElement?.className, text: document.activeElement?.textContent?.trim().slice(0, 30) }));
  facts.push({ scenario: 'S8', focusAfterClose });
  if (page.errors.length) add('S8', 'console-errors', { errors: page.errors.slice(0, 10) });
  await ctx.close();
});

// ============ S9
await run('S9', async () => {
  const ctx = await newCtx();
  const page = await newPage(ctx);
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.screen');
  const demoBtn = page.locator('.card.empty .btn');
  if (await demoBtn.count()) {
    await demoBtn.click();
    await page.waitForTimeout(400);
  }
  const tabs = ['home', 'work', 'prog', 'food', 'stat'];
  for (const id of tabs) {
    await tapTab(page, id);
    await page.waitForTimeout(300);
    const l = await layoutAudit(page, 'S9 ' + id);
    await shot(page, '20-demo-' + id);
    // прокрутка вниз: перекрытие фикс. навигацией
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(200);
    const overlap = await page.evaluate(() => {
      const nav = document.querySelector('.bnav')?.getBoundingClientRect();
      if (!nav) return null;
      const cands = [...document.querySelectorAll('main button, main .card, main .row')].filter((e) => e.offsetParent !== null);
      const last = cands.map((e) => e.getBoundingClientRect()).filter((r) => r.bottom > 0 && r.top < innerHeight).sort((a, b) => b.bottom - a.bottom)[0];
      return last ? { navTop: Math.round(nav.top), lastBottom: Math.round(last.bottom), overlap: last.bottom > nav.top + 1 } : null;
    });
    if (overlap?.overlap) add('S9 ' + id, 'bottom-nav-overlap', overlap);
    await page.evaluate(() => window.scrollTo(0, 0));
  }
  // настройки/шиты на 360
  await page.locator('button[aria-label="Настройки"]').click();
  await page.waitForSelector('.sheet');
  await page.waitForTimeout(200);
  await shot(page, '21-demo-settings-sheet');
  const sheetLayout = await page.evaluate(() => {
    const body = document.querySelector('.sheet-body')?.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const wide = [...document.querySelectorAll('.sheet *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > vw + 1 || r.left < -1); }).map((e) => ({ tag: e.tagName, cls: String(e.className).slice(0, 20), text: e.textContent.trim().slice(0, 30) })).slice(0, 10);
    return { bodyW: body && Math.round(body.width), vw, wide };
  });
  if (sheetLayout.wide.length) add('S9', 'sheet-overflow', sheetLayout);
  facts.push({ scenario: 'S9', sheetLayout });
  await page.keyboard.press('Escape');
  if (page.errors.length) add('S9', 'console-errors', { errors: page.errors.slice(0, 10) });
  await ctx.close();
});

// ============ S10: тёмная тема, контраст-скрин ============
{
  const ctx = await newCtx();
  const page = await newPage(ctx);
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.locator('header .icon-btn').first().click();
  await page.waitForTimeout(300);
  for (const id of ['home', 'work', 'food', 'stat']) {
    await tapTab(page, id);
    await page.waitForTimeout(200);
    await shot(page, '30-dark-' + id);
    await layoutAudit(page, 'S10 dark ' + id);
  }
  if (page.errors.length) add('S10', 'console-errors', { errors: page.errors.slice(0, 10) });
  await ctx.close();
}

await browser.close();
server.kill();
const report = { generatedAt: new Date().toISOString(), results, facts };
fs.writeFileSync(path.join(HERE, 'explore-results.json'), JSON.stringify(report, null, 2), 'utf8');
log('\n=== ФАКТЫ ===');
for (const f of facts) log(JSON.stringify(f));
log('\n=== ПРОБЛЕМЫ ===');
for (const r of results) log(JSON.stringify(r));
log('\nJSON: docs/qa/explore-results.json');




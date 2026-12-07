#!/usr/bin/env node
/** QA-исследование №4: офлайн-кэш JSON, дробные числа в настройках/анкете,
 *  сброс/восстановление, календарь прогресса, отображение дробных в листе/рекордах. */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const PORT = 4202;
const BASE = `http://127.0.0.1:${PORT}`;
const facts = [];
const problems = [];
const add = (s, k, d) => problems.push({ scenario: s, kind: k, ...d });
const fact = (s, d) => facts.push({ scenario: s, ...d });
const log = (x) => console.log(x);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = spawn(process.execPath, [path.join(ROOT, 'scripts/serve.js')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
for (let i = 0; i < 80; i++) { try { if ((await fetch(BASE + '/healthz')).ok) break; } catch { /* */ } await sleep(120); }
const browser = await chromium.launch();

const seedDB = () => ({
  schemaVersion: 6,
  profile: { sex: 'm', age: 30, w: 80, h: 180, goal: 'gain', act: 1.375 },
  settings: { mode: 'auto', maxR: 16, pct: 2, deload: 0, rest: 0, theme: 'auto', hintLevel: 'explain', smartStep: 1, returnAfterBreak: 0, microDeload: 1, beep: 0, wakeLock: 0, rir: 0 },
  kcalGoal: null, progStart: '2026-11-01', activeDay: 0, lastBackupAt: null,
  program: { name: 'Тест', id: 'test', days: [{ n: 'А', ex: [{ n: 'Жим штанги лёжа', eq: 'bar', sets: 3, minR: 8, maxR: 10, w: 30 }] }] },
  log: [
    { d: '2026-11-20', day: 'А', finished: true, items: [{ n: 'Жим штанги лёжа', w: 55, r: 9, s: 3, done: true }] },
    { d: '2026-12-01', day: 'А', finished: true, items: [{ n: 'Жим штанги лёжа', w: 12.5, r: 9, s: 1, done: true, setsLog: [{ w: 12.5, r: 9 }] }] },
  ],
  foods: [], diary: {}, bw: [], notes: {}, swaps: {}, onb: { quiz: 1, prog: 1, food: 1, work: 1 },
});

async function ctxWithDB(db = seedDB(), opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, locale: 'ru-RU', ...opts });
  await ctx.addInitScript((value) => { if (!localStorage.getItem('gymbook.v1')) localStorage.setItem('gymbook.v1', JSON.stringify(value)); }, db);
  return ctx;
}
const newPage = async (ctx) => {
  const page = await ctx.newPage();
  page.errors = [];
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
  page.on('pageerror', (e) => page.errors.push('PAGEERROR: ' + String(e)));
  return page;
};
const getDB = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('gymbook.v1')));

// ===== F1: дробные числа в настройках и анкете (input[type=number]) =====
log('F1: дробный вес в настройках/анкете');
{
  const ctx = await ctxWithDB();
  const page = await newPage(ctx);
  await page.goto(BASE + '/#home', { waitUntil: 'networkidle' });
  await page.locator('header .icon-btn').nth(1).click();
  await page.waitForSelector('.sheet');
  const wInput = page.locator('.sheet .fld input[type="number"]').nth(1);
  await wInput.click();
  await wInput.press('Control+a');
  for (const ch of ['8', '0', ',', '5']) { await page.keyboard.type(ch, { delay: 70 }); await page.waitForTimeout(80); }
  const shown = await wInput.inputValue();
  await page.locator('.sheet .btn.block', { hasText: 'Сохранить профиль' }).click();
  await page.waitForTimeout(250);
  const db = await getDB(page);
  fact('F1', { settingsWeightTyped: '80,5', shown, saved: db.profile.w });
  if (db.profile.w !== 80.5) add('F1', 'settings-decimal-weight-broken', { shown, saved: db.profile.w });
  await page.keyboard.press('Escape');
  // анкета
  await page.goto(BASE + '/#prog', { waitUntil: 'networkidle' });
  const quizW = page.locator('.card input[type="number"]').nth(1);
  await quizW.click();
  await quizW.press('Control+a');
  for (const ch of ['8', '0', ',', '5']) { await page.keyboard.type(ch, { delay: 70 }); await page.waitForTimeout(80); }
  fact('F1', { quizWeightTyped: '80,5', shown: await quizW.inputValue() });
  await ctx.close();
}

// ===== F2: офлайн: JSON-каталоги (программы внешние, база упражнений) =====
log('F2: офлайн JSON-каталоги');
{
  const ctx = await ctxWithDB();
  const page = await newPage(ctx);
  await page.goto(BASE + '/#home', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await ctx.setOffline(true);
  await page.goto(BASE + '/#prog', { waitUntil: 'networkidle' }).catch(() => {});
  await page.waitForTimeout(800);
  const ext = await page.evaluate(() => ({ text: document.querySelector('.screen')?.innerText.slice(0, 300), errorEmpty: [...document.querySelectorAll('.empty')].map((e) => e.textContent.trim()).slice(0, 5) }));
  fact('F2', { offlinePrograms: ext });
  await page.goto(BASE + '/#prog', { waitUntil: 'networkidle' }).catch(() => {}); // повторно — кэш мог прогреться? нет
  await page.waitForTimeout(300);
  // снова онлайн: открыть каталог, затем офлайн
  await ctx.setOffline(false);
  await page.goto(BASE + '/#prog', { waitUntil: 'networkidle' });
  await page.locator('.segmented button', { hasText: 'База упражнений' }).click();
  await page.waitForTimeout(1500);
  const onlineCat = await page.evaluate(() => document.querySelector('.screen')?.innerText.includes('внешний каталог'));
  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'networkidle' }).catch(() => {});
  await page.waitForTimeout(500);
  await page.goto(BASE + '/#prog', { waitUntil: 'networkidle' }).catch(() => {});
  await page.locator('.segmented button', { hasText: 'База упражнений' }).click().catch(() => {});
  await page.waitForTimeout(1000);
  const offlineCatAfterOnline = await page.evaluate(() => ({ catLoaded: document.querySelector('.screen')?.innerText.includes('внешний каталог'), error: document.querySelector('.card.empty')?.textContent || null }));
  fact('F2', { onlineCat, offlineCatAfterOnline });
  await ctx.setOffline(false);
  await ctx.close();
}

// ===== F3: офлайн-запись и сохранение базы =====
log('F3: офлайн-запись');
{
  const ctx = await ctxWithDB();
  const page = await newPage(ctx);
  await page.goto(BASE + '/#work', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  await ctx.setOffline(true);
  const before = await getDB(page);
  await page.locator('.ex .btn.confirm').first().click();
  await page.waitForTimeout(300);
  const after = await getDB(page);
  const items = after.log.find((h) => h.d !== '2026-11-20' && h.d !== '2026-12-01')?.items?.length;
  await ctx.setOffline(false);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  const persisted = await page.evaluate(() => { const db = JSON.parse(localStorage.getItem('gymbook.v1')); return db.log.reduce((a, h) => a + (h.items?.length || 0), 0); });
  fact('F3', { beforeItems: before.log.length, offlineSetItems: items, persistedTotalItems: persisted, errors: page.errors.slice(0, 5) });
  await ctx.close();
}

// ===== F4: сброс данных и восстановление из снимка =====
log('F4: сброс/восстановление');
{
  const ctx = await ctxWithDB();
  const page = await newPage(ctx);
  const dialogs = [];
  page.on('dialog', async (d) => { dialogs.push({ type: d.type(), message: d.message() }); await d.accept().catch(() => {}); });
  await page.goto(BASE + '/#home', { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  await page.locator('header .icon-btn').nth(1).click();
  await page.waitForSelector('.sheet');
  // восстановить из снимка
  const restore = page.locator('.sheet button.link', { hasText: 'Восстановить' }).first();
  const hasRestore = await restore.count();
  if (hasRestore) { await restore.click(); await page.waitForTimeout(400); }
  const afterRestore = await getDB(page);
  fact('F4', { restoreDialogs: dialogs.slice(0, 2), afterRestore: { program: afterRestore.program?.name, log: afterRestore.log.length, schema: afterRestore.schemaVersion } });
  // сброс
  dialogs.length = 0;
  await page.locator('.sheet .btn.red.block', { hasText: 'Сбросить' }).click().catch(async () => {
    await page.locator('.sheet .btn.red.block').last().click();
  });
  await page.waitForTimeout(500);
  const afterReset = await getDB(page);
  const resetMsg = await page.evaluate(() => [...document.querySelectorAll('.sheet .caption')].map((e) => e.textContent).find((t) => t.includes('сброшены')) || null);
  const snapsAfter = await page.evaluate(() => JSON.parse(localStorage.getItem('gymbook.snaps.v1') || '[]').length);
  fact('F4', { resetDialogs: dialogs.slice(0, 3), afterReset: { program: afterReset.program?.name, log: afterReset.log.length, profile: afterReset.profile }, resetMsg, snapsAfter });
  if (hasRestore && !afterRestore.program?.name) add('F4', 'restore-empty-snapshot', { afterRestore: afterRestore.program?.name });
  await ctx.close();
}

// ===== F5: календарь прогресса =====
log('F5: календарь прогресса');
{
  const db = seedDB();
  // добавим тренировки в декабре (текущий месяц по времени ПК — декабрь 2026)
  db.log.push({ d: '2026-12-03', day: 'А', finished: true, items: [{ n: 'Жим штанги лёжа', w: 57.5, r: 8, s: 1, done: true, setsLog: [{ w: 12.5, r: 8 }] }] });
  const ctx = await ctxWithDB(db);
  const page = await newPage(ctx);
  await page.goto(BASE + '/#stat', { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  const enabled = await page.locator('.cal .cd:not([disabled])').count();
  const month = await page.locator('.mnav span').innerText();
  const enabledDates = await page.evaluate(() => [...document.querySelectorAll('.cal .cd:not([disabled])')].map((b) => b.getAttribute('aria-label')).slice(0, 5));
  // открыть детали
  let sheetText = null;
  if (enabled) {
    await page.locator('.cal .cd:not([disabled])').first().click();
    await page.waitForTimeout(300);
    sheetText = await page.evaluate(() => document.querySelector('.sheet')?.innerText.slice(0, 300) || null);
    await page.keyboard.press('Escape');
  }
  const records = await page.evaluate(() => [...document.querySelectorAll('.card')].find((c) => c.innerText.includes('Личные рекорды'))?.innerText.slice(0, 300) || null);
  const hist = await page.evaluate(() => [...document.querySelectorAll('.card')].find((c) => c.innerText.includes('История'))?.innerText.slice(0, 300) || null);
  fact('F5', { month, enabled, enabledDates, sheetText, records, hist });
  if (records && /\d\.\d/.test(records)) add('F5', 'decimal-dot-in-records', { records });
  await ctx.close();
}

// ===== F6: лист упражнения — дробные значения и данные =====
log('F6: лист упражнения');
{
  const ctx = await ctxWithDB();
  const page = await newPage(ctx);
  await page.goto(BASE + '/#work', { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  await page.locator('.ex .ex-name').first().click();
  await page.waitForTimeout(400);
  const sheetText = await page.evaluate(() => document.querySelector('.sheet')?.innerText || '');
  const dotNums = (sheetText.match(/\d+\.\d+/g) || []).slice(0, 10);
  fact('F6', { dotNums, excerpt: sheetText.slice(0, 500) });
  await page.keyboard.press('Escape');
  await ctx.close();
}

// ===== F7: merge без дублей =====
log('F7: merge без дублей');
{
  const ctx = await ctxWithDB();
  const page = await newPage(ctx);
  await page.goto(BASE + '/#home', { waitUntil: 'networkidle' });
  // положим дневник, потом импортируем копию того же дневника
  await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('gymbook.v1'));
    db.diary['2026-12-05'] = { b: [{ n: 'Банан', g: 100, k: 96, p: 1.5, f: 0.2, c: 21 }], l: [], d: [], s: [] };
    localStorage.setItem('gymbook.v1', JSON.stringify(db));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('header .icon-btn').nth(1).click();
  await page.waitForSelector('.sheet');
  const backup = await page.evaluate(() => localStorage.getItem('gymbook.v1'));
  await page.locator('#settingsImport').setInputFiles({ name: 'same.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
  await page.waitForTimeout(400);
  await page.locator('.sheet .note.b button', { hasText: 'Объединить' }).click();
  await page.waitForTimeout(400);
  const db = await getDB(page);
  const day = db.diary['2026-12-05'];
  fact('F7', { mergeDelayItems: day?.b?.length, logLen: db.log.length, diaryDays: Object.keys(db.diary).length });
  if ((day?.b?.length || 0) > 1) add('F7', 'merge-duplicates-diary', { items: day.b });
  await ctx.close();
}

// ===== F8: external programs онлайн (для сравнения с офлайн) =====
log('F8: внешние программы онлайн');
{
  const ctx = await ctxWithDB();
  const page = await newPage(ctx);
  await page.goto(BASE + '/#prog', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  const ext = await page.evaluate(() => ({ caption: [...document.querySelectorAll('.caption')].map((e) => e.textContent).find((t) => t.includes('программ')) || null, cards: document.querySelectorAll('.pcard').length }));
  fact('F8', { externalOnline: ext, errors: page.errors.slice(0, 5) });
  await ctx.close();
}

await browser.close();
server.kill();
fs.writeFileSync(path.join(HERE, 'explore4-results.json'), JSON.stringify({ generatedAt: new Date().toISOString(), facts, problems }, null, 2), 'utf8');
log('\n=== ФАКТЫ ===');
for (const f of facts) log(JSON.stringify(f));
log('\n=== ПРОБЛЕМЫ ===');
for (const p of problems) log(JSON.stringify(p));
log('\nJSON: docs/qa/explore4-results.json');

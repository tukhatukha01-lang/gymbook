#!/usr/bin/env node
/**
 * QA-исследование №2: точные микро-тесты ввода чисел, бэкап/импорт/квоты,
 * доступность шитов, тёмная тема, undo/restdone, сброс и снимки.
 *
 * Запуск: node docs/qa/explore2.mjs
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
const PORT = 4200;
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
const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, locale: 'ru-RU' });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + String(e)));
const dialogs = [];
page.on('dialog', async (d) => { dialogs.push({ type: d.type(), message: d.message() }); await d.accept().catch(() => {}); });
const getDB = () => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('gymbook.v1')); } catch { return null; } });
const shot = (n) => page.screenshot({ path: path.join(SHOTS, n + '.png') }).catch(() => {});

// подготовка: программа с одним упражнением «Жим» (как в e2e)
await page.goto(BASE + '/', { waitUntil: 'networkidle' });
await page.evaluate(() => {
  const db = JSON.parse(localStorage.getItem('gymbook.v1') || 'null');
  const base = db || {};
  // соберём минимальную базу через UI нельзя — используем дефолт из приложения, кликнув демо
});
const demoBtn = page.locator('.card.empty .btn');
if (await demoBtn.count()) { await demoBtn.click(); await page.waitForTimeout(300); }
await page.goto(BASE + '/#work', { waitUntil: 'networkidle' });
await page.waitForTimeout(300);

// ============ N1: ввод «12,5» в поле веса подхода (text) ============
log('N1: посимвольный ввод дробного веса');
{
  await page.locator('.ex .btn.confirm').first().click();
  await page.waitForTimeout(200);
  const input = page.locator('.set-row input[type="text"]').first();
  await input.click();
  await input.press('Control+a');
  const steps = [];
  for (const ch of ['1', '2', ',', '5']) {
    await page.keyboard.type(ch, { delay: 80 });
    await page.waitForTimeout(120);
    const shown = await input.inputValue();
    const db = await getDB();
    const today = Object.keys(db?.diary || {}).length ? null : null;
    const log0 = db?.log?.[db.log.length - 1];
    steps.push({ typed: ch, shown, stored: log0?.items?.[0]?.setsLog });
  }
  fact('N1', { commaTyping: steps });
  // теперь точка
  await input.click();
  await input.press('Control+a');
  const dotSteps = [];
  for (const ch of ['1', '2', '.', '5']) {
    await page.keyboard.type(ch, { delay: 80 });
    await page.waitForTimeout(120);
    dotSteps.push({ typed: ch, shown: await input.inputValue() });
  }
  fact('N1', { dotTyping: dotSteps });
}

// ============ N2: ввод граммов «150,5» в input[type=number] ============
log('N2: граммы с запятой');
{
  await page.goto(BASE + '/#food', { waitUntil: 'networkidle' });
  await page.waitForTimeout(200);
  await page.locator('.meal .link').first().click();
  await page.waitForSelector('.sheet');
  await page.locator('.sheet input.search').fill('банан');
  await page.waitForTimeout(150);
  await page.locator('.sheet .pick').first().click();
  await page.waitForTimeout(150);
  const g = page.locator('.sheet input.ginput');
  const initial = await g.inputValue();
  await g.click();
  await g.press('Control+a');
  const gSteps = [];
  for (const ch of ['1', '5', '0', ',', '5']) {
    await page.keyboard.type(ch, { delay: 80 });
    await page.waitForTimeout(120);
    gSteps.push({ typed: ch, shown: await g.inputValue() });
  }
  fact('N2', { initial, gramsTyping: gSteps });
  await page.locator('.sheet .btn.block').first().click();
  await page.waitForTimeout(250);
  const db = await getDB();
  const day = db?.diary?.[Object.keys(db.diary)[0]];
  fact('N2', { diaryAfterCommaGrams: day });
  // что если ввести точку
  await page.locator('.meal .link').first().click();
  await page.waitForSelector('.sheet');
  await page.locator('.sheet input.search').fill('банан');
  await page.waitForTimeout(150);
  await page.locator('.sheet .pick').first().click();
  const g2 = page.locator('.sheet input.ginput');
  await g2.click();
  await g2.press('Control+a');
  await page.keyboard.type('150.5', { delay: 80 });
  await page.waitForTimeout(150);
  const dotShown = await g2.inputValue();
  await page.locator('.sheet .btn.block').first().click();
  await page.waitForTimeout(250);
  const db2 = await getDB();
  fact('N2', { gramsDot: { shown: dotShown, diary: db2?.diary?.[Object.keys(db2.diary)[0]] } });
}

// ============ N3: отображение 12.5 после перезагрузки (RU локал) ============
log('N3: отображение дробного веса после reload');
{
  await page.goto(BASE + '/#work', { waitUntil: 'networkidle' });
  await page.waitForTimeout(200);
  const input = page.locator('.set-row input[type="text"]').first();
  if (await input.count()) {
    const before = await input.inputValue();
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(300);
    const after = await page.locator('.set-row input[type="text"]').first().inputValue();
    const addBtnText = await page.locator('.ex .btn.confirm').first().innerText();
    fact('N3', { beforeReload: before, afterReload: after, addSetButton: addBtnText.trim() });
    if (after.includes('.')) add('N3', 'decimal-dot-in-ru', { value: after });
  }
}

// ============ B1: бэкап / импорт / снимки / сброс ============
log('B1: бэкап и импорт');
{
  await page.goto(BASE + '/#prog', { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  const gear = page.locator('button[aria-label="Настройки"]');
  await gear.click();
  await page.waitForSelector('.sheet');
  await page.waitForTimeout(200);
  await shot('40-settings-sheet');
  // экспорт
  const [dl] = await Promise.all([
    page.waitForEvent('download', { timeout: 6000 }).catch(() => null),
    page.locator('.sheet .btn', { hasText: 'Экспортировать' }).click(),
  ]);
  let backup = null, dlPath = null;
  if (dl) {
    dlPath = await dl.path();
    const txt = fs.readFileSync(dlPath, 'utf8');
    const j = JSON.parse(txt);
    backup = { filename: dl.suggestedFilename(), schemaVersion: j.schemaVersion, exportedAt: j.exportedAt, logLen: (j.log || []).length, program: j.program?.name, keys: Object.keys(j).length };
  } else add('B1', 'export-no-download', {});
  fact('B1', { backup });
  // снимки
  const snaps = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('gymbook.snaps.v1') || '[]').map((s) => ({ at: s.at, logLen: s.db?.log?.length, prog: s.db?.program?.name })); } catch { return null; } });
  const snapUi = await page.evaluate(() => [...document.querySelectorAll('.sheet .row')].map((r) => r.innerText.trim()).slice(-5));
  fact('B1', { snaps, snapUi });
  // импорт битого
  await page.locator('#settingsImport').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{oops') });
  await page.waitForTimeout(300);
  fact('B1', { importBadMsg: (await page.locator('.sheet').innerText()).match(/⚠️[^\n]*/)?.[0] || null });
  // импорт «чужого» JSON
  await page.locator('#settingsImport').setInputFiles({ name: 'foreign.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ hello: 'world' })) });
  await page.waitForTimeout(300);
  fact('B1', { importForeignMsg: (await page.locator('.sheet').innerText()).match(/⚠️[^\n]*/)?.[0] || null });
  // импорт своего бэкапа → merge
  if (dlPath) {
    const buf = fs.readFileSync(dlPath);
    await page.locator('#settingsImport').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: buf });
    await page.waitForTimeout(400);
    fact('B1', { pending: (await page.locator('.sheet .note.b').innerText().catch(() => '')).slice(0, 160) });
    const merge = page.locator('.sheet .note.b button', { hasText: 'Объединить' });
    if (await merge.count()) { await merge.click(); await page.waitForTimeout(300); fact('B1', { mergeResult: (await page.locator('.sheet').innerText()).includes('Данные объединены') }); }
    else add('B1', 'merge-button-missing', {});
  }
  // восстановление из снимка (в диалоге confirm)
  const restore = page.locator('.sheet button.link', { hasText: 'Восстановить' }).first();
  if (await restore.count()) {
    const before = await getDB();
    dialogs.length = 0;
    await restore.click();
    await page.waitForTimeout(400);
    fact('B1', { restoreDialogs: dialogs.slice(), restored: !!(await getDB())?.program });
  } else add('B1', 'restore-button-missing', {});
  if (errors.length) add('B1', 'console-errors', { errors: page.errors.slice(0, 10) });
}

// ============ B2: квота localStorage ============
log('B2: переполнение localStorage');
{
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  await page.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'gymbook.v1') throw new DOMException('QuotaExceededError', 'QuotaExceededError');
      return orig.call(this, k, v);
    };
  });
  const before = await getDB();
  dialogs.length = 0;
  await page.locator('header .icon-btn').first().click(); // тема
  await page.waitForTimeout(500);
  const after = await getDB();
  fact('B2', { dialogs: dialogs.slice(), dbUnchanged: JSON.stringify(before) === JSON.stringify(after) });
  if (!dialogs.some((d) => d.type === 'alert')) add('B2', 'no-save-failed-alert', { dialogs });
}

// ============ A1: доступность нижнего листа ============
log('A1: a11y нижнего листа и тостов');
{
  await page.goto(BASE + '/#work', { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  await page.locator('.ex .ex-name').first().click().catch(() => {});
  await page.waitForTimeout(200);
  const sheet = await page.evaluate(() => {
    const d = document.querySelector('[role="dialog"]');
    return {
      role: d?.getAttribute('role'),
      name: d?.getAttribute('aria-label') || d?.getAttribute('aria-labelledby') || null,
      modal: d?.getAttribute('aria-modal'),
      focusInside: !!document.activeElement?.closest('.sheet'),
      focusTag: document.activeElement?.tagName,
      focusCls: document.activeElement?.className,
      firstHeading: document.querySelector('.sheet .headline')?.textContent,
    };
  });
  fact('A1', { sheet });
  // Tab 25 раз: уходит ли фокус из листа
  const esc = [];
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab');
    const inside = await page.evaluate(() => !!document.activeElement?.closest('.sheet'));
    if (!inside) { esc.push(i); break; }
  }
  fact('A1', { focusEscapedAfterTabs: esc });
  if (esc.length) add('A1', 'no-focus-trap', { escapedAfterTabs: esc[0] });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  fact('A1', { focusAfterClose: await page.evaluate(() => ({ tag: document.activeElement?.tagName, text: document.activeElement?.textContent?.trim().slice(0, 40) })) });

  // undo-тост: aria-live?
  const del = page.locator('.ex .link', { hasText: 'Удалить запись' }).first();
  if (await del.count()) {
    await del.click();
    await page.waitForTimeout(200);
    const toast = await page.evaluate(() => {
      const t = document.querySelector('.undo-toast');
      return t ? { role: t.getAttribute('role'), live: t.getAttribute('aria-live'), text: t.textContent.trim().slice(0, 60) } : null;
    });
    fact('A1', { undoToast: toast });
    await page.locator('.undo-toast .link').click().catch(() => {});
    await page.waitForTimeout(200);
  } else add('A1', 'no-undo-button', {});
  // таймер: role/aria
  const timer = await page.evaluate(() => { const t = document.querySelector('.rtimer'); return t ? { role: t.getAttribute('role'), live: t.getAttribute('aria-live') } : null; });
  fact('A1', { restTimerA11y: timer });
}

// ============ A2: сообщения в настройках без aria-live ============
{
  await page.locator('header .icon-btn').nth(1).click();
  await page.waitForSelector('.sheet');
  await page.locator('.sheet .btn.block', { hasText: 'Сохранить профиль' }).click();
  await page.waitForTimeout(250);
  const msg = await page.evaluate(() => {
    const captions = [...document.querySelectorAll('.sheet .caption')];
    const m = captions.find((c) => c.textContent.includes('сохранён'));
    return m ? { text: m.textContent.trim(), role: m.getAttribute('role'), live: m.getAttribute('aria-live'), parentLive: m.parentElement?.getAttribute('aria-live') } : null;
  });
  fact('A2', { settingsMsg: msg });
  if (msg && !msg.live && !msg.parentLive && !msg.role) add('A2', 'status-message-not-announced', msg);
  await page.keyboard.press('Escape');
}

// ============ A3: направление фокуса после закрытия листа ============
{
  const before = await page.evaluate(() => ({ tag: document.activeElement?.tagName, cls: document.activeElement?.className }));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  const after = await page.evaluate(() => ({ tag: document.activeElement?.tagName, cls: document.activeElement?.className }));
  fact('A3', { before, after });
}

// ============ D1: тёмная тема, скриншоты ============
log('D1: тёмная тема');
{
  await page.locator('header .icon-btn').first().click();
  await page.waitForTimeout(250);
  for (const id of ['home', 'work', 'food', 'stat']) {
    await page.goto(BASE + '/#' + id, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);
    await shot('41-dark-' + id);
  }
  fact('D1', { theme: await page.evaluate(() => document.documentElement.dataset.theme) });
}

// ============ T1: тап-зоны и заголовки на экранах ============
log('T1: тап-зоны');
{
  await page.goto(BASE + '/#home', { waitUntil: 'networkidle' });
  await page.waitForTimeout(250);
  const small = await page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll('button, a[href], input, select')) {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (r.width < 1 || r.height < 1 || cs.visibility === 'hidden') continue;
      if (el.closest('.cal')) continue;
      if (r.height < 24 || (r.width < 24 && el.tagName !== 'INPUT')) out.push({ tag: el.tagName, cls: String(el.className).slice(0, 20), text: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) });
    }
    return out;
  });
  fact('T1', { smallTargetsHome: small.slice(0, 10) });
}

await browser.close();
server.kill();
fs.writeFileSync(path.join(HERE, 'explore2-results.json'), JSON.stringify({ generatedAt: new Date().toISOString(), facts, problems }, null, 2), 'utf8');
log('\n=== ФАКТЫ ===');
for (const f of facts) log(JSON.stringify(f));
log('\n=== ПРОБЛЕМЫ ===');
for (const p of problems) log(JSON.stringify(p));
log('\nJSON: docs/qa/explore2-results.json');

#!/usr/bin/env node
/** QA-исследование №5: страховочные снимки при импорте/сбросе, текст восстановления, сообщение рациона. */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const PORT = 4203;
const BASE = `http://127.0.0.1:${PORT}`;
const facts = [];
const add = (s, k, d) => facts.push({ kind: 'PROBLEM', scenario: s, problem: k, ...d });
const fact = (s, d) => facts.push({ scenario: s, ...d });
const log = (x) => console.log(x);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = spawn(process.execPath, [path.join(ROOT, 'scripts/serve.js')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
for (let i = 0; i < 80; i++) { try { if ((await fetch(BASE + '/healthz')).ok) break; } catch { /* */ } await sleep(120); }
const browser = await chromium.launch();
const seed = () => ({
  schemaVersion: 6,
  profile: { sex: 'm', age: 30, w: 80, h: 180, goal: 'gain', act: 1.375 },
  settings: { mode: 'auto', maxR: 16, pct: 2, deload: 0, rest: 0, theme: 'auto', hintLevel: 'short', smartStep: 1, returnAfterBreak: 0, microDeload: 1, beep: 0, wakeLock: 0, rir: 0 },
  kcalGoal: null, progStart: '2026-11-01', activeDay: 0, lastBackupAt: null,
  program: { name: 'Тест', id: 'test', days: [{ n: 'А', ex: [{ n: 'Жим штанги лёжа', eq: 'bar', sets: 3, minR: 8, maxR: 10, w: 30 }] }] },
  log: [], foods: [], diary: {}, bw: [], notes: {}, swaps: {}, onb: { quiz: 1, prog: 1, food: 1, work: 1 },
});
const getDB = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('gymbook.v1')));
const getSnaps = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('gymbook.snaps.v1') || '[]'));

{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, locale: 'ru-RU' });
  await ctx.addInitScript((db) => { if (!localStorage.getItem('gymbook.v1')) localStorage.setItem('gymbook.v1', JSON.stringify(db)); }, seed());
  const page = await ctx.newPage();
  const dialogs = [];
  page.on('dialog', async (d) => { dialogs.push({ type: d.type(), message: d.message() }); await d.accept().catch(() => {}); });
  await page.goto(BASE + '/#work', { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  const snaps0 = await getSnaps(page);
  fact('S1', { snapshotsAfterStart: snaps0.map((s) => ({ at: s.at, logItems: (s.db.log || []).reduce((a, h) => a + (h.items?.length || 0), 0), program: s.db.program?.name })) });
  // меняем данные: добавляем подход
  await page.locator('.ex .btn.confirm').first().click();
  await page.waitForTimeout(300);
  const db1 = await getDB(page);
  const snaps1 = await getSnaps(page);
  fact('S1', { afterEditing: { logItems: db1.log.reduce((a, h) => a + h.items.length, 0), snapshotItems: snaps1.map((s) => (s.db.log || []).reduce((a, h) => a + (h.items?.length || 0), 0)) } });
  // импорт-замена: снимок «страховка» перед заменой?
  await page.locator('header .icon-btn').nth(1).click();
  await page.waitForSelector('.sheet');
  const backup = JSON.stringify({ ...db1, log: [], diary: {} }); // внешний «пустой» бэкап
  await page.locator('#settingsImport').setInputFiles({ name: 'empty.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
  await page.waitForTimeout(400);
  await page.locator('.sheet .note.b button', { hasText: 'Заменить' }).click();
  await page.waitForTimeout(500);
  const snaps2 = await getSnaps(page);
  const db2 = await getDB(page);
  fact('S1', { afterReplace: { logItems: db2.log.length, snapshots: snaps2.map((s) => ({ at: s.at, items: (s.db.log || []).reduce((a, h) => a + (h.items?.length || 0), 0) })) }, dialogs: dialogs.slice(0, 2) });
  if (JSON.stringify(snaps2) === JSON.stringify(snaps1)) add('S1', 'snapshot-not-created-before-replace', { snapCount: snaps2.length });
  await ctx.close();
}

{
  // текст восстановления vs фактическое создание снимка
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, locale: 'ru-RU' });
  await ctx.addInitScript((db) => { if (!localStorage.getItem('gymbook.v1')) localStorage.setItem('gymbook.v1', JSON.stringify(db)); }, seed());
  const page = await ctx.newPage();
  const dialogs = [];
  page.on('dialog', async (d) => { dialogs.push(d.message()); await d.accept().catch(() => {}); });
  await page.goto(BASE + '/#work', { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  await page.locator('.ex .btn.confirm').first().click();
  await page.waitForTimeout(300);
  const snapsBefore = await getSnaps(page);
  await page.locator('header .icon-btn').nth(1).click();
  await page.waitForSelector('.sheet');
  await page.locator('.sheet button.link', { hasText: 'Восстановить' }).first().click();
  await page.waitForTimeout(500);
  const snapsAfter = await getSnaps(page);
  const dbAfter = await getDB(page);
  fact('S2', { dialog: dialogs[0], snapsBefore: snapsBefore.length, snapsAfter: snapsAfter.length, logItemsAfterRestore: dbAfter.log.reduce((a, h) => a + (h.items?.length || 0), 0) });
  if (snapsAfter.length === snapsBefore.length) add('S2', 'restore-message-promises-snapshot-but-none-created', { dialog: dialogs[0] });
  await ctx.close();
}

{
  // сообщение о добавлении рациона
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, locale: 'ru-RU' });
  await ctx.addInitScript((db) => { if (!localStorage.getItem('gymbook.v1')) localStorage.setItem('gymbook.v1', JSON.stringify(db)); }, seed());
  const page = await ctx.newPage();
  await page.goto(BASE + '/#food', { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  await page.locator('.card button.link', { hasText: 'Показать' }).click();
  await page.waitForTimeout(200);
  await page.locator('.plan-row .btn').first().click();
  await page.waitForTimeout(400);
  const text = await page.evaluate(() => document.querySelector('.screen')?.innerText || '');
  const msg = (text.match(/[^\n]*(добавлен|Добавлен)[^\n]*/i) || [])[0] || null;
  fact('S3', { planMsg: msg, hasPlanRows: text.includes('ккал') });
  await ctx.close();
}

fs.writeFileSync(path.join(HERE, 'explore5-results.json'), JSON.stringify({ generatedAt: new Date().toISOString(), facts }, null, 2), 'utf8');
log('\n=== ФАКТЫ ===');
for (const f of facts) log(JSON.stringify(f));
await browser.close();
server.kill();

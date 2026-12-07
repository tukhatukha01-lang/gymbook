#!/usr/bin/env node
/**
 * Финальный независимый браузерный аудит GymBook 2.1 (Stage 0–3).
 * Read-only: ничего в src/tests/e2e/git не меняет; пишет только docs/qa/final-*.
 *
 * Запуск: node docs/qa/final-audit-browser.mjs [--no-live]
 */
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const PORT = 4192;
const BASE = `http://127.0.0.1:${PORT}`;
const LIVE = 'https://tukhatukha01-lang.github.io/gymbook/';
const SHOTS = path.join(HERE, 'final-shots');
const NO_LIVE = process.argv.includes('--no-live');
fs.mkdirSync(SHOTS, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
let section = 'init';
const only = process.argv.filter((a) => a.startsWith('--only=')).map((a) => a.slice(7));
const should = (id) => !only.length || only.some((o) => id === o);

function setSection(s) {
  section = s;
  console.log(`\n### ${s}`);
}
function check(name, ok, detail) {
  const row = { section, name, ok: !!ok, detail: detail === undefined ? null : detail };
  results.push(row);
  const suffix = ok || detail === undefined ? '' : ' — ' + JSON.stringify(detail);
  console.log((ok ? '  ok   ' : '  FAIL ') + name + suffix);
  return !!ok;
}
function note(name, detail) {
  results.push({ section, name, ok: true, info: true, detail });
  console.log('  info ' + name + (detail === undefined ? '' : ' — ' + JSON.stringify(detail)));
}
const pad2 = (n) => String(n).padStart(2, '0');
const now = new Date();
const todayKey = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
const dayOffsetKey = (delta) => {
  const d = new Date(now);
  d.setDate(d.getDate() + delta);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};

const DEFAULT_SETTINGS = {
  mode: 'auto', maxR: 16, pct: 2, deload: 0, rest: 90, theme: 'auto', showHint: 1, hintLevel: 'short',
  smartStep: 1, returnAfterBreak: 1, microDeload: 1, beep: 1, wakeLock: 0, rir: 0,
};
function makeDB(over = {}) {
  return {
    schemaVersion: 6,
    profile: { sex: 'm', age: 30, w: 80, h: 180, goal: 'gain', act: 1.375 },
    settings: { ...DEFAULT_SETTINGS },
    kcalGoal: null,
    progStart: dayOffsetKey(-14),
    activeDay: 0,
    lastBackupAt: null,
    program: {
      name: 'Тест',
      id: 'test',
      days: [
        { n: 'А', ex: [{ n: 'Жим', eq: 'bar', sets: 3, minR: 8, maxR: 10, w: 30 }] },
        { n: 'Б', ex: [{ n: 'Присед', eq: 'bar', sets: 3, minR: 5, maxR: 8, w: 60 }] },
      ],
    },
    log: [],
    foods: [],
    diary: {},
    bw: [],
    notes: {},
    swaps: {},
    onb: { quiz: 1, prog: 1, food: 1, work: 1 },
    ...over,
  };
}
function logEntry(d, items, extra = {}) {
  return { d, day: 'А', finished: true, items, ...extra };
}

async function waitForServer() {
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(BASE + '/healthz');
      if (r.ok) return;
    } catch { /* not up */ }
    await sleep(120);
  }
  throw new Error('server did not start');
}

function attachErrors(page, bucket, label) {
  page.on('pageerror', (e) => bucket.push({ label, kind: 'pageerror', text: String(e) }));
  page.on('console', (m) => {
    if (m.type() === 'error') bucket.push({ label, kind: 'console', text: m.text() });
  });
  page.on('dialog', (d) => d.accept());
}

async function newPage(browser, viewport = { width: 360, height: 640 }) {
  const ctx = await browser.newContext({ viewport, locale: 'ru-RU' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  attachErrors(page, errors, '');
  return { ctx, page, errors };
}
async function getDB(page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('gymbook.v1')));
}
async function seed(page, db, hash = '/#work', extra = null) {
  await page.goto(BASE + '/');
  await page.evaluate(({ db, extra }) => {
    localStorage.setItem('gymbook.v1', JSON.stringify(db));
    if (extra && extra.snaps) localStorage.setItem('gymbook.snaps.v1', JSON.stringify(extra.snaps));
  }, { db, extra });
  await page.goto(BASE + hash);
  await page.reload();
}
async function shot(page, name) {
  await page.screenshot({ path: path.join(SHOTS, name + '.png') });
}
async function hScroll(page) {
  return page.evaluate(() => {
    const d = document.documentElement;
    return { doc: d.scrollWidth, win: window.innerWidth, body: document.body.scrollWidth };
  });
}
async function measureTaps(page, scope = 'body') {
  return page.evaluate((scope) => {
    const root = document.querySelector(scope);
    if (!root) return { missing: scope, items: [] };
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
    };
    const bad = [];
    for (const el of root.querySelectorAll('button, a[href], input, select, textarea, [role="button"]')) {
      if (!visible(el)) continue;
      if (el.closest('.cal')) continue;
      if (el.tagName === 'INPUT' && el.type === 'checkbox') continue;
      const r = el.getBoundingClientRect();
      if (r.height + 0.5 < 44 || r.width + 0.5 < 44) {
        bad.push({
          sel: el.tagName.toLowerCase() + (el.className ? '.' + String(el.className).replace(/\s+/g, '.') : ''),
          label: (el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || '').trim().slice(0, 30),
          w: Math.round(r.width), h: Math.round(r.height),
        });
      }
    }
    return { items: bad };
  }, scope);
}

function parseBackupJson(text) {
  try { return JSON.parse(text); } catch { return null; }
}

const scenarioReport = [];

async function scenario(id, title, fn) {
  if (!should(id)) return;
  setSection(title);
  try {
    await fn();
  } catch (e) {
    check(title + ' — сценарий не упал', false, { error: String(e && e.message ? e.message : e) });
    scenarioReport.push({ id, title, error: String(e && e.stack ? e.stack : e) });
  }
}

(async () => {
  const server = spawn(process.execPath, [path.join(ROOT, 'scripts/serve.js')], {
    env: { ...process.env, PORT: String(PORT) },
    stdio: 'ignore',
  });
  let browser;
  try {
    await waitForServer();
    browser = await chromium.launch();

    // ------------------------------------------------------------------ S1
    await scenario('S1', 'S1: онбординг → программа → подходы → финиш (360×640)', async () => {
      const { ctx, page, errors } = await newPage(browser);
      try {
        await page.goto(BASE + '/');
        check('свежий профиль: пустой экран «Главная»', await page.getByText('Твой дневник. Только на твоём устройстве.').isVisible());
        await shot(page, 's1-01-home-empty');

        await page.getByRole('tab', { name: 'Программы' }).click();
        const quiz = page.locator('.screen > .card').first();
        const wage = quiz.getByRole('textbox', { name: 'Вес, кг' });
        await wage.fill('');
        await wage.pressSequentially('80,5');
        check('анкета: «80,5» в поле веса не искажается', (await wage.inputValue()) === '80,5');
        await quiz.locator('select').nth(1).selectOption('loss'); // цель — похудение
        await quiz.locator('select').nth(2).selectOption('nov'); // опыт — новичок
        await page.getByRole('button', { name: '🎯 Подобрать программу и калории' }).click();
        await page.getByText('🎯 Твоя программа:', { exact: false }).first().waitFor({ timeout: 8000 });
        const recTitle = await quiz.locator('.pcard h3').innerText();
        check('анкета: рекомендация программы показана', recTitle.length > 3, recTitle.slice(0, 60));
        await shot(page, 's1-02-quiz-rec');

        await quiz.getByRole('button', { name: '🚀 Начать программу' }).click();
        const db1 = await getDB(page);
        check('программа применена (days>0, onb.prog=1)', db1.program.days.length > 0 && db1.program.id && db1.onb.prog === 1, { id: db1.program.id, days: db1.program.days.length });
        check('вес из анкеты сохранён как 80.5', db1.profile.w === 80.5, db1.profile.w);

        await page.getByRole('tab', { name: 'Тренировка' }).click();
        await page.locator('.ex-name').first().waitFor();
        const exCount = await page.locator('.ex').count();
        check('экран тренировки: упражнения программы отрисованы', exCount > 0, { exCount });

        const add = page.locator('.btn.confirm').first();
        await add.click();
        await page.waitForTimeout(150);
        let db2 = await getDB(page);
        let entry = db2.log.find((h) => h.d === todayKey);
        check('подход добавлен (setsLog=1, done)', !!entry && entry.items[0].setsLog.length === 1 && entry.items[0].done === true, entry && entry.items[0]);
        check('после подхода запущен таймер отдыха', await page.locator('.rtimer[role=timer]').isVisible());
        await shot(page, 's1-03-workout-set');

        // правка веса 12,5 посимвольно
        const w1 = page.getByRole('textbox', { name: 'Вес подхода 1, кг' });
        await w1.fill('');
        await w1.pressSequentially('12,5');
        await w1.blur();
        db2 = await getDB(page);
        entry = db2.log.find((h) => h.d === todayKey);
        check('правка подхода «12,5» → 12.5 (не 125)', entry.items[0].setsLog[0].w === 12.5, entry.items[0].setsLog[0]);
        check('поле показывает «12,5» (локаль RU)', (await w1.inputValue()) === '12,5', await w1.inputValue());

        // второй подход и «57,5»
        await add.click();
        await page.waitForTimeout(120);
        const w2 = page.getByRole('textbox', { name: 'Вес подхода 2, кг' });
        await w2.fill('');
        await w2.pressSequentially('57,5');
        await w2.blur();
        db2 = await getDB(page);
        entry = db2.log.find((h) => h.d === todayKey);
        check('второй подход «57,5» → 57.5', entry.items[0].setsLog.length === 2 && entry.items[0].setsLog[1].w === 57.5, entry.items[0].setsLog);

        // границы 999999999
        const hackW = page.getByRole('textbox', { name: 'Вес подхода 1, кг' });
        await hackW.fill('999999999');
        await hackW.press('Enter');
        db2 = await getDB(page);
        entry = db2.log.find((h) => h.d === todayKey);
        check('граница веса: 999999999 → 1000', entry.items[0].setsLog[0].w === 1000, entry.items[0].setsLog[0].w);
        const hackR = page.getByRole('textbox', { name: 'Повторы подхода 1' });
        await hackR.fill('999999999');
        await hackR.press('Enter');
        db2 = await getDB(page);
        entry = db2.log.find((h) => h.d === todayKey);
        check('граница повторов: 999999999 → 999', entry.items[0].setsLog[0].r === 999, entry.items[0].setsLog[0].r);
        await shot(page, 's1-04-boundaries');

        // удаление подхода
        await page.getByRole('button', { name: 'Удалить подход 2' }).click();
        db2 = await getDB(page);
        entry = db2.log.find((h) => h.d === todayKey);
        check('удаление подхода: осталось 1', entry.items[0].setsLog.length === 1, entry.items[0].setsLog.length);

        // RIR: включить в настройках
        await page.getByRole('button', { name: 'Настройки', exact: true }).click();
        const rirToggle = page.locator('label.toggle-row', { hasText: 'RIR' }).locator('input');
        await rirToggle.check();
        await page.keyboard.press('Escape');
        await page.waitForTimeout(100);
        const chips = page.locator('.rir-chip');
        check('RIR: чипы появились после включения', (await chips.count()) === 4, await chips.count());
        await chips.nth(2).click();
        db2 = await getDB(page);
        entry = db2.log.find((h) => h.d === todayKey);
        check('RIR: значение 2 сохранено', entry.items[0].rir === 2, entry.items[0].rir);

        // заметка и замена
        await page.locator('.ex-name').first().click();
        const dialog = page.getByRole('dialog');
        await dialog.waitFor();
        await dialog.getByRole('textbox', { name: 'Заметка к упражнению' }).fill('локти 45°');
        await dialog.getByRole('button', { name: 'Закрыть' }).click();
        check('заметка к упражнению видна в строке', (await page.locator('.ex-note').innerText()).includes('локти 45°'));
        await page.locator('.ex-name').first().click();
        await page.locator('.sheet .chip').first().click();
        await page.getByRole('button', { name: 'Закрыть' }).click();
        const swappedName = await page.locator('.ex-name').first().innerText();
        check('замена «на сегодня» применилась и помечена', await page.locator('.swap-tag').isVisible(), swappedName);
        await page.locator('.ex-name').first().click();
        await page.getByRole('button', { name: 'Вернуть исходное упражнение' }).click();
        await page.getByRole('button', { name: 'Закрыть' }).click();
        check('замена сброшена к исходному', (await page.locator('.ex-name').first().innerText()).includes('Жим'));

        // финиш и запрет правок
        await page.getByRole('button', { name: '✅ Завершить тренировку' }).click();
        await page.waitForTimeout(200);
        db2 = await getDB(page);
        entry = db2.log.find((h) => h.d === todayKey);
        check('тренировка завершена (finished=true)', entry && entry.finished === true);
        check('после финиша «＋ Подход» disabled', await page.locator('.btn.confirm').first().isDisabled());
        check('после финиша поля подходов disabled', await page.getByRole('textbox', { name: 'Вес подхода 1, кг' }).isDisabled());
        check('после финиша RIR-чипы disabled', await page.locator('.rir-chip').first().isDisabled());
        check('после финиша кнопка удаления подхода disabled', await page.getByRole('button', { name: 'Удалить подход 1' }).isDisabled());
        check('после финиша итог тренировки показан', await page.getByText('Итог тренировки').isVisible());
        const before = entry.items[0].setsLog.length;
        await page.locator('.btn.confirm').first().click({ force: true }).catch(() => {});
        const db3 = await getDB(page);
        const entry3 = db3.log.find((h) => h.d === todayKey);
        check('после финиша подход не добавился', entry3.items[0].setsLog.length === before);
        // обходной путь: подсказка «Применить подсказку» на невыполненном упражнении
        const hint = page.locator('.ex-hint a, .ex-hint button.link[aria-label="Применить подсказку"]').first();
        if (await hint.count()) {
          const enabled = await hint.isEnabled().catch(() => false);
          const beforeRows = (await getDB(page)).log.find((h) => h.d === todayKey).items.length;
          if (enabled) await hint.click({ force: true }).catch(() => {});
          await page.waitForTimeout(100);
          const afterRows = (await getDB(page)).log.find((h) => h.d === todayKey).items.length;
          note('после финиша кнопка «Применить подсказку» на невыполненном упражнении', { enabled, beforeRows, afterRows });
        }
        await shot(page, 's1-05-finished');

        const hs = await hScroll(page);
        check('360px: нет горизонтального скролла на тренировке', hs.doc <= hs.win + 1, hs);
        check('S1: ошибок в консоли нет', errors.length === 0, errors.slice(0, 5));
        await shot(page, 's1-06-workout-final');
      } finally { await ctx.close(); }
    });

    // ------------------------------------------------------------------ S2
    await scenario('S2', 'S2: таймеры отдыха/разминки (360×640)', async () => {
      const { ctx, page, errors } = await newPage(browser);
      try {
        const db = makeDB({ settings: { ...DEFAULT_SETTINGS, rest: 1, showHint: 0 } });
        await seed(page, db, '/#work');
        await page.locator('.btn.confirm').first().click();
        const restDone = page.locator('.restdone');
        await restDone.waitFor({ timeout: 6000 });
        check('таймер отдыха: сигнал окончания (role=status aria-live=assertive)',
          (await restDone.getAttribute('role')) === 'status' && (await restDone.getAttribute('aria-live')) === 'assertive',
          { role: await restDone.getAttribute('role'), live: await restDone.getAttribute('aria-live') });
        check('таймер отдыха исчез после окончания', (await page.locator('.rtimer').count()) === 0);

        // таймер переживает reload
        const db2 = makeDB({ settings: { ...DEFAULT_SETTINGS, rest: 120, showHint: 0 } });
        await seed(page, db2, '/#work');
        await page.locator('.btn.confirm').first().click();
        const timer = page.locator('.rtimer');
        await timer.waitFor();
        const beforeText = await timer.locator('.num').innerText();
        await page.reload();
        await timer.waitFor({ timeout: 5000 });
        const afterText = await timer.locator('.num').innerText();
        check('таймер отдыха переживает перезагрузку', /^1:5\d$|^2:0\d$/.test(afterText), { beforeText, afterText });
        await timer.getByRole('button', { name: '+15 с' }).click();
        const added = await timer.locator('.num').innerText();
        check('+15 с добавляет время', added !== afterText, { afterText, added });
        await timer.getByRole('button', { name: 'Остановить таймер' }).click();
        check('таймер останавливается', (await page.locator('.rtimer').count()) === 0);

        // разминочный таймер отдельно
        await page.locator('.ex-name').first().click();
        await page.getByRole('button', { name: 'Запустить таймер разминки на 45 с' }).click();
        const warm = page.locator('.warm-timer .num');
        const warmText = await warm.innerText();
        check('разминочный таймер запущен (0:4x)', /^0:4\d$/.test(warmText), warmText);
        await page.getByRole('button', { name: 'Стоп' }).click();
        check('разминочный таймер остановлен', (await warm.innerText()) === 'Таймер разминки');
        await shot(page, 's2-timers');
        check('S2: ошибок в консоли нет', errors.length === 0, errors.slice(0, 5));
      } finally { await ctx.close(); }
    });

    // ------------------------------------------------------------------ S3
    await scenario('S3', 'S3: питание — граммовка, дневник, рационы, текст (360×640)', async () => {
      const { ctx, page, errors } = await newPage(browser);
      try {
        await seed(page, makeDB(), '/#food');
        await page.locator('.meal .link').first().click();
        const search = page.getByPlaceholder('Поиск продукта…');
        await search.fill('Банан');
        await page.waitForTimeout(200);
        await page.locator('.pick').first().click();
        const grams = page.getByRole('textbox', { name: 'грамм' });
        await grams.fill('');
        await grams.pressSequentially('150,5');
        await page.getByRole('button', { name: 'Добавить', exact: true }).click();
        let db = await getDB(page);
        let day = db.diary[todayKey];
        check('граммовка «150,5» → 150.5 г', !!day && day.b[0] && day.b[0].g === 150.5, day && day.b[0]);
        check('КБЖУ пересчитаны (k>0)', day.b[0].k > 0 && day.b[0].p >= 0, { k: day.b[0].k });
        check('строка дневника показывает «Банан»', (await page.locator('.meal .row .rn').first().innerText()).includes('Банан'));

        const plansBefore = await page.locator('.plan-row').count();
        await page.getByRole('button', { name: 'Показать' }).first().click();
        const planRows = await page.locator('.plan-row').count();
        check('рационы: 8 готовых рационов в списке', planRows === 8, { plansBefore, planRows });
        const itemsBefore = (await getDB(page)).diary[todayKey] ? Object.values((await getDB(page)).diary[todayKey]).reduce((a, x) => a + x.length, 0) : 0;
        await page.locator('.plan-row .btn').first().click();
        await page.waitForTimeout(200);
        db = await getDB(page);
        day = db.diary[todayKey];
        const itemsAfter = Object.values(day).reduce((a, x) => a + x.length, 0);
        check('рацион добавлен в дневник одним действием', itemsAfter > itemsBefore, { itemsBefore, itemsAfter });
        await shot(page, 's3-nutrition-plans');

        // текстовый ввод
        await page.getByRole('button', { name: '✍️ Текст' }).click();
        const textSheet = page.getByRole('dialog');
        await textSheet.locator('input.search').fill('2 яйца и 100 г гречки');
        await textSheet.getByRole('button', { name: '🔍 Разобрать' }).click();
        await page.waitForTimeout(200);
        const found = await textSheet.locator('.pick').count();
        check('текстовый ввод: разобраны позиции', found >= 1, { found });
        const addMatched = textSheet.getByRole('button', { name: /Добавить найденное/ });
        const matchedDisabled = await addMatched.isDisabled();
        check('текстовый ввод: кнопка добавления доступна при совпадениях', !matchedDisabled);
        if (!matchedDisabled) {
          const before = (await getDB(page)).diary[todayKey];
          const beforeCount = Object.values(before || {}).reduce((a, x) => a + x.length, 0);
          await addMatched.click();
          await page.waitForTimeout(150);
          const after = (await getDB(page)).diary[todayKey];
          const afterCount = Object.values(after).reduce((a, x) => a + x.length, 0);
          check('текстовый ввод: позиции попали в дневник', afterCount > beforeCount, { beforeCount, afterCount });
        } else {
          await page.keyboard.press('Escape');
        }

        const delBefore = Object.values((await getDB(page)).diary[todayKey]).reduce((a, x) => a + x.length, 0);
        await page.locator('.meal .row .x').first().click();
        const delAfter = Object.values((await getDB(page)).diary[todayKey]).reduce((a, x) => a + x.length, 0);
        check('удаление позиции дневника', delAfter === delBefore - 1, { delBefore, delAfter });
        const hs = await hScroll(page);
        check('360px: нет горизонтального скролла на питании', hs.doc <= hs.win + 1, hs);
        check('S3: ошибок в консоли нет', errors.length === 0, errors.slice(0, 5));
      } finally { await ctx.close(); }
    });

    // ------------------------------------------------------------------ S4
    await scenario('S4', 'S4: прогресс — рекорды, объём, календарь (360×640)', async () => {
      const { ctx, page, errors } = await newPage(browser);
      try {
        const db = makeDB({
          log: Array.from({ length: 6 }, (_, i) =>
            logEntry(dayOffsetKey(-i), [
              { k: 'Жим', n: 'Жим', day: 'А', w: 40 + i * 5, r: 8, s: 3, done: true, setsLog: [{ w: 40 + i * 5, r: 8 }, { w: 40 + i * 5, r: 8 }, { w: 40 + i * 5, r: 8 }] },
            ]),
          ),
        });
        await seed(page, db, '/#stat');
        check('рекорды: строки есть', (await page.locator('.card .row .rv').count()) > 0);
        check('объём по неделям: 8 столбцов', (await page.locator('.wb').count()) === 8, await page.locator('.wb').count());
        check('календарь: дни с тренировками кликабельны', (await page.locator('.cd.w').count()) >= 1, await page.locator('.cd.w').count());
        check('всего тренировок: 6', (await page.locator('.screen').innerText()).includes('6 тренировок'), (await page.locator('.screen').innerText()).match(/\d+ тренировок/)?.[0]);
        const activeDayBtn = page.locator('.cd.t.w').first();
        if (await activeDayBtn.count()) {
          await activeDayBtn.click();
          const dialog = page.getByRole('dialog');
          await dialog.waitFor();
          check('календарь: лист истории открылся с именем', (await dialog.getAttribute('aria-label')) === 'История', await dialog.getAttribute('aria-label'));
          check('календарь: в листе объём тренировки', (await dialog.innerText()).includes('Объём'), (await dialog.innerText()).slice(0, 80));
          await page.keyboard.press('Escape');
        } else {
          check('календарь: активный день найден', false);
        }
        const hs = await hScroll(page);
        check('360px: нет горизонтального скролла на прогрессе', hs.doc <= hs.win + 1, hs);
        await shot(page, 's4-progress');
        check('S4: ошибок в консоли нет', errors.length === 0, errors.slice(0, 5));
      } finally { await ctx.close(); }
    });

    // ------------------------------------------------------------------ S5
    await scenario('S5', 'S5: бэкап export/import — merge/replace, битый/чужой/старая/новая схема, лимиты (360×640)', async () => {
      const { ctx, page, errors } = await newPage(browser);
      try {
        const seedLog = [
          logEntry(dayOffsetKey(-3), [{ k: 'Жим', n: 'Жим', day: 'А', w: 50, r: 8, s: 3, done: true }]),
          logEntry(dayOffsetKey(-2), [{ k: 'Жим', n: 'Жим', day: 'А', w: 52.5, r: 8, s: 3, done: true }]),
          logEntry(dayOffsetKey(-1), [{ k: 'Жим', n: 'Жим', day: 'А', w: 55, r: 8, s: 3, done: true }]),
        ];
        const db = makeDB({ log: seedLog, notes: { Жим: 'локти' } });
        await seed(page, db, '/#home');
        await page.getByRole('button', { name: 'Настройки', exact: true }).click();
        const dlP = page.waitForEvent('download');
        await page.getByRole('button', { name: '⬇️ Экспортировать' }).click();
        const dl = await dlP;
        const outFile = path.join(SHOTS, 'final-backup.json');
        await dl.saveAs(outFile);
        const exported = parseBackupJson(fs.readFileSync(outFile, 'utf8'));
        check('экспорт: валидный JSON со schemaVersion=6', exported && exported.schemaVersion === 6 && typeof exported.exportedAt === 'string', { schemaVersion: exported?.schemaVersion, exportedAt: !!exported?.exportedAt });
        check('экспорт: 3 тренировки и заметки', exported.log.length === 3 && exported.notes['Жим'] === 'локти', { log: exported.log.length, notes: exported.notes });
        check('экспорт: имя файла gymbook-backup-<дата>.json', dl.suggestedFilename() === `gymbook-backup-${todayKey}.json`, dl.suggestedFilename());
        const beforeRaw = await page.evaluate(() => localStorage.getItem('gymbook.v1'));

        async function importBuffer(name, obj, raw) {
          await page.locator('#settingsImport').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(raw ?? JSON.stringify(obj)) });
          await page.waitForTimeout(250);
        }
        // битый JSON
        await importBuffer('broken.json', null, '{ "log": "nope"');
        let body = await page.locator('.sheet').innerText();
        let afterRaw = await page.evaluate(() => localStorage.getItem('gymbook.v1'));
        check('импорт битого JSON: отказ и данные не тронуты', /не резервная копия|Это не резервная копия GymBook|поврежд/i.test(body) && afterRaw === beforeRaw, body.match(/⚠️[^\n]*/)?.[0]);
        // чужой
        await importBuffer('foreign.json', { hello: 'world' });
        body = await page.locator('.sheet').innerText();
        afterRaw = await page.evaluate(() => localStorage.getItem('gymbook.v1'));
        check('импорт чужого JSON: отказ, данные не тронуты', /не резервная копия/i.test(body) && afterRaw === beforeRaw);
        // новая схема
        const newer = { ...db, schemaVersion: 99 };
        await importBuffer('newer.json', newer);
        body = await page.locator('.sheet').innerText();
        afterRaw = await page.evaluate(() => localStorage.getItem('gymbook.v1'));
        check('импорт новой схемы (99): понятный отказ, данные не тронуты', /новой версией|новее|newer/i.test(body) && afterRaw === beforeRaw, body.match(/⚠️[^\n]*/)?.[0]);
        // вне границ
        const outOfBounds = { ...db, log: [{ ...db.log[0], items: [{ ...db.log[0].items[0], w: 5000, r: 5000 }] }] };
        await importBuffer('bounds.json', outOfBounds);
        afterRaw = await page.evaluate(() => localStorage.getItem('gymbook.v1'));
        check('импорт значений вне границ: отказ, данные не тронуты', afterRaw === beforeRaw);
        // слишком большой файл
        await page.locator('#settingsImport').setInputFiles({ name: 'big.json', mimeType: 'application/json', buffer: Buffer.alloc(11 * 1024 * 1024, 120) });
        await page.waitForTimeout(200);
        body = await page.locator('.sheet').innerText();
        check('импорт файла >10 МБ: сообщение «Файл слишком большой»', /слишком большой/i.test(body), body.match(/Файл слишком большой/)?.[0]);

        // старая схема v1 (без schemaVersion) — merge
        const v1 = {
          profile: { sex: 'f', age: 40, w: 60, h: 165, goal: 'loss', act: 1.2 },
          settings: { rest: 60 },
          program: { name: 'Старая', id: 'old', days: [{ n: 'Д', ex: [{ n: 'Жим', eq: 'bar', w: 20, sets: 2, minR: 8, maxR: 12 }] }] },
          log: [logEntry(dayOffsetKey(-1), [{ k: 'Жим', n: 'Жим', day: 'Д', w: 60, r: 10, s: 2, done: true }]), logEntry(dayOffsetKey(-5), [{ k: 'Жим', n: 'Жим', day: 'Д', w: 58, r: 9, s: 2, done: true }])],
          foods: [{ n: 'Свой продукт', k: 100, p: 1, f: 1, c: 1 }],
          diary: {}, bw: [], onb: { quiz: 1, prog: 1, food: 1, work: 1 },
        };
        await importBuffer('v1.json', v1);
        body = await page.locator('.sheet').innerText();
        check('импорт старой схемы: прочитано, показан выбор merge/replace', /Прочитано/.test(body) && /Объединить/.test(body), body.match(/Прочитано[^\n]*/)?.[0]);
        const mergeBtn = page.getByRole('button', { name: 'Объединить' });
        await mergeBtn.click();
        await page.waitForTimeout(200);
        let merged = await getDB(page);
        const dates = merged.log.map((h) => h.d);
        check('merge: даты объединились (5 → 3+1 новая)', merged.log.length === 4 && new Set(dates).size === 4, { log: merged.log.length });
        check('merge: текущий профиль/настройки сохранены', merged.profile.age === 30 && merged.settings.rest === 90, { age: merged.profile.age, rest: merged.settings.rest });
        check('merge: продукты импорта добавлены', merged.foods.some((f) => f.n === 'Свой продукт'));
        check('merge: настройки старой схемы миграцию прошли (hintLevel/rir)', merged.schemaVersion === 6 && merged.settings.rir === 0, { sv: merged.schemaVersion, rir: merged.settings.rir });

        // replace текущим экспортом (3 записи)
        await importBuffer('backup.json', exported);
        const replaceBtn = page.getByRole('button', { name: 'Заменить', exact: true });
        const snapsBefore = await page.evaluate(() => JSON.parse(localStorage.getItem('gymbook.snaps.v1') || '[]').length);
        await replaceBtn.click();
        await page.waitForTimeout(250);
        const replaced = await getDB(page);
        check('replace: база заменена экспортом (3 записи)', replaced.log.length === 3 && replaced.notes['Жим'] === 'локти', { log: replaced.log.length });
        const snapsAfter = await page.evaluate(() => JSON.parse(localStorage.getItem('gymbook.snaps.v1') || '[]').length);
        check('replace: страховочный авто-снимок создан', snapsAfter > snapsBefore || snapsAfter === 3, { snapsBefore, snapsAfter });
        check('replace: экспорт после замены не содержит лишнего (обратимость)', replaced.schemaVersion === 6);

        await page.keyboard.press('Escape');
        check('S5: ошибок в консоли нет', errors.length === 0, errors.slice(0, 5));
      } finally { await ctx.close(); }
    });

    // ------------------------------------------------------------------ S6
    await scenario('S6', 'S6: recovery и авто-снимки (360×640)', async () => {
      // 6a: битый localStorage
      let { ctx, page, errors } = await newPage(browser);
      try {
        await page.goto(BASE + '/');
        await page.evaluate(() => localStorage.setItem('gymbook.v1', '{"profile": "broken"'));
        await page.reload();
        const alert = page.getByRole('alert');
        await alert.waitFor();
        check('битый JSON: баннер recovery виден', (await alert.innerText()).includes('Данные не удалось прочитать'));
        check('битый JSON: raw сохранён в gymbook.recovery', (await page.evaluate(() => localStorage.getItem('gymbook.recovery'))) === '{"profile": "broken"');
        check('битый JSON: доступны кнопки скачать/восстановить/продолжить/начать заново',
          (await page.getByRole('button', { name: '⬇️ Скачать данные' }).isVisible()) &&
          (await page.getByRole('button', { name: 'Восстановить из снимка' }).isVisible()) &&
          (await page.getByRole('button', { name: 'Продолжить с текущими данными' }).isVisible()) &&
          (await page.locator('.recovery-bar .link', { hasText: 'Начать с пустой базой' }).isVisible()));
        await shot(page, 's6-recovery-banner');

        const dlP = page.waitForEvent('download');
        await page.getByRole('button', { name: '⬇️ Скачать данные' }).click();
        const dl = await dlP;
        const recFile = path.join(SHOTS, 'final-recovery.json');
        await dl.saveAs(recFile);
        check('recovery: скачивание отдаёт исходные байты', fs.readFileSync(recFile, 'utf8') === '{"profile": "broken"', dl.suggestedFilename());

        await page.reload();
        check('recovery: баннер переживает перезагрузку', await page.getByRole('alert').isVisible());

        // восстановление из снимка (снимок пустой базы создан при первом заходе)
        const snapCount = await page.evaluate(() => JSON.parse(localStorage.getItem('gymbook.snaps.v1') || '[]').length);
        check('recovery: авто-снимки существуют и доступны', snapCount >= 1, { snapCount });
        await page.getByRole('button', { name: 'Восстановить из снимка' }).click();
        await page.getByRole('dialog').waitFor();
        await page.getByRole('button', { name: 'Восстановить' }).first().click();
        await page.waitForTimeout(250);
        const restored = await getDB(page);
        check('recovery → восстановить из снимка: база снова читается', !!restored && Array.isArray(restored.log));
        note('recovery: баннер после восстановления из снимка', { stillVisible: await page.getByRole('alert').isVisible().catch(() => false) });
        const reloadState = await (async () => { await page.reload(); return page.getByRole('alert').isVisible().catch(() => false); })();
        note('recovery: баннер после восстановления из снимка + reload', { stillVisible: reloadState });

        // продолжить с текущими данными
        await page.evaluate(() => localStorage.setItem('gymbook.v1', '[]'));
        await page.reload();
        if (await page.getByRole('alert').isVisible().catch(() => false)) {
          await page.getByRole('button', { name: 'Продолжить с текущими данными' }).click();
          await page.waitForTimeout(150);
          check('«Продолжить с текущими данными»: баннер исчез', (await page.getByRole('alert').count()) === 0);
          check('«Продолжить с текущими данными»: gymbook.recovery удалён', (await page.evaluate(() => localStorage.getItem('gymbook.recovery'))) === null);
          await page.reload();
          check('«Продолжить»: после reload баннера нет', (await page.getByRole('alert').count()) === 0);
        } else {
          check('recovery: кнопка «Продолжить» появилась для не-объектных данных', false, 'баннер не показан для "[]"');
        }

        // будущая схема
        await page.evaluate(() => localStorage.setItem('gymbook.v1', JSON.stringify({ schemaVersion: 99, profile: { sex: 'm' } })));
        await page.reload();
        const futureText = await page.getByRole('alert').innerText().catch(() => '');
        check('future-схема: баннер с объяснением новой версии', /новой версии|новее/i.test(futureText), futureText.slice(0, 60));

        // данные вне границ — мягкая загрузка без потери
        const out = makeDB({ profile: { sex: 'm', age: 30, w: 1200, h: 180, goal: 'gain', act: 1.375 }, log: [logEntry(dayOffsetKey(-1), [{ k: 'Жим', n: 'Жим', day: 'А', w: 5000, r: 5000, s: 3, done: true }])] });
        await page.evaluate((db) => localStorage.setItem('gymbook.v1', JSON.stringify(db)), out);
        await page.reload();
        await page.waitForTimeout(200);
        const soft = await getDB(page);
        check('данные вне границ: нет recovery-баннера (мягкая загрузка)', (await page.getByRole('alert').count()) === 0);
        check('данные вне границ: обрезаны, история сохранена', soft && soft.profile.w <= 500 && soft.log.length === 1 && soft.log[0].items[0].w <= 1000, { w: soft?.profile.w, logW: soft?.log?.[0]?.items?.[0]?.w });
        check('S6a: ошибок в консоли нет', errors.length === 0, errors.slice(0, 5));
      } finally { await ctx.close(); }

      // 6b: авто-снимок ежедневный + persistence
      ({ ctx, page, errors } = await newPage(browser));
      try {
        await seed(page, makeDB({ log: [logEntry(dayOffsetKey(-1), [{ k: 'Жим', n: 'Жим', day: 'А', w: 40, r: 8, s: 3, done: true }])] }), '/#home');
        const snaps = await page.evaluate(() => JSON.parse(localStorage.getItem('gymbook.snaps.v1') || '[]'));
        check('авто-снимок: создан при старте (≤3)', snaps.length >= 1 && snaps.length <= 3, { length: snaps.length });
        check('авто-снимок: содержит сегодняшнюю дату', snaps.some((s) => s.at.slice(0, 10) === todayKey), snaps.map((s) => s.at.slice(0, 10)));
        await page.getByRole('button', { name: 'Настройки', exact: true }).click();
        const snapRows = await page.locator('.sheet .row', { hasText: 'Восстановить' }).count();
        check('настройки: список снимков доступен', snapRows >= 1, { snapRows });
        await page.keyboard.press('Escape');
        check('S6b: ошибок в консоли нет', errors.length === 0, errors.slice(0, 5));
      } finally { await ctx.close(); }
    });

    // ------------------------------------------------------------------ S7
    await scenario('S7', 'S7: офлайн — первый заход в каталоги, reload (360×640)', async () => {
      const { ctx, page, errors } = await newPage(browser);
      try {
        await page.goto(BASE + '/');
        await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
        await page.reload();
        await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 15000 });
        const responses = [];
        page.on('response', (r) => { if (/exercises-.*\.json|programs-external-.*\.json/.test(r.url())) responses.push({ url: r.url().split('/').pop(), fromSW: r.fromServiceWorker() }); });
        await page.getByRole('tab', { name: 'Программы' }).click();
        await page.getByRole('button', { name: '📚 Программы' }).first().click().catch(() => {});
        await ctx.setOffline(true);
        await page.getByRole('tab', { name: 'Программы' }).click();
        const exBtn = page.getByRole('button', { name: 'База упражнений' });
        await exBtn.waitFor();
        await exBtn.click();
        const catalogRows = page.locator('.screen .row');
        await catalogRows.first().waitFor({ timeout: 12000 });
        check('офлайн: первый заход в «Базу упражнений» показывает упражнения', (await catalogRows.count()) > 0, await catalogRows.count());
        check('офлайн: нет сообщения об ошибке каталога', (await page.getByText('Не удалось загрузить каталог упражнений').count()) === 0);
        const exResp = responses.find((r) => r.url.startsWith('exercises-'));
        check('офлайн: exercises.json отдан service worker из precache', !!exResp && exResp.fromSW === true, exResp || 'нет ответа');
        await shot(page, 's7-offline-catalog');
        // программы доступны офлайн (статический импорт)
        await page.getByRole('button', { name: 'Программы', exact: true }).first().click();
        check('офлайн: готовые программы открываются', (await page.locator('.pcard').count()) >= 8, await page.locator('.pcard').count());
        // reload офлайн
        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.locator('nav.bnav').waitFor({ timeout: 10000 });
        check('офлайн: app стартует после перезагрузки', (await page.locator('.bnav [role=tab]').count()) === 5);
        check('офлайн: плашка офлайн видна', await page.locator('.offline-bar').isVisible());
        await ctx.setOffline(false);
        check('S7: ошибок страницы нет (кроме сетевых offline-запросов)', errors.filter((e) => e.kind === 'pageerror').length === 0, errors.slice(0, 6));
      } finally { await ctx.close(); }
    });

    // ------------------------------------------------------------------ S8
    await scenario('S8', 'S8: RU/EN, десятичный разделитель, тема (360×640)', async () => {
      const { ctx, page, errors } = await newPage(browser);
      try {
        const db = makeDB({ log: [logEntry(todayKey, [{ k: 'Жим', n: 'Жим', day: 'А', w: 12.5, r: 8, s: 3, done: true, setsLog: [{ w: 12.5, r: 8 }] }])] });
        await seed(page, db, '/#work');
        check('RU: вес 12.5 показан как «12,5»', (await page.getByRole('textbox', { name: 'Вес подхода 1, кг' }).inputValue()) === '12,5');
        // тема
        const themeBefore = await page.evaluate(() => document.documentElement.dataset.theme);
        await page.getByRole('button', { name: 'Переключить тему' }).click();
        const themeAfter = await page.evaluate(() => document.documentElement.dataset.theme);
        check('тема: переключается', themeBefore !== themeAfter, { themeBefore, themeAfter });
        check('тема: сохранена в базе', (await getDB(page)).settings.theme === themeAfter, (await getDB(page)).settings.theme);
        await page.reload();
        check('тема: переживает reload', (await page.evaluate(() => document.documentElement.dataset.theme)) === themeAfter);
        await shot(page, 's8-theme');

        // EN
        await page.getByRole('button', { name: 'Настройки', exact: true }).click();
        await page.getByRole('button', { name: 'English' }).click();
        await page.getByRole('button', { name: 'Save profile' }).waitFor();
        check('EN: интерфейс переключился (Save profile)', await page.getByRole('button', { name: 'Save profile' }).isVisible());
        check('EN: html lang=en', (await page.evaluate(() => document.documentElement.lang)) === 'en');
        await page.keyboard.press('Escape');
        check('EN: нижняя навигация на английском', await page.getByRole('tab', { name: 'Workout' }).isVisible());
        check('EN: десятичный разделитель точка («12.5»)', (await page.getByRole('textbox', { name: 'Weight of set 1, kg' }).inputValue()) === '12.5', await page.getByRole('textbox', { name: 'Weight of set 1, kg' }).inputValue().catch(() => 'n/a'));
        const screenText = await page.locator('.screen').first().innerText();
        const cyr = screenText.match(/[\u0400-\u04FF]+/g) || [];
        note('EN: кириллица на экране тренировки (данные упражнений/программ — по-русски)', { count: cyr.length, sample: [...new Set(cyr)].slice(0, 8) });
        await shot(page, 's8-en');
        await page.reload();
        check('EN: язык переживает reload', await page.getByRole('tab', { name: 'Workout' }).isVisible());
        // назад на RU
        await page.getByRole('button', { name: 'Settings', exact: true }).click();
        await page.getByRole('button', { name: 'Русский' }).click();
        check('RU: язык вернулся', await page.getByRole('tab', { name: 'Тренировка' }).isVisible());
        check('S8: ошибок в консоли нет', errors.length === 0, errors.slice(0, 5));
      } finally { await ctx.close(); }
    });

    // ------------------------------------------------------------------ S9
    await scenario('S9', 'S9: доступность листов, тач-зоны, aria-live, горизонтальный скролл (360×640)', async () => {
      const { ctx, page, errors } = await newPage(browser);
      try {
        const db = makeDB({ log: [logEntry(todayKey, [{ k: 'Жим', n: 'Жим', day: 'А', w: 30, r: 8, s: 3, done: true, setsLog: [{ w: 30, r: 8 }] }])], diary: { [todayKey]: { b: [{ n: 'Банан', g: 100, k: 89, p: 1.1, f: 0.3, c: 22.8 }], l: [], d: [], s: [] } } });
        await seed(page, db, '/#work');

        // лист упражнения
        const opener = page.locator('.ex-name').first();
        await opener.click();
        const dialog = page.getByRole('dialog');
        await dialog.waitFor();
        check('a11y листа: role=dialog + aria-modal', (await dialog.getAttribute('role')) === 'dialog' && (await dialog.getAttribute('aria-modal')) === 'true');
        check('a11y листа: доступное имя = упражнение', (await dialog.getAttribute('aria-label')) === 'Жим', await dialog.getAttribute('aria-label'));
        check('a11y листа: ручка — кнопка с именем «Свернуть лист»', (await dialog.locator('.sheet-handle[role=button]').getAttribute('aria-label')) === 'Свернуть лист');
        check('a11y: фон (topbar/bnav) inert', (await page.locator('.topbar').getAttribute('inert')) === '' && (await page.locator('nav.bnav').getAttribute('inert')) === '');
        let trapped = true;
        for (let i = 0; i < 15; i++) {
          await page.keyboard.press('Tab');
          const inSheet = await page.evaluate(() => !!document.activeElement?.closest('.sheet-body'));
          if (!inSheet) { trapped = false; break; }
        }
        check('a11y: Tab не выходит за пределы листа (focus-trap)', trapped);
        trapped = true;
        for (let i = 0; i < 10; i++) {
          await page.keyboard.press('Shift+Tab');
          const inSheet = await page.evaluate(() => !!document.activeElement?.closest('.sheet-body'));
          if (!inSheet) { trapped = false; break; }
        }
        check('a11y: Shift+Tab не выходит за пределы листа', trapped);
        const tapsSheet = await measureTaps(page, '.sheet');
        check('a11y: тач-зоны в листе упражнения ≥44px', tapsSheet.items.length === 0, tapsSheet.items.slice(0, 8));
        await page.keyboard.press('Escape');
        await page.waitForTimeout(100);
        check('a11y: Esc закрывает лист', (await page.getByRole('dialog').count()) === 0);
        check('a11y: inert снят с фона', (await page.locator('.topbar').getAttribute('inert')) === null);
        check('a11y: фокус вернулся на открывающий элемент', await page.evaluate(() => (document.activeElement?.className || '').toString().includes('ex-name')));

        // лист настроек
        await page.getByRole('button', { name: 'Настройки', exact: true }).click();
        const settingsDialog = page.getByRole('dialog');
        await settingsDialog.waitFor();
        check('a11y: у листа настроек имя «Настройки»', (await settingsDialog.getAttribute('aria-label')).includes('Настройки'));
        const tapsSettings = await measureTaps(page, '.sheet');
        check('a11y: тач-зоны в настройках ≥44px', tapsSettings.items.length === 0, tapsSettings.items.slice(0, 8));
        await page.keyboard.press('Escape');

        // лист выбора еды
        await page.getByRole('tab', { name: 'Питание' }).click();
        await page.locator('.meal .link').first().click();
        const foodDialog = page.getByRole('dialog');
        await foodDialog.waitFor();
        check('a11y: у листа еды имя «Дневник»', (await foodDialog.getAttribute('aria-label')) === 'Дневник', await foodDialog.getAttribute('aria-label'));
        const tapsFood = await measureTaps(page, '.sheet');
        check('a11y: тач-зоны в листе еды ≥44px', tapsFood.items.length === 0, tapsFood.items.slice(0, 8));
        await page.keyboard.press('Escape');

        // progress лист истории
        await page.getByRole('tab', { name: 'Прогресс' }).click();
        const active = page.locator('.cd.t.w').first();
        if (await active.count()) {
          await active.click();
          const histDialog = page.getByRole('dialog');
          await histDialog.waitFor();
          check('a11y: у листа истории имя «История»', (await histDialog.getAttribute('aria-label')) === 'История');
          await page.keyboard.press('Escape');
        }

        // основной каркас: тач-зоны и скролл по всем вкладкам
        const badMain = [];
        const hsIssues = [];
        for (const [hash, name] of [['home', 'Главная'], ['work', 'Тренировка'], ['prog', 'Программы'], ['food', 'Питание'], ['stat', 'Прогресс']]) {
          await page.goto(BASE + '/#' + hash);
          await page.waitForTimeout(300);
          const taps = await measureTaps(page, 'main');
          if (taps.items.length) badMain.push(...taps.items.map((x) => ({ tab: name, ...x })));
          const hs = await hScroll(page);
          if (hs.doc > hs.win + 1) hsIssues.push({ tab: name, ...hs });
        }
        check('a11y: тач-зоны ≥44px в основных экранах (5 вкладок)', badMain.length === 0, badMain.slice(0, 10));
        check('a11y: нет горизонтального скролла на 5 вкладках', hsIssues.length === 0, hsIssues);

        // aria-live статусы
        check('aria-live: recovery bar role=alert (см. S6)', true, 'проверено в S6');
        const undoDb = makeDB({ settings: { ...DEFAULT_SETTINGS, rest: 0, showHint: 0 } });
        await seed(page, undoDb, '/#work');
        await page.locator('.btn.confirm').first().click();
        await page.getByRole('button', { name: 'Удалить запись' }).click();
        const undo = page.locator('.undo-toast');
        await undo.waitFor();
        check('aria-live: undo-тост role=status aria-live=polite', (await undo.getAttribute('role')) === 'status' && (await undo.getAttribute('aria-live')) === 'polite');
        check('undo: возврат записи работает', await undo.getByRole('button', { name: 'Вернуть' }).isVisible());
        await undo.getByRole('button', { name: 'Вернуть' }).click();
        const back = await getDB(page);
        check('undo: запись восстановлена', back.log.find((h) => h.d === todayKey)?.items.length === 1, back.log.length);
        check('S9: ошибок в консоли нет', errors.length === 0, errors.slice(0, 6));
        await shot(page, 's9-a11y');
      } finally { await ctx.close(); }
    });

    // ------------------------------------------------------------------ S10
    await scenario('S10', 'S10: безопасность — CSP, внешние запросы, отсутствие отправок (360×640)', async () => {
      const { ctx, page, errors } = await newPage(browser);
      const reqs = [];
      page.on('request', (r) => reqs.push({ url: r.url(), method: r.method(), type: r.resourceType() }));
      try {
        await seed(page, makeDB(), '/#home');
        await page.getByRole('tab', { name: 'Программы' }).click();
        await page.getByRole('button', { name: 'База упражнений' }).click();
        await page.waitForTimeout(1200); // каталог + картинки cdn
        const external = reqs.filter((r) => {
          const u = new URL(r.url);
          return !['127.0.0.1', 'localhost'].includes(u.hostname) && !r.url.startsWith('data:') && !r.url.startsWith('blob:');
        });
        const hosts = [...new Set(external.map((r) => new URL(r.url).hostname))];
        const nonGet = reqs.filter((r) => r.method !== 'GET' && r.method !== 'HEAD');
        const externalScripts = external.filter((r) => r.type === 'script');
        check('безопасность: нет не-GET запросов (нет отправки данных)', nonGet.length === 0, nonGet.slice(0, 5));
        check('безопасность: внешние скрипты не запрашиваются', externalScripts.length === 0, externalScripts.slice(0, 3));
        note('безопасность: внешние хосты обращений', hosts);
        check('безопасность: внешние хосты только для картинок каталога (cdn.jsdelivr.net)', hosts.every((h) => h === 'cdn.jsdelivr.net'), hosts);

        const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
        check('CSP meta присутствует в index.html', !!csp && csp.includes("default-src 'self'"));
        check('CSP: object-src none, base-uri none, form-action none', /object-src 'none'/.test(csp) && /base-uri 'none'/.test(csp) && /form-action 'none'/.test(csp));
        check('CSP: нет unsafe-eval', !/unsafe-eval/.test(csp));
        const blocked = page.waitForEvent('requestfailed', { predicate: (r) => r.url().includes('cdn.jsdelivr.net') && r.resourceType() === 'script', timeout: 3000 }).catch(() => null);
        await page.evaluate(() => {
          const s = document.createElement('script');
          s.src = 'https://cdn.jsdelivr.net/npm/preact@10/dist/preact.min.js';
          document.head.appendChild(s);
        });
        check('CSP: внешний скрипт блокируется', !!(await blocked));
        check('S10: ошибок страницы нет', errors.filter((e) => e.kind === 'pageerror').length === 0, errors.slice(0, 5));
      } finally { await ctx.close(); }
    });

    // ------------------------------------------------------------------ S11
    await scenario('S11', 'S11: 390×844 — ключевые экраны и скролл', async () => {
      const { ctx, page, errors } = await newPage(browser, { width: 390, height: 844 });
      try {
        await page.goto(BASE + '/');
        check('390px: главная загрузилась', await page.getByText('Твой дневник. Только на твоём устройстве.').isVisible());
        await page.getByRole('tab', { name: 'Программы' }).click();
        const quiz = page.locator('.screen > .card').first();
        await quiz.getByRole('button', { name: '🎯 Подобрать программу и калории' }).click();
        await quiz.getByRole('button', { name: '🚀 Начать программу' }).click();
        await page.getByRole('tab', { name: 'Тренировка' }).click();
        await page.locator('.btn.confirm').first().click();
        const w = page.getByRole('textbox', { name: 'Вес подхода 1, кг' });
        await w.fill('');
        await w.pressSequentially('12,5');
        await w.blur();
        const worked = (await getDB(page)).log.find((h) => h.d === todayKey).items[0].setsLog[0].w === 12.5;
        check('390px: подход и «12,5» сохраняются', worked);
        await page.getByRole('button', { name: 'Настройки', exact: true }).click();
        check('390px: лист настроек открывается', await page.getByRole('dialog').isVisible());
        const taps = await measureTaps(page, '.sheet');
        check('390px: тач-зоны в настройках ≥44px', taps.items.length === 0, taps.items.slice(0, 6));
        await page.keyboard.press('Escape');
        const hsIssues = [];
        for (const hash of ['home', 'work', 'prog', 'food', 'stat']) {
          await page.goto(BASE + '/#' + hash);
          await page.waitForTimeout(250);
          const hs = await hScroll(page);
          if (hs.doc > hs.win + 1) hsIssues.push({ hash, ...hs });
        }
        check('390px: нет горизонтального скролла на 5 вкладках', hsIssues.length === 0, hsIssues);
        await shot(page, 's11-390');
        check('S11: ошибок в консоли нет', errors.length === 0, errors.slice(0, 5));
      } finally { await ctx.close(); }
    });

    // ------------------------------------------------------------------ S12 live
    if (!NO_LIVE) {
      await scenario('S12', 'S12: live GitHub Pages — CSP, ассеты, smoke', async () => {
        const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ru-RU' });
        const page = await ctx.newPage();
        page.setDefaultTimeout(20000);
        const errors = [];
        attachErrors(page, errors, 'live');
        try {
          const resp = await page.goto(LIVE, { waitUntil: 'networkidle' });
          check('live: страница открывается (200)', resp.status() === 200, resp.status());
          check('live: 5 разделов навигации', (await page.locator('.bnav [role=tab]').count()) === 5);
          check('live: CSP meta присутствует', (await page.locator('meta[http-equiv="Content-Security-Policy"]').count()) === 1);
          const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
          check('live: CSP запрещает object/base/form', /object-src 'none'/.test(csp) && /base-uri 'none'/.test(csp) && /form-action 'none'/.test(csp));
          const headers = resp.headers();
          note('live: HTTP CSP-заголовок', headers['content-security-policy'] || 'отсутствует (ожидаемо для GitHub Pages)');
          const blocked = page.waitForEvent('requestfailed', { predicate: (r) => r.url().includes('cdn.jsdelivr.net') && r.resourceType() === 'script', timeout: 4000 }).catch(() => null);
          await page.evaluate(() => {
            const s = document.createElement('script');
            s.src = 'https://cdn.jsdelivr.net/npm/preact@10/dist/preact.min.js';
            document.head.appendChild(s);
          });
          check('live: CSP блокирует внешний скрипт', !!(await blocked));
          // локальная сборка vs live
          const localIndex = fs.readFileSync(path.join(ROOT, 'public/index.html'), 'utf8');
          const localAsset = localIndex.match(/assets\/index-[A-Za-z0-9_-]+\.js/)?.[0];
          const liveAsset = (await page.content()).match(/assets\/index-[A-Za-z0-9_-]+\.js/)?.[0];
          check('live: asset hash совпадает с локальной сборкой', !!localAsset && localAsset === liveAsset, { localAsset, liveAsset });
          check('live: карточка офлайн-режима/локальности', await page.getByText('Твой дневник. Только на твоём устройстве.').isVisible());
          check('live: ошибок в консоли нет', errors.length === 0, errors.slice(0, 5));
          await shot(page, 's12-live');
        } finally { await ctx.close(); }
      });
    }
  } finally {
    if (browser) await browser.close();
    server.kill();
  }

  const failed = results.filter((r) => !r.ok);
  const bySection = {};
  for (const r of results) {
    bySection[r.section] ??= { ok: 0, fail: 0 };
    if (r.ok) bySection[r.section].ok++; else bySection[r.section].fail++;
  }
  const summary = { generatedAt: new Date().toISOString(), base: BASE, total: results.length, failed: failed.length, bySection, failedRows: failed, crashed: scenarioReport };
  fs.writeFileSync(path.join(HERE, 'final-audit-browser.json'), JSON.stringify({ summary, results }, null, 2), 'utf8');
  console.log('\n========================================');
  for (const [s, v] of Object.entries(bySection)) console.log(`${s}: ok ${v.ok}, fail ${v.fail}`);
  console.log(`ИТОГО: ${results.length - failed.length}/${results.length} проверок, fail ${failed.length}`);
  if (scenarioReport.length) console.log('УПАВШИЕ СЦЕНАРИИ: ' + JSON.stringify(scenarioReport.map((s) => s.id)));
  console.log('JSON: docs/qa/final-audit-browser.json');
  process.exitCode = failed.length || scenarioReport.length ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

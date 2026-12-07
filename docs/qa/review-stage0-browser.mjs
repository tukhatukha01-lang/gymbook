#!/usr/bin/env node
/**
 * Временный браузерный скрипт независимого ревью Stage 0 (GymBook 2.1).
 * Проверяет реальное поведение собранного приложения (public/):
 *  - PWA-1: первый офлайн-заход, каталоги из precache;
 *  - DATA-1: recovery-баннер, сохранение сырых данных, авто-снимки;
 *  - DATA-4: правки после финиша (включая обход disabled и RIR);
 *  - DATA-7: принудительные снимки перед replace/reset/restore;
 *  - DATA-2: посимвольный ввод/крайние случаи/EN-локаль;
 *  - миграции старых схем и старые данные вне новых границ.
 *
 * Запуск (после npm run build): node docs/qa/review-stage0-browser.mjs
 * Свой сервер на PORT=4193, ничего в src/ не меняет.
 */
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const PORT = 4193;
const BASE = `http://127.0.0.1:${PORT}`;

const results = [];
let pass = 0;
let fail = 0;
function check(name, ok, detail) {
  if (ok) {
    pass++;
    results.push({ name, ok: true });
  } else {
    fail++;
    results.push({ name, ok: false, detail });
  }
  console.log((ok ? '  ok  ' : '  FAIL ') + name + (ok ? '' : ' — ' + detail));
}

// ---------------------------------------------------------------- utils
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForServer() {
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(BASE + '/healthz');
      if (r.ok) return;
    } catch {}
    await sleep(100);
  }
  throw new Error('server not started');
}

function makeDB(patch = {}) {
  const db = {
    schemaVersion: 6,
    profile: { sex: 'm', age: 30, w: 80, h: 180, goal: 'gain', act: 1.375 },
    settings: {
      mode: 'auto', maxR: 16, pct: 2, deload: 0, rest: 0, theme: 'light', showHint: 0, hintLevel: 'off',
      smartStep: 1, returnAfterBreak: 0, microDeload: 1, beep: 0, wakeLock: 0, rir: 0,
    },
    kcalGoal: null,
    progStart: '2026-11-01',
    activeDay: 0,
    lastBackupAt: null,
    program: { name: 'Тест', id: 'test', days: [{ n: 'А', ex: [{ n: 'Жим', eq: 'bar', w: 30, sets: 3, minR: 8, maxR: 10 }] }] },
    log: [{ d: '2026-09-01', day: 'А', finished: true, items: [{ n: 'Жим', w: 55, r: 9, s: 4, done: true }] }],
    foods: [],
    diary: {},
    bw: [],
    notes: {},
    swaps: {},
    onb: { quiz: 1, prog: 1, food: 1, work: 1 },
  };
  return Object.assign(db, patch);
}

function backupFile() {
  return JSON.stringify({
    schemaVersion: 6,
    profile: { sex: 'm', age: 30, w: 80, h: 180, goal: 'gain', act: 1.375 },
    settings: { mode: 'auto', rest: 0, theme: 'light' },
    kcalGoal: null,
    progStart: '2026-11-01',
    activeDay: 0,
    lastBackupAt: null,
    program: { name: '', id: '', days: [] },
    log: [],
    foods: [],
    diary: {},
    bw: [],
    onb: { quiz: 1, prog: 1, food: 1, work: 1 },
  });
}

const todayKey = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

async function seed(page, db, hash = '/#work') {
  await page.goto(BASE + '/');
  await page.evaluate((v) => localStorage.setItem('gymbook.v1', JSON.stringify(v)), db);
  await page.goto(BASE + hash);
  await page.reload();
  await sleep(250);
}

const getDB = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('gymbook.v1')));
const getSnaps = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('gymbook.snaps.v1') || '[]'));
const getRecovery = (page) => page.evaluate(() => localStorage.getItem('gymbook.recovery'));

async function withPage(browser, fn) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, locale: 'ru-RU' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('    [pageerror]', e.message));
  try {
    await fn(page, ctx);
  } catch (e) {
    check('СЦЕНАРИЙ упал: ' + (e.message || '').split('\n')[0].slice(0, 120), false, (e.stack || '').split('\n').slice(0, 3).join(' | '));
  } finally {
    await ctx.close();
  }
}

// ================================================================ server/browser
const server = spawn(process.execPath, ['scripts/serve.js'], {
  cwd: ROOT,
  env: { ...process.env, PORT: String(PORT) },
  stdio: 'ignore',
});
let browser;
try {
  await waitForServer();
  browser = await chromium.launch();

  // ---------------------------------------------------------------------------
  console.log('\n=== PWA-1: первый офлайн-заход (каталоги из precache) ===');
  await withPage(browser, async (page, ctx) => {
    const jsonResponses = [];
    page.on('response', (r) => {
      if (/\/assets\/.*\.json/.test(r.url())) jsonResponses.push({ url: r.url().split('/').pop(), fromSW: r.fromServiceWorker() });
    });
    await page.goto(BASE + '/');
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await sleep(1200);
    await page.reload();
    await sleep(300);
    await ctx.setOffline(true);
    await page.reload();
    await sleep(600);
    check('офлайн-перезагрузка открывает приложение (нет пустого экрана)', (await page.locator('.topbar').count()) === 1);

    await page.getByRole('tab', { name: 'Программы' }).click();
    await sleep(1200);
    const extErr = await page.getByText('Не удалось загрузить библиотеку программ.').count();
    const extCaption = await page.getByText(/программ из liftosaur/).count();
    check('внешние программы доступны при ПЕРВОМ офлайн-заходе (нет ext.error)', extErr === 0, 'ext.error показан');
    check('внешние программы реально отрисованы', extCaption === 1, 'нет подписи «программ из liftosaur»');
    const progJson = jsonResponses.find((r) => r.url.startsWith('programs-external'));
    check('programs-external.json отдан service worker (precache)', !!progJson && progJson.fromSW === true, JSON.stringify(progJson));

    await page.getByRole('button', { name: 'База упражнений', exact: true }).click();
    await sleep(1200);
    const catErr = await page.getByText('Не удалось загрузить каталог упражнений. Проверь сеть.').count();
    const catCaption = await page.getByText(/упражнений · внешний каталог/).count();
    check('каталог упражнений доступен при ПЕРВОМ офлайн-заходе (нет catalog.error)', catErr === 0, 'catalog.error показан');
    check('каталог упражнений отрисован', catCaption === 1, 'нет подписи каталога');
    const exJson = jsonResponses.find((r) => r.url.startsWith('exercises-'));
    check('exercises.json отдан service worker (precache)', !!exJson && exJson.fromSW === true, JSON.stringify(exJson));
    await ctx.setOffline(false);
  });

  // ---------------------------------------------------------------------------
  console.log('\n=== DATA-1: recovery вместо тихого сброса ===');
  await withPage(browser, async (page) => {
    await seed(page, makeDB());
    const snapsBefore = await getSnaps(page);
    check('авто-снимок на старте создан', snapsBefore.length === 1, 'снимков: ' + snapsBefore.length);

    await page.evaluate(() => localStorage.setItem('gymbook.v1', '{"profile": "broken"'));
    await page.reload();
    await sleep(300);
    const banner = page.getByRole('alert');
    check('баннер «Данные не удалось прочитать» показан', (await banner.count()) === 1 && (await banner.innerText()).includes('Данные не удалось прочитать'));
    const raw = await getRecovery(page);
    check('сырые данные скопированы в gymbook.recovery без изменений', raw === '{"profile": "broken"', String(raw).slice(0, 40));
    const snapsAfter = await getSnaps(page);
    check('recovery НЕ добавляет снимок пустой дефолтной базы', JSON.stringify(snapsAfter) === JSON.stringify(snapsBefore), 'снимки изменились');
    const forbidden = await page.evaluate(() => {
      try {
        return JSON.parse(localStorage.getItem('gymbook.v1'));
      } catch {
        return 'unparsable';
      }
    });
    check('оригинальный ключ gymbook.v1 не перезаписан при старте', forbidden === 'unparsable');

    const dl = page.waitForEvent('download');
    await page.getByRole('button', { name: /Скачать данные/ }).click();
    check('кнопка «Скачать данные» отдаёт файл recovery', /^gymbook-recovery-\d{4}-\d{2}-\d{2}\.json$/.test((await dl).suggestedFilename()));

    // РИСК: любая запись в приложении перезаписывает основной ключ, и после reload баннер исчезает,
    // хотя данные лежат только в gymbook.recovery (без UI-доступа).
    await page.getByRole('button', { name: 'Переключить тему' }).click();
    await sleep(200);
    await page.reload();
    await sleep(300);
    const bannerAfter = await page.getByRole('alert').count();
    const stored = await getDB(page);
    const recCopy = await getRecovery(page);
    check('РИСК: после любой записи баннер recovery исчезает (данные не видны)', bannerAfter === 0 && recCopy === '{"profile": "broken"', `banner=${bannerAfter}`);
    check('РИСК: основной ключ перезаписан дефолтной базой', stored.schemaVersion === 6 && Array.isArray(stored.log) && stored.log.length === 0);
  });

  // recovery → restore from snapshot (в т.ч. вытеснение реальных снимков)
  await withPage(browser, async (page) => {
    const snapDb = (n) => {
      const db = makeDB();
      db.log = [{ d: `2026-10-0${n}`, day: 'А', finished: true, items: [{ n: 'Жим', w: 50 + n, r: 8, s: 3, done: true }] }];
      return db;
    };
    await seed(page, makeDB());
    await page.evaluate(
      (list) => localStorage.setItem('gymbook.snaps.v1', JSON.stringify(list)),
      [1, 2, 3].map((n) => ({ at: `2026-10-0${n}T10:00:00.000Z`, db: snapDb(n) })),
    );
    await page.evaluate(() => localStorage.setItem('gymbook.v1', '{"profile":"broken"'));
    await page.reload();
    await sleep(300);
    await page.getByRole('button', { name: 'Настройки', exact: true }).click();
    page.once('dialog', (d) => d.accept());
    await page.locator('.sheet .row').getByRole('button', { name: 'Восстановить' }).first().click();
    await sleep(400);
    const snaps = await getSnaps(page);
    const stored = await getDB(page);
    check('восстановление из снимка в режиме recovery записывает данные снимка', stored.log.length === 1 && stored.log[0].items[0].w === 53, 'log=' + stored.log.length);
    const junk = snaps[snaps.length - 1];
    check('РИСК: перед restore в режиме recovery в снимки пишется ПУСТАЯ дефолт-база', junk && junk.db.log.length === 0, 'новейший снимок log=' + (junk && junk.db.log.length));
    check('РИСК: этим вытесняется самый старый реальный снимок (3-дневное окно)', snaps.length === 3 && !snaps.some((s) => s.at === '2026-10-01T10:00:00.000Z'), snaps.map((s) => s.at).join(','));
  });

  // нормальное восстановление из снимка (без recovery)
  await withPage(browser, async (page) => {
    await seed(page, makeDB());
    await page.locator('.btn.confirm').first().click();
    await sleep(300);
    const snaps = await getSnaps(page);
    const snapDb = snaps[snaps.length - 1].db;
    await page.getByRole('button', { name: 'Настройки', exact: true }).click();
    page.on('dialog', (d) => d.accept()); // reset: два confirm
    await page.getByRole('button', { name: 'Удалить все данные' }).click();
    await sleep(300);
    await page.getByRole('button', { name: 'Восстановить' }).first().click();
    await sleep(400);
    const restored = await getDB(page);
    check('restore из снимка возвращает данные снимка', restored.log.length === snapDb.log.length && restored.log.length > 0, 'log=' + restored.log.length);
  });

  // ---------------------------------------------------------------------------
  console.log('\n=== DATA-4: после финиша нельзя добавлять/менять подходы ===');
  await withPage(browser, async (page) => {
    await seed(page, makeDB());
    await page.locator('.btn.confirm').first().click();
    await page.getByRole('button', { name: '✅ Завершить тренировку' }).click();
    await sleep(300);
    const addBtn = page.locator('.btn.confirm').first();
    const weight = page.getByRole('textbox', { name: 'Вес подхода 1, кг' });
    const reps = page.getByRole('textbox', { name: 'Повторы подхода 1' });
    const del = page.getByRole('button', { name: 'Удалить подход 1' });
    check('кнопка «＋ Подход» disabled после финиша', await addBtn.isDisabled());
    check('поле веса disabled после финиша', await weight.isDisabled());
    check('поле повторов disabled после финиша', await reps.isDisabled());
    check('кнопка удаления подхода disabled после финиша', await del.isDisabled());

    // обход disabled через DOM → защита внутри addSetTo/editSet/deleteSet
    const before = await page.evaluate(() => {
      const db = JSON.parse(localStorage.getItem('gymbook.v1'));
      const e = db.log.find((h) => h.d !== '2026-09-01');
      return e.items[0].setsLog.length;
    });
    await page.evaluate(() => {
      const b = document.querySelector('.btn.confirm');
      b.disabled = false;
      b.click();
      const d = document.querySelector('.set-row .x');
      if (d) {
        d.disabled = false;
        d.click();
      }
    });
    await sleep(300);
    const afterBypass = await page.evaluate(() => {
      const db = JSON.parse(localStorage.getItem('gymbook.v1'));
      const e = db.log.find((h) => h.d !== '2026-09-01');
      return { n: e.items[0].setsLog.length, finished: e.finished };
    });
    check('обход disabled не добавляет/не удаляет подход (guard в обработчиках)', afterBypass.n === before && afterBypass.finished === true, JSON.stringify(afterBypass));
  });

  // RIR после финиша
  await withPage(browser, async (page) => {
    const db = makeDB();
    db.settings.rir = 1;
    await seed(page, db);
    await page.locator('.btn.confirm').first().click();
    await page.getByRole('button', { name: '✅ Завершить тренировку' }).click();
    await sleep(300);
    const chips = page.locator('.rir-chip');
    const chipCount = await chips.count();
    let rirAfter = 'n/a';
    if (chipCount > 0) {
      await chips.nth(2).click();
      await sleep(300);
      rirAfter = await page.evaluate(() => {
        const db = JSON.parse(localStorage.getItem('gymbook.v1'));
        const e = db.log.find((h) => h.d !== '2026-09-01');
        return { rir: e.items[0].rir, finished: e.finished };
      });
    }
    check('РИСК: чипы RIR после финиша активны и меняют завершённую тренировку', chipCount > 0 && rirAfter && rirAfter.rir === 2 && rirAfter.finished === true, JSON.stringify(rirAfter));
  });

  // ---------------------------------------------------------------------------
  console.log('\n=== DATA-7: принудительные снимки перед replace/reset/restore ===');
  await withPage(browser, async (page) => {
    await seed(page, makeDB());
    await page.locator('.btn.confirm').first().click();
    await sleep(250);
    const snaps0 = await getSnaps(page);
    const preReplace = await getDB(page);
    const today = todayKey();
    const savedSet = preReplace.log.find((h) => h.d === today).items[0].setsLog;
    check('до replace в снимке нет сегодняшних правок (снимок сделан на старте)', snaps0.length === 1 && !snaps0[0].db.log.some((h) => h.d === today), 'снимков: ' + snaps0.length);

    await page.getByRole('button', { name: 'Настройки', exact: true }).click();
    await page.locator('#settingsImport').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(backupFile()) });
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Заменить', exact: true }).click();
    await sleep(400);
    const snaps1 = await getSnaps(page);
    const last = snaps1[snaps1.length - 1];
    const lastToday = last && last.db.log.find((h) => h.d === today);
    check('replace: снимок создан принудительно (внутри дня)', snaps1.length === 2, 'снимков: ' + snaps1.length);
    check('replace: снимок содержит ПРАВКИ, сделанные до replace', !!(lastToday && JSON.stringify(lastToday.items[0].setsLog) === JSON.stringify(savedSet)), 'setsLog=' + JSON.stringify(lastToday && lastToday.items[0].setsLog));
    const replaced = await getDB(page);
    check('replace: данные заменены импортом', replaced.log.length === 0);
  });

  // reset → снимок
  await withPage(browser, async (page) => {
    await seed(page, makeDB());
    await page.locator('.btn.confirm').first().click();
    await sleep(250);
    await page.getByRole('button', { name: 'Настройки', exact: true }).click();
    const snapsBefore = await getSnaps(page);
    page.on('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Удалить все данные' }).click();
    await sleep(400);
    const snapsAfter = await getSnaps(page);
    const last = snapsAfter[snapsAfter.length - 1];
    const resetData = await getDB(page);
    check('reset: принудительный снимок создан', snapsAfter.length === snapsBefore.length + 1, `${snapsBefore.length} → ${snapsAfter.length}`);
    check('reset: снимок содержит данные до сброса', last && last.db.log.length > 0, 'log=' + (last && last.db.log.length));
    check('reset: данные сброшены', resetData.log.length === 0);

    // restore после reset
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Восстановить' }).first().click();
    await sleep(400);
    const restored = await getDB(page);
    check('restore после reset возвращает данные', restored.log.length > 0, 'log=' + restored.log.length);
  });

  // ---------------------------------------------------------------------------
  console.log('\n=== DATA-2: десятичный ввод в UI (крайние случаи) ===');
  await withPage(browser, async (page) => {
    await seed(page, makeDB());
    await page.locator('.btn.confirm').first().click();
    await sleep(200);
    const weight = page.getByRole('textbox', { name: 'Вес подхода 1, кг' });
    const reps = page.getByRole('textbox', { name: 'Повторы подхода 1' });
    const savedSet = () =>
      page.evaluate(() => {
        const db = JSON.parse(localStorage.getItem('gymbook.v1'));
        const e = db.log.find((h) => h.d !== '2026-09-01');
        return e.items[0].setsLog[0];
      });

    await weight.fill('');
    await weight.pressSequentially('12,5');
    check('посимвольно «12,5» → в поле «12,5»', (await weight.inputValue()) === '12,5', await weight.inputValue());
    await weight.press('Enter');
    check('посимвольно «12,5» → setsLog.w=12.5', (await savedSet()).w === 12.5, JSON.stringify(await savedSet()));

    await weight.fill('');
    await weight.pressSequentially(',5');
    await weight.press('Enter');
    check('ввод «,5» → 0.5 (ведущая запятая не ломает)', (await savedSet()).w === 0.5, JSON.stringify(await savedSet()));

    await weight.fill('');
    await weight.pressSequentially('12,,5');
    check('ввод «12,,5» → в поле «12,5»', (await weight.inputValue()) === '12,5', await weight.inputValue());
    await weight.press('Enter');
    check('ввод «12,,5» → 12.5', (await savedSet()).w === 12.5, JSON.stringify(await savedSet()));

    await weight.fill('12,5'); // одно событие = вставка из буфера
    await weight.press('Enter');
    check('вставка «12,5» → 12.5', (await savedSet()).w === 12.5, JSON.stringify(await savedSet()));

    await weight.fill('');
    await weight.pressSequentially('10009');
    await weight.press('Enter');
    check('граница веса: 10009 → 1000', (await savedSet()).w === 1000 && (await weight.inputValue()) === '1000', JSON.stringify(await savedSet()));

    await weight.fill('');
    await weight.press('Enter'); // пусто + Enter
    const empty = await savedSet();
    check('пустое поле + Enter → 0 (не NaN)', empty.w === 0 && Number.isFinite(empty.w), JSON.stringify(empty));

    await reps.fill('');
    await reps.pressSequentially('99999');
    await reps.press('Enter');
    check('граница повторов: 99999 → 999', (await savedSet()).r === 999, JSON.stringify(await savedSet()));

    // blur вместо Enter
    await weight.fill('');
    await weight.pressSequentially('42,5');
    await weight.blur();
    await sleep(250);
    check('commit по blur: «42,5» → 42.5', (await savedSet()).w === 42.5, JSON.stringify(await savedSet()));
  });

  // EN-локаль
  await withPage(browser, async (page) => {
    await seed(page, makeDB());
    await page.getByRole('button', { name: 'Настройки', exact: true }).click();
    await page.getByRole('button', { name: 'English' }).click();
    await page.keyboard.press('Escape');
    await page.reload();
    await sleep(250);
    await page.getByRole('tab', { name: 'Workout' }).click();
    await page.locator('.btn.confirm').first().click();
    await sleep(200);
    const weight = page.getByRole('textbox', { name: 'Set 1 weight, kg' });
    await weight.fill('');
    await weight.pressSequentially('12.5');
    const shown = await weight.inputValue();
    await weight.press('Enter');
    const saved = await page.evaluate(() => {
      const db = JSON.parse(localStorage.getItem('gymbook.v1'));
      const e = db.log.find((h) => h.d !== '2026-09-01');
      return e.items[0].setsLog[0];
    });
    check('EN-локаль: значение сохраняется как 12.5', saved.w === 12.5, JSON.stringify(saved));
    check('EN-локаль: в поле должно быть «12.5» (фактически «12,5»)', shown === '12.5', 'показано: ' + shown);
  });

  // граммовка
  await withPage(browser, async (page) => {
    await seed(page, makeDB(), '/#food');
    await page.getByRole('button', { name: '+ Добавить' }).first().click();
    await page.getByPlaceholder('Поиск продукта…').fill('Банан');
    await page.locator('.pick').first().click();
    const grams = page.getByRole('textbox', { name: 'грамм' });
    await grams.fill('');
    await grams.pressSequentially('150,5');
    await page.getByRole('button', { name: 'Добавить', exact: true }).click();
    await sleep(300);
    const diary = await page.evaluate(() => {
      const db = JSON.parse(localStorage.getItem('gymbook.v1'));
      const day = Object.values(db.diary)[0];
      return day.b[0];
    });
    check('граммовка 150,5 → diary g=150.5', diary.g === 150.5, JSON.stringify(diary));
    check('граммовка 150,5 → ккал ≈ 144 (а не 1445)', Math.abs(diary.k - 144.5) < 2, 'k=' + diary.k);
  });

  // граница граммовки
  await withPage(browser, async (page) => {
    await seed(page, makeDB(), '/#food');
    await page.getByRole('button', { name: '+ Добавить' }).first().click();
    await page.getByPlaceholder('Поиск продукта…').fill('Банан');
    await page.locator('.pick').first().click();
    const grams = page.getByRole('textbox', { name: 'грамм' });
    await grams.fill('99999');
    await page.getByRole('button', { name: 'Добавить', exact: true }).click();
    await sleep(300);
    const g = await page.evaluate(() => {
      const db = JSON.parse(localStorage.getItem('gymbook.v1'));
      const day = Object.values(db.diary)[0];
      return day.b[0].g;
    });
    check('граница граммовки: 99999 → 5000 (не отклонено)', g === 5000, 'g=' + g);
  });

  // ---------------------------------------------------------------------------
  console.log('\n=== миграции после смены loadDB и старые данные вне границ ===');
  await withPage(browser, async (page) => {
    const v1 = makeDB();
    v1.schemaVersion = 1;
    v1.settings = { rest: 90, mode: 'auto', pct: 2, theme: 'light', showHint: 1 };
    await seed(page, v1);
    const banner = await page.getByRole('alert').count();
    const db = await getDB(page);
    check('старая схема v1 загружается без recovery-баннера', banner === 0 && db.schemaVersion === 6 && db.settings.rest === 90, `banner=${banner}, v=${db.schemaVersion}`);
  });

  await withPage(browser, async (page) => {
    const legacy = makeDB();
    legacy.log[0].items[0].w = 1200; // раньше допускалось, теперь вне границ
    await seed(page, legacy);
    const banner = await page.getByRole('alert').count();
    const rec = await getRecovery(page);
    const stored = await page.evaluate(() => localStorage.getItem('gymbook.v1'));
    check('РИСК: старые данные вне новых границ → recovery-баннер и пустое приложение', banner === 1 && !!rec && JSON.parse(stored).log.length === 0, `banner=${banner}, recovery=${rec ? 'есть' : 'нет'}`);
  });

  // ---------------------------------------------------------------------------
  console.log('\n' + '='.repeat(78));
  console.log(`ИТОГО: ${pass}/${pass + fail} проверок пройдено, провалов: ${fail}`);
  fs.writeFileSync(
    path.join(HERE, 'review-stage0-browser-results.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), pass, fail, results }, null, 2),
  );
} finally {
  if (browser) await browser.close().catch(() => {});
  server.kill();
}
process.exit(fail ? 1 : 0);

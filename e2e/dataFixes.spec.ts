import { expect, test } from '@playwright/test';
import { defaultDB } from '../src/data/db';
import { SCHEMA_VERSION } from '../src/domain/backup';

function makeDB() {
  const db = defaultDB();
  db.program.days = [{ n: 'A', ex: [{ n: 'Жим', eq: 'bar', w: 40, sets: 3, minR: 8, maxR: 12 }] }];
  db.log = [{ d: '2026-12-01', day: 'A', finished: true, items: [{ n: 'Жим', w: 40, r: 10, s: 3, done: true }] }];
  db.onb = { quiz: 1, prog: 1, food: 1, work: 1 };
  return db;
}

/** Бэкап схемы v2 «как из старой сборки»: без foods/diary/bw/notes/swaps. */
const legacyV2 = {
  schemaVersion: 2,
  profile: { sex: 'm', age: 30, w: 80, h: 180, goal: 'gain', act: 1.375 },
  settings: { mode: 'auto', maxR: 16, pct: 2, deload: 0, rest: 90, theme: 'auto', showHint: 1 },
  program: { name: 'FB3', id: 'fb3', days: [{ n: 'A', ex: [{ n: 'Жим', eq: 'bar', w: 40, sets: 3, minR: 8, maxR: 12 }] }] },
  log: [
    { d: '2026-01-10', day: 'A', finished: true, items: [{ n: 'Жим', w: 40, r: 10, s: 3, done: true }] },
    { d: '2026-01-12', day: 'A', finished: true, items: [{ n: 'Жим', w: 42, r: 9, s: 3, done: true }] },
  ],
};

async function seed(page: import('@playwright/test').Page, db: unknown, hash = '#work') {
  await page.goto('/');
  await page.evaluate((value) => localStorage.setItem('gymbook.v1', JSON.stringify(value)), db);
  await page.goto('/' + hash);
  await page.reload();
}

test('DATA-7: вторая вкладка подхватывает записанный подход', async ({ context }) => {
  const first = await context.newPage();
  await seed(first, makeDB());

  const second = await context.newPage();
  await second.goto('/#work');
  await expect(second.locator('.btn.confirm').first()).toBeVisible();
  await expect(second.locator('.set-row')).toHaveCount(0);

  // Записываем подход в первой вкладке.
  await first.locator('.btn.confirm').first().click();
  await expect
    .poll(() => first.evaluate(() => JSON.parse(localStorage.getItem('gymbook.v1')!).log.at(-1).items[0].setsLog.length))
    .toBeGreaterThan(0);

  // Вторая вкладка получает событие storage и перерисовывается без перезагрузки.
  await expect(second.locator('.set-row')).toHaveCount(1);
  await expect
    .poll(() => second.evaluate(() => JSON.parse(localStorage.getItem('gymbook.v1')!).log.at(-1).items[0].setsLog.length))
    .toBeGreaterThan(0);
});

test('IMP-1: старый бэкап v2 (без foods/diary/bw) принимается к импорту', async ({ page }) => {
  await seed(page, makeDB(), '#home');
  await page.getByRole('button', { name: 'Настройки', exact: true }).click();

  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: /Импортировать/ }).click(),
  ]);
  await chooser.setFiles({
    name: 'legacy-v2.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(legacyV2)),
  });

  // Превью импорта со статистикой — файл признан GymBook, а не отвергнут.
  await expect(page.getByText(/Прочитано:/)).toBeVisible();
  await page.getByRole('button', { name: 'Объединить' }).click();
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('gymbook.v1')!).log.length))
    .toBe(3);
  // Нормализация заполнила отсутствующие в v2 коллекции.
  const db = await page.evaluate(() => JSON.parse(localStorage.getItem('gymbook.v1')!));
  expect(db.schemaVersion).toBe(SCHEMA_VERSION);
  expect(db.foods).toEqual([]);
  expect(db.diary).toEqual({});
});

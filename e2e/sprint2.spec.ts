import { expect, test } from '@playwright/test';
import { defaultDB } from '../src/data/db';

function makeDB() {
  const db = defaultDB();
  db.program.days = [{ n: 'A', ex: [{ n: 'Жим', eq: 'bar', w: 40, sets: 3, minR: 8, maxR: 12 }] }];
  db.settings.rest = 2; // короткий отдых, чтобы дождаться сигнала в тесте
  db.settings.beep = 0; // без звука в headless
  db.onb = { quiz: 1, prog: 1, food: 1, work: 1 };
  return db;
}

test('TIMER-1: таймер отдыха переживает смену вкладки и даёт сигнал', async ({ page }) => {
  await page.goto('/');
  await page.evaluate((value) => localStorage.setItem('gymbook.v1', JSON.stringify(value)), makeDB());
  await page.goto('/#work');
  await page.reload();

  await page.locator('.btn.confirm').first().click();
  await expect(page.locator('.rtimer')).toBeVisible();

  // Уходим на «Питание» — раньше экран размонтировался и таймер/сигнал терялись.
  await page.getByRole('tab', { name: 'Питание' }).click();
  await expect(page.locator('.rtimer')).toBeVisible();

  // Отдых заканчивается уже на другой вкладке — сигнал должен появиться.
  await expect(page.locator('.restdone')).toBeVisible({ timeout: 8000 });
});

test('PROG-1: правка программы сохраняет неделю и активный день', async ({ page }) => {
  const db = makeDB();
  db.activeDay = 0;
  db.progStart = '2026-10-01'; // программа идёт ~10 недель
  await page.goto('/');
  await page.evaluate((value) => localStorage.setItem('gymbook.v1', JSON.stringify(value)), db);
  await page.goto('/#prog');
  await page.reload();

  const before = await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('gymbook.v1')!);
    return { progStart: raw.progStart, activeDay: raw.activeDay, id: raw.program.id };
  });

  await page.getByRole('button', { name: /Изменить текущую/ }).click();
  await page.getByRole('button', { name: /Сохранить/ }).click();
  await expect
    .poll(() => page.evaluate(() => (JSON.parse(localStorage.getItem('gymbook.v1')!).progStart)))
    .toBe(before.progStart);

  const after = await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('gymbook.v1')!);
    return { progStart: raw.progStart, activeDay: raw.activeDay, id: raw.program.id };
  });
  expect(after.activeDay).toBe(before.activeDay);
  expect(after.id).toBe(before.id);
});

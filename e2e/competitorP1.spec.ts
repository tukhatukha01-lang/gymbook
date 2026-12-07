import { expect, test } from '@playwright/test';
import { defaultDB } from '../src/data/db';

async function seed(page: import('@playwright/test').Page, db: unknown) {
  await page.goto('/');
  await page.evaluate((value) => localStorage.setItem('gymbook.v1', JSON.stringify(value)), db);
  await page.reload();
}

function isoDaysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

test('график упражнения и таблица RM в листе упражнения', async ({ page }) => {
  const db = defaultDB();
  db.program.days = [{ n: 'А', ex: [{ n: 'Жим', eq: 'bar', w: 30, sets: 3, minR: 8, maxR: 10 }] }];
  db.log = [7, 14, 21].map((days) => ({
    d: isoDaysAgo(days),
    day: 'А',
    finished: true,
    items: [{ n: 'Жим', w: 60 + (21 - days) / 7, r: 8, s: 3, done: true }],
  }));
  db.onb = { quiz: 1, prog: 1, food: 1, work: 1 };
  await seed(page, db);
  await page.goto('/#work');
  await page.reload();
  await page.locator('.ex-name').first().click();

  await expect(page.locator('.spark')).toBeVisible();
  await expect(page.getByText('Расчётный вес на повторы')).toBeVisible();
});

test('календарь: тап по дню открывает детали тренировки', async ({ page }) => {
  const db = defaultDB();
  db.program.days = [{ n: 'А', ex: [{ n: 'Жим', eq: 'bar', w: 30, sets: 3, minR: 8, maxR: 10 }] }];
  const today = isoDaysAgo(0);
  db.log = [
    {
      d: today,
      day: 'А',
      finished: true,
      items: [{ n: 'Жим', w: 60, r: 8, s: 3, done: true }],
    },
  ];
  db.onb = { quiz: 1, prog: 1, food: 1, work: 1 };
  await seed(page, db);
  await page.goto('/#stat');
  await page.reload();

  const day = page.locator('.cal .cd.w').first();
  await expect(day).toBeVisible();
  await day.click();
  await expect(page.locator('.sheet .headline')).toBeVisible();
  await expect(page.getByText(/Объём:/)).toBeVisible();
  await expect(page.locator('.sheet .row').first()).toContainText('Жим');
});

test('CSV-экспорт истории скачивается', async ({ page }) => {
  const db = defaultDB();
  db.log = [{ d: isoDaysAgo(1), day: 'А', finished: true, items: [{ n: 'Жим', w: 60, r: 8, s: 3, done: true }] }];
  db.onb = { quiz: 1, prog: 1, food: 1, work: 1 };
  await seed(page, db);

  await page.getByRole('button', { name: 'Настройки', exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '📊 CSV истории' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^gymbook-history-\d{4}-\d{2}-\d{2}\.csv$/);
});

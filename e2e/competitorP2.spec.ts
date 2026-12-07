import { expect, test } from '@playwright/test';
import { defaultDB } from '../src/data/db';

function makeDB() {
  const db = defaultDB();
  db.program.days = [{ n: 'А', ex: [{ n: 'Жим', eq: 'bar', w: 30, sets: 3, minR: 8, maxR: 10 }] }];
  db.log = [{ d: '2026-09-01', day: 'А', finished: true, items: [{ n: 'Жим', w: 55, r: 9, s: 4, done: true }] }];
  db.settings.rest = 120;
  db.onb = { quiz: 1, prog: 1, food: 1, work: 1 };
  return db;
}

async function seed(page: import('@playwright/test').Page, db: unknown) {
  await page.goto('/');
  await page.evaluate((value) => localStorage.setItem('gymbook.v1', JSON.stringify(value)), db);
  await page.goto('/#work');
  await page.reload();
}

test('заметка к упражнению сохраняется и показывается в строке', async ({ page }) => {
  await seed(page, makeDB());
  await page.locator('.ex-name').first().click();
  const note = page.getByRole('textbox', { name: 'Заметка к упражнению' });
  await note.fill('локти под 45°');
  await page.getByRole('button', { name: 'Закрыть' }).click();
  await expect(page.locator('.ex-note')).toContainText('локти под 45°');

  // переживает перезагрузку
  await page.reload();
  await expect(page.locator('.ex-note')).toContainText('локти под 45°');
});

test('таймер отдыха: +15/+60 добавляют время', async ({ page }) => {
  await seed(page, makeDB());
  await page.locator('.btn.confirm').first().click();
  await expect(page.locator('.rtimer')).toBeVisible();
  const num = page.locator('.rtimer .num');
  await expect(num).toHaveText(/^2:0\d$/);

  await page.getByRole('button', { name: '+15 с' }).click();
  await expect(num).toHaveText(/^2:1\d$/);

  await page.getByRole('button', { name: '+60 с' }).click();
  await expect(num).toHaveText(/^3:1\d$/);

  await page.getByRole('button', { name: 'Остановить таймер' }).click();
  await expect(page.locator('.rtimer')).toHaveCount(0);
});

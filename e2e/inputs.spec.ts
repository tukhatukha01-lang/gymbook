import { expect, test } from '@playwright/test';
import { defaultDB } from '../src/data/db';

async function seed(page: import('@playwright/test').Page, db: unknown) {
  await page.goto('/');
  await page.evaluate((value) => localStorage.setItem('gymbook.v1', JSON.stringify(value)), db);
  await page.goto('/#work');
  await page.reload();
}

function makeDB() {
  const db = defaultDB();
  db.program.days = [{ n: 'А', ex: [{ n: 'Жим', eq: 'bar', w: 30, sets: 3, minR: 8, maxR: 10 }] }];
  db.settings.returnAfterBreak = 0;
  db.settings.rest = 0;
  db.onb = { quiz: 1, prog: 1, food: 1, work: 1 };
  return db;
}

test('DATA-2: посимвольный ввод веса подхода «12,5» не превращается в 125', async ({ page }) => {
  await seed(page, makeDB());
  await page.locator('.btn.confirm').first().click();
  const weight = page.getByRole('textbox', { name: 'Вес подхода 1, кг' });
  await weight.fill('');
  await weight.pressSequentially('12,5');
  await expect(weight).toHaveValue('12,5');
  await weight.blur();
  const saved = await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('gymbook.v1')!);
    return data.log.find((h: { d: string }) => h.d !== '2026-09-01') ?? data.log[0];
  });
  expect(saved.items[0].setsLog[0].w).toBe(12.5);
});

test('DATA-2b: вес тела «80,5» сохраняется как 80.5, а не 805/250', async ({ page }) => {
  await seed(page, makeDB());
  await page.getByRole('button', { name: 'Настройки', exact: true }).click();
  const w = page.getByRole('textbox', { name: 'Вес, кг' });
  await w.fill('80,5');
  await expect(w).toHaveValue('80,5');
  await page.getByRole('button', { name: 'Сохранить профиль' }).click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('gymbook.v1')!).profile.w);
  expect(saved).toBe(80.5);
});

test('DATA-2c: граммовка «150,5» пишется как 150.5 г', async ({ page }) => {
  await seed(page, makeDB());
  await page.goto('/#food');
  await page.reload();
  // Дизайн: у пустого дня одна CTA — она открывает подбор продукта на завтрак.
  await page.getByRole('button', { name: 'Добавить приём' }).click();
  await page.getByPlaceholder('Поиск продукта…').fill('Банан');
  await page.locator('.pick').first().click();
  const grams = page.getByRole('textbox', { name: 'грамм' });
  await grams.fill('');
  await grams.pressSequentially('150,5');
  await page.getByRole('button', { name: 'Добавить', exact: true }).click();
  const g = await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('gymbook.v1')!);
    const day = Object.values(data.diary)[0] as Record<string, { g: number }[]>;
    return day.b[0].g;
  });
  expect(g).toBe(150.5);
});

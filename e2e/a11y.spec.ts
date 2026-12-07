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
  db.settings.rest = 0;
  db.onb = { quiz: 1, prog: 1, food: 1, work: 1 };
  return db;
}

test('B-05: у листа есть доступное имя, фон inert, фокус не уходит', async ({ page }) => {
  await seed(page, makeDB());
  await page.locator('.ex-name').first().click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toHaveAttribute('aria-label', 'Жим');
  // B-15: ручка листа — кнопка с именем
  const handle = dialog.getByRole('button', { name: 'Свернуть лист' }).first();
  await expect(handle).toBeVisible();
  // фон (верхняя панель и навигация) недоступен; main не инертим — лист внутри main
  await expect(page.locator('.topbar')).toHaveAttribute('inert', '');
  await expect(page.locator('nav.bnav')).toHaveAttribute('inert', '');

  // Tab не выходит за пределы листа
  for (let i = 0; i < 15; i++) await page.keyboard.press('Tab');
  const inside = await page.evaluate(() => !!document.activeElement?.closest('.sheet-body'));
  expect(inside).toBe(true);

  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.topbar')).not.toHaveAttribute('inert', '');
});

test('B-05: настройки — диалог с именем', async ({ page }) => {
  await seed(page, makeDB());
  await page.getByRole('button', { name: 'Настройки', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveAttribute('aria-label', /Настройки/);
});

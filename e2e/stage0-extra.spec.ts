import { expect, test } from '@playwright/test';
import { defaultDB } from '../src/data/db';

async function seed(page: import('@playwright/test').Page, db: unknown, hash = '/#work') {
  await page.goto('/');
  await page.evaluate((value) => localStorage.setItem('gymbook.v1', JSON.stringify(value)), db);
  await page.goto(hash);
  await page.reload();
}

function makeDB() {
  const db = defaultDB();
  db.program.days = [{ n: 'А', ex: [{ n: 'Жим', eq: 'bar', w: 30, sets: 3, minR: 8, maxR: 10 }] }];
  db.settings.rest = 0;
  db.settings.returnAfterBreak = 0;
  db.onb = { quiz: 1, prog: 1, food: 1, work: 1 };
  return db;
}

test('DATA-4: после финиша нельзя добавлять подходы и менять RIR', async ({ page }) => {
  const db = makeDB();
  db.settings.rir = 1;
  await seed(page, db);

  await page.locator('.btn.confirm').first().click();
  await page.getByRole('button', { name: '✅ Завершить тренировку' }).click();
  const add = page.locator('.btn.confirm').first();
  await expect(add).toBeDisabled();
  await expect(page.locator('.rir-chip').first()).toBeDisabled();
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('gymbook.v1')!).log[0].items[0].setsLog.length);
  expect(before).toBe(1);
});

test('PWA-1: каталоги доступны при первом офлайн-заходе', async ({ page, context }) => {
  await seed(page, makeDB(), '/#home');
  await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller !== null);

  // Никогда не открывали каталог онлайн — уходим в офлайн и открываем впервые.
  await context.setOffline(true);
  await page.getByRole('tab', { name: 'Программы' }).click();
  await expect(page.getByRole('button', { name: 'База упражнений' })).toBeVisible();
  await page.getByRole('button', { name: 'База упражнений' }).click();
  // каталог из precache: без сети появились упражнения, а не ошибка загрузки
  await expect(page.getByText(/Упражнени/i).first()).toBeVisible({ timeout: 10000 });
  await expect(page.getByText('Не удалось загрузить каталог упражнений')).toHaveCount(0);
  await context.setOffline(false);
});

test('N-1: recovery-баннер сохраняется после перезагрузки до решения', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('gymbook.v1', '{"profile": "broken"'));
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Данные не удалось прочитать');
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Данные не удалось прочитать');

  await page.getByRole('button', { name: 'Продолжить с текущими данными' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('A-1: восстановление из снимка убирает recovery-баннер навсегда', async ({ page }) => {
  // валидные данные + авто-снимок дня
  await seed(page, makeDB(), '/#home');
  await page.waitForFunction(() => !!localStorage.getItem('gymbook.snaps.v1'));
  // ломаем основную базу
  await page.evaluate(() => localStorage.setItem('gymbook.v1', '{"profile": "broken"'));
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Данные не удалось прочитать');

  // восстанавливаем из снимка и подтверждаем
  await page.getByRole('button', { name: 'Восстановить из снимка' }).click();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Восстановить', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

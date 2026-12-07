import { expect, test } from '@playwright/test';
import { defaultDB } from '../src/data/db';

function makeDB(rest = 60) {
  const db = defaultDB();
  db.program.days = [{ n: 'А', ex: [{ n: 'Жим', eq: 'bar', w: 30, sets: 3, minR: 8, maxR: 10 }] }];
  db.log = [{ d: '2026-09-01', day: 'А', finished: true, items: [{ n: 'Жим', w: 55, r: 9, s: 4, done: true }] }];
  db.settings.rest = rest;
  db.settings.hintLevel = 'explain';
  db.settings.returnAfterBreak = 0;
  db.onb = { quiz: 1, prog: 1, food: 1, work: 1 };
  return db;
}

async function seed(page: import('@playwright/test').Page, db: unknown) {
  await page.goto('/');
  await page.evaluate((value) => localStorage.setItem('gymbook.v1', JSON.stringify(value)), db);
  await page.goto('/#work');
  await page.reload();
}

test('второй слой «почему» раскрывается по тапу и не мешает основному потоку', async ({ page }) => {
  await seed(page, makeDB(0));
  const why = page.getByRole('button', { name: 'Почему так?' });
  await expect(why).toBeVisible();
  // по умолчанию деталей нет — только строка подсказки
  await expect(page.locator('.ex-why')).toHaveCount(0);
  await why.click();
  await expect(page.locator('.ex-why')).toBeVisible();
  await expect(page.locator('.ex-why')).toContainText('Прошлый раз');
  await expect(page.locator('.ex-why')).toContainText('Правило можно поменять');
});

test('дробный вес «12,5» сохраняется как 12.5 в подходе', async ({ page }) => {
  await seed(page, makeDB(0));
  await page.locator('.btn.confirm').first().click();
  const weight = page.getByRole('textbox', { name: 'Вес подхода 1, кг' });
  await weight.fill('12,5');
  await weight.press('Enter');
  const saved = await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('gymbook.v1')!);
    return data.log.find((h: { d: string }) => h.d !== '2026-09-01');
  });
  expect(saved.items[0].setsLog[0].w).toBe(12.5);
  expect(saved.items[0].w).toBe(12.5); // агрегат синхронизирован
});

test('таймер отдыха переживает перезагрузку страницы', async ({ page }) => {
  await seed(page, makeDB(120));
  await page.locator('.btn.confirm').first().click();
  await expect(page.locator('.rtimer')).toBeVisible();
  await page.reload();
  await expect(page.locator('.rtimer')).toBeVisible();
  // кнопки таймера — в зоне тапа
  for (const name of ['+30 с', 'Остановить таймер']) {
    const box = await page.getByRole('button', { name }).boundingBox();
    expect(Math.round(box!.height)).toBeGreaterThanOrEqual(44);
  }
});

test('авто-снимок базы создаётся и восстанавливается из настроек', async ({ page }) => {
  await seed(page, makeDB(0));
  // снимок создаётся при старте приложения
  const hasSnap = await page.evaluate(() => !!localStorage.getItem('gymbook.snaps.v1'));
  expect(hasSnap).toBe(true);

  await page.getByRole('button', { name: 'Настройки', exact: true }).click();
  await expect(page.getByText('Авто-снимки')).toBeVisible();
  const restore = page.getByRole('button', { name: 'Восстановить' }).first();
  await expect(restore).toBeVisible();
});

test('удаление записи без confirm, с undo-тостом', async ({ page }) => {
  await seed(page, makeDB(0));
  await page.locator('.btn.confirm').first().click();
  await page.getByRole('button', { name: 'Удалить запись' }).click();

  const toast = page.locator('.undo-toast');
  await expect(toast).toBeVisible();
  await expect(toast).toContainText('Удалено: Жим');

  await toast.getByRole('button', { name: 'Вернуть' }).click();
  const restored = await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('gymbook.v1')!);
    const today = data.log.find((h: { d: string }) => h.d !== '2026-09-01');
    return today?.items?.length ?? 0;
  });
  expect(restored).toBe(1);
});

test('правка подхода: вес и повторы меняются прямо в списке', async ({ page }) => {
  await seed(page, makeDB(0));
  await page.locator('.btn.confirm').first().click();
  await expect(page.locator('.set-row')).toHaveCount(1);
  const weight = page.getByRole('textbox', { name: 'Вес подхода 1, кг' });
  await weight.fill('57.5');
  await weight.press('Enter');
  const reps = page.getByRole('textbox', { name: 'Повторы подхода 1' });
  await reps.fill('12');
  await reps.press('Enter');
  const saved = await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('gymbook.v1')!);
    return data.log.find((h: { d: string }) => h.d !== '2026-09-01');
  });
  expect(saved.items[0].setsLog).toEqual([{ w: 57.5, r: 12 }]);
  expect(saved.items[0]).toMatchObject({ w: 57.5, r: 12, s: 1 });
});

test('live-PR: рекорд показывается бейджем, итоги — после финиша', async ({ page }) => {
  await seed(page, makeDB(0));
  // Подсказка предлагает 55 кг × 10 — это выше прошлого 55×9 по расчётному 1ПМ → рекорд.
  await page.getByRole('button', { name: 'Применить подсказку' }).click();
  await expect(page.locator('.set-row')).toHaveCount(1);
  await expect(page.locator('.pr-badge').first()).toBeVisible();

  await page.getByRole('button', { name: '✅ Завершить тренировку' }).click();
  const summary = page.locator('.card.summary');
  await expect(summary).toBeVisible();
  await expect(summary).toContainText('Итог тренировки');
  await expect(summary).toContainText('Объём');
});

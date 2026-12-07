import { expect, test } from '@playwright/test';
import { defaultDB } from '../src/data/db';

/**
 * Посерийная запись: каждый подход со своим весом и повторами.
 * Поля не вводятся заранее — «＋ Подход» берёт прошлый результат, далее подход правится в списке.
 */
test('посерийный лог: прошлый результат, подход одним тапом, правка подхода', async ({ page }) => {
  const makeDB = () => {
    const db = defaultDB();
    db.program.days = [{ n: 'А', ex: [{ n: 'Жим', eq: 'bar', w: 30, sets: 3, minR: 8, maxR: 10 }] }];
    db.log = [
      {
        d: '2026-09-01',
        day: 'А',
        finished: true,
        items: [{ n: 'Жим', w: 55, r: 9, s: 4, done: true }],
      },
    ];
    db.settings.rest = 0; // без таймера отдыха — оверлей не мешает аудиту
    db.settings.returnAfterBreak = 0;
    db.onb = { quiz: 1, prog: 1, food: 1, work: 1 };
    return db;
  };

  await page.goto('/');
  await page.evaluate((value) => localStorage.setItem('gymbook.v1', JSON.stringify(value)), makeDB());
  await page.goto('/#work');
  await page.reload();

  // «Прошлый раз» без тапов
  await expect(page.locator('.ex-last')).toContainText('55 кг × 9');

  // A2: кнопка записи — крупная и в thumb zone
  const confirm = page.locator('.btn.confirm').first();
  const box = await confirm.boundingBox();
  expect(Math.round(box!.height)).toBeGreaterThanOrEqual(64);
  await expect(confirm).toBeInViewport({ ratio: 1 });

  // 1 тап — подход записан с прошлым весом/повторами
  await confirm.click();
  await expect(page.locator('.set-row')).toHaveCount(1);
  await expect(page.locator('.set-input').first()).toHaveValue('55');

  const saved1 = await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('gymbook.v1')!);
    const today = data.log.find((h: { d: string }) => h.d !== '2026-09-01');
    return today.items[0];
  });
  expect(saved1.setsLog).toEqual([{ w: 55, r: 9 }]);
  expect(saved1).toMatchObject({ w: 55, r: 9, s: 1, done: true });
  // Добавляем второй подход и правим в нём вес и повторы
  await page.locator('.btn.confirm').first().click();
  await expect(page.locator('.set-row')).toHaveCount(2);
  const secondW = page.getByRole('textbox', { name: 'Вес подхода 2, кг' });
  await secondW.fill('57,5');
  await expect(secondW).toHaveValue('57,5');
  await secondW.press('Enter');
  await expect(secondW).toHaveValue('57,5');
  const secondR = page.getByRole('textbox', { name: 'Повторы подхода 2' });
  await secondR.fill('7');
  await expect(secondR).toHaveValue('7');
  await secondR.press('Enter');

  await expect
    .poll(async () =>
      page.evaluate(() => {
        const data = JSON.parse(localStorage.getItem('gymbook.v1')!);
        const today = data.log.find((h: { d: string }) => h.d !== '2026-09-01');
        return today.items[0];
      }),
    )
    .toMatchObject({ w: 57.5, r: 7, s: 2, setsLog: [{ w: 55, r: 9 }, { w: 57.5, r: 7 }] });
});

import { expect, test } from '@playwright/test';
import { defaultDB } from '../src/data/db';

/**
 * Блок A ТЗ: «подход за 2 тапа».
 * Поля предзаполнены прошлым подходом, подтверждение — один тап по крупной кнопке.
 */
test('быстрый лог: поля из прошлого подхода, запись одним тапом', async ({ page }) => {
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
    db.settings.returnAfterBreak = 0; // сценарий без правила «возврат после перерыва»
    return db;
  };

  await page.goto('/');
  await page.evaluate((value) => localStorage.setItem('gymbook.v1', JSON.stringify(value)), makeDB());
  await page.goto('/#work');
  await page.reload();

  // A1: значения последнего подхода предзаполнены (он был > 2 месяцев назад)
  await expect(page.getByRole('textbox', { name: 'Вес, кг' })).toHaveValue('55');
  await expect(page.getByRole('spinbutton', { name: 'Повт' })).toHaveValue('9');
  await expect(page.getByRole('spinbutton', { name: 'Подх' })).toHaveValue('4');

  // A2: кнопка подтверждения — крупная и в thumb zone
  const confirm = page.locator('.btn.confirm').first();
  const box = await confirm.boundingBox();
  expect(Math.round(box!.height)).toBeGreaterThanOrEqual(64);
  await expect(confirm).toBeInViewport({ ratio: 1 });

  // Подсказка прогрессии применяется отдельным тапом и не блокирует лог
  const hint = page.getByRole('button', { name: 'Применить подсказку' });
  await expect(hint).toBeVisible();
  await hint.click();
  await expect(page.getByRole('spinbutton', { name: 'Повт' })).toHaveValue('10');

  // Чистый старт: 1 тап по кнопке записывает подход с предзаполненными значениями
  await page.evaluate((value) => localStorage.setItem('gymbook.v1', JSON.stringify(value)), makeDB());
  await page.reload();
  await page.locator('.btn.confirm').first().click();

  const saved = await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('gymbook.v1')!);
    return data.log.find((h: { d: string }) => h.d !== '2026-09-01');
  });
  expect(saved.items[0]).toMatchObject({ n: 'Жим', w: 55, r: 9, s: 4, done: true });
});

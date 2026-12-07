import { expect, test } from '@playwright/test';
import { defaultDB } from '../src/data/db';

test('DATA-1: повреждённая база не теряется, есть восстановление', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('gymbook.v1', '{"profile": "broken"'));
  await page.reload();

  const bar = page.getByRole('alert');
  await expect(bar).toContainText('Данные не удалось прочитать');

  // сырые данные сохранены отдельно
  const raw = await page.evaluate(() => localStorage.getItem('gymbook.recovery'));
  expect(raw).toBe('{"profile": "broken"');

  // скачивание не трогает данные
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: '⬇️ Скачать данные' }).click();
  expect((await dl).suggestedFilename()).toMatch(/^gymbook-recovery-\d{4}-\d{2}-\d{2}\.json$/);

  // осознанный сброс: подтверждаем и получаем рабочее приложение
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Начать с пустой базой' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('gymbook.v1')!));
  expect(stored.log).toEqual([]);
});

test('DATA-1: будущая схема тоже даёт recovery, а не пустое приложение', async ({ page }) => {
  const future = { ...defaultDB(), schemaVersion: 99 };
  await page.goto('/');
  await page.evaluate((db) => localStorage.setItem('gymbook.v1', JSON.stringify(db)), future);
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Данные не удалось прочитать');
});

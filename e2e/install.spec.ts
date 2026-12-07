import { expect, test } from '@playwright/test';
import { defaultDB } from '../src/data/db';

// iOS Safari: системного beforeinstallprompt нет — показываем текстовую инструкцию.
test.use({
  userAgent:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});

test('PWA: карточка установки на iOS с инструкцией и закрытием', async ({ page }) => {
  const db = defaultDB();
  db.log = [1, 2].map((i) => ({
    d: `2026-11-0${i}`,
    day: 'А',
    finished: true,
    items: [{ n: 'Жим', w: 50, r: 8, s: 3, done: true }],
  }));
  db.onb = { quiz: 1, prog: 1, food: 1, work: 1 };
  await page.goto('/');
  await page.evaluate((value) => localStorage.setItem('gymbook.v1', JSON.stringify(value)), db);
  await page.reload();

  const card = page.locator('.card.install');
  await expect(card).toBeVisible();
  await expect(card).toContainText('Поделиться');
  await expect(page.getByRole('button', { name: 'Установить' })).toHaveCount(0); // на iOS диалога нет

  await page.getByRole('button', { name: 'Позже', exact: true }).click();
  await expect(card).toHaveCount(0);
  await page.reload();
  await expect(card).toHaveCount(0); // не возвращается
});

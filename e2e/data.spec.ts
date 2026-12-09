import { expect, test } from '@playwright/test';
import { defaultDB } from '../src/data/db';
import { PROGRAMS } from '../src/data/programs';
import RF_PROGRAMS from '../src/data/programs-ru.json';
import { MEAL_PLANS } from '../src/data/mealPlans';

async function seed(page: import('@playwright/test').Page, db: unknown) {
  await page.goto('/');
  await page.evaluate((value) => localStorage.setItem('gymbook.v1', JSON.stringify(value)), db);
  await page.reload();
}

test('готовые программы РФ подключены в каталог', async ({ page }) => {
  test.skip(RF_PROGRAMS.length === 0, 'данные программ ещё не подключены');
  const db = defaultDB();
  db.onb = { quiz: 1, prog: 1, food: 1, work: 1 };
  await seed(page, db);
  await page.goto('/#prog');
  await page.reload();

  // каталог по умолчанию показывает 8 карточек; раскрываем все перед проверкой имён
  const showAll = page.getByRole('button', { name: /Показать все/ });
  // Дизайн: две кнопки «Показать все» (готовые и внешние) — раскрываем каталог готовых.
  if (await showAll.count()) await showAll.first().click();
  const cards = page.locator('.pcard');
  await expect.poll(async () => cards.count()).toBeGreaterThanOrEqual(PROGRAMS.length);
  for (const p of RF_PROGRAMS as { name: string }[]) {
    await expect(page.getByText(p.name, { exact: false }).first()).toBeVisible();
  }
});

test('готовые рационы собираются в дневник одним действием', async ({ page }) => {
  test.skip(MEAL_PLANS.length === 0, 'данные рационов ещё не подключены');
  const db = defaultDB();
  db.onb = { quiz: 1, prog: 1, food: 1, work: 1 };
  await seed(page, db);
  await page.goto('/#food');
  await page.reload();

  await page.getByRole('button', { name: 'Показать' }).click();
  // Рационы отсортированы по близости к норме — берём первый в списке и его имя из DOM.
  const firstRow = page.locator('.plan-row').first();
  await firstRow.scrollIntoViewIfNeeded();
  const planName = await firstRow.locator('b').innerText();
  await firstRow.getByRole('button', { name: 'В дневник' }).click();
  await expect(page.getByText(`Рацион «${planName}» добавлен в дневник`)).toBeVisible();

  // в дневнике появились позиции рациона
  const rows = page.locator('.meal .row');
  expect(await rows.count()).toBeGreaterThan(0);
  const saved = await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('gymbook.v1')!);
    const day = Object.values(data.diary)[0] as Record<string, unknown[]>;
    return ['b', 'l', 'd', 's'].reduce((a, m) => a + (day[m]?.length || 0), 0);
  });
  expect(saved).toBeGreaterThan(0);
});

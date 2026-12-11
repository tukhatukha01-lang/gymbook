import { expect, test } from '@playwright/test';
import { defaultDB } from '../src/data/db';

async function seed(page: import('@playwright/test').Page, db: unknown) {
  await page.goto('/');
  await page.evaluate((value) => localStorage.setItem('gymbook.v1', JSON.stringify(value)), db);
  await page.reload();
}

test('E1: офлайн-плашка появляется и не перекрывает основные действия', async ({ page, context }) => {
  const db = defaultDB();
  db.program.days = [{ n: 'А', ex: [{ n: 'Жим', eq: 'bar', w: 30, sets: 3, minR: 8, maxR: 10 }] }];
  db.onb = { quiz: 1, prog: 1, food: 1, work: 1 };
  await seed(page, db);
  await page.goto('/#work');
  await page.reload();

  await context.setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new Event('offline')));

  const bar = page.locator('.offline-bar');
  await expect(bar).toBeVisible();
  await expect(bar).toContainText('Офлайн');

  // плашка в потоке и не пересекается с кнопкой подтверждения
  const barBox = await bar.boundingBox();
  const confirmBox = await page.locator('.btn.confirm').first().boundingBox();
  expect(barBox!.y + barBox!.height).toBeLessThanOrEqual(confirmBox!.y + 1);
  await context.setOffline(false);
});

test('E3: таймер отдыха даёт визуальный сигнал окончания', async ({ page }) => {
  const db = defaultDB();
  db.program.days = [{ n: 'А', ex: [{ n: 'Жим', eq: 'bar', w: 30, sets: 3, minR: 8, maxR: 10 }] }];
  db.settings.rest = 1;
  db.settings.showHint = 0;
  db.onb = { quiz: 1, prog: 1, food: 1, work: 1 };
  await seed(page, db);
  await page.goto('/#work');
  await page.reload();

  await page.locator('.btn.confirm').first().click();
  await expect(page.locator('.rtimer')).toBeVisible();
  await expect(page.locator('.restdone')).toBeVisible({ timeout: 5000 });
  await expect(page.locator('.rtimer')).toHaveCount(0);
});

test('C1: новичок видит позиционирование и путь к бэкапу', async ({ page }) => {
  await seed(page, defaultDB());
  await expect(page.getByText('Твой дневник. Только на твоём устройстве.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Настройки и резервная копия' })).toBeVisible();
});

test('B2: повреждённый файл импорта не портит данные', async ({ page }) => {
  const db = defaultDB();
  db.log = [{ d: '2026-11-01', day: 'А', finished: true, items: [{ n: 'Жим', w: 50, r: 8, s: 3, done: true }] }];
  await seed(page, db);

  await page.getByRole('button', { name: 'Настройки', exact: true }).click();
  await page.locator('#settingsImport').setInputFiles({
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{ "log": "not-an-array" }'),
  });

  await expect(page.getByText('⚠️ Это не резервная копия GymBook')).toBeVisible();
  const logLength = await page.evaluate(() => JSON.parse(localStorage.getItem('gymbook.v1')!).log.length);
  expect(logLength).toBe(1);

  // чужой, но валидный JSON — тоже отказ без записи
  await page.locator('#settingsImport').setInputFiles({
    name: 'foreign.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ hello: 'world' })),
  });
  await expect(page.getByText('⚠️ Это не резервная копия GymBook')).toBeVisible();
});

test('i18n: переключение RU/EN в настройках работает и сохраняется', async ({ page }) => {
  const db = defaultDB();
  db.onb = { quiz: 1, prog: 1, food: 1, work: 1 };
  await seed(page, db);

  await page.getByRole('button', { name: 'Настройки', exact: true }).click();
  await page.getByRole('button', { name: 'English' }).click();

  // интерфейс сразу на английском
  await expect(page.getByRole('tab', { name: 'Workout' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save profile' })).toBeVisible();

  const lang = await page.evaluate(() => JSON.parse(localStorage.getItem('gymbook.v1')!).settings.lang);
  expect(lang).toBe('en');

  await page.reload();
  await expect(page.getByRole('tab', { name: 'Workout' })).toBeVisible();
});

test('E4: объём по мышцам за неделю виден после записанного подхода', async ({ page }) => {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const db = defaultDB();
  db.program.days = [
    { n: 'А', ex: [{ n: 'Жим штанги лёжа', m: 'Грудь', eq: 'bar', w: 30, sets: 3, minR: 8, maxR: 10 }] },
  ];
  db.onb = { quiz: 1, prog: 1, food: 1, work: 1 };
  db.log = [
    {
      d: today,
      day: 'А',
      finished: true,
      items: [{ n: 'Жим штанги лёжа', w: 50, r: 8, s: 3, done: true }],
    },
  ];
  await seed(page, db);

  await page.getByRole('tab', { name: 'Прогресс' }).click();
  await expect(page.getByText('Объём по мышцам')).toBeVisible();
  const row = page.locator('.row', { hasText: 'Грудь' }).first();
  await expect(row).toContainText('3 подх.');
  await expect(row).toContainText(/1\s200/);

  // EN: метки мышц локализованы, а не показаны по-русски
  await page.getByRole('button', { name: 'Настройки', exact: true }).click();
  await page.getByRole('button', { name: 'English' }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: 'Progress' }).click();
  await expect(page.getByText('Volume by muscle')).toBeVisible();
  await expect(page.locator('.row', { hasText: 'Chest' })).toBeVisible();
  await expect(page.getByText('Грудь')).toHaveCount(0);
});

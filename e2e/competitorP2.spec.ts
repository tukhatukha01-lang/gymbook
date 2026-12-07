import { expect, test } from '@playwright/test';
import { defaultDB } from '../src/data/db';

function makeDB() {
  const db = defaultDB();
  db.program.days = [{ n: 'А', ex: [{ n: 'Жим', eq: 'bar', w: 30, sets: 3, minR: 8, maxR: 10 }] }];
  db.log = [{ d: '2026-09-01', day: 'А', finished: true, items: [{ n: 'Жим', w: 55, r: 9, s: 4, done: true }] }];
  db.settings.rest = 120;
  db.onb = { quiz: 1, prog: 1, food: 1, work: 1 };
  return db;
}

async function seed(page: import('@playwright/test').Page, db: unknown) {
  await page.goto('/');
  await page.evaluate((value) => localStorage.setItem('gymbook.v1', JSON.stringify(value)), db);
  await page.goto('/#work');
  await page.reload();
}

test('заметка к упражнению сохраняется и показывается в строке', async ({ page }) => {
  await seed(page, makeDB());
  await page.locator('.ex-name').first().click();
  const note = page.getByRole('textbox', { name: 'Заметка к упражнению' });
  await note.fill('локти под 45°');
  await page.getByRole('button', { name: 'Закрыть' }).click();
  await expect(page.locator('.ex-note')).toContainText('локти под 45°');

  // переживает перезагрузку
  await page.reload();
  await expect(page.locator('.ex-note')).toContainText('локти под 45°');
});

test('таймер отдыха: +15/+60 добавляют время', async ({ page }) => {
  await seed(page, makeDB());
  await page.locator('.btn.confirm').first().click();
  await expect(page.locator('.rtimer')).toBeVisible();
  const num = page.locator('.rtimer .num');
  await expect(num).toHaveText(/^2:0\d$/);

  await page.getByRole('button', { name: '+15 с' }).click();
  await expect(num).toHaveText(/^2:1\d$/);

  await page.getByRole('button', { name: '+60 с' }).click();
  await expect(num).toHaveText(/^3:1\d$/);

  await page.getByRole('button', { name: 'Остановить таймер' }).click();
  await expect(page.locator('.rtimer')).toHaveCount(0);
});

test('замена упражнения «на сегодня»: программа не меняется, лог идёт на замену', async ({ page }) => {
  const db = makeDB();
  db.program.days[0].ex[0].m = 'Грудь';
  await seed(page, db);

  await page.locator('.ex-name').first().click();
  await expect(page.getByText('Заменить на сегодня')).toBeVisible();
  await page.locator('.sheet .chip').first().click();
  await page.getByRole('button', { name: 'Закрыть' }).click();

  const swappedName = await page.locator('.ex-name').first().innerText();
  expect(swappedName).not.toBe('Жим');
  await expect(page.locator('.swap-tag')).toBeVisible();

  await page.locator('.btn.confirm').first().click();
  const saved = await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('gymbook.v1')!);
    const today = data.log.find((h: { d: string }) => h.d !== '2026-09-01');
    return { name: today.items[0].n, program: data.program.days[0].ex[0].n };
  });
  expect(saved.name).toBe(swappedName);
  expect(saved.program).toBe('Жим'); // программа не изменилась
});

test('замена сбрасывается кнопкой «Вернуть исходное»', async ({ page }) => {
  const db = makeDB();
  db.program.days[0].ex[0].m = 'Грудь';
  await seed(page, db);

  await page.locator('.ex-name').first().click();
  await page.locator('.sheet .chip').first().click();
  await page.getByRole('button', { name: 'Закрыть' }).click();
  await expect(page.locator('.ex-name').first()).not.toHaveText('Жим');

  await page.locator('.ex-name').first().click();
  await page.getByRole('button', { name: 'Вернуть исходное упражнение' }).click();
  await page.getByRole('button', { name: 'Закрыть' }).click();
  await expect(page.locator('.ex-name').first()).toHaveText('Жим');
});

test('разминочный таймер считается отдельно и останавливается', async ({ page }) => {
  await seed(page, makeDB());
  await page.locator('.ex-name').first().click();
  await page.getByRole('button', { name: 'Запустить таймер разминки на 45 с' }).click();
  await expect(page.locator('.warm-timer .num')).toHaveText(/^0:4\d$/);
  await page.getByRole('button', { name: 'Стоп' }).click();
  await expect(page.locator('.warm-timer .num')).toHaveText('Таймер разминки');
});

test('RIR: чипы появляются только с включённой настройкой и сохраняются', async ({ page }) => {
  const db = makeDB();
  db.settings.rir = 1;
  // В прошлый раз было легко (запас 3) — подсказка должна учесть RIR.
  db.log[0].items[0] = { ...db.log[0].items[0], rir: 3 };
  await seed(page, db);

  await expect(page.getByText('прогрессирую быстрее', { exact: false })).toBeVisible();

  await page.locator('.btn.confirm').first().click();
  const chips = page.locator('.rir-chip');
  await expect(chips).toHaveCount(4);
  await page.locator('.rir-chip').nth(3).click();
  const saved = await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('gymbook.v1')!);
    const today = data.log.find((h: { d: string }) => h.d !== '2026-09-01');
    return today.items[0].rir;
  });
  expect(saved).toBe(3);
});

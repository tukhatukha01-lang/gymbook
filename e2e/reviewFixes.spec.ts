import { expect, test } from '@playwright/test';
import { defaultDB } from '../src/data/db';

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function makeDB() {
  const db = defaultDB();
  db.program = {
    name: 'P',
    id: 'custom',
    days: [{ n: 'A', ex: [{ n: 'Жим', eq: 'bar', w: 320, sets: 3, minR: 8, maxR: 12 }] }],
  };
  db.onb = { quiz: 1, prog: 1, food: 1, work: 1 };
  db.activeDay = 0;
  return db;
}

async function seed(page: import('@playwright/test').Page, db: unknown) {
  await page.goto('/');
  await page.evaluate((value) => localStorage.setItem('gymbook.v1', JSON.stringify(value)), db);
  await page.goto('/#work');
  await page.reload();
}

const todayEntry = (page: import('@playwright/test').Page) =>
  page.evaluate((d) => {
    const data = JSON.parse(localStorage.getItem('gymbook.v1')!);
    return data.log.find((h: { d: string }) => h.d === d) ?? null;
  }, today());

test('QA-01: переименование программы не теряет подходы и не создаёт дубль', async ({ page }) => {
  await seed(page, makeDB());
  await page.locator('.btn.confirm').first().click();
  await expect(page.locator('.set-row')).toHaveCount(1);

  await page.getByRole('tab', { name: 'Программы' }).click();
  await page.getByRole('button', { name: /Изменить текущую/ }).click();
  await page.locator('.fld', { hasText: 'Название программы' }).locator('input').fill('P2');
  await page.getByRole('button', { name: /Сохранить/ }).click();

  await page.getByRole('tab', { name: 'Тренировка' }).click();
  // Подход и отметка «выполнено» остаются на месте после переименования.
  await expect(page.locator('.set-row')).toHaveCount(1);

  await page.locator('.btn.confirm').first().click();
  await expect(page.locator('.set-row')).toHaveCount(2);

  const entry = await todayEntry(page);
  expect(entry.items).toHaveLength(1);
  expect(entry.items[0].setsLog).toHaveLength(2);
});

test('QA-02: undo после повторной записи не задваивает подход', async ({ page }) => {
  await seed(page, makeDB());
  await page.locator('.btn.confirm').first().click();
  await page.getByRole('button', { name: 'Удалить запись' }).click();
  await expect(page.locator('.undo-toast')).toBeVisible();

  // Записываем заново, пока тост ещё висит.
  await page.locator('.btn.confirm').first().click();
  await page.locator('.undo-toast').getByRole('button', { name: 'Вернуть' }).click();

  const entry = await todayEntry(page);
  expect(entry.items).toHaveLength(1);
  expect(entry.items[0].setsLog).toHaveLength(1);
  await expect(page.locator('.set-row')).toHaveCount(1);
});

test('QA-05: undo-тост переживает смену вкладки', async ({ page }) => {
  await seed(page, makeDB());
  await page.locator('.btn.confirm').first().click();
  await page.getByRole('button', { name: 'Удалить запись' }).click();

  await page.getByRole('tab', { name: 'Питание' }).click();
  await page.getByRole('tab', { name: 'Тренировка' }).click();

  const toast = page.locator('.undo-toast');
  await expect(toast).toBeVisible();
  await toast.getByRole('button', { name: 'Вернуть' }).click();
  await expect(page.locator('.set-row')).toHaveCount(1);
});

test('QA-03: при отказе записи (квота) таймер отдыха не стартует', async ({ page }) => {
  await seed(page, makeDB());
  page.on('dialog', (d) => d.accept());
  await page.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k === 'gymbook.v1') throw new DOMException('Quota', 'QuotaExceededError');
      return orig.call(this, k, v);
    };
  });

  await page.locator('.btn.confirm').first().click();
  await expect(page.locator('.rtimer')).toHaveCount(0);
  const entry = await todayEntry(page);
  expect(entry).toBeNull(); // подход не записан и отдых не начат
});

test('QA-04: заметка не теряется при мгновенной перезагрузке', async ({ page }) => {
  await seed(page, makeDB());
  await page.locator('.ex-name').first().click();
  const note = page.getByRole('textbox', { name: 'Заметка к упражнению' });
  await note.fill('локти под 45');
  // Без blur и закрытия листа — сразу reload (окно дебаунса 500 мс).
  await page.reload();
  await page.locator('.ex-name').first().click();
  await expect(page.getByRole('textbox', { name: 'Заметка к упражнению' })).toHaveValue('локти под 45');
});

test('DATA-7 (v7): rev растёт с каждой записью и переживает reload', async ({ page }) => {
  await seed(page, makeDB());
  const before = await page.evaluate(() => ({
    dbRev: JSON.parse(localStorage.getItem('gymbook.v1')!).rev,
    keyRev: Number(localStorage.getItem('gymbook.rev')),
  }));

  await page.locator('.btn.confirm').first().click();
  const after = await page.evaluate(() => ({
    dbRev: JSON.parse(localStorage.getItem('gymbook.v1')!).rev,
    keyRev: Number(localStorage.getItem('gymbook.rev')),
  }));
  expect(after.dbRev).toBeGreaterThan(before.dbRev);
  expect(after.keyRev).toBe(after.dbRev);

  await page.reload();
  const reloaded = await page.evaluate(() => ({
    dbRev: JSON.parse(localStorage.getItem('gymbook.v1')!).rev,
    keyRev: Number(localStorage.getItem('gymbook.rev')),
  }));
  expect(reloaded.dbRev).toBe(after.dbRev);
  expect(reloaded.keyRev).toBe(after.dbRev);
});

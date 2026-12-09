import { expect, test } from '@playwright/test';
import { defaultDB } from '../src/data/db';

test('повтор прошлой записи офлайн → экспорт → восстановление на чистом профиле', async ({ page, context, browser }, info) => {
  const db = defaultDB();
  db.program.days = [{ n: 'А', ex: [{ n: 'Жим', eq: 'bar', w: 30, sets: 3, minR: 8, maxR: 10 }] }];
  db.settings.showHint = 0;
  db.log = Array.from({ length: 100 }, (_, i) => ({
    d: new Date(Date.UTC(2020, 0, i + 1)).toISOString().slice(0, 10), day: 'А', finished: true,
    items: [{ n: 'Жим', w: 50, r: 10, s: 2, done: true }],
  }));
  await page.goto('/');
  await page.evaluate(value => localStorage.setItem('gymbook.v1', JSON.stringify(value)), db);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.goto('/#work');
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  const button = page.locator('.btn.confirm').first();
  const box = await button.boundingBox();
  expect(Math.round(box!.height)).toBeGreaterThanOrEqual(64);
  await expect(button).toBeInViewport({ ratio: 1 });
  await button.click();
  // таймер отдыха — оверлей поверх контента: не должен перехватывать клики по кнопкам под ним,
  // но собственные кнопки (+30 с, остановка) обязаны оставаться рабочими
  const timer = page.locator('.rtimer');
  await expect(timer).toBeVisible();
  await page.getByRole('button', { name: 'Завершить тренировку' }).click();
  const before = await timer.locator('.num').innerText();
  await timer.getByRole('button', { name: '+30 с' }).click();
  await expect(timer.locator('.num')).not.toHaveText(before);
  await timer.getByRole('button', { name: 'Остановить таймер' }).click();
  await expect(timer).toHaveCount(0);
  await page.getByRole('button', { name: 'Настройки', exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Экспортировать/ }).click();
  const file = info.outputPath('backup.json');
  await (await download).saveAs(file);
  const snapshot = await page.evaluate(() => JSON.parse(localStorage.getItem('gymbook.v1')!));
  expect(snapshot.log).toHaveLength(101);
  // Посерийная запись: один записанный подход, агрегаты w/r синхронизированы.
  expect(snapshot.log.at(-1).items[0]).toMatchObject({ w: 50, r: 10, s: 1, done: true });
  expect(snapshot.log.at(-1).items[0].setsLog).toEqual([{ w: 50, r: 10 }]);

  const clean = await browser.newContext();
  try {
    const restored = await clean.newPage();
    await restored.goto('http://127.0.0.1:4185/');
    await restored.getByRole('button', { name: 'Настройки', exact: true }).click();
    await clean.setOffline(true);
    await restored.locator('input[type=file]').setInputFiles(file);
    restored.once('dialog', d => d.accept());
    await restored.getByRole('button', { name: 'Заменить', exact: true }).click();
    await expect
    .poll(() =>
      restored.evaluate(() => {
        const data = JSON.parse(localStorage.getItem('gymbook.v1')!);
        // DATA-7: rev — счётчик записей, при восстановлении он новый; сравниваем данные.
        const { rev: _rev, ...rest } = data;
        return rest;
      }),
    )
    .toEqual((({ rev: _rev, ...rest }) => rest)(snapshot));
  } finally { await clean.close(); }
});

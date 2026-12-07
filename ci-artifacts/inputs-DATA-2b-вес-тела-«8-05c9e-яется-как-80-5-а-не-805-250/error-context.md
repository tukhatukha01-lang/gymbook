# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: inputs.spec.ts >> DATA-2b: вес тела «80,5» сохраняется как 80.5, а не 805/250
- Location: e2e/inputs.spec.ts:35:1

# Error details

```
Error: expect(locator).toHaveValue(expected) failed

Locator:  getByRole('textbox', { name: 'Вес, кг' })
Expected: "80,5"
Received: "80,57"
Timeout:  5000ms

Call log:
  - Expect "toHaveValue" getByRole('textbox', { name: 'Вес, кг' }) with timeout 5000ms
  - waiting for getByRole('textbox', { name: 'Вес, кг' })
    14 × locator resolved to <input type="text" inputmode="decimal" aria-label="Вес, кг"/>
       - unexpected value "80,57"

```

```yaml
- textbox "Вес, кг": 80,57
```

# Test source

```ts
  1  | import { expect, test } from '@playwright/test';
  2  | import { defaultDB } from '../src/data/db';
  3  | 
  4  | async function seed(page: import('@playwright/test').Page, db: unknown) {
  5  |   await page.goto('/');
  6  |   await page.evaluate((value) => localStorage.setItem('gymbook.v1', JSON.stringify(value)), db);
  7  |   await page.goto('/#work');
  8  |   await page.reload();
  9  | }
  10 | 
  11 | function makeDB() {
  12 |   const db = defaultDB();
  13 |   db.program.days = [{ n: 'А', ex: [{ n: 'Жим', eq: 'bar', w: 30, sets: 3, minR: 8, maxR: 10 }] }];
  14 |   db.settings.returnAfterBreak = 0;
  15 |   db.settings.rest = 0;
  16 |   db.onb = { quiz: 1, prog: 1, food: 1, work: 1 };
  17 |   return db;
  18 | }
  19 | 
  20 | test('DATA-2: посимвольный ввод веса подхода «12,5» не превращается в 125', async ({ page }) => {
  21 |   await seed(page, makeDB());
  22 |   await page.locator('.btn.confirm').first().click();
  23 |   const weight = page.getByRole('textbox', { name: 'Вес подхода 1, кг' });
  24 |   await weight.fill('');
  25 |   await weight.pressSequentially('12,5');
  26 |   await expect(weight).toHaveValue('12,5');
  27 |   await weight.blur();
  28 |   const saved = await page.evaluate(() => {
  29 |     const data = JSON.parse(localStorage.getItem('gymbook.v1')!);
  30 |     return data.log.find((h: { d: string }) => h.d !== '2026-09-01') ?? data.log[0];
  31 |   });
  32 |   expect(saved.items[0].setsLog[0].w).toBe(12.5);
  33 | });
  34 | 
  35 | test('DATA-2b: вес тела «80,5» сохраняется как 80.5, а не 805/250', async ({ page }) => {
  36 |   await seed(page, makeDB());
  37 |   await page.getByRole('button', { name: 'Настройки', exact: true }).click();
  38 |   const w = page.getByRole('textbox', { name: 'Вес, кг' });
  39 |   await w.fill('');
  40 |   await w.pressSequentially('80,5');
> 41 |   await expect(w).toHaveValue('80,5');
     |                   ^ Error: expect(locator).toHaveValue(expected) failed
  42 |   await page.getByRole('button', { name: 'Сохранить профиль' }).click();
  43 |   const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('gymbook.v1')!).profile.w);
  44 |   expect(saved).toBe(80.5);
  45 | });
  46 | 
  47 | test('DATA-2c: граммовка «150,5» пишется как 150.5 г', async ({ page }) => {
  48 |   await seed(page, makeDB());
  49 |   await page.goto('/#food');
  50 |   await page.reload();
  51 |   await page.getByRole('button', { name: '+ Добавить' }).first().click();
  52 |   await page.getByPlaceholder('Поиск продукта…').fill('Банан');
  53 |   await page.locator('.pick').first().click();
  54 |   const grams = page.getByRole('textbox', { name: 'грамм' });
  55 |   await grams.fill('');
  56 |   await grams.pressSequentially('150,5');
  57 |   await page.getByRole('button', { name: 'Добавить', exact: true }).click();
  58 |   const g = await page.evaluate(() => {
  59 |     const data = JSON.parse(localStorage.getItem('gymbook.v1')!);
  60 |     const day = Object.values(data.diary)[0] as Record<string, { g: number }[]>;
  61 |     return day.b[0].g;
  62 |   });
  63 |   expect(g).toBe(150.5);
  64 | });
  65 | 
```
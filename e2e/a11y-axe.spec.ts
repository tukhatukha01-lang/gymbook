import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { defaultDB } from '../src/data/db';

const axeSource = fs.readFileSync(path.join(process.cwd(), 'node_modules', 'axe-core', 'axe.min.js'), 'utf8');

function makeDB() {
  const db = defaultDB();
  db.program.days = [
    { n: 'А', ex: [{ n: 'Жим', eq: 'bar', w: 30, sets: 3, minR: 8, maxR: 10 }] },
    { n: 'Б', ex: [{ n: 'Тяга', eq: 'db', w: 20, sets: 3, minR: 10, maxR: 12 }] },
  ];
  db.settings.rest = 0;
  db.onb = { quiz: 1, prog: 1, food: 1, work: 1 };
  return db;
}

async function seed(page: Page) {
  await page.goto('/');
  await page.evaluate((db) => localStorage.setItem('gymbook.v1', JSON.stringify(db)), makeDB());
  await page.goto('/#home');
  await page.reload();
  // Стабильность axe: выключаем анимации/переходы (иначе color-contrast может ловить кадр перехода темы).
  await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' });
  await page.addScriptTag({ content: axeSource });
}

interface AxeViolation {
  id: string;
  impact: string | null;
  help: string;
  nodes: { target: string[]; html: string; summary?: string; data?: unknown }[];
}

async function scan(page: Page): Promise<AxeViolation[]> {
  return page.evaluate(async () => {
    // @ts-expect-error axe кладётся в window через addScriptTag
    const result = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] },
      resultTypes: ['violations'],
    });
    return result.violations.map((v: AxeViolation) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      nodes: v.nodes.map((n) => ({
        target: n.target,
        html: n.html,
        summary: n.failureSummary,
        data: n.any?.[0]?.data,
      })),
    }));
  });
}

function format(violations: AxeViolation[]): string {
  return violations
    .map(
      (v) =>
        `${v.impact} ${v.id}: ${v.help}\n  ` +
        v.nodes.map((n) => `${n.target.join(' ')} | ${JSON.stringify(n.data)}`).join('\n  '),
    )
    .join('\n\n');
}

const screens: [string, string][] = [
  ['home', 'Главная'],
  ['work', 'Тренировка'],
  ['prog', 'Программы'],
  ['food', 'Питание'],
  ['stat', 'Прогресс'],
];

for (const [hash, label] of screens) {
  test(`axe: экран ${label} без нарушений WCAG A/AA`, async ({ page }) => {
    await seed(page);
    await page.goto('/#' + hash);
    await page.waitForTimeout(400);
    const violations = await scan(page);
    expect(violations, format(violations)).toEqual([]);
  });
}

test('axe: лист упражнения и настройки без нарушений', async ({ page }) => {
  await seed(page);
  await page.goto('/#work');
  await page.waitForTimeout(200);
  await page.locator('.ex-name').first().click();
  await page.waitForTimeout(300);
  let violations = await scan(page);
  expect(violations, 'лист упражнения:\n' + format(violations)).toEqual([]);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Настройки', exact: true }).click();
  await page.waitForTimeout(300);
  violations = await scan(page);
  expect(violations, 'настройки:\n' + format(violations)).toEqual([]);
});

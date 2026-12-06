#!/usr/bin/env node
/**
 * Дымовой тест опубликованной PWA (после деплоя):
 *   node scripts/smoke-prod.mjs [url]
 * Проверяет: загрузку, офлайн-старт через service worker, переключение RU/EN,
 * отсутствие ошибок в консоли. Завершается кодом 1 при провале.
 */
import { chromium } from '@playwright/test';

const URL = process.argv[2] || 'https://tukhatukha01-lang.github.io/gymbook/';
const failures = [];
const errors = [];

const check = (cond, name) => {
  console.log((cond ? '  ok  ' : '  FAIL ') + name);
  if (!cond) failures.push(name);
};

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ru-RU' });
const page = await context.newPage();
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});

try {
  await page.goto(URL, { waitUntil: 'networkidle' });
  check((await page.title()).includes('GymBook'), 'страница загружается');
  check(await page.locator('.bnav [role=tab]').count() === 5, 'нижняя навигация: 5 разделов');

  // Пустой профиль: позиционирование и путь к бэкапу.
  check(await page.getByText('Твой дневник. Только на твоём устройстве.').isVisible(), 'блок C: сообщение о локальности');
  check(await page.getByRole('button', { name: 'Настройки и резервная копия' }).isVisible(), 'путь к настройкам/бэкапу');

  // Локализация.
  await page.getByRole('button', { name: 'Настройки', exact: true }).click();
  await page.getByRole('button', { name: 'English' }).click();
  check(await page.getByRole('tab', { name: 'Workout' }).isVisible(), 'EN: переключение языка');
  await page.locator('.sheet-backdrop').click({ position: { x: 5, y: 5 } });
  check((await page.locator('.sheet').count()) === 0, 'лист настроек закрывается по фону');

  // Service worker и офлайн-старт.
  await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 15000 });
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  check(await page.locator('.bnav [role=tab]').count() === 5, 'офлайн: приложение стартует без сети');
  const offlineBar = page.locator('.offline-bar');
  check(await offlineBar.isVisible(), 'офлайн: плашка видна');
  await context.setOffline(false);

  check(errors.length === 0, 'нет ошибок в консоли/странице' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
} finally {
  await browser.close();
}

console.log(failures.length ? '\nИтог: FAIL — ' + failures.length : '\nИтог: OK');
process.exitCode = failures.length ? 1 : 0;

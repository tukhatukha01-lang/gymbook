import { expect, test } from '@playwright/test';

test('SEC-1: на GitHub Pages действует CSP через meta (заголовки недоступны)', async ({ page }) => {
  await page.goto('/');
  const csp = page.locator('meta[http-equiv="Content-Security-Policy"]');
  await expect(csp).toHaveCount(1);
  const content = await csp.getAttribute('content');
  expect(content).toContain("default-src 'self'");
  expect(content).toContain("object-src 'none'");
  await expect(page.locator('meta[name="referrer"]')).toHaveAttribute('content', 'strict-origin-when-cross-origin');
});

test('SEC-1: внешние скрипты не загружаются (CSP не пускает)', async ({ page }) => {
  const blocked = page.waitForEvent('requestfailed', {
    predicate: (req) => req.url().includes('cdn.jsdelivr.net') && req.resourceType() === 'script',
    timeout: 2000,
  }).catch(() => null);
  await page.goto('/');
  await page.evaluate(() => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/preact@10/dist/preact.min.js';
    document.head.appendChild(s);
  });
  expect(await blocked).toBeTruthy();
});

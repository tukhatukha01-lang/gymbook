import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: 'http://127.0.0.1:4185', viewport: { width: 360, height: 640 }, locale: 'ru-RU' },
  webServer: { command: 'node scripts/serve.js', env: { PORT: '4185' }, url: 'http://127.0.0.1:4185' },
});

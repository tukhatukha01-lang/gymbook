import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

// Сборка GymBook 2.0. Результат кладём в public/ (корень GitHub Pages),
// статические PWA-ассеты берём из app-public/. base './' — чтобы работало
// под /gymbook/ на GitHub Pages.
export default defineConfig({
  base: './',
  plugins: [
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'],
      manifest: {
        id: './',
        name: 'GymBook — дневник тренировок и питания',
        short_name: 'GymBook',
        description: 'Офлайн-дневник тренировок, питания и прогресса: готовые программы, прогрессия нагрузки, счётчик калорий.',
        lang: 'ru',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui'],
        orientation: 'portrait-primary',
        background_color: '#fbfbfd',
        theme_color: '#fbfbfd',
        categories: ['health', 'fitness', 'lifestyle'],
        prefer_related_applications: false,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Тренировка', short_name: 'Тренировка', description: 'Открыть сегодняшнюю тренировку', url: './#work', icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Дневник еды', short_name: 'Питание', description: 'Добавить приём пищи', url: './#food', icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Прогресс', short_name: 'Прогресс', description: 'Статистика, рекорды и календарь', url: './#stat', icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,ico,woff2,json}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: /\/assets\/.*\.json$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'gymbook-data',
              expiration: { maxEntries: 5, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
        ],
      },
    }),
  ],
  publicDir: 'app-public',
  build: {
    outDir: 'public',
    emptyOutDir: true,
  },
});

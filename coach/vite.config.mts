import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const repo = fileURLToPath(new URL('..', import.meta.url));

// Отдельная сборка Coach: свой root, свой dist, consumer public/ не трогается.
// Домен берём из ../src/domain — поэтому dev-серверу разрешён доступ к корню репозитория.
// PWA нужна для офлайн-холодного старта: тренер открывает импорт без сети.
export default defineConfig({
  root,
  base: './',
  plugins: [
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: [],
      manifest: {
        name: 'GymBook Coach',
        short_name: 'Coach',
        description: 'Тренерские объёмы, e1RM и adherence — локально, без сети',
        lang: 'ru',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#fbfbfd',
        theme_color: '#fbfbfd',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,webmanifest}'],
      },
    }),
  ],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2020',
  },
  server: {
    port: 5180,
    fs: { allow: [repo] },
  },
  preview: {
    port: 5181,
  },
});

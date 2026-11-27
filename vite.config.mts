import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// Каркас GymBook 2.0. Сборка выводится в dist/ (gitignored) и пока не публикуется:
// живой сайт продолжает раздаваться из public/ до достижения паритета функций.
export default defineConfig({
  plugins: [preact()],
  publicDir: false,
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});

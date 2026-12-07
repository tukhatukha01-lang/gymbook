import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
  coverage: {
    provider: 'v8',
    reporter: ['text-summary', 'text'],
    // Покрываем тестируемые слои: домен, слой данных (без статических каталогов), i18n, decimal.
    include: [
      'src/domain/**/*.ts',
      'src/data/backup.ts',
      'src/data/db.ts',
      'src/data/mutations.ts',
      'src/data/snapshots.ts',
      'src/data/workout.ts',
      'src/i18n/**/*.ts',
      'src/ui/decimal.ts',
    ],
    exclude: ['src/data/demo.ts', 'src/data/foods.ts', 'src/data/programs.ts'],
    // Порог ниже фактического (~90%), чтобы не блокировать небольшие падения;
    // измерено 07.12.2026: statements 89.6%, branches 80.9%, lines 91.8%, functions 91.9%.
    thresholds: {
      statements: 85,
      branches: 75,
      functions: 85,
      lines: 85,
    },
  },
});

import { describe, it, expect } from 'vitest';
import { defaultDB } from '../src/data/db';
import { estimateBytes, storageReport, formatBytes, STORAGE_LIMIT_BYTES } from '../src/domain/storage';

describe('storage (ТЗ 6.1: аудит объёма)', () => {
  it('пустая база весит килобайты, а не мегабайты', () => {
    const bytes = estimateBytes(defaultDB());
    expect(bytes).toBeGreaterThan(100);
    expect(bytes).toBeLessThan(20 * 1024);
  });

  it('год ежедневных тренировок остаётся далеко от лимита localStorage', () => {
    const db = defaultDB();
    db.log = Array.from({ length: 365 }, (_, i) => ({
      d: new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10),
      day: 'A',
      finished: true,
      items: [
        { n: 'Жим штанги лёжа', w: 60, r: 8, s: 4, done: true },
        { n: 'Приседания со штангой', w: 90, r: 6, s: 4, done: true },
        { n: 'Тяга штанги в наклоне', w: 65, r: 10, s: 3, done: true },
      ],
    }));
    const report = storageReport(db);
    expect(report.ratio).toBeLessThan(0.2);
    expect(report.nearLimit).toBe(false);
  });

  it('nearLimit срабатывает при приближении к 5 МБ', () => {
    const db = defaultDB();
    db.log = Array.from({ length: 25000 }, (_, i) => ({
      d: '2025-01-01',
      day: 'A',
      finished: true,
      items: [{ n: 'Упражнение с очень длинным названием '.repeat(6) + i, w: 100, r: 10, s: 5, done: true }],
    }));
    const report = storageReport(db);
    expect(report.bytes).toBeGreaterThan(STORAGE_LIMIT_BYTES * 0.8);
    expect(report.nearLimit).toBe(true);
  });

  it('formatBytes читаемо форматирует размер', () => {
    expect(formatBytes(500)).toBe('500 Б');
    expect(formatBytes(2048)).toBe('2 КБ');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5,0 МБ');
  });
});

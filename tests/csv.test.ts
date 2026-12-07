import { describe, it, expect } from 'vitest';
import { logToCsv, CSV_HEADER, totalVolume } from '../src/domain/csv';
import { exerciseSeries, rmTable, weightForReps } from '../src/domain/stats';
import type { LogEntry } from '../src/types';

const log: LogEntry[] = [
  {
    d: '2026-11-20',
    day: 'A',
    finished: true,
    items: [
      { n: 'Жим', w: 50, r: 8, s: 3, done: true },
      { n: 'Тяга', w: 40, r: 10, s: 3, done: false },
    ],
  },
  {
    d: '2026-11-27',
    day: 'A',
    finished: true,
    items: [{ n: 'Жим, с паузой', w: 52.5, r: 8, s: 3, done: true }],
  },
];

describe('logToCsv', () => {
  it('пишет заголовок и строки по подходам, сортируя по дате', () => {
    const csv = logToCsv(log);
    const lines = csv.trim().split('\r\n');
    expect(lines[0]).toBe(CSV_HEADER.join(','));
    expect(lines[1]).toContain('2026-11-20,A,Жим,50,8,3,1200,1');
    expect(lines[2]).toContain('Тяга,40,10,3,0,0'); // не выполнен — объём 0
    expect(lines[3]).toContain('2026-11-27');
  });

  it('экранирует запятые и кавычки в названиях', () => {
    const csv = logToCsv(log);
    expect(csv).toContain('"Жим, с паузой"');
  });

  it('пустой лог даёт только заголовок', () => {
    expect(logToCsv([]).trim()).toBe(CSV_HEADER.join(','));
  });

  it('totalVolume суммирует объём выполненного', () => {
    expect(totalVolume(log)).toBe(1200 + 52.5 * 8 * 3);
  });
});

describe('серия и таблица RM', () => {
  it('exerciseSeries собирает e1RM по истории', () => {
    const s = exerciseSeries(log, 'Жим');
    expect(s).toHaveLength(1);
    expect(s[0]).toEqual({ d: '2026-11-20', e1rm: 63.5 }); // 50 * (1+8/30) = 63.3 → округление до 0,5
  });

  it('exerciseSeries игнорирует невыполненные и чужие упражнения', () => {
    expect(exerciseSeries(log, 'Тяга')).toHaveLength(0);
    expect(exerciseSeries(log, 'Жим, с паузой')).toHaveLength(1);
  });

  it('weightForReps — обратная формула Эппли', () => {
    expect(weightForReps(120, 10)).toBe(90);
    expect(weightForReps(0, 10)).toBe(0);
    expect(weightForReps(120, 0)).toBe(0);
  });

  it('rmTable строит убывающую лестницу весов', () => {
    const rows = rmTable(120);
    expect(rows.map((r) => r.r)).toEqual([1, 3, 5, 8, 10, 12]);
    expect(rows[0].w).toBeGreaterThan(rows[rows.length - 1].w);
  });
});

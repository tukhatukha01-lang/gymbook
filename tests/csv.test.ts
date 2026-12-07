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
      {
        n: 'Жим',
        w: 50, // агрегаты старого формата: s одинаковых подходов
        r: 8,
        s: 3,
        done: true,
        setsLog: [
          { w: 50, r: 8 },
          { w: 52.5, r: 6 },
          { w: 45, r: 10 },
        ],
      },
      { n: 'Тяга', w: 40, r: 10, s: 2, done: false },
    ],
  },
  {
    d: '2026-11-27',
    day: 'A',
    finished: true,
    items: [{ n: 'Жим, с паузой', w: 52.5, r: 8, s: 3, done: true }],
  },
];

describe('logToCsv (посерийный формат)', () => {
  it('пишет строку на каждый подход, сортируя по дате', () => {
    const csv = logToCsv(log);
    const lines = csv.trim().split('\r\n');
    expect(lines[0]).toBe(CSV_HEADER.join(','));
    // 3 подхода жима + 2 подхода тяги (старый формат) + 3 подхода жима с паузой
    expect(lines).toHaveLength(1 + 3 + 2 + 3);
    expect(lines[1]).toContain('2026-11-20,A,Жим,1,50,8,400,1');
    expect(lines[2]).toContain('Жим,2,52.5,6,315,1');
    expect(lines[3]).toContain('Жим,3,45,10,450,1');
  });

  it('экранирует запятые и кавычки в названиях', () => {
    expect(logToCsv(log)).toContain('"Жим, с паузой"');
  });

  it('пустой лог даёт только заголовок', () => {
    expect(logToCsv([]).trim()).toBe(CSV_HEADER.join(','));
  });

  it('totalVolume суммирует объём подходов выполненного', () => {
    expect(totalVolume(log)).toBe(400 + 315 + 450 + 52.5 * 8 * 3);
  });
});

describe('серия и таблица RM', () => {
  it('exerciseSeries собирает лучший e1RM за сессию', () => {
    const s = exerciseSeries(log, 'Жим');
    expect(s).toHaveLength(1);
    // лучший подход: 52.5×6 → 52.5*(1+6/30)=63.5 (округление до 0,5)
    expect(s[0].d).toBe('2026-11-20');
    expect(s[0].e1rm).toBe(63.5);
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

import { describe, it, expect } from 'vitest';
import { warmupSets, plateCalculator } from '../src/domain/plates';
import { recentResults } from '../src/domain/stats';
import type { LogEntry } from '../src/types';

describe('warmupSets', () => {
  it('строит лесенку к рабочему весу', () => {
    const sets = warmupSets(100, 20);
    expect(sets.length).toBe(4);
    expect(sets[0]).toMatchObject({ pct: 40, reps: 10 });
    expect(sets[1]).toMatchObject({ pct: 60, reps: 6 });
    expect(sets[2]).toMatchObject({ pct: 80, reps: 3 });
    expect(sets[3]).toMatchObject({ weight: 100, pct: 100, noteKey: 'plate.working' });
    // веса округлены к 2.5
    expect(sets[0].weight).toBe(52.5); // 20 + 80*0.4 = 52 → 52.5
    expect(sets[1].weight).toBe(67.5); // 68 → 67.5
  });

  it('лёгкий вес без разминки — сразу рабочий', () => {
    const sets = warmupSets(15, 20);
    expect(sets).toEqual([{ weight: 15, reps: 5, pct: 100, noteKey: 'plate.working' }]);
  });
});

describe('plateCalculator', () => {
  it('ровный вес: 100 кг с грифом 20', () => {
    const r = plateCalculator(100, 20);
    expect(r.perSide).toEqual([25, 15]); // 40 кг на сторону
    expect(r.total).toBe(100);
  });

  it('некратный вес округляется вниз по блинам', () => {
    const r = plateCalculator(102.5, 20);
    expect(r.perSide).toEqual([25, 15, 1.25]);
    expect(r.total).toBe(102.5);
  });

  it('меньше грифа — пусто', () => {
    const r = plateCalculator(10, 20);
    expect(r.perSide).toEqual([]);
    expect(r.total).toBe(20);
  });
});

describe('recentResults', () => {
  it('возвращает последние подходы от новых к старым', () => {
    const log: LogEntry[] = [
      { d: '2026-11-01', day: 'A', items: [{ n: 'Жим', w: 30, r: 8, s: 3, done: true }], finished: true },
      { d: '2026-11-08', day: 'A', items: [{ n: 'Жим', w: 32.5, r: 7, s: 3, done: true }], finished: true },
      { d: '2026-11-15', day: 'A', items: [{ n: 'Жим', w: 35, r: 6, s: 3, done: true }], finished: true },
    ];
    const r = recentResults(log, 'Жим', 2);
    expect(r).toEqual([
      { d: '2026-11-15', w: 35, r: 6 },
      { d: '2026-11-08', w: 32.5, r: 7 },
    ]);
  });
});

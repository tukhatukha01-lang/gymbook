import { describe, it, expect } from 'vitest';
import { dayTotal, mealTotal } from '../src/domain/diary';
import type { DiaryItem } from '../src/types';

const items: DiaryItem[] = [
  { n: 'Овсянка', g: 100, k: 88, p: 3, f: 1.7, c: 15 },
  { n: 'Яйцо', g: 100, k: 157, p: 12.7, f: 11.5, c: 0.7 },
];

describe('mealTotal', () => {
  it('суммирует КБЖУ', () => {
    const t = mealTotal(items);
    expect(t.k).toBeCloseTo(245);
    expect(t.p).toBeCloseTo(15.7);
    expect(t.f).toBeCloseTo(13.2);
    expect(t.c).toBeCloseTo(15.7);
  });
});

describe('dayTotal', () => {
  it('суммирует все приёмы дня', () => {
    const diary = { '2026-11-28': { b: items, l: [], d: [], s: [] } };
    expect(dayTotal(diary, '2026-11-28').k).toBeCloseTo(245);
  });

  it('пустой день даёт нули', () => {
    expect(dayTotal({}, '2026-11-28')).toEqual({ k: 0, p: 0, f: 0, c: 0 });
  });
});

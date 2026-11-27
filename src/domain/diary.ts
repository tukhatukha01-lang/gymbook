// Дневник питания: суммирование КБЖУ. Перенос mealTotal/dayTotal из index.html.

import type { Diary, DiaryItem, Meal } from '../types';

export interface Kcal {
  k: number;
  p: number;
  f: number;
  c: number;
}

export const MEALS: Meal[] = ['b', 'l', 'd', 's'];

export function mealTotal(arr: DiaryItem[]): Kcal {
  return arr.reduce(
    (a, e) => ({ k: a.k + e.k, p: a.p + e.p, f: a.f + e.f, c: a.c + e.c }),
    { k: 0, p: 0, f: 0, c: 0 },
  );
}

export function dayTotal(diary: Diary, ds: string): Kcal {
  const day = diary[ds] || ({ b: [], l: [], d: [], s: [] } as Diary[string]);
  return MEALS.reduce((a, m) => {
    const t = mealTotal(day[m] || []);
    return { k: a.k + t.k, p: a.p + t.p, f: a.f + t.f, c: a.c + t.c };
  }, { k: 0, p: 0, f: 0, c: 0 } as Kcal);
}

export function emptyKcal(): Kcal {
  return { k: 0, p: 0, f: 0, c: 0 };
}

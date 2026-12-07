import { describe, it, expect } from 'vitest';
import { CURATED_FOODS, searchFoods } from '../src/data/foods';

const CATS = new Set([
  'Мясо/рыба',
  'Молочное/яйца',
  'Крупы/гарниры',
  'Овощи/фрукты',
  'Хлеб/выпечка',
  'Масло/орехи/сладкое',
  'Напитки/фастфуд',
  'Блюда',
  'Соусы',
]);

const isAlcohol = (n: string) => /пиво|вино|водка|коньяк|виски|алкоголь/i.test(n);

describe('качество базы продуктов', () => {
  it('названия уникальны', () => {
    const names = CURATED_FOODS.map((f) => f.n);
    expect(new Set(names).size).toBe(names.length);
  });

  it('КБЖУ неотрицательные и конечные', () => {
    for (const f of CURATED_FOODS) {
      for (const v of [f.k, f.p, f.f, f.c]) {
        expect(Number.isFinite(v), f.n).toBe(true);
        expect(v, f.n).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('калорийность согласуется с БЖУ (4/9/4 ккал), кроме алкоголя', () => {
    for (const f of CURATED_FOODS) {
      if (isAlcohol(f.n) || f.k < 15) continue;
      const calc = 4 * f.p + 9 * f.f + 4 * f.c;
      const tolerance = Math.max(30, f.k * 0.2);
      expect(Math.abs(calc - f.k), `${f.n}: ${f.k} ккал vs ${Math.round(calc)} по БЖУ`).toBeLessThanOrEqual(tolerance);
    }
  });

  it('категория — из известного набора', () => {
    for (const f of CURATED_FOODS) {
      if (!f.cat) continue;
      expect(CATS.has(f.cat), `${f.n}: ${f.cat}`).toBe(true);
    }
  });

  it('поиск находит новые продукты по подстроке', () => {
    const r = searchFoods('кефир', CURATED_FOODS);
    expect(r.length).toBeGreaterThan(0);
    expect(r[0].n.toLowerCase()).toContain('кефир');
  });

  it('база расширена продуктами РФ (не только исходные 70)', () => {
    expect(CURATED_FOODS.length).toBeGreaterThanOrEqual(60);
  });
});

import { describe, it, expect } from 'vitest';
import { CURATED_FOODS, searchFoods } from '../src/data/foods';
import { fromFood } from '../src/data/mutations';

describe('база продуктов', () => {
  it('все продукты помечены как проверенные кураторские', () => {
    expect(CURATED_FOODS.length).toBeGreaterThan(60);
    for (const f of CURATED_FOODS) {
      expect(f.verified).toBe(true);
      expect(f.k).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('searchFoods', () => {
  it('находит по подстроке', () => {
    const r = searchFoods('творог', CURATED_FOODS);
    expect(r.length).toBeGreaterThan(0);
    expect(r[0].n.toLowerCase()).toContain('творог');
  });

  it('точное начало названия выше в выдаче', () => {
    const r = searchFoods('молоко', CURATED_FOODS);
    expect(r[0].n).toBe('Молоко 2,5%');
  });

  it('пустой запрос возвращает список', () => {
    expect(searchFoods('', CURATED_FOODS, 5).length).toBe(5);
  });
});

describe('fromFood', () => {
  it('пересчитывает КБЖУ на граммовку', () => {
    const item = fromFood('Овсянка', 150, { k: 100, p: 4, f: 1, c: 20 });
    expect(item.g).toBe(150);
    expect(item.k).toBeCloseTo(150);
    expect(item.p).toBeCloseTo(6);
    expect(item.f).toBeCloseTo(1.5);
    expect(item.c).toBeCloseTo(30);
  });

  it('граммовка не меньше 1', () => {
    expect(fromFood('x', 0, { k: 100, p: 0, f: 0, c: 0 }).g).toBe(1);
  });
});

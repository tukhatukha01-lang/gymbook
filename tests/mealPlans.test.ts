import { describe, it, expect } from 'vitest';
import { planTotals, planToDiary, planDeviation, foodByName, planFitScore, type MealPlanJson } from '../src/domain/mealPlans';
import { CURATED_FOODS } from '../src/data/foods';

// Фикстура на реальных продуктах базы GymBook.
const plan: MealPlanJson = {
  id: 'test-2000',
  name: 'Тестовый рацион 2000',
  goal: 'maintain',
  kcal: 2000,
  p: 120,
  f: 60,
  c: 220,
  meals: [
    { meal: 'b', items: [['Овсянка на воде', 250], ['Банан', 120]] },
    { meal: 'l', items: [['Куриная грудка (готовая)', 200], ['Гречка отварная', 200]] },
    { meal: 'd', items: [['Творог 5%', 200], ['Яблоко', 150]] },
  ],
};

describe('planTotals', () => {
  it('суммирует КБЖУ по продуктам базы', () => {
    const t = planTotals(plan, CURATED_FOODS);
    expect(t).not.toBeNull();
    expect(t!.k).toBeGreaterThan(0);
    expect(t!.p).toBeGreaterThan(0);
    expect(t!.f).toBeGreaterThan(0);
    expect(t!.c).toBeGreaterThan(0);
  });

  it('возвращает null, если продукта нет в базе', () => {
    const bad: MealPlanJson = { ...plan, meals: [{ meal: 'b', items: [['Несуществующий продукт', 100]] }] };
    expect(planTotals(bad, CURATED_FOODS)).toBeNull();
  });

  it('отклонение считается в процентах', () => {
    const t = planTotals(plan, CURATED_FOODS)!;
    const d = planDeviation(plan, t);
    expect(d.kcal).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(d.kcal)).toBe(true);
  });
});

describe('planToDiary', () => {
  it('разворачивает рацион в записи дневника по приёмам пищи', () => {
    const items = planToDiary(plan, CURATED_FOODS);
    expect(items).toHaveLength(6);
    expect(items[0].meal).toBe('b');
    expect(items[0].item.n).toBe('Овсянка на воде');
    expect(items[0].item.g).toBe(250);
    // КБЖУ пересчитано на граммовку, а не на 100 г
    expect(items[0].item.k).toBeCloseTo(220, 0);
  });

  it('пропускает отсутствующие продукты', () => {
    const bad: MealPlanJson = { ...plan, meals: [{ meal: 'b', items: [['Нет такого', 100]] }] };
    expect(planToDiary(bad, CURATED_FOODS)).toHaveLength(0);
  });
});

describe('вспомогательные', () => {
  it('foodByName ищет по точному названию', () => {
    expect(foodByName(CURATED_FOODS, 'Банан')?.n).toBe('Банан');
    expect(foodByName(CURATED_FOODS, 'банан')).toBeUndefined();
  });

  it('planFitScore — расстояние до нормы ккал', () => {
    expect(planFitScore(plan, 2100)).toBe(100);
  });
});

import { describe, it, expect } from 'vitest';
import { MEAL_PLANS } from '../src/data/mealPlans';
import { CURATED_FOODS } from '../src/data/foods';
import { planTotals, planDeviation } from '../src/domain/mealPlans';

const MEALS = new Set(['b', 'l', 'd', 's']);

describe('данные готовых рационов', () => {
  it('подключено 6–10 шаблонов с уникальными id', () => {
    expect(MEAL_PLANS.length).toBeGreaterThanOrEqual(6);
    expect(MEAL_PLANS.length).toBeLessThanOrEqual(10);
    const ids = MEAL_PLANS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('поля рационов валидны', () => {
    for (const p of MEAL_PLANS) {
      expect(['loss', 'maintain', 'gain']).toContain(p.goal);
      expect(p.kcal).toBeGreaterThan(1200);
      expect(p.kcal).toBeLessThanOrEqual(3500);
      for (const v of [p.p, p.f, p.c]) expect(v).toBeGreaterThanOrEqual(0);
      expect(p.meals.length).toBeGreaterThanOrEqual(2);
      for (const m of p.meals) {
        expect(MEALS.has(m.meal), `${p.id}: ${m.meal}`).toBe(true);
        expect(m.items.length).toBeGreaterThan(0);
        for (const [, grams] of m.items) expect(grams).toBeGreaterThan(0);
      }
    }
  });

  it('все продукты рационов есть в базе', () => {
    const names = new Set(CURATED_FOODS.map((f) => f.n));
    const missing: string[] = [];
    for (const p of MEAL_PLANS) {
      for (const m of p.meals) {
        for (const [name] of m.items) if (!names.has(name)) missing.push(`${p.id}: ${name}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('КБЖУ рационов сходится с заявленным (±5% ккал, ±10% макросы)', () => {
    const bad: string[] = [];
    for (const p of MEAL_PLANS) {
      const totals = planTotals(p, CURATED_FOODS);
      expect(totals, p.id).not.toBeNull();
      const d = planDeviation(p, totals!);
      if (d.kcal > 5) bad.push(`${p.id}: ккал ${Math.round(totals!.k)} vs ${p.kcal} (${d.kcal.toFixed(1)}%)`);
      if (d.p > 10) bad.push(`${p.id}: белки ${Math.round(totals!.p)} vs ${p.p}`);
      if (d.f > 10) bad.push(`${p.id}: жиры ${Math.round(totals!.f)} vs ${p.f}`);
      if (d.c > 10) bad.push(`${p.id}: углеводы ${Math.round(totals!.c)} vs ${p.c}`);
    }
    expect(bad).toEqual([]);
  });

  it('калорийность согласуется с БЖУ (4/9/4) у заявленных целей', () => {
    const bad: string[] = [];
    for (const p of MEAL_PLANS) {
      const calc = 4 * p.p + 9 * p.f + 4 * p.c;
      if (Math.abs(calc - p.kcal) > p.kcal * 0.1) bad.push(`${p.id}: ${p.kcal} vs ${Math.round(calc)}`);
    }
    expect(bad).toEqual([]);
  });
});

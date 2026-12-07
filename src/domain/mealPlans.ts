// Готовые шаблоны рационов (локально, без сервера): расчёт КБЖУ по базе продуктов
// и «сборка» рациона в дневник питания одним действием.

import type { DiaryItem, Food, Meal } from '../types';
import { fromFood } from '../data/mutations';

export interface PlanMeal {
  meal: Meal;
  /** [название продукта из базы, граммовка]. */
  items: [string, number][];
}

export interface MealPlanJson {
  id: string;
  name: string;
  goal: 'loss' | 'maintain' | 'gain';
  kcal: number;
  p: number;
  f: number;
  c: number;
  meals: PlanMeal[];
  source?: string;
  note?: string;
}

export interface PlanTotals {
  k: number;
  p: number;
  f: number;
  c: number;
}

/** Найти продукт по точному названию (база + пользовательские). */
export function foodByName(foods: Food[], name: string): Food | undefined {
  return foods.find((f) => f.n === name);
}

/**
 * Сумма КБЖУ рациона по базе продуктов.
 * null — если в базе нет какого-то продукта (шаблон нельзя собрать без потери данных).
 */
export function planTotals(plan: MealPlanJson, foods: Food[]): PlanTotals | null {
  const totals: PlanTotals = { k: 0, p: 0, f: 0, c: 0 };
  for (const m of plan.meals) {
    for (const [name, grams] of m.items) {
      const food = foodByName(foods, name);
      if (!food) return null;
      const item = fromFood(food.n, grams, food);
      totals.k += item.k;
      totals.p += item.p;
      totals.f += item.f;
      totals.c += item.c;
    }
  }
  return totals;
}

/** Отклонение фактических КБЖУ рациона от заявленных, % (для валидации шаблонов). */
export function planDeviation(plan: MealPlanJson, totals: PlanTotals): { kcal: number; p: number; f: number; c: number } {
  const dev = (fact: number, want: number) => (want > 0 ? Math.abs(fact - want) / want : 0);
  return {
    kcal: dev(totals.k, plan.kcal) * 100,
    p: dev(totals.p, plan.p) * 100,
    f: dev(totals.f, plan.f) * 100,
    c: dev(totals.c, plan.c) * 100,
  };
}

/** Развернуть рацион в записи дневника (с пересчётом КБЖУ на граммовку). */
export function planToDiary(plan: MealPlanJson, foods: Food[]): { meal: Meal; item: DiaryItem }[] {
  const out: { meal: Meal; item: DiaryItem }[] = [];
  for (const m of plan.meals) {
    for (const [name, grams] of m.items) {
      const food = foodByName(foods, name);
      if (!food) continue;
      out.push({ meal: m.meal, item: fromFood(food.n, grams, food) });
    }
  }
  return out;
}

/** Подходит ли рацион под цель и норму пользователя (для сортировки/подсказки). */
export function planFitScore(plan: MealPlanJson, goalKcal: number): number {
  return Math.abs(plan.kcal - goalKcal);
}

// Калькулятор калорий. Перенос текущей логики (Миффлин-Сан Жеор) плюс
// базовые формулы из ТЗ 3.1: Кетч-Макардл при известном проценте жира
// и пересчёт темпа (кг/нед) в дефицит/профицит ккал.

import type { Profile } from '../types';

export interface Macros {
  p: number; // белки, г
  f: number; // жиры, г
  c: number; // углеводы, г
  k: number; // итоговая калорийность, ккал
}

/** Базовый обмен по Миффлину-Сан Жеору. */
export function bmrMifflin(p: Profile): number {
  return p.sex === 'm'
    ? 10 * p.w + 6.25 * p.h - 5 * p.age + 5
    : 10 * p.w + 6.25 * p.h - 5 * p.age - 161;
}

/** Базовый обмен по Кетч-Макардлу (учитывает безжировую массу). */
export function bmrKatch(p: { w: number; bodyFat: number }): number {
  const lbm = p.w * (1 - p.bodyFat / 100);
  return 370 + 21.6 * lbm;
}

/** Базовый обмен: Кетч-Макардл при валидном проценте жира, иначе Миффлин. */
export function bmr(p: Profile): number {
  if (p.bodyFat != null && p.bodyFat > 0 && p.bodyFat < 100) {
    return bmrKatch({ w: p.w, bodyFat: p.bodyFat });
  }
  return bmrMifflin(p);
}

/** Поддерживающая калорийность (TDEE) с учётом активности. */
export function tdee(p: Profile): number {
  return bmr(p) * (Number(p.act) || 1.375);
}

/** Целевая калорийность по цели (как в текущем приложении). */
export function kcalTarget(p: Profile, kcalGoal?: number | null): number {
  if (kcalGoal) return Number(kcalGoal);
  const t = tdee(p);
  if (p.goal === 'loss') return Math.max(t * 0.8, p.sex === 'f' ? 1200 : 1500);
  if (p.goal === 'gain') return t * 1.12;
  return t;
}

/** Белки/жиры/углеводы по текущей модели (белок и жиры — в г на кг массы). */
export function macros(p: Profile, kcalGoal?: number | null): Macros {
  const k = kcalTarget(p, kcalGoal);
  const prot = (p.goal === 'loss' ? 2 : 1.8) * p.w;
  const fat = (p.goal === 'loss' ? 1 : 0.9) * p.w;
  const carb = Math.max(0, (k - prot * 4 - fat * 9) / 4);
  return { p: prot, f: fat, c: carb, k };
}

/**
 * ТЗ 3.1: цель задаётся темпом (кг в неделю, −1…+0.5), а не процентом.
 * Дефицит/профицит в ккал/день = темп × 7700 / 7.
 */
export function paceToKcalDelta(paceKgPerWeek: number): number {
  return (paceKgPerWeek * 7700) / 7;
}

/** Целевая калорийность по темпу с нижним ограничителем (не ниже 1200/1500). */
export function kcalTargetByPace(
  p: Profile,
  paceKgPerWeek: number,
  kcalGoal?: number | null,
): number {
  if (kcalGoal) return Number(kcalGoal);
  const floor = p.sex === 'f' ? 1200 : 1500;
  return Math.max(floor, tdee(p) + paceToKcalDelta(paceKgPerWeek));
}

// Калькулятор калорий. Перенос текущей логики (Миффлин-Сан Жеор) плюс
// базовые формулы из ТЗ 3.1: Кетч-Макардл при известном проценте жира
// и пересчёт темпа (кг/нед) в дефицит/профицит ккал.

import type { Goal, Profile } from '../types';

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

/* ===== ТЗ 3.1: темп и пресеты макросов ===== */

export type MacroPreset = 'balanced' | 'highProtein' | 'lowCarb';

export const PACE_MIN = -1;
export const PACE_MAX = 0.5;
export const PACE_STEP = 0.25;

/** Рекомендуемый темп изменения веса (кг/нед) по цели. */
export function defaultPace(goal: Goal): number {
  if (goal === 'loss') return -0.5;
  if (goal === 'gain') return 0.25;
  return 0;
}

/** Округление темпа до шага 0.25. */
export function roundPace(pace: number): number {
  return Math.round(pace / PACE_STEP) * PACE_STEP;
}

/**
 * Ограничители: темп в диапазоне [−1, +0.5] кг/нед и не быстрее 1% массы тела в неделю.
 */
export function clampPace(pace: number, weight: number): number {
  const p = roundPace(pace);
  const bw = Math.max(PACE_STEP, Math.floor((weight * 0.01) / PACE_STEP) * PACE_STEP);
  const min = Math.max(PACE_MIN, -bw);
  const max = Math.min(PACE_MAX, bw);
  return Math.min(max, Math.max(min, p));
}

const PRESETS: Record<MacroPreset, { p: number; f: number }> = {
  balanced: { p: 1.8, f: 0.9 },
  highProtein: { p: 2.2, f: 0.7 },
  lowCarb: { p: 2.0, f: 1.1 },
};

export const PRESET_LABELS: Record<MacroPreset, string> = {
  balanced: 'Сбалансированно',
  highProtein: 'Высокобелково',
  lowCarb: 'Низкоуглеводно',
};

/** Макросы (Б/Ж/У) по пресету: белки и жиры в г/кг, углеводы — остаток калорий. */
export function macrosByPreset(kcal: number, weight: number, preset: MacroPreset): Macros {
  const pp = PRESETS[preset];
  const p = pp.p * weight;
  const f = pp.f * weight;
  const c = Math.max(0, (kcal - p * 4 - f * 9) / 4);
  return { p, f, c, k: kcal };
}

/** Разная норма в дни тренировок/отдыха (по умолчанию +200 ккал в день тренировки). */
export function trainingDayKcal(kcal: number, isTraining: boolean, delta = 200): number {
  return isTraining ? kcal + delta : kcal;
}

/** Канонический план на день: темп по цели (кг/нед) + пресет макросов. */
export function dailyPlan(p: Profile, kcalGoal?: number | null, preset: MacroPreset = 'balanced'): Macros {
  return macrosByPreset(kcalTargetByPace(p, defaultPace(p.goal), kcalGoal), p.w, preset);
}

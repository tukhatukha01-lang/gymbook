// Инструменты тренировки: разминочные подходы и калькулятор блинов.
// Чистая логика без DOM — удобно тестировать. Подписи подходов — ключи i18n.

import type { TKey } from '../i18n';

export interface WarmupSet {
  weight: number;
  reps: number;
  pct: number; // проценты от рабочего веса (0–100)
  noteKey: TKey;
}

const roundPlates = (w: number): number => Math.round(w / 2.5) * 2.5;

/**
 * Разминочная лесенка к рабочему весу: 40% × 10, 60% × 6, 80% × 3, затем рабочий.
 * Веса округляются к шагу блинов 2.5 кг.
 */
export function warmupSets(working: number, barWeight = 20): WarmupSet[] {
  if (working <= barWeight) {
    return [{ weight: working, reps: 5, pct: 100, noteKey: 'plate.working' }];
  }
  const steps: [number, number, TKey][] = [
    [0.4, 10, 'plate.warmup'],
    [0.6, 6, 'plate.leading'],
    [0.8, 3, 'plate.leading'],
  ];
  const out: WarmupSet[] = [];
  for (const [pct, reps, noteKey] of steps) {
    const w = roundPlates(barWeight + (working - barWeight) * pct);
    if (w < barWeight) continue;
    out.push({ weight: w, reps, pct: Math.round(pct * 100), noteKey });
  }
  out.push({ weight: working, reps: 5, pct: 100, noteKey: 'plate.working' });
  return out;
}

export interface PlateResult {
  perSide: number[]; // блины на одну сторону (от больших к малым)
  total: number; // реально достижимый вес с этими блинами
}

/** Стандартный набор блинов, кг (на одну сторону). */
export const DEFAULT_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];

/**
 * Какие блины повесить на каждую сторону для целевого веса.
 * Вес на сторону округляется вниз до доступных блинов (шаг 1.25 кг).
 */
export function plateCalculator(target: number, barWeight = 20, plates: number[] = DEFAULT_PLATES): PlateResult {
  const smallest = plates[plates.length - 1] || 1.25;
  let remaining = Math.max(0, (target - barWeight) / 2);
  remaining = Math.floor(remaining / smallest) * smallest;
  const perSide: number[] = [];
  for (const p of plates) {
    while (remaining + 1e-6 >= p) {
      perSide.push(p);
      remaining = Math.round((remaining - p) * 100) / 100;
    }
  }
  const total = barWeight + perSide.reduce((a, b) => a + b, 0) * 2;
  return { perSide, total };
}

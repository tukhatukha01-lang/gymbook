// Движок прогрессии нагрузки. Чистый перенос логики из public/index.html
// (функции capMax / lastPerf / suggest / tonOf / tonnageOf / weekTonnage / weekKey)
// без глобального состояния и DOM, чтобы её можно было тестировать.

import type { ExerciseSlot, LogEntry, LogItem, Settings } from '../types';

export const STARTW: Record<string, number> = { bar: 30, db: 10, mach: 20, cable: 15, bw: 0 };
export const INC: Record<string, number> = { bar: 2.5, db: 2, mach: 5, cable: 2.5, bw: 0 };

export const rnd05 = (x: number): number => Math.round(x * 2) / 2;

/** Максимум повторений, ограниченный настройкой (1..50). */
export function capMax(maxR: number): number {
  return Math.max(1, Math.min(50, Number(maxR) || 16));
}

export interface LastPerf {
  w: number;
  r: number;
  s: number;
  d: string; // дата последней записи
}

/** Последняя выполненная запись упражнения (по всей истории, от новых к старым). */
export function lastPerf(log: LogEntry[], name: string): LastPerf | null {
  for (let i = log.length - 1; i >= 0; i--) {
    const it = (log[i].items || []).find((x) => x.n === name && x.done);
    if (it) return { w: +it.w, r: +it.r, s: +it.s, d: log[i].d };
  }
  return null;
}

export interface Suggestion {
  w: number;
  r: number;
  s: number;
  why: string;
}

/**
 * Предложение веса/повторений на текущую тренировку.
 * `week` — номер недели программы (используется для разгрузки).
 */
export function suggest(
  e: ExerciseSlot,
  log: LogEntry[],
  settings: Settings,
  week: number,
): Suggestion {
  const lp = lastPerf(log, e.n);
  const top = Math.min(e.maxR, capMax(settings.maxR));
  const timed = e.maxR > capMax(settings.maxR);
  let w: number;
  let r: number;
  let why: string;

  if (e.eq === 'bw') {
    w = 0;
    if (!lp) {
      r = Math.min(e.minR, e.maxR);
      why = 'первая тренировка — начни с минимума диапазона';
    } else if (timed) {
      r = lp.r;
      why = 'упражнение на время — держи результат или попробуй чуть дольше';
    } else if (lp.r >= top) {
      r = top;
      why = 'максимум повторений! Усложняй: рюкзак с весом, пауза, медленное опускание';
    } else {
      r = lp.r + 1;
      why = '+1 повторение: в прошлый раз ' + lp.r + '×' + lp.s;
    }
  } else if (!lp) {
    w = Number(e.w) || 0;
    r = e.minR;
    why = 'вес первой тренировки — поправь под себя';
  } else if (timed) {
    w = lp.w;
    r = lp.r;
    why = 'упражнение на время/минуты — по самочувствию';
  } else if (settings.mode === 'weight') {
    const weeks = Math.max(1, Math.floor((Date.now() - new Date(lp.d + 'T12:00:00').getTime()) / (7 * 864e5)));
    const pct = Number(settings.pct) || 2;
    w = rnd05(lp.w * (1 + (pct / 100) * weeks));
    r = Math.min(top, lp.r);
    why = '+' + pct + '% к весу (' + weeks + ' нед. с прошлой тренировки)';
  } else {
    // авто: повторения до максимума, затем вес
    if (lp.r >= top) {
      w = rnd05((lp.w + INC[e.eq]) || (lp.w + 2.5));
      r = e.minR;
      why = 'было ' + lp.r + ' (максимум) → вес +' + INC[e.eq] + ' кг, повторения сбрасываем';
    } else {
      w = lp.w;
      r = lp.r + 1;
      why = '+1 повторение: в прошлый раз ' + lp.r + '×' + lp.s + ' с ' + lp.w + ' кг';
    }
  }

  if (Number(settings.deload) && lp && !timed && week > 0 && week % 6 === 0) {
    w = rnd05((Number(w) || 0) * 0.9);
    why = 'неделя разгрузки: вес −10% для восстановления';
  }

  return { w, r, s: Number(e.sets), why };
}

export function tonOf(it: LogItem): number {
  return +it.w > 0 && it.done ? +it.w * +it.r * +it.s : 0;
}

export function tonnageOf(rec: { items?: LogItem[] }): number {
  return (rec.items || []).reduce((a, i) => a + tonOf(i), 0);
}

/** ISO-неделя вида '2026-W40'. */
export function weekKey(ds: string): string {
  const d = new Date(ds + 'T12:00:00');
  const t = new Date(d.valueOf());
  const day = (d.getDay() + 6) % 7;
  t.setDate(t.getDate() - day + 3);
  const f = new Date(t.getFullYear(), 0, 4);
  const wk = 1 + Math.round(((t.getTime() - f.getTime()) / 864e5 - 3 + ((f.getDay() + 6) % 7)) / 7);
  return t.getFullYear() + '-W' + String(wk).padStart(2, '0');
}

export function weekTonnage(log: LogEntry[], wk: string): number {
  return log.filter((h) => h.finished && weekKey(h.d) === wk).reduce((a, h) => a + tonnageOf(h), 0);
}

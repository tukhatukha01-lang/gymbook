// Движок прогрессии нагрузки. Чистый перенос логики из public/index.html
// (функции capMax / lastPerf / suggest / tonOf / tonnageOf / weekTonnage / weekKey)
// без глобального состояния и DOM, чтобы её можно было тестировать.

import type { ExerciseSlot, LogEntry, LogItem, Settings } from '../types';
import type { TKey } from '../i18n';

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

/** Последняя выполненная запись упражнения (по дате; порядок в логе не важен). */
export function lastPerf(log: LogEntry[], name: string): LastPerf | null {
  let best: { w: number; r: number; s: number; d: string } | null = null;
  for (const h of log) {
    const it = (h.items || []).find((x) => x.n === name && x.done);
    if (!it) continue;
    if (!best || h.d > best.d) best = { w: +it.w, r: +it.r, s: +it.s, d: h.d };
  }
  return best;
}

export interface Suggestion {
  w: number;
  r: number;
  s: number;
  /** Ключ i18n для короткого объяснения подсказки ('' — без подсказки). */
  why: TKey | '';
  /** Значения для подстановки в why. */
  whyVars?: Record<string, string | number>;
}

export interface Prefill {
  w: number;
  r: number;
  s: number;
  /** true — значения взяты из последнего подхода в истории. */
  fromHistory: boolean;
}

/**
 * Предзаполнение полей подхода (ТЗ A1): значения последнего подхода этого упражнения,
 * даже если он был N недель назад; для нового упражнения — стартовые из программы.
 */
export function prefill(e: ExerciseSlot, log: LogEntry[]): Prefill {
  const lp = lastPerf(log, e.n);
  const bodyweight = e.eq === 'bw';
  if (lp) return { w: bodyweight ? 0 : lp.w, r: lp.r, s: lp.s, fromHistory: true };
  return {
    w: bodyweight ? 0 : Number(e.w) || 0,
    r: Math.max(1, Math.min(e.minR || 1, e.maxR || e.minR || 1)),
    s: Math.max(1, Number(e.sets) || 1),
    fromHistory: false,
  };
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
  if (settings.showHint === 0) {
    return { w: e.eq === 'bw' ? 0 : lp?.w ?? e.w, r: lp?.r ?? e.minR, s: lp?.s ?? e.sets, why: '' };
  }
  const top = Math.min(e.maxR, capMax(settings.maxR));
  const timed = e.maxR > capMax(settings.maxR);
  let w: number;
  let r: number;
  let why: TKey;
  let whyVars: Record<string, string | number> | undefined;

  if (e.eq === 'bw') {
    w = 0;
    if (!lp) {
      r = Math.min(e.minR, e.maxR);
      why = 'why.firstBw';
    } else if (timed) {
      r = lp.r;
      why = 'why.bwTimed';
    } else if (lp.r >= top) {
      r = top;
      why = 'why.bwMax';
    } else {
      r = lp.r + 1;
      why = 'why.bwPlusRep';
      whyVars = { r: lp.r, s: lp.s };
    }
  } else if (!lp) {
    w = Number(e.w) || 0;
    r = e.minR;
    why = 'why.firstWeight';
  } else if (timed) {
    w = lp.w;
    r = lp.r;
    why = 'why.timed';
  } else if (settings.mode === 'weight') {
    const weeks = Math.max(1, Math.floor((Date.now() - new Date(lp.d + 'T12:00:00').getTime()) / (7 * 864e5)));
    const pct = Number(settings.pct) || 2;
    w = rnd05(lp.w * (1 + (pct / 100) * weeks));
    r = Math.min(top, lp.r);
    why = 'why.weightPct';
    whyVars = { pct, weeks };
  } else {
    // авто: повторения до максимума, затем вес
    if (lp.r >= top) {
      w = rnd05((lp.w + INC[e.eq]) || (lp.w + 2.5));
      r = e.minR;
      why = 'why.weightPlus';
      whyVars = { r: lp.r, inc: INC[e.eq] };
    } else {
      w = lp.w;
      r = lp.r + 1;
      why = 'why.plusRep';
      whyVars = { r: lp.r, s: lp.s, w: lp.w };
    }
  }

  if (Number(settings.deload) && lp && !timed && week > 0 && week % 6 === 0) {
    w = rnd05((Number(w) || 0) * 0.9);
    why = 'why.deload';
    whyVars = undefined;
  }

  return { w, r, s: Number(e.sets), why, whyVars };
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

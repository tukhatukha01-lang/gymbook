// Движок прогрессии нагрузки. Чистый перенос логики из public/index.html
// (функции capMax / lastPerf / suggest / tonOf / tonnageOf / weekTonnage / weekKey)
// без глобального состояния и DOM, чтобы её можно было тестировать.

import type { ExerciseSlot, LogEntry, LogItem, Settings } from '../types';
import type { TKey } from '../i18n';
import { itemSets, lastSet, itemVolume } from './sets';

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
  /** Запас повторов (RIR), если пользователь его отметил (opt-in). */
  rir?: number;
}

/** Последняя выполненная запись упражнения (по дате; порядок в логе не важен). */
export function lastPerf(log: LogEntry[], name: string): LastPerf | null {
  let best: { w: number; r: number; s: number; d: string; rir?: number } | null = null;
  for (const h of log) {
    const it = (h.items || []).find((x) => x.n === name && x.done);
    if (!it) continue;
    if (!best || h.d > best.d) {
      // Новый формат: берём последний подход и число подходов; старый — агрегаты w/r/s.
      const ls = lastSet(it);
      best = {
        w: ls ? +ls.w : +it.w,
        r: ls ? +ls.r : +it.r,
        s: Math.max(1, itemSets(it).length),
        d: h.d,
        rir: typeof it.rir === 'number' ? it.rir : undefined,
      };
    }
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
  /** Второй слой объяснения (G4): правило + прошлый результат. */
  whyDetail?: WhyDetail;
}

/** Двухслойное «почему»: факт из лога + правило + подсказка об отключении. */
export interface WhyDetail {
  /** Ключ правила, объясняющего решение. */
  rule: TKey;
  ruleVars?: Record<string, string | number>;
  /** Прошлый результат для «факта»: «50 кг × 6, 12 ноя». */
  prev?: LastPerf | null;
}

/** Сколько последних записей упражнения подряд не добрали до минимума повторений (G7). */
export function consecutiveMisses(log: LogEntry[], name: string, minR: number): number {
  const perfs = log
    .filter((h) => (h.items || []).some((i) => i.n === name && i.done))
    .sort((a, b) => a.d.localeCompare(b.d));
  let misses = 0;
  for (let i = perfs.length - 1; i >= 0; i--) {
    const it = perfs[i].items.find((x) => x.n === name && x.done)!;
    if (+it.r >= minR) break;
    misses++;
  }
  return misses;
}

export interface Prefill {
  w: number;
  r: number;
  s: number;
  /** true — значения взяты из последнего подхода в истории. */
  fromHistory: boolean;
  /** Дата последнего подхода (для строки «прошлый раз»). */
  d?: string;
}

/**
 * Предзаполнение полей подхода (ТЗ A1): значения последнего подхода этого упражнения,
 * даже если он был N недель назад; для нового упражнения — стартовые из программы.
 */
export function prefill(e: ExerciseSlot, log: LogEntry[]): Prefill {
  const lp = lastPerf(log, e.n);
  const bodyweight = e.eq === 'bw';
  if (lp) return { w: bodyweight ? 0 : lp.w, r: lp.r, s: lp.s, fromHistory: true, d: lp.d };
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
  const hintOff = settings.showHint === 0 || settings.hintLevel === 'off';
  if (hintOff) {
    return { w: e.eq === 'bw' ? 0 : lp?.w ?? e.w, r: lp?.r ?? e.minR, s: lp?.s ?? e.sets, why: '' };
  }
  const top = Math.min(e.maxR, capMax(settings.maxR));
  const timed = e.maxR > capMax(settings.maxR);
  const sets = Math.max(1, Number(e.sets) || 1);
  let w: number;
  let r: number;
  let s = sets;
  let why: TKey;
  let whyVars: Record<string, string | number> | undefined;
  let whyDetail: WhyDetail | undefined;

  if (e.eq === 'bw') {
    w = 0;
    if (!lp) {
      r = Math.min(e.minR, e.maxR);
      why = 'why.firstBw';
      whyDetail = { rule: 'why.rule.first' };
    } else if (timed) {
      r = lp.r;
      why = 'why.bwTimed';
      whyDetail = { rule: 'why.rule.timed', prev: lp };
    } else if (lp.r >= top) {
      r = top;
      why = 'why.bwMax';
      whyDetail = { rule: 'why.rule.bwMax', prev: lp };
    } else {
      r = lp.r + 1;
      why = 'why.bwPlusRep';
      whyVars = { r: lp.r, s: lp.s };
      whyDetail = { rule: 'why.rule.plusRep', prev: lp };
    }
  } else if (!lp) {
    w = Number(e.w) || 0;
    r = e.minR;
    why = 'why.firstWeight';
    whyDetail = { rule: 'why.rule.first' };
  } else if (timed) {
    w = lp.w;
    r = lp.r;
    why = 'why.timed';
    whyDetail = { rule: 'why.rule.timed', prev: lp };
  } else if (settings.microDeload !== 0 && consecutiveMisses(log, e.n, e.minR) >= 3) {
    // G7: три провала подряд — точечная разгрузка упражнения.
    w = rnd05(lp.w * 0.9);
    r = e.minR;
    s = Math.max(1, sets - 1);
    why = 'why.microDeload';
    whyVars = { w };
    whyDetail = { rule: 'why.rule.microDeload', prev: lp };
  } else if (lp.r < e.minR) {
    // G2: не дотянул до минимума — снижаем вес, а не повторяем «долбёжку».
    w = rnd05(Math.max(INC[e.eq] || 2.5, lp.w * 0.95));
    r = e.minR;
    why = 'why.missed';
    whyVars = { r: lp.r, minR: e.minR, w };
    whyDetail = { rule: 'why.rule.missed', prev: lp, ruleVars: { minR: e.minR } };
  } else {
    // G3: возврат после долгого перерыва в упражнении.
    const days = Math.max(0, Math.floor((Date.now() - new Date(lp.d + 'T12:00:00').getTime()) / 864e5));
    const afterBreak = settings.returnAfterBreak !== 0 && days >= 10;
    if (afterBreak) {
      const factor = days >= 21 ? 0.85 : 0.9;
      w = rnd05(lp.w * factor);
      r = e.minR;
      s = days >= 21 ? Math.max(1, sets - 1) : sets;
      why = 'why.afterBreak';
      whyVars = { days, w, prevW: lp.w };
      whyDetail = { rule: 'why.rule.afterBreak', prev: lp, ruleVars: { days } };
    } else if (settings.mode === 'weight') {
      const weeks = Math.max(1, Math.floor((Date.now() - new Date(lp.d + 'T12:00:00').getTime()) / (7 * 864e5)));
      const pct = Number(settings.pct) || 2;
      w = rnd05(lp.w * (1 + (pct / 100) * weeks));
      r = Math.min(top, lp.r);
      why = 'why.weightPct';
      whyVars = { pct, weeks };
      whyDetail = { rule: 'why.rule.weightPct', prev: lp, ruleVars: { pct } };
    } else {
      // авто: повторения до максимума, затем вес
      if (lp.r >= top) {
        const inc = INC[e.eq] || 2.5;
        const jump = inc / Math.max(1, lp.w);
        const bridge = Math.min(lp.r + 1, top + 3);
        if (settings.smartStep === 0) {
          // Классический режим: вес +шаг, повторы сразу в минимум.
          w = rnd05(lp.w + inc);
          r = e.minR;
          why = 'why.weightPlus';
          whyVars = { r: lp.r, inc };
          whyDetail = { rule: 'why.rule.weightStep', prev: lp, ruleVars: { inc } };
        } else if (jump > 0.1 && bridge > lp.r) {
          // G1: шаг весом больше 10% — сначала добираем повторы, вес не трогаем.
          w = lp.w;
          r = bridge;
          why = 'why.bridgeReps';
          whyVars = { pct: Math.round(jump * 100), r: bridge, prevR: lp.r };
          whyDetail = { rule: 'why.rule.bridge', prev: lp, ruleVars: { pct: Math.round(jump * 100) } };
        } else {
          // Малый шаг: повышаем вес, повторы — расчётные, а не сразу минимум.
          w = rnd05(lp.w + inc);
          const estR = Math.max(e.minR, Math.min(top, Math.round(((lp.w * lp.r) / Math.max(1, w)) * 0.97)));
          r = estR;
          why = 'why.weightStep';
          whyVars = { inc, pct: Math.round(jump * 100), r: estR };
          whyDetail = { rule: 'why.rule.weightStep', prev: lp, ruleVars: { inc } };
        }
      } else {
        w = lp.w;
        r = lp.r + 1;
        why = 'why.plusRep';
        whyVars = { r: lp.r, s: lp.s, w: lp.w };
        whyDetail = { rule: 'why.rule.plusRep', prev: lp };
      }
    }
  }

  if (Number(settings.deload) && lp && !timed && week > 0 && week % 6 === 0) {
    w = rnd05((Number(w) || 0) * 0.9);
    r = e.minR;
    why = 'why.deload';
    whyVars = { w };
    whyDetail = { rule: 'why.rule.deload', prev: lp };
  }

  // RIR (opt-in): отметка запаса повторов корректирует шаг прогрессии.
  if (settings.rir === 1 && lp && typeof lp.rir === 'number' && !timed && e.eq !== 'bw' && why !== 'why.deload') {
    if (lp.rir >= 3) {
      if (lp.r >= top) {
        w = rnd05(lp.w + (INC[e.eq] || 2.5));
        r = e.minR;
      } else {
        w = lp.w;
        r = Math.min(top, lp.r + 1);
      }
      why = 'why.rirEasy';
      whyVars = { rir: lp.rir };
      whyDetail = { rule: 'why.rule.rirEasy', prev: lp };
    } else if (lp.rir <= 1) {
      w = lp.w;
      r = Math.min(top, Math.max(e.minR, lp.r));
      why = 'why.rirHard';
      whyVars = { rir: lp.rir };
      whyDetail = { rule: 'why.rule.rirHard', prev: lp };
    }
  }

  return { w, r, s, why, whyVars, whyDetail };
}

/** Объём подхода с учётом посерийной записи (сумма вес×повторы выполненных подходов). */
export function tonOf(it: LogItem): number {
  return itemVolume(it);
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

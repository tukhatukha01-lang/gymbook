// Аналитика тренировок: чистые агрегаты для тренерских отчётов и экрана прогресса.
// Никакого DOM, localStorage, сети и i18n — только данные и числа.
// Источник истины по подходу — setsLog; старый формат (w/r/s) разворачивается через
// itemSets, поэтому агрегаты совместимы с записями до посерийного лога.

import type { LogEntry, LogItem } from '../types';
import { itemSets, itemVolume } from './sets';
import { oneRepMax } from './stats';
import { tonnageOf, weekKey } from './progression';
import { dkey } from './dates';

/** Группа мышц, если упражнение не удалось сопоставить с программой/каталогом. */
export const UNCLASSIFIED = 'Unclassified';

export interface WeekSeriesPoint {
  /** ISO-неделя вида '2026-W50'. */
  week: string;
  /** Понедельник недели, ISO-дата. */
  from: string;
  tonnage: number;
  sessions: number;
}

export interface MuscleVolume {
  muscle: string;
  /** Выполненные подходы (в том числе с собственным весом). */
  sets: number;
  /** Тоннаж; для упражнений с весом тела — 0. */
  tonnage: number;
}

/** Как сопоставить название упражнения с группой мышц. Возвращает null — «не знаю». */
export type MuscleResolver = (exercise: string) => string | null | undefined;

/** Понедельник недели, в которой лежит дата (локальный календарь). */
function mondayOf(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}

/** Детерминированное сравнение строк по коду символа (без зависимости от locale рантайма). */
function cmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Тоннаж и число тренировок по неделям: от старых к новым, до `weeks` точек
 * (максимум 104 недели — защита от нечисловых и огромных значений).
 * `end` фиксирует «сегодня»: записи позже `end` в текущую неделю не попадают.
 */
export function weekTonnageSeries(log: LogEntry[], weeks = 8, end: Date = new Date()): WeekSeriesPoint[] {
  // Не-finite и огромные значения не должны вешать цикл или выделять память без предела.
  const n = !Number.isFinite(weeks) ? 0 : Math.min(104, Math.max(0, Math.floor(weeks)));
  if (!n) return [];
  const endIso = dkey(end);
  const lastMonday = mondayOf(end);
  const out: WeekSeriesPoint[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const from = new Date(lastMonday);
    from.setDate(from.getDate() - 7 * i);
    const iso = dkey(from);
    const week = weekKey(iso);
    const entries = log.filter((h) => h.finished && h.d <= endIso && weekKey(h.d) === week);
    out.push({
      week,
      from: iso,
      tonnage: entries.reduce((a, h) => a + tonnageOf(h), 0),
      sessions: entries.length,
    });
  }
  return out;
}

/** Выполненные подходы записи: подход без повторов не считается сделанным. */
export function hardSets(item: Pick<LogItem, 'setsLog' | 'w' | 'r' | 's' | 'done'> | null | undefined): number {
  if (!item || !item.done) return 0;
  return itemSets(item).filter((s) => +s.r > 0).length;
}

/** Сумма выполненных подходов за ISO-неделю. */
export function weekHardSets(log: LogEntry[], week: string): number {
  return log
    .filter((h) => h.finished && weekKey(h.d) === week)
    .reduce((a, h) => a + (h.items || []).reduce((x, it) => x + hardSets(it), 0), 0);
}

/**
 * Объём по группам мышц за неделю: подходы и тоннаж.
 * `resolve` — функция приложения (программа/библиотека упражнений); без неё всё
 * неизвестное уходит в `Unclassified`, а не теряется.
 */
export function muscleVolumeByWeek(log: LogEntry[], week: string, resolve?: MuscleResolver): MuscleVolume[] {
  const acc = new Map<string, MuscleVolume>();
  for (const h of log) {
    if (!h.finished || weekKey(h.d) !== week) continue;
    for (const it of h.items || []) {
      const sets = hardSets(it);
      if (!sets) continue;
      const muscle = (resolve && resolve(it.n)) || UNCLASSIFIED;
      const cur = acc.get(muscle) || { muscle, sets: 0, tonnage: 0 };
      cur.sets += sets;
      cur.tonnage += itemVolume(it);
      acc.set(muscle, cur);
    }
  }
  return [...acc.values()].sort((a, b) => b.sets - a.sets || b.tonnage - a.tonnage || cmp(a.muscle, b.muscle));
}

/** Лучший расчётный 1ПМ по каждому упражнению (Эппли, округление 0.5). */
export function e1rmByExercise(log: LogEntry[]): Record<string, number> {
  // Object.create(null): имена вида __proto__/constructor не должны попадать в прототип.
  const best = Object.create(null) as Record<string, number>;
  for (const h of log) {
    if (!h.finished) continue;
    for (const it of h.items || []) {
      if (!it.done) continue;
      for (const s of itemSets(it)) {
        const e = oneRepMax(+s.w, +s.r);
        if (e > (best[it.n] ?? 0)) best[it.n] = e;
      }
    }
  }
  return best;
}

/** Доля выполненных от запланированных, 0..1. Нет плана или нечисло — null, а не деление на ноль. */
export function adherence(planned: number, completed: number): number | null {
  if (!Number.isFinite(planned) || !Number.isFinite(completed)) return null;
  const p = Math.floor(planned);
  if (!(p > 0)) return null;
  const c = Math.max(0, Math.min(p, Math.floor(completed)));
  return c / p;
}

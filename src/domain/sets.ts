// Посерийная запись подходов: чистые функции над LogItem.
// Новый формат — item.setsLog (каждый подход со своим весом/повторами).
// Старый формат (item.w/r/s без setsLog) трактуется как s одинаковых подходов —
// так статистика и бэкапы остаются совместимыми.

import type { LogItem, SetEntry } from '../types';

export const MAX_SETS = 20;
/** DATA-3: границы, чтобы в базу не попадали абсурдные значения. */
export const MAX_WEIGHT = 1000;
export const MAX_REPS = 999;
export const MAX_GRAMS = 5000;

/** Подходы записи: новый формат или развёрнутый старый (s одинаковых подходов). */
export function itemSets(item: Pick<LogItem, 'setsLog' | 'w' | 'r' | 's'> | null | undefined): SetEntry[] {
  if (!item) return [];
  // Пустой массив — «подходов ещё нет»; undefined — старый формат (разворачиваем s подходов).
  if (Array.isArray(item.setsLog)) return item.setsLog;
  const n = Math.max(1, Math.min(MAX_SETS, Number(item.s) || 1));
  return Array.from({ length: n }, () => ({ w: +item.w || 0, r: +item.r || 0 }));
}

/** Объём записи: сумма вес×повторы по подходам (только для выполненного упражнения). */
export function itemVolume(item: Pick<LogItem, 'setsLog' | 'w' | 'r' | 's' | 'done'> | null | undefined): number {
  if (!item || !item.done) return 0;
  return itemSets(item).reduce((a, set) => a + (+set.w > 0 ? +set.w * +set.r : 0), 0);
}

/** Лучший подход по расчётному 1ПМ (для рекордов и графиков). */
export function bestSet(item: Pick<LogItem, 'setsLog' | 'w' | 'r' | 's'> | null | undefined): SetEntry | null {
  const sets = itemSets(item).filter((x) => +x.w > 0 && +x.r > 0);
  if (!sets.length) return null;
  return sets.reduce((best, cur) => (cur.w * (1 + cur.r / 30) > best.w * (1 + best.r / 30) ? cur : best));
}

/** Последний подход — для подсказок и «прошлый раз». */
export function lastSet(item: Pick<LogItem, 'setsLog' | 'w' | 'r' | 's'> | null | undefined): SetEntry | null {
  const sets = itemSets(item);
  return sets.length ? sets[sets.length - 1] : null;
}

/** Добавить подход (с ограничением MAX_SETS и границами веса/повторов). */
export function addSet(item: LogItem, set: SetEntry): LogItem {
  const sets = itemSets(item).slice(0, MAX_SETS - 1);
  const next = [
    ...sets,
    {
      w: Math.max(0, Math.min(MAX_WEIGHT, +set.w || 0)),
      r: Math.max(0, Math.min(MAX_REPS, +set.r || 0)),
    },
  ];
  return syncAggregates({ ...item, setsLog: next });
}

/** Изменить подход по индексу (с границами). */
export function updateSet(item: LogItem, index: number, patch: Partial<SetEntry>): LogItem {
  const sets = itemSets(item).map((s, i) =>
    i === index
      ? {
          w: Math.max(0, Math.min(MAX_WEIGHT, +(patch.w ?? s.w) || 0)),
          r: Math.max(0, Math.min(MAX_REPS, +(patch.r ?? s.r) || 0)),
        }
      : s,
  );
  return syncAggregates({ ...item, setsLog: sets });
}

/** Удалить подход по индексу. */
export function removeSet(item: LogItem, index: number): LogItem {
  const sets = itemSets(item).filter((_, i) => i !== index);
  return syncAggregates({ ...item, setsLog: sets });
}

/** Агрегаты w/r/s = последний подход и число подходов (для старого кода и экспорта). */
export function syncAggregates(item: LogItem): LogItem {
  const sets = item.setsLog || [];
  if (!sets.length) return { ...item, w: 0, r: 0, s: 0 };
  const last = sets[sets.length - 1];
  return { ...item, w: +last.w, r: +last.r, s: sets.length };
}

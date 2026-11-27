import type { LogEntry } from '../types';
import { tonnageOf, weekKey, weekTonnage } from './progression';
import { dkey } from './dates';

/** Тоннаж за конкретный день. */
export function dayVolume(log: LogEntry[], ds: string): number {
  const rec = log.find((h) => h.d === ds);
  return rec ? tonnageOf(rec) : 0;
}

/** Тоннаж завершённых тренировок начиная с даты (включительно). */
export function rangeVolume(log: LogEntry[], from: string): number {
  return log.filter((h) => h.finished && h.d >= from).reduce((a, h) => a + tonnageOf(h), 0);
}

/** Сколько недель подряд были тренировки (текущая пустая неделя серию не рвёт). */
export function weekStreak(log: LogEntry[]): number {
  let n = 0;
  for (let i = 0; i < 26; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i * 7);
    const wk = weekKey(dkey(d));
    if (weekTonnage(log, wk) > 0) n++;
    else if (i === 0) continue; // текущая неделя ещё может быть пустой
    else break;
  }
  return n;
}

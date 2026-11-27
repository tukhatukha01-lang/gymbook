// Домен тренировки: ключи слотов, поиск записи, номер недели.
// Перенос логики из public/index.html (workoutSlotKey / findWorkoutItem / weekNo).

import type { LogEntry, LogItem } from '../types';

export function weekNo(progStart: string): number {
  if (!progStart) return 1;
  const days = (Date.now() - new Date(progStart + 'T12:00:00').getTime()) / 864e5;
  return Math.max(1, Math.floor(days / 7) + 1);
}

/** Стабильный ключ слота упражнения (совместим с текущей версией). */
export function workoutSlotKey(
  programName: string,
  dayIndex: number,
  dayName: string,
  exerciseName: string,
  exerciseIndex: number,
): string {
  return [programName, dayIndex, dayName, exerciseName, exerciseIndex].join('::');
}

/** Поиск записи упражнения: по ключу слота, затем по старому ключу без k. */
export function findItem(
  entry: LogEntry | undefined,
  key: string,
  name: string,
  dayName: string,
): LogItem | null {
  if (!entry) return null;
  const items = entry.items || [];
  return (
    items.find((i) => i.k === key) ||
    items.find((i) => !i.k && i.n === name && (i.day === dayName || !i.day)) ||
    null
  );
}

/** Запись тренировки за сегодня (если есть). */
export function todayEntry(log: LogEntry[], today: string): LogEntry | undefined {
  return log.find((h) => h.d === today);
}

// Мутации тренировки: возвращают новую копию DB, не трогая исходник.
// Совместимы с текущей моделью localStorage (ключ слота, день тренировки).

import type { DB, LogEntry, LogItem } from '../types';
import { findItem } from '../domain/workout';

export type WorkoutField = 'w' | 'r' | 's';

interface ItemDefaults {
  w: number;
  r: number;
  s: number;
}

function withTodayEntry(db: DB, today: string, fn: (entry: LogEntry) => void): DB {
  const log = db.log.slice();
  const idx = log.findIndex((h) => h.d === today);
  let entry: LogEntry;
  if (idx >= 0) {
    entry = { ...log[idx], items: (log[idx].items || []).map((i) => ({ ...i })) };
    log[idx] = entry;
  } else {
    entry = { d: today, day: '', items: [], finished: false };
    log.push(entry);
  }
  fn(entry);
  return { ...db, log };
}

function withItem(
  entry: LogEntry,
  key: string,
  name: string,
  dayName: string,
  defaults: ItemDefaults,
): LogItem {
  let it = findItem(entry, key, name, dayName);
  if (!it) {
    it = { k: key, n: name, day: dayName, w: defaults.w, r: defaults.r, s: defaults.s, done: false };
    entry.items.push(it);
  } else if (!it.k) {
    it.k = key;
  }
  return it;
}

/** Обновить одно поле (вес/повторы/подходы), создав запись при необходимости. */
export function setWorkoutField(
  db: DB,
  today: string,
  key: string,
  name: string,
  dayName: string,
  sets: number,
  field: WorkoutField,
  value: number,
): DB {
  return withTodayEntry(db, today, (entry) => {
    const it = withItem(entry, key, name, dayName, { w: 0, r: 0, s: sets });
    if (field === 'w') it.w = Math.max(0, value);
    else if (field === 'r') it.r = Math.max(0, value);
    else it.s = Math.max(1, value);
  });
}

/** Отметить упражнение выполненным / снять отметку. */
export function toggleWorkoutDone(
  db: DB,
  today: string,
  key: string,
  name: string,
  dayName: string,
  defaults: ItemDefaults,
): DB {
  return withTodayEntry(db, today, (entry) => {
    const it = withItem(entry, key, name, dayName, defaults);
    it.done = !it.done;
    it.day = it.done ? dayName : '';
  });
}

/** Завершить тренировку за сегодня. */
export function finishWorkout(db: DB, today: string): DB {
  const next = withTodayEntry(db, today, (entry) => {
    const done = (entry.items || []).filter((i) => i.done);
    entry.finished = true;
    const days = [...new Set(done.map((i) => i.day).filter(Boolean))];
    entry.day = days.join(' + ');
  });
  return { ...next, onb: { ...next.onb, work: 1 } };
}

export function setActiveDay(db: DB, dayIndex: number): DB {
  return { ...db, activeDay: dayIndex };
}

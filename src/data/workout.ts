// Мутации тренировки: возвращают новую копию DB, не трогая исходник.
// Совместимы с текущей моделью localStorage (ключ слота, день тренировки).

import type { DB, LogEntry, LogItem } from '../types';
import { findItem } from '../domain/workout';
import { addSet, updateSet, removeSet, syncAggregates } from '../domain/sets';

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
  defaults: ItemDefaults = { w: 0, r: 0, s: sets },
): DB {
  return withTodayEntry(db, today, (entry) => {
    const it = withItem(entry, key, name, dayName, defaults);
    if (field === 'w') it.w = Math.max(0, value);
    else if (field === 'r') it.r = Math.max(0, value);
    else it.s = Math.max(1, value);
  });
}

/** Отметить запас повторов (RIR) в подходе; null — убрать отметку. */
export function setRir(db: DB, today: string, key: string, name: string, dayName: string, rir: number | null): DB {
  return withTodayEntry(db, today, (entry) => {
    const it = withItem(entry, key, name, dayName, { w: 0, r: 0, s: 1 });
    if (rir == null) delete it.rir;
    else it.rir = Math.max(0, Math.min(5, Math.round(rir)));
  });
}

/** Замена упражнения «на сегодня»: null — вернуть исходное. Программа не меняется. */
export function setSwap(db: DB, baseKey: string, swapName: string | null): DB {
  const swaps = { ...(db.swaps || {}) };
  if (swapName) swaps[baseKey] = swapName;
  else delete swaps[baseKey];
  return { ...db, swaps };
}

/** Заметка к упражнению (локально): пустая строка удаляет заметку. */
export function setExerciseNote(db: DB, name: string, text: string): DB {
  const notes = { ...(db.notes || {}) };
  const trimmed = text.trim();
  if (trimmed) notes[name] = trimmed;
  else delete notes[name];
  return { ...db, notes };
}

/** Добавить подход к упражнению (посерийная запись). Записанный подход отмечает упражнение. */
export function addWorkoutSet(
  db: DB,
  today: string,
  key: string,
  name: string,
  dayName: string,
  set: { w: number; r: number },
): DB {
  return withTodayEntry(db, today, (entry) => {
    const existed = !!findItem(entry, key, name, dayName);
    const it = withItem(entry, key, name, dayName, { w: set.w, r: set.r, s: 1 });
    if (!existed) it.setsLog = []; // новый формат: подходы добавляются по одному
    const next = addSet(it, set);
    it.setsLog = next.setsLog;
    it.w = next.w;
    it.r = next.r;
    it.s = next.s;
    it.done = true;
    it.day = dayName;
  });
}

/** Изменить вес/повторы конкретного подхода. */
export function updateWorkoutSet(
  db: DB,
  today: string,
  key: string,
  name: string,
  dayName: string,
  index: number,
  patch: { w?: number; r?: number },
): DB {
  return withTodayEntry(db, today, (entry) => {
    const it = withItem(entry, key, name, dayName, { w: 0, r: 0, s: 1 });
    const next = updateSet(it, index, patch);
    it.setsLog = next.setsLog;
    it.w = next.w;
    it.r = next.r;
    it.s = next.s;
  });
}

/** Удалить подход; если подходов не осталось — убрать запись упражнения. */
export function removeWorkoutSet(
  db: DB,
  today: string,
  key: string,
  name: string,
  dayName: string,
  index: number,
): DB {
  return withTodayEntry(db, today, (entry) => {
    const it = withItem(entry, key, name, dayName, { w: 0, r: 0, s: 1 });
    const next = removeSet(it, index);
    if (!next.setsLog || !next.setsLog.length) {
      entry.items = entry.items.filter((x) => x !== it);
      return;
    }
    it.setsLog = next.setsLog;
    syncToItem(it, next);
  });
}

function syncToItem(target: LogItem, source: LogItem): void {
  target.setsLog = source.setsLog;
  target.w = source.w;
  target.r = source.r;
  target.s = source.s;
}

/** Записать вес/повторы/подходы разом (применение подсказки прогрессии). */
export function setWorkoutValues(
  db: DB,
  today: string,
  key: string,
  name: string,
  dayName: string,
  values: ItemDefaults,
): DB {
  return withTodayEntry(db, today, (entry) => {
    const it = withItem(entry, key, name, dayName, values);
    it.w = Math.max(0, values.w);
    it.r = Math.max(0, values.r);
    it.s = Math.max(1, values.s);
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
    const existed = !!findItem(entry, key, name, dayName);
    const it = withItem(entry, key, name, dayName, defaults);
    if (!existed && !it.setsLog?.length) {
      // Совместимость: первое нажатие «выполнено» записывает один подход из подсказки.
      it.setsLog = [{ w: Math.max(0, +defaults.w || 0), r: Math.max(0, +defaults.r || 0) }];
      const synced = syncAggregates(it);
      it.w = synced.w;
      it.r = synced.r;
      it.s = synced.s;
    }
    it.done = !it.done;
    it.day = it.done ? dayName : '';
  });
}

/** Удалить запись упражнения за сегодня (снять отметку и убрать из лога дня). */
export function removeWorkoutItem(db: DB, today: string, key: string, name: string, dayName: string): DB {
  const idx = db.log.findIndex((h) => h.d === today);
  if (idx < 0) return db;
  const entry = db.log[idx];
  const it = findItem(entry, key, name, dayName);
  if (!it) return db;
  const log = db.log.slice();
  log[idx] = { ...entry, items: (entry.items || []).filter((i) => i !== it) };
  return { ...db, log };
}

/** Вернуть ранее удалённый элемент дня — точечный undo (UNDO-1/2/3). */
export function restoreWorkoutItem(db: DB, today: string, item: LogItem): DB {
  const idx = db.log.findIndex((h) => h.d === today);
  if (idx < 0) return db;
  const entry = db.log[idx];
  // UNDO-3: в завершённую тренировку ничего не возвращаем — она неизменяема.
  if (entry.finished) return db;
  const items = entry.items || [];
  // UNDO-2: дубль по ссылке не ловил «удалил → записал заново → отменить»: сравниваем слот.
  if (items.some((i) => i === item || (i.k && i.k === item.k && i.n === item.n))) return db;
  const log = db.log.slice();
  log[idx] = { ...entry, items: [...items, item] };
  return { ...db, log };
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

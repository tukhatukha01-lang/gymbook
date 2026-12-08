// Мутации дневника питания: возвращают новую копию DB, не трогая исходник.

import type { DB, DiaryEntry, DiaryItem, Meal, Program, Profile } from '../types';
import { todayKey } from '../domain/dates';
import { workoutSlotKey } from '../domain/workout';

export function ensureDiaryEntry(db: DB, date: string): DiaryEntry {
  return db.diary[date] || { b: [], l: [], d: [], s: [] };
}

export function addDiaryItem(db: DB, date: string, meal: Meal, item: DiaryItem): DB {
  const entry = ensureDiaryEntry(db, date);
  return {
    ...db,
    diary: { ...db.diary, [date]: { ...entry, [meal]: [...entry[meal], item] } },
  };
}

export function removeDiaryItem(db: DB, date: string, meal: Meal, index: number): DB {
  const entry = ensureDiaryEntry(db, date);
  const next = entry[meal].slice();
  next.splice(index, 1);
  return { ...db, diary: { ...db.diary, [date]: { ...entry, [meal]: next } } };
}

/** Еда из Food + граммовка: пересчёт КБЖУ на указанный вес (1..5000 г). */
export function fromFood(name: string, grams: number, per100: { k: number; p: number; f: number; c: number }): DiaryItem {
  const g = Math.max(1, Math.min(5000, Number.isFinite(grams) ? grams : 100));
  const k = (per100.k * g) / 100;
  const p = (per100.p * g) / 100;
  const f = (per100.f * g) / 100;
  const c = (per100.c * g) / 100;
  return { n: name, g, k, p, f, c };
}

/** Начать новую программу: ставим программу, обнуляем неделю и активный день. */
export function applyProgram(db: DB, program: Program): DB {
  return {
    ...db,
    program,
    progStart: todayKey(),
    activeDay: 0,
    onb: { ...db.onb, prog: 1 },
  };
}

/**
 * PROG-1: правка текущей программы. Неделя, активный день и id сохраняются —
 * иначе правка одного упражнения обнуляет прогресс, разгрузку и тег «активна».
 */
export function updateProgram(db: DB, program: Program): DB {
  const next: DB = {
    ...db,
    // id текущей программы — источник истины (пусто остаётся пусто), иначе тег «активна» теряется.
    program: { ...program, id: db.program.id },
    onb: { ...db.onb, prog: 1 },
  };
  // PROG-2: ключ слота = «программа::день::имя дня::упражнение::индекс». После правки
  // (переименование, перестановка, удаление соседних) старые ключи перестают находиться —
  // сегодняшние записи задваиваются, объём считается дважды. Переносим ключи на новые.
  const idx = next.log.findIndex((h) => h.d === todayKey());
  if (idx < 0) return next;
  const entry = next.log[idx];
  if (!Array.isArray(entry.items) || !entry.items.length) return next;
  const activeDay = Math.max(0, db.activeDay || 0);
  const oldDay = db.program.days[Math.min(activeDay, Math.max(0, db.program.days.length - 1))];
  const dayIndex = Math.min(activeDay, Math.max(0, program.days.length - 1));
  const newDay = program.days[dayIndex];
  if (!oldDay || !newDay) return next;

  let changed = false;
  const items = entry.items.map((it) => {
    if (!it.k) return it;
    // Слот «на сегодня» (замена) или упражнение, убранное из программы, не переносим.
    if (oldDay.ex.findIndex((e) => e.n === it.n) < 0) return it;
    const newIdx = newDay.ex.findIndex((e) => e.n === it.n);
    if (newIdx < 0) return it;
    const k = workoutSlotKey(program.name, dayIndex, newDay.n, it.n, newIdx);
    if (k === it.k) return it;
    changed = true;
    return { ...it, k };
  });
  if (!changed) return next;
  const log = next.log.slice();
  log[idx] = { ...entry, items };
  return { ...next, log };
}

/** Сохранить профиль из анкеты и сбросить ручную цель калорий. */
export function applyQuiz(db: DB, profile: Profile): DB {
  return { ...db, profile, kcalGoal: null, onb: { ...db.onb, quiz: 1 } };
}

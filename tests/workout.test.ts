import { describe, it, expect, vi, afterEach } from 'vitest';
import { weekNo, workoutSlotKey, findItem } from '../src/domain/workout';
import { setWorkoutField, toggleWorkoutDone, finishWorkout, setActiveDay, removeWorkoutItem } from '../src/data/workout';
import { defaultDB } from '../src/data/db';
import type { DB } from '../src/types';

afterEach(() => vi.useRealTimers());

describe('weekNo', () => {
  it('считает неделю программы', () => {
    vi.setSystemTime(new Date('2026-11-28T12:00:00'));
    expect(weekNo('2026-11-28')).toBe(1);
    expect(weekNo('2026-11-14')).toBe(3); // 14 дней назад
  });
});

describe('workoutSlotKey / findItem', () => {
  it('стабильный ключ слота', () => {
    expect(workoutSlotKey('P', 0, 'День A', 'Жим', 1)).toBe('P::0::День A::Жим::1');
  });

  it('findItem находит по имени (старый формат без ключа)', () => {
    const entry = { d: '2026-11-28', day: 'A', items: [{ n: 'Жим', w: 30, r: 8, s: 3, done: true }] };
    expect(findItem(entry, 'k', 'Жим', 'A')?.r).toBe(8);
    expect(findItem(entry, 'k', 'Нет', 'A')).toBeNull();
  });
});

describe('мутации тренировки', () => {
  const today = '2026-11-28';
  const db0 = (): DB => ({ ...defaultDB(), progStart: today });

  it('setWorkoutField создаёт запись и поле', () => {
    const db = setWorkoutField(db0(), today, 'k', 'Жим', 'День A', 3, 'w', 40);
    const e = db.log.find((h) => h.d === today)!;
    expect(e.items[0].w).toBe(40);
    expect(e.items[0].s).toBe(3);
    expect(e.items[0].done).toBe(false);
  });

  it('toggleWorkoutDone отмечает и снимает', () => {
    let db = toggleWorkoutDone(db0(), today, 'k', 'Жим', 'День A', { w: 30, r: 8, s: 3 });
    let it = db.log.find((h) => h.d === today)!.items[0];
    expect(it.done).toBe(true);
    expect(it.day).toBe('День A');
    db = toggleWorkoutDone(db, today, 'k', 'Жим', 'День A', { w: 30, r: 8, s: 3 });
    it = db.log.find((h) => h.d === today)!.items[0];
    expect(it.done).toBe(false);
    expect(it.day).toBe('');
  });

  it('finishWorkout ставит finished и день', () => {
    let db = toggleWorkoutDone(db0(), today, 'k', 'Жим', 'День A', { w: 30, r: 8, s: 3 });
    db = finishWorkout(db, today);
    const e = db.log.find((h) => h.d === today)!;
    expect(e.finished).toBe(true);
    expect(e.day).toBe('День A');
    expect(db.onb.work).toBe(1);
  });

  it('removeWorkoutItem удаляет запись за сегодня', () => {
    let db = toggleWorkoutDone(db0(), today, 'k', 'Жим', 'День A', { w: 30, r: 8, s: 3 });
    expect(db.log.find((h) => h.d === today)!.items.length).toBe(1);
    db = removeWorkoutItem(db, today, 'k', 'Жим', 'День A');
    expect(db.log.find((h) => h.d === today)!.items.length).toBe(0);
  });

  it('setActiveDay меняет активный день', () => {
    expect(setActiveDay(db0(), 2).activeDay).toBe(2);
  });

  it('мутации не меняют исходную копию', () => {
    const before = db0();
    setWorkoutField(before, today, 'k', 'Жим', 'День A', 3, 'w', 40);
    expect(before.log.length).toBe(0);
  });
});

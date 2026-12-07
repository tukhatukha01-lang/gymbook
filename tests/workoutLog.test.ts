import { describe, it, expect } from 'vitest';
import { defaultDB } from '../src/data/db';
import { setWorkoutValues, setWorkoutField, toggleWorkoutDone, removeWorkoutItem, setExerciseNote, setSwap, setRir, addWorkoutSet, updateWorkoutSet, removeWorkoutSet } from '../src/data/workout';

const today = '2026-12-07';
const key = 'p|0|A|Жим|0';

function dbWithEntry() {
  const db = defaultDB();
  db.program.days = [{ n: 'A', ex: [{ n: 'Жим', eq: 'bar', sets: 3, minR: 8, maxR: 10, w: 30 }] }];
  return db;
}

describe('setWorkoutValues (ТЗ A: применение подсказки)', () => {
  it('создаёт запись с переданными значениями, не отмечая done', () => {
    const db = setWorkoutValues(dbWithEntry(), today, key, 'Жим', 'A', { w: 57.5, r: 9, s: 4 });
    const entry = db.log.find((h) => h.d === today)!;
    expect(entry.items[0]).toMatchObject({ n: 'Жим', w: 57.5, r: 9, s: 4, done: false });
  });

  it('не перетирает уже отмеченную запись, а обновляет значения', () => {
    let db = toggleWorkoutDone(dbWithEntry(), today, key, 'Жим', 'A', { w: 50, r: 8, s: 3 });
    db = setWorkoutValues(db, today, key, 'Жим', 'A', { w: 52.5, r: 8, s: 3 });
    const item = db.log.find((h) => h.d === today)!.items[0];
    expect(item).toMatchObject({ w: 52.5, r: 8, s: 3, done: true });
  });

  it('отрицательные значения обрезаются', () => {
    const db = setWorkoutValues(dbWithEntry(), today, key, 'Жим', 'A', { w: -10, r: -3, s: 0 });
    const item = db.log.find((h) => h.d === today)!.items[0];
    expect(item).toMatchObject({ w: 0, r: 0, s: 1 });
  });
});

describe('setRir (opt-in запас повторов)', () => {
  it('сохраняет RIR в записи подхода', () => {
    const db = setRir(defaultDB(), today, key, 'Жим', 'A', 3);
    expect(db.log.find((h) => h.d === today)!.items[0].rir).toBe(3);
  });

  it('null удаляет отметку', () => {
    let db = setRir(defaultDB(), today, key, 'Жим', 'A', 2);
    db = setRir(db, today, key, 'Жим', 'A', null);
    expect(db.log.find((h) => h.d === today)!.items[0].rir).toBeUndefined();
  });

  it('обрезает диапазон 0..5', () => {
    const db = setRir(defaultDB(), today, key, 'Жим', 'A', 99);
    expect(db.log.find((h) => h.d === today)!.items[0].rir).toBe(5);
  });
});

describe('setSwap (замена упражнения на сегодня)', () => {
  it('сохраняет замену по ключу слота', () => {
    const db = setSwap(defaultDB(), 'key', 'Жим гантелей');
    expect(db.swaps!.key).toBe('Жим гантелей');
  });

  it('null возвращает исходное упражнение', () => {
    let db = setSwap(defaultDB(), 'key', 'Жим гантелей');
    db = setSwap(db, 'key', null);
    expect(db.swaps!.key).toBeUndefined();
  });
});

describe('setExerciseNote (заметки к упражнениям)', () => {
  it('сохраняет заметку по имени упражнения', () => {
    const db = setExerciseNote(defaultDB(), 'Жим', 'локти под 45°');
    expect(db.notes!['Жим']).toBe('локти под 45°');
  });

  it('обрезает пробелы и удаляет пустую заметку', () => {
    let db = setExerciseNote(defaultDB(), 'Жим', '  локти  ');
    expect(db.notes!['Жим']).toBe('локти');
    db = setExerciseNote(db, 'Жим', '   ');
    expect(db.notes!['Жим']).toBeUndefined();
  });

  it('не мутирует исходную базу', () => {
    const db = defaultDB();
    const next = setExerciseNote(db, 'Жим', 'x');
    expect(db.notes).toEqual({});
    expect(next).not.toBe(db);
  });
});

describe('посерийная запись: addWorkoutSet / updateWorkoutSet / removeWorkoutSet', () => {
  it('добавляет подход, отмечает упражнение и синхронизирует агрегаты', () => {
    let db = addWorkoutSet(dbWithEntry(), today, key, 'Жим', 'A', { w: 60, r: 8 });
    db = addWorkoutSet(db, today, key, 'Жим', 'A', { w: 62.5, r: 6 });
    const item = db.log.find((h) => h.d === today)!.items[0];
    expect(item.setsLog).toEqual([
      { w: 60, r: 8 },
      { w: 62.5, r: 6 },
    ]);
    expect(item).toMatchObject({ w: 62.5, r: 6, s: 2, done: true });
  });

  it('меняет вес/повторы конкретного подхода', () => {
    let db = addWorkoutSet(dbWithEntry(), today, key, 'Жим', 'A', { w: 60, r: 8 });
    db = addWorkoutSet(db, today, key, 'Жим', 'A', { w: 60, r: 8 });
    db = updateWorkoutSet(db, today, key, 'Жим', 'A', 0, { w: 55, r: 10 });
    const item = db.log.find((h) => h.d === today)!.items[0];
    expect(item.setsLog![0]).toEqual({ w: 55, r: 10 });
    expect(item.setsLog![1]).toEqual({ w: 60, r: 8 });
  });

  it('удаляет подход; последний подход удаляет запись упражнения', () => {
    let db = addWorkoutSet(dbWithEntry(), today, key, 'Жим', 'A', { w: 60, r: 8 });
    db = addWorkoutSet(db, today, key, 'Жим', 'A', { w: 60, r: 8 });
    db = removeWorkoutSet(db, today, key, 'Жим', 'A', 0);
    expect(db.log.find((h) => h.d === today)!.items[0].setsLog).toEqual([{ w: 60, r: 8 }]);
    db = removeWorkoutSet(db, today, key, 'Жим', 'A', 0);
    expect(db.log.find((h) => h.d === today)!.items).toHaveLength(0);
  });

  it('toggleWorkoutDone для новой записи создаёт один подход', () => {
    const db = toggleWorkoutDone(dbWithEntry(), today, key, 'Жим', 'A', { w: 50, r: 8, s: 3 });
    const item = db.log.find((h) => h.d === today)!.items[0];
    expect(item.setsLog).toEqual([{ w: 50, r: 8 }]);
    expect(item).toMatchObject({ done: true, s: 1 });
  });
});

describe('ручное редактирование и удаление (ТЗ A3)', () => {
  it('setWorkoutField меняет только переданное поле', () => {
    let db = setWorkoutValues(dbWithEntry(), today, key, 'Жим', 'A', { w: 50, r: 8, s: 3 });
    db = setWorkoutField(db, today, key, 'Жим', 'A', 3, 'r', 10, { w: 50, r: 8, s: 3 });
    const item = db.log.find((h) => h.d === today)!.items[0];
    expect(item).toMatchObject({ w: 50, r: 10, s: 3 });
  });

  it('удаление убирает запись из дня', () => {
    let db = toggleWorkoutDone(dbWithEntry(), today, key, 'Жим', 'A', { w: 50, r: 8, s: 3 });
    db = removeWorkoutItem(db, today, key, 'Жим', 'A');
    expect(db.log.find((h) => h.d === today)!.items).toHaveLength(0);
  });
});

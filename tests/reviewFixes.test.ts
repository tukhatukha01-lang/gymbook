import { describe, it, expect } from 'vitest';
import { defaultDB } from '../src/data/db';
import { buildBackup, parseBackup } from '../src/data/backup';
import { updateProgram } from '../src/data/mutations';
import { SCHEMA_VERSION } from '../src/domain/backup';
import { workoutSlotKey } from '../src/domain/workout';
import { todayKey } from '../src/domain/dates';

const today = todayKey();

function dbWithProgram() {
  const db = defaultDB();
  db.progStart = '2026-10-01';
  db.activeDay = 0;
  db.program = {
    name: 'Моя программа',
    id: 'custom',
    days: [
      {
        n: 'День A',
        ex: [
          { n: 'Жим', eq: 'bar', w: 40, sets: 3, minR: 8, maxR: 12 },
          { n: 'Тяга', eq: 'bar', w: 50, sets: 3, minR: 8, maxR: 12 },
        ],
      },
    ],
  };
  return db;
}

describe('IMP-2: clamp не бросает на произвольном JSON', () => {
  it('битые элементы массивов не роняют импорт', () => {
    const cases = [
      { log: [null], program: { days: [] } },
      { log: [{ items: ['x'] }], program: { days: [] } },
      { profile: 5, log: [], program: { days: [] } },
      { bw: [null], log: [], program: { days: [] } },
      { program: { days: [null] }, log: [] },
      { diary: { '2026-01-01': { b: ['x'] } }, log: [], program: { days: [] } },
    ];
    for (const payload of cases) {
      const res = parseBackup(JSON.stringify(payload));
      // Контракт: не бросает, а отдаёт отказ или безопасную нормализацию.
      expect(() => res).not.toThrow();
      if (res.ok) expect(res.value.db.schemaVersion).toBe(SCHEMA_VERSION);
      else expect(['notGymbook', 'badSchema']).toContain(res.error);
    }
  });
});

describe('IMP-BACKUP-1: свой бэкап с калорийными продуктами восстанавливается', () => {
  it('масло 300 г (2244 ккал) проходит round-trip', () => {
    const db = defaultDB();
    db.diary = {
      '2026-12-01': {
        b: [{ n: 'Масло', g: 300, k: 2244, p: 0, f: 297, c: 0 }],
        l: [],
        d: [],
        s: [],
      },
    };
    const res = parseBackup(buildBackup(db));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.db.diary['2026-12-01'].b[0].k).toBe(2244);
  });
});

describe('PROG-2: правка программы переносит ключи сегодняшних записей', () => {
  it('переименование программы не создаёт дублей подходов', () => {
    const db = dbWithProgram();
    const oldKey = workoutSlotKey(db.program.name, 0, 'День A', 'Жим', 0);
    db.log = [
      {
        d: today,
        day: 'День A',
        finished: false,
        items: [{ n: 'Жим', k: oldKey, w: 40, r: 10, s: 1, done: true, setsLog: [{ w: 40, r: 10 }] }],
      },
    ];

    const renamed = { ...db.program, name: 'Новое имя' };
    const next = updateProgram(db, renamed);
    const item = next.log[0].items![0];
    expect(item.k).toBe(workoutSlotKey('Новое имя', 0, 'День A', 'Жим', 0));
    expect(next.log[0].items).toHaveLength(1);
  });

  it('перестановка упражнений переносит ключ по имени, а не по индексу', () => {
    const db = dbWithProgram();
    const oldKey = workoutSlotKey(db.program.name, 0, 'День A', 'Тяга', 1);
    db.log = [
      { d: today, day: 'День A', finished: false, items: [{ n: 'Тяга', k: oldKey, w: 50, r: 8, s: 1, done: true }] },
    ];
    const reordered = {
      ...db.program,
      days: [{ n: 'День A', ex: [db.program.days[0].ex[1], db.program.days[0].ex[0]] }],
    };
    const next = updateProgram(db, reordered);
    expect(next.log[0].items![0].k).toBe(workoutSlotKey(db.program.name, 0, 'День A', 'Тяга', 0));
  });
});

describe('IMP-DATE-1: битая дата старта программы не даёт NaN', () => {
  it('невалидный progStart заменяется на корректный', () => {
    const db = defaultDB();
    db.program = { name: 'A', id: '', days: [{ n: 'A', ex: [] }] };
    const res = parseBackup(JSON.stringify({ ...db, progStart: 'вчера' }));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.db.progStart).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

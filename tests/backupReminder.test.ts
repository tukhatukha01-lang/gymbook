import { describe, it, expect } from 'vitest';
import { evaluateBackup } from '../src/domain/backupReminder';
import { restForExercise } from '../src/domain/rest';
import { defaultDB } from '../src/data/db';
import { buildBackup, parseBackup, toDB } from '../src/data/backup';
import type { DB } from '../src/types';

const day = (n: number) => new Date(Date.UTC(2026, 0, n)).toISOString().slice(0, 10);

function dbWithWorkouts(count: number, startDay = 1): DB {
  const db = defaultDB();
  db.log = Array.from({ length: count }, (_, i) => ({
    d: day(startDay + i),
    day: 'A',
    finished: true,
    items: [{ n: 'Жим', w: 50, r: 8, s: 3, done: true }],
  }));
  return db;
}

describe('evaluateBackup', () => {
  it('пустые данные — не напоминает', () => {
    expect(evaluateBackup(defaultDB(), day(1)).need).toBe(false);
  });

  it('копии не было, но данных мало — не напоминает', () => {
    expect(evaluateBackup(dbWithWorkouts(3), day(10)).need).toBe(false);
  });

  it('больше 30 дней без копии — напоминает', () => {
    const db = dbWithWorkouts(3);
    db.lastBackupAt = day(1);
    // Тренировки 2 и 3 записаны позже даты копии.
    expect(evaluateBackup(db, day(40))).toEqual({ need: true, days: 39, workouts: 2 });
  });

  it('больше 20 тренировок без копии — напоминает', () => {
    const db = dbWithWorkouts(25);
    db.lastBackupAt = day(1);
    expect(evaluateBackup(db, day(3))).toEqual({ need: true, days: 2, workouts: 24 });
  });

  it('свежая копия — не напоминает', () => {
    const db = dbWithWorkouts(25);
    db.lastBackupAt = day(25);
    expect(evaluateBackup(db, day(26)).need).toBe(false);
  });

  it('закрытие напоминания учитывается как база отсчёта', () => {
    const db = dbWithWorkouts(25);
    db.backupDismissedAt = day(24);
    expect(evaluateBackup(db, day(25))).toEqual({ need: false, days: 1, workouts: 1 });
  });

  it('незавершённая тренировка с подходом считается работой', () => {
    const db = defaultDB();
    db.log = [{ d: day(1), day: 'A', items: [{ n: 'Жим', w: 50, r: 8, s: 3, done: true }] }];
    db.lastBackupAt = day(1);
    expect(evaluateBackup(db, day(1)).need).toBe(false);
  });
});

describe('restForExercise', () => {
  it('своё значение перекрывает общее', () => {
    expect(restForExercise({ rest: 90, restByExercise: { Жим: 180 } } as any, 'Жим')).toBe(180);
  });

  it('нет своего значения — общее', () => {
    expect(restForExercise({ rest: 90 } as any, 'Жим')).toBe(90);
  });

  it('0 отключает таймер для упражнения', () => {
    expect(restForExercise({ rest: 90, restByExercise: { Жим: 0 } } as any, 'Жим')).toBe(0);
  });

  it('битое значение — фолбэк на общее', () => {
    expect(restForExercise({ rest: 60, restByExercise: { Жим: NaN } } as any, 'Жим')).toBe(60);
  });
});

describe('toDB / parseBackup', () => {
  it('служебное поле exportedAt не попадает в данные', () => {
    const db = dbWithWorkouts(2);
    const res = parseBackup(buildBackup(db));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect('exportedAt' in (res.value.db as any)).toBe(false);
  });

  it('дополняет отсутствующие поля значениями по умолчанию', () => {
    const restored = toDB({ profile: { age: 40 }, settings: { rest: 100 } });
    expect(restored.profile.age).toBe(40);
    expect(restored.profile.w).toBe(defaultDB().profile.w);
    expect(restored.settings.rest).toBe(100);
    expect(restored.schemaVersion).toBe(defaultDB().schemaVersion);
  });

  it('отклоняет некорректную версию схемы', () => {
    const raw: any = { ...dbWithWorkouts(1), schemaVersion: -3 };
    expect(parseBackup(JSON.stringify(raw)).ok).toBe(false);
  });
});

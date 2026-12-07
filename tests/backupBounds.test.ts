import { describe, it, expect } from 'vitest';
import { validateBackup } from '../src/domain/backup';
import { defaultDB } from '../src/data/db';

const withItem = (patch: Record<string, unknown>) => {
  const db = defaultDB() as any;
  db.log = [
    {
      d: '2026-11-20',
      day: 'A',
      finished: true,
      items: [{ n: 'Жим', w: 50, r: 8, s: 3, done: true, ...patch }],
    },
  ];
  return db;
};

describe('validateBackup: границы чисел (DATA-3)', () => {
  it('нормальная база валидна', () => {
    expect(validateBackup(withItem({}))).toBe(true);
  });

  it('абсурдный вес подхода отклоняется', () => {
    expect(validateBackup(withItem({ w: 5000 }))).toBe(false);
  });

  it('абсурдные повторы отклоняются', () => {
    expect(validateBackup(withItem({ r: 999999999 }))).toBe(false);
  });

  it('абсурдное число подходов отклоняется', () => {
    expect(validateBackup(withItem({ s: 500 }))).toBe(false);
  });

  it('абсурд в setsLog отклоняется', () => {
    expect(validateBackup(withItem({ setsLog: [{ w: 99999, r: 10 }] }))).toBe(false);
    expect(validateBackup(withItem({ setsLog: [{ w: 50, r: 99999 }] }))).toBe(false);
  });

  it('абсурдная граммовка дневника отклоняется', () => {
    const db = defaultDB() as any;
    db.diary = { '2026-11-20': { b: [{ n: 'Банан', g: 999999, k: 96, p: 1.5, f: 0.2, c: 21 }], l: [], d: [], s: [] } };
    expect(validateBackup(db)).toBe(false);
  });
});

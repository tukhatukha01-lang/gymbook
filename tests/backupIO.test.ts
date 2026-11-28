import { describe, it, expect } from 'vitest';
import { buildBackup, parseBackup, mergeDB, mergeLog, mergeDiary, mergeFoods } from '../src/data/backup';
import { defaultDB } from '../src/data/db';
import type { DB } from '../src/types';

function withData(): DB {
  const db = defaultDB();
  db.log = [{ d: '2026-11-20', day: 'A', items: [{ n: 'Жим', w: 30, r: 8, s: 3, done: true }], finished: true }];
  db.foods = [{ n: 'Мой продукт', k: 100, p: 10, f: 2, c: 20 }];
  db.diary = { '2026-11-20': { b: [{ n: 'Овсянка', g: 100, k: 88, p: 3, f: 1.7, c: 15 }], l: [], d: [], s: [] } };
  db.bw = [{ d: '2026-11-20', kg: 75 }];
  return db;
}

describe('buildBackup / parseBackup', () => {
  it('round-trip сохраняет данные', () => {
    const res = parseBackup(buildBackup(withData()));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.db.log.length).toBe(1);
    expect(res.value.db.foods[0].n).toBe('Мой продукт');
    expect(res.value.stats.workouts).toBe(1);
  });

  it('отклоняет не-JSON', () => {
    expect(parseBackup('not json').ok).toBe(false);
  });

  it('отклоняет чужой файл', () => {
    expect(parseBackup(JSON.stringify({ hello: 1 })).ok).toBe(false);
  });

  it('отклоняет файл из более новой версии схемы', () => {
    const db: any = withData();
    db.schemaVersion = 999;
    expect(parseBackup(JSON.stringify(db)).ok).toBe(false);
  });
});

describe('merge', () => {
  it('mergeLog объединяет по дате и оставляет более полную запись', () => {
    const a = [{ d: '2026-11-20', day: 'A', items: [{ n: 'x', w: 30, r: 8, s: 3, done: true }], finished: true }];
    const b = [
      { d: '2026-11-20', day: 'A', items: [{ n: 'x', w: 30, r: 8, s: 3, done: true }, { n: 'y', w: 20, r: 8, s: 3, done: true }], finished: true },
      { d: '2026-11-22', day: 'B', items: [], finished: true },
    ];
    const merged = mergeLog(a, b);
    expect(merged.length).toBe(2);
    expect(merged[0].items.length).toBe(2);
  });

  it('mergeDiary добавляет недостающие записи без дублей', () => {
    const a: any = { '2026-11-20': { b: [{ n: 'Овсянка', g: 100, k: 88, p: 3, f: 1.7, c: 15 }], l: [], d: [], s: [] } };
    const b: any = {
      '2026-11-20': {
        b: [
          { n: 'Овсянка', g: 100, k: 88, p: 3, f: 1.7, c: 15 },
          { n: 'Банан', g: 120, k: 96, p: 1.5, f: 0.2, c: 21 },
        ],
        l: [], d: [], s: [],
      },
    };
    expect(mergeDiary(a, b)['2026-11-20'].b.length).toBe(2);
  });

  it('mergeFoods объединяет по имени', () => {
    const a = [{ n: 'A', k: 1, p: 0, f: 0, c: 0 }];
    const b = [{ n: 'A', k: 1, p: 0, f: 0, c: 0 }, { n: 'B', k: 2, p: 0, f: 0, c: 0 }];
    expect(mergeFoods(a, b).length).toBe(2);
  });

  it('mergeDB сохраняет текущий профиль и объединяет историю', () => {
    const cur = defaultDB();
    cur.profile.age = 30;
    const imp = withData();
    imp.profile.age = 40;
    const m = mergeDB(cur, imp);
    expect(m.profile.age).toBe(30);
    expect(m.log.length).toBe(1);
  });
});
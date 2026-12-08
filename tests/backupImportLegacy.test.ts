import { describe, it, expect } from 'vitest';
import { parseBackup } from '../src/data/backup';
import { SCHEMA_VERSION } from '../src/domain/backup';

/** Бэкап схемы v2 «как из старой сборки»: без foods/diary/bw/notes/swaps и hintLevel. */
function legacyV2() {
  return {
    schemaVersion: 2,
    profile: { sex: 'm', age: 30, w: 80, h: 180, goal: 'gain', act: 1.375 },
    settings: { mode: 'auto', maxR: 16, pct: 2, deload: 0, rest: 90, theme: 'auto', showHint: 1 },
    program: { name: 'FB3', id: 'fb3', days: [{ n: 'A', ex: [{ n: 'Жим', eq: 'bar', w: 40, sets: 3, minR: 8, maxR: 12 }] }] },
    log: [{ d: '2026-01-10', day: 'A', finished: true, items: [{ n: 'Жим', w: 40, r: 10, s: 3, done: true }] }],
  };
}

function backupText(value: unknown): string {
  return JSON.stringify(value);
}

describe('parseBackup: импорт своих старых бэкапов (IMP-1)', () => {
  it('бэкап v2 без foods/diary/bw импортируется, а не отвергается', () => {
    const res = parseBackup(backupText(legacyV2()));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.db.schemaVersion).toBe(SCHEMA_VERSION);
    expect(res.value.db.log).toHaveLength(1);
    expect(res.value.db.foods).toEqual([]);
    expect(res.value.db.diary).toEqual({});
    expect(res.value.db.bw).toEqual([]);
    expect(res.value.db.notes).toEqual({});
    expect(res.value.db.swaps).toEqual({});
    expect(res.value.stats.workouts).toBe(1);
  });

  it('бэкап v1 (без schemaVersion) тоже импортируется', () => {
    const v1 = legacyV2() as Record<string, unknown>;
    delete v1.schemaVersion;
    const res = parseBackup(backupText(v1));
    expect(res.ok).toBe(true);
  });

  it('старые числа за границами мягко обрезаются, а не убивают импорт', () => {
    const v2 = legacyV2();
    (v2.log[0].items[0] as Record<string, unknown>).w = 5000;
    const res = parseBackup(backupText(v2));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.db.log[0].items[0].w).toBe(1000);
  });

  it('файл текущей версии с абсурдным весом по-прежнему отвергается', () => {
    const cur = { ...legacyV2(), schemaVersion: SCHEMA_VERSION } as Record<string, any>;
    cur.log[0].items[0].w = 5000;
    cur.foods = [];
    cur.diary = {};
    cur.bw = [];
    const res = parseBackup(backupText(cur));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toBe('notGymbook');
  });

  it('будущая версия отвергается с отдельным кодом', () => {
    const res = parseBackup(backupText({ ...legacyV2(), schemaVersion: SCHEMA_VERSION + 1 }));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toBe('newerSchema');
  });

  it('мусор отвергается, битый JSON — отдельным кодом', () => {
    const junk = parseBackup(backupText({ hello: 'world' }));
    expect(junk.ok).toBe(false);
    if (!junk.ok) expect(junk.error).toBe('notGymbook');

    const broken = parseBackup('{oops');
    expect(broken.ok).toBe(false);
    if (!broken.ok) expect(broken.error).toBe('notJson');
  });
});

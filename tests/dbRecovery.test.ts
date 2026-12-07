import { describe, it, expect } from 'vitest';
import { parseStoredDB, defaultDB, normalizeDB } from '../src/data/db';
import { SCHEMA_VERSION } from '../src/domain/backup';

const valid = () => {
  const db = defaultDB();
  db.log = [{ d: '2026-11-20', day: 'A', finished: true, items: [{ n: 'Жим', w: 50, r: 8, s: 3, done: true }] }];
  return JSON.stringify(db);
};

describe('parseStoredDB (DATA-1: не терять данные молча)', () => {
  it('пустое хранилище → дефолт без recovery', () => {
    const r = parseStoredDB(null);
    expect(r.recovery).toBeNull();
    expect(r.db.log).toEqual([]);
  });

  it('валидная база читается без recovery', () => {
    const r = parseStoredDB(valid());
    expect(r.recovery).toBeNull();
    expect(r.db.log).toHaveLength(1);
  });

  it('старая схема мигрирует, а не теряется', () => {
    const base = defaultDB();
    const old = JSON.stringify({ ...base, schemaVersion: 1, settings: { ...base.settings, rest: 90 } });
    const r = parseStoredDB(old);
    expect(r.recovery).toBeNull();
    expect(r.db.schemaVersion).toBe(SCHEMA_VERSION);
    expect(r.db.settings.rest).toBe(90);
  });

  it('битый JSON → recovery error, сырые данные сохранены', () => {
    const raw = '{"profile": "broken"';
    const r = parseStoredDB(raw);
    expect(r.recovery).toEqual({ raw, code: 'error' });
    expect(r.db.log).toEqual([]);
  });

  it('будущая схема → recovery future, сырые данные сохранены', () => {
    const raw = JSON.stringify({ ...defaultDB(), schemaVersion: SCHEMA_VERSION + 5 });
    const r = parseStoredDB(raw);
    expect(r.recovery?.code).toBe('future');
    expect(r.recovery?.raw).toBe(raw);
  });

  it('структурно невалидная база → recovery invalid', () => {
    const raw = JSON.stringify({ ...defaultDB(), program: { name: '', id: '', days: 'oops' } });
    const r = parseStoredDB(raw);
    expect(r.recovery?.code).toBe('invalid');
  });

  it('N-2: старые значения вне границ обрезаются, а не теряют всю базу', () => {
    const base = defaultDB() as any;
    base.profile = { ...base.profile, w: 600, age: 150, h: 400 };
    base.program.days = [{ n: 'A', ex: [{ n: 'Жим', eq: 'bar', sets: 25, minR: 150, maxR: 200, w: 5000 }] }];
    base.log = [
      { d: '2026-11-20', day: 'A', finished: true, items: [{ n: 'Жим', w: 1500, r: 5000, s: 25, done: true, setsLog: [{ w: 5000, r: 5000 }] }] },
    ];
    base.diary = { '2026-11-20': { b: [{ n: 'Банан', g: 6000, k: 96, p: 1.5, f: 0.2, c: 21 }], l: [], d: [], s: [] } };
    base.bw = [{ d: '2026-11-20', kg: 600 }];
    const r = parseStoredDB(JSON.stringify(base));
    expect(r.recovery).toBeNull();
    expect(r.db.profile.w).toBe(500);
    expect(r.db.log[0].items[0]).toMatchObject({ w: 1000, r: 999, s: 20 });
    expect(r.db.log[0].items[0].setsLog![0]).toEqual({ w: 1000, r: 999 });
    expect(r.db.diary['2026-11-20'].b[0].g).toBe(5000);
    expect(r.db.bw[0].kg).toBe(500);
  });

  it('normalizeDB заполняет пропуски и версию', () => {
    const db = normalizeDB({ profile: { age: 40 } });
    expect(db.profile.age).toBe(40);
    expect(db.profile.w).toBe(defaultDB().profile.w);
    expect(db.schemaVersion).toBe(SCHEMA_VERSION);
    expect(db.notes).toEqual({});
  });
});

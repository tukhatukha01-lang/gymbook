import { describe, it, expect } from 'vitest';
import { defaultDB } from '../src/data/db';
import { resolveConflict } from '../src/data/backup';
import { migrateDB } from '../src/domain/migrations';
import { SCHEMA_VERSION } from '../src/domain/backup';
import type { DB, LogEntry } from '../src/types';

function entry(d: string, w: number, r: number): LogEntry {
  return { d, day: 'A', finished: true, items: [{ n: 'Жим', w, r, s: 1, done: true }] };
}

function mk(log: LogEntry[], diary: DB['diary'] = {}): DB {
  const db = defaultDB();
  db.log = log;
  db.diary = diary;
  return db;
}

describe('миграция v6 → v7 (rev)', () => {
  it('добавляет rev = 0 к старой базе', () => {
    const v6 = {
      schemaVersion: 6,
      profile: { sex: 'm', age: 25, w: 75, h: 175, goal: 'gain', act: 1.375 },
      settings: {},
      program: { name: 'P', id: 'p', days: [] },
      log: [],
      foods: [],
      diary: {},
      bw: [],
    };
    const migrated = migrateDB(v6);
    expect(migrated).not.toBeNull();
    expect(migrated!.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated!.rev).toBe(0);
  });

  it('сохраняет уже существующий rev', () => {
    const migrated = migrateDB({ schemaVersion: 6, program: { days: [] }, log: [], rev: 42 });
    expect(migrated!.rev).toBe(42);
  });
});

describe('resolveConflict (DATA-7: слияние двух вкладок)', () => {
  it('история обеих вкладок сохраняется', () => {
    const local = mk([entry('2026-12-09', 60, 8)]);
    const remote = mk([entry('2026-12-08', 55, 10)]);
    const merged = resolveConflict(local, remote);
    expect(merged.log.map((h) => h.d)).toEqual(['2026-12-08', '2026-12-09']);
  });

  it('дневник сливается по позициям', () => {
    const milk = { n: 'Молоко', g: 200, k: 120, p: 6, f: 6, c: 10 };
    const egg = { n: 'Яйцо', g: 60, k: 90, p: 8, f: 6, c: 0 };
    const local = mk([], { '2026-12-09': { b: [milk], l: [], d: [], s: [] } });
    const remote = mk([], { '2026-12-09': { b: [egg], l: [], d: [], s: [] } });
    const merged = resolveConflict(local, remote);
    expect(merged.diary['2026-12-09'].b.map((i) => i.n).sort()).toEqual(['Молоко', 'Яйцо']);
  });

  it('профиль, настройки и программа остаются локальными', () => {
    const local = mk([]);
    local.profile.w = 80;
    local.settings.rest = 120;
    local.program = { name: 'Локальная', id: 'l', days: [] };
    const remote = mk([]);
    remote.profile.w = 70;
    remote.settings.rest = 60;
    remote.program = { name: 'Чужая', id: 'r', days: [] };
    const merged = resolveConflict(local, remote);
    expect(merged.profile.w).toBe(80);
    expect(merged.settings.rest).toBe(120);
    expect(merged.program.name).toBe('Локальная');
  });

  it('rev = максимум из двух', () => {
    const local = mk([]);
    local.rev = 3;
    const remote = mk([]);
    remote.rev = 9;
    expect(resolveConflict(local, remote).rev).toBe(9);
  });
});

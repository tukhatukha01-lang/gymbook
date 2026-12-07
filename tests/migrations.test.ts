import { describe, it, expect } from 'vitest';
import { migrateDB, MIGRATIONS, schemaOf } from '../src/domain/migrations';
import { SCHEMA_VERSION } from '../src/domain/backup';
import { defaultDB } from '../src/data/db';

describe('migrateDB', () => {
  it('v1 без schemaVersion доводится до текущей версии', () => {
    const v1 = { profile: defaultDB().profile, settings: { rest: 60 }, program: defaultDB().program, log: [], foods: [], diary: {}, bw: [] };
    const db = migrateDB(v1);
    expect(db).not.toBeNull();
    expect(db!.schemaVersion).toBe(SCHEMA_VERSION);
  });

  it('миграция v1→v2 включает подсказку прогрессии', () => {
    const db = migrateDB({ schemaVersion: 1, settings: { rest: 90 } });
    expect(db!.settings.showHint).toBe(1);
    expect(db!.settings.rest).toBe(90);
  });

  it('v2→v3: трёхуровневое объяснение и правила прогрессии', () => {
    const db = migrateDB({ schemaVersion: 2, settings: { showHint: 0 } });
    expect(db!.schemaVersion).toBe(SCHEMA_VERSION);
    expect(db!.settings.hintLevel).toBe('off');
    expect(db!.settings.smartStep).toBe(1);
    expect(db!.settings.returnAfterBreak).toBe(1);
    expect(db!.settings.microDeload).toBe(1);
  });

  it('v2→v3: включённая подсказка становится краткой', () => {
    const db = migrateDB({ schemaVersion: 2, settings: { showHint: 1 } });
    expect(db!.settings.hintLevel).toBe('short');
  });

  it('v3→v4: заметки к упражнениям и Wake Lock', () => {
    const db = migrateDB({ schemaVersion: 3, settings: {} });
    expect(db!.schemaVersion).toBe(SCHEMA_VERSION);
    expect(db!.notes).toEqual({});
    expect(db!.settings.wakeLock).toBe(0);
  });

  it('v3→v4 сохраняет существующие заметки', () => {
    const db = migrateDB({ schemaVersion: 3, notes: { Жим: 'локти' } });
    expect(db!.notes).toEqual({ Жим: 'локти' });
  });

  it('v4→v5: замены упражнений «на сегодня»', () => {
    const db = migrateDB({ schemaVersion: 4, settings: {} });
    expect(db!.schemaVersion).toBe(SCHEMA_VERSION);
    expect(db!.swaps).toEqual({});
  });

  it('v4→v5 сохраняет существующие замены', () => {
    const db = migrateDB({ schemaVersion: 4, swaps: { k: 'Жим гантелей' } });
    expect(db!.swaps).toEqual({ k: 'Жим гантелей' });
  });

  it('v5→v6: RIR по умолчанию выключен', () => {
    const db = migrateDB({ schemaVersion: 5, settings: {} });
    expect(db!.schemaVersion).toBe(SCHEMA_VERSION);
    expect(db!.settings.rir).toBe(0);
  });

  it('v2→v3 не перетирает уже заданный hintLevel', () => {
    const db = migrateDB({ schemaVersion: 2, settings: { hintLevel: 'explain' } });
    expect(db!.settings.hintLevel).toBe('explain');
  });

  it('не перетирает уже заданные настройки', () => {
    const db = migrateDB({ schemaVersion: 1, settings: { showHint: 0 } });
    expect(db!.settings.showHint).toBe(0);
  });

  it('идемпотентна для текущей версии', () => {
    const cur = { schemaVersion: SCHEMA_VERSION, settings: {} };
    const once = migrateDB(cur);
    const twice = migrateDB(once);
    expect(twice).toEqual(once);
  });

  it('отвергает файл из будущей версии', () => {
    expect(migrateDB({ schemaVersion: SCHEMA_VERSION + 1 })).toBeNull();
  });

  it('отвергает мусор', () => {
    expect(migrateDB(null)).toBeNull();
    expect(migrateDB('str')).toBeNull();
    expect(migrateDB([1, 2])).toBeNull();
  });

  it('schemaOf: отсутствие версии = 1, мусор = 1', () => {
    expect(schemaOf({})).toBe(1);
    expect(schemaOf({ schemaVersion: 0 })).toBe(1);
    expect(schemaOf({ schemaVersion: 2 })).toBe(2);
  });

  it('каждая зарегистрированная миграция возвращает целевую версию', () => {
    for (const target of Object.keys(MIGRATIONS).map(Number)) {
      const out = MIGRATIONS[target]({});
      expect(schemaOf(out)).toBe(target);
    }
  });
});

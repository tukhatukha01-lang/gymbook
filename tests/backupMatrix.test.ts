import { describe, it, expect } from 'vitest';
import { parseStoredDB, defaultDB } from '../src/data/db';
import { buildBackup, parseBackup, mergeDB } from '../src/data/backup';
import { SCHEMA_VERSION } from '../src/domain/backup';

/**
 * Матрица совместимости бэкапов: версии 1..6.
 * Для каждой версии собираем «историческую» базу (без полей, появившихся позже),
 * проверяем загрузку из localStorage и импорт файла.
 */
function legacy(version: number) {
  const db: any = defaultDB();
  db.schemaVersion = version;
  db.log = [
    {
      d: '2026-11-20',
      day: 'A',
      finished: true,
      items: [{ n: 'Жим', w: 50, r: 8, s: 3, done: true }],
    },
  ];
  if (version < 3) {
    delete db.settings.hintLevel;
    delete db.settings.smartStep;
    delete db.settings.returnAfterBreak;
    delete db.settings.microDeload;
    delete db.settings.beep;
  }
  if (version < 4) {
    delete db.settings.wakeLock;
    delete db.notes;
  }
  if (version < 5) delete db.swaps;
  if (version < 6) delete db.settings.rir;
  return db;
}

describe('Stage 1: матрица бэкапов v1–v6', () => {
  for (const version of [1, 2, 3, 4, 5, 6]) {
    it(`v${version}: загрузка из localStorage мигрирует до текущей`, () => {
      const r = parseStoredDB(JSON.stringify(legacy(version)));
      expect(r.recovery).toBeNull();
      expect(r.db.schemaVersion).toBe(SCHEMA_VERSION);
      expect(r.db.log).toHaveLength(1);
      expect(r.db.notes).toEqual({});
      expect(r.db.swaps).toEqual({});
      expect(r.db.settings.rir).toBe(0);
    });

    it(`v${version}: импорт файла сохраняет тренировку и новые поля`, () => {
      const file = buildBackup(legacy(version));
      const res = parseBackup(file);
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      expect(res.value.db.schemaVersion).toBe(SCHEMA_VERSION);
      expect(res.value.db.log[0].items[0]).toMatchObject({ n: 'Жим', w: 50, r: 8 });
    });
  }

  it('round-trip текущей версии сохраняет notes/swaps/rir', () => {
    const db = defaultDB();
    db.notes = { Жим: 'локти' };
    db.swaps = { k: 'Жим гантелей' };
    db.log = [
      {
        d: '2026-11-20',
        day: 'A',
        finished: true,
        items: [{ n: 'Жим', w: 50, r: 8, s: 1, done: true, rir: 2, setsLog: [{ w: 50, r: 8 }] }],
      },
    ];
    const res = parseBackup(buildBackup(db));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.db.notes).toEqual({ Жим: 'локти' });
    expect(res.value.db.swaps).toEqual({ k: 'Жим гантелей' });
    expect(res.value.db.log[0].items[0].rir).toBe(2);
  });

  it('merge текущей версии с исторической не теряет notes/swaps', () => {
    const cur = defaultDB();
    cur.notes = { Жим: 'моё' };
    const historical = legacy(3);
    historical.notes = { Тяга: 'из старого бэкапа' };
    historical.swaps = { b: 'Тяга гантели' };
    const m = mergeDB(cur, parseStoredDB(JSON.stringify(historical)).db);
    expect(m.notes).toEqual({ Жим: 'моё', Тяга: 'из старого бэкапа' });
    expect(m.swaps).toEqual({ b: 'Тяга гантели' });
  });

  it('файл из будущей версии отвергается', () => {
    const future = { ...defaultDB(), schemaVersion: SCHEMA_VERSION + 1 };
    expect(parseBackup(JSON.stringify(future)).ok).toBe(false);
  });
});

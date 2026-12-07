// Слой данных: загрузка/сохранение той же localStorage-модели, что и у
// текущей версии (ключ gymbook.v1), чтобы данные не терялись при миграции.

import type { DB } from '../types';
import { todayKey } from '../domain/dates';
import { validateBackup, SCHEMA_VERSION } from '../domain/backup';
import { migrateDB } from '../domain/migrations';

export const DBKEY = 'gymbook.v1';

export function defaultDB(): DB {
  return {
    schemaVersion: SCHEMA_VERSION,
    profile: { sex: 'm', age: 25, w: 75, h: 175, goal: 'gain', act: 1.375 },
    settings: { mode: 'auto', maxR: 16, pct: 2, deload: 0, rest: 90, theme: 'auto', showHint: 1, hintLevel: 'short', smartStep: 1, returnAfterBreak: 1, microDeload: 1, beep: 1, wakeLock: 0, rir: 0 },
    kcalGoal: null,
    progStart: todayKey(),
    activeDay: 0,
    lastBackupAt: null,
    program: { name: '', id: '', days: [] },
    log: [],
    foods: [],
    diary: {},
    bw: [],
    notes: {},
    swaps: {},
    onb: { quiz: 0, prog: 0, food: 0, work: 0 },
  };
}

/** Загрузка с мягкой нормализацией: невалидные/устаревшие поля не роняют приложение. */
export function loadDB(): DB {
  try {
    const raw = localStorage.getItem(DBKEY);
    if (!raw) return defaultDB();
    const parsed = JSON.parse(raw);
    const base = defaultDB();
    const migrated = migrateDB(parsed);
    if (!migrated || !validateBackup(migrated)) return base;

    return {
      ...base,
      ...migrated,
      schemaVersion: SCHEMA_VERSION,
      profile: { ...base.profile, ...migrated.profile },
      settings: { ...base.settings, ...migrated.settings },
      log: migrated.log ?? [],
      foods: migrated.foods ?? [],
      diary: migrated.diary ?? {},
      bw: migrated.bw ?? [],
      onb: { ...base.onb, ...(migrated.onb ?? {}) },
    } as DB;
  } catch {
    return defaultDB();
  }
}

export function saveDB(db: DB): boolean {
  try {
    localStorage.setItem(DBKEY, JSON.stringify(db));
    return true;
  } catch {
    return false;
  }
}

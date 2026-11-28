// Слой данных: загрузка/сохранение той же localStorage-модели, что и у
// текущей версии (ключ gymbook.v1), чтобы данные не терялись при миграции.

import type { DB } from '../types';
import { todayKey } from '../domain/dates';
import { validateBackup, SCHEMA_VERSION } from '../domain/backup';

export const DBKEY = 'gymbook.v1';

export function defaultDB(): DB {
  return {
    schemaVersion: SCHEMA_VERSION,
    profile: { sex: 'm', age: 25, w: 75, h: 175, goal: 'gain', act: 1.375 },
    settings: { mode: 'auto', maxR: 16, pct: 2, deload: 0, rest: 90, theme: 'auto' },
    kcalGoal: null,
    progStart: todayKey(),
    activeDay: 0,
    lastBackupAt: null,
    program: { name: '', id: '', days: [] },
    log: [],
    foods: [],
    diary: {},
    bw: [],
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
    if (!validateBackup(parsed)) return base;

    return {
      ...base,
      ...parsed,
      schemaVersion: SCHEMA_VERSION,
      profile: { ...base.profile, ...parsed.profile },
      settings: { ...base.settings, ...parsed.settings },
      log: parsed.log ?? [],
      foods: parsed.foods ?? [],
      diary: parsed.diary ?? {},
      bw: parsed.bw ?? [],
      onb: { ...base.onb, ...(parsed.onb ?? {}) },
    } as DB;
  } catch {
    return defaultDB();
  }
}

export function saveDB(db: DB): void {
  try {
    localStorage.setItem(DBKEY, JSON.stringify(db));
  } catch {
    /* переполнение квоты — игнорируем на этом слое */
  }
}

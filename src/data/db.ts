// Слой данных: загрузка/сохранение той же localStorage-модели, что и у
// текущей версии (ключ gymbook.v1), чтобы данные не терялись при миграции.
// ПОВАЖНО: невалидные/будущие данные не затираются — возвращаем recovery-информацию,
// чтобы UI предложил скачать сырой JSON или восстановить снимок.

import type { DB } from '../types';
import { todayKey } from '../domain/dates';
import { validateBackupShape, SCHEMA_VERSION } from '../domain/backup';
import { migrateDB, type RawDB } from '../domain/migrations';

export const DBKEY = 'gymbook.v1';

export function defaultDB(): DB {
  return {
    schemaVersion: SCHEMA_VERSION,
    rev: 0,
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

/** Причина, по которой данные не прочитаны (для баннера восстановления). */
export type RecoveryCode = 'invalid' | 'future' | 'error';

export interface RecoveryInfo {
  /** Сырые данные из localStorage — не теряем, даём скачать. */
  raw: string;
  code: RecoveryCode;
}

export interface LoadResult {
  db: DB;
  recovery: RecoveryInfo | null;
}

/** Нормализация провалидированных данных в текущую модель (заполняет пропуски). */
export function normalizeDB(migrated: RawDB): DB {
  const base = defaultDB();
  return {
    ...base,
    ...migrated,
    schemaVersion: SCHEMA_VERSION,
    profile: { ...base.profile, ...(migrated.profile || {}) },
    settings: { ...base.settings, ...(migrated.settings || {}) },
    log: migrated.log ?? [],
    foods: migrated.foods ?? [],
    diary: migrated.diary ?? {},
    bw: migrated.bw ?? [],
    onb: { ...base.onb, ...(migrated.onb ?? {}) },
  } as DB;
}

/** Мягкая загрузка: старые/вышедшие за границы значения обрезаются, а не теряют всю базу. */
export function clampDBNumbers(migrated: RawDB): RawDB {
  const clamp = (v: unknown, min: number, max: number, dflt: number) => {
    const n = typeof v === 'number' && Number.isFinite(v) ? v : dflt;
    return Math.max(min, Math.min(max, n));
  };
  // IMP-2: вход может быть каким угодно JSON — не-объекты пропускаем, а не бросаем TypeError.
  const obj = (v: unknown): v is RawDB => v !== null && typeof v === 'object' && !Array.isArray(v);
  const program = migrated.program;
  if (obj(program) && Array.isArray(program.days)) {
    for (const day of program.days as unknown[]) {
      if (!obj(day) || !Array.isArray(day.ex)) continue;
      for (const ex of day.ex as unknown[]) {
        if (!obj(ex)) continue;
        ex.w = clamp(ex.w, 0, 1000, 0);
        ex.sets = Math.round(clamp(ex.sets, 1, 20, 3));
        const minR = Math.round(clamp(ex.minR, 1, 90, 8));
        ex.minR = minR;
        ex.maxR = Math.round(clamp(ex.maxR, minR, 90, minR));
      }
    }
  }
  if (Array.isArray(migrated.log)) {
    for (const entry of migrated.log as unknown[]) {
      if (!obj(entry) || !Array.isArray(entry.items)) continue;
      for (const it of entry.items as unknown[]) {
        if (!obj(it)) continue;
        it.w = clamp(it.w, 0, 1000, 0);
        it.r = Math.round(clamp(it.r, 0, 999, 0));
        it.s = Math.round(clamp(it.s, 0, 20, 0));
        if (it.rir != null) it.rir = Math.round(clamp(it.rir, 0, 5, 0));
        if (Array.isArray(it.setsLog)) {
          for (const set of it.setsLog as unknown[]) {
            if (!obj(set)) continue;
            set.w = clamp(set.w, 0, 1000, 0);
            set.r = Math.round(clamp(set.r, 0, 999, 0));
          }
        }
      }
    }
  }
  if (obj(migrated.diary)) {
    for (const day of Object.values(migrated.diary as Record<string, unknown>)) {
      if (!obj(day)) continue;
      for (const m of ['b', 'l', 'd', 's'] as const) {
        if (!Array.isArray(day[m])) continue;
        for (const item of day[m] as unknown[]) {
          if (!obj(item)) continue;
          item.g = clamp(item.g, 1, 5000, 100);
        }
      }
    }
  }
  const profile = migrated.profile;
  if (obj(profile)) {
    profile.age = Math.round(clamp(profile.age, 1, 120, 25));
    profile.w = clamp(profile.w, 1, 500, 75);
    profile.h = clamp(profile.h, 1, 300, 175);
  }
  if (Array.isArray(migrated.bw)) {
    for (const x of migrated.bw as unknown[]) {
      if (!obj(x)) continue;
      x.kg = clamp(x.kg, 1, 500, 75);
    }
  }
  return migrated;
}

/**
 * Разобрать сырую строку без побочных эффектов.
 * Возвращает recovery-информацию вместо молчаливой подмены данных.
 * Валидные данные с «выпавшими за границы» старыми значениями мягко обрезаются.
 */
export function parseStoredDB(raw: string | null): LoadResult {
  if (!raw) return { db: defaultDB(), recovery: null };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { db: defaultDB(), recovery: { raw, code: 'error' } };
  }
  const rawObj = parsed as RawDB | null;
  const migrated = migrateDB(parsed);
  if (!migrated) {
    const version = rawObj && typeof rawObj.schemaVersion === 'number' ? rawObj.schemaVersion : 0;
    return { db: defaultDB(), recovery: { raw, code: version > SCHEMA_VERSION ? 'future' : 'invalid' } };
  }
  if (!validateBackupShape(migrated)) return { db: defaultDB(), recovery: { raw, code: 'invalid' } };
  // Структура корректна: строгие границы не должны «убивать» всю базу — обрезаем и грузим.
  return { db: normalizeDB(clampDBNumbers(migrated)), recovery: null };
}

/** Загрузка из localStorage с recovery-информацией (не затирает сырые данные). */
export function loadDB(): LoadResult {
  try {
    return parseStoredDB(localStorage.getItem(DBKEY));
  } catch {
    return { db: defaultDB(), recovery: null };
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

/** DATA-7 (v7): отдельный маленький ключ со счётчиком записей — читать дешевле, чем всю базу. */
export const REV_KEY = 'gymbook.rev';

export function readRev(): number {
  try {
    const n = Number(localStorage.getItem(REV_KEY));
    return Number.isInteger(n) && n >= 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function writeRev(rev: number): void {
  try {
    localStorage.setItem(REV_KEY, String(rev));
  } catch {
    /* счётчик не критичен: при потере сработает обычный merge по storage-событию */
  }
}

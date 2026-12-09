// Версионирование схемы данных и миграции (ТЗ 6.1).
// Каждая миграция — чистая функция «версия N → N+1»; неизвестная/будущая версия отвергается,
// чтобы старая сборка не испортила данные, созданные новой.

import { SCHEMA_VERSION } from './backup';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type RawDB = Record<string, any>;

/** Миграции по целевой версии: MIGRATIONS[2] переводит схему 1 → 2. */
export const MIGRATIONS: Record<number, (db: RawDB) => RawDB> = {
  // v1 → v2: появился schemaVersion и настройка подсказки прогрессии (по умолчанию включена).
  2: (db) => ({
    ...db,
    schemaVersion: 2,
    settings: { showHint: 1, ...(db.settings || {}) },
  }),
  // v2 → v3: трёхуровневое объяснение (hintLevel) и правила прогрессии G1/G3/G7.
  3: (db) => {
    const settings = { ...(db.settings || {}) };
    if (settings.hintLevel == null) {
      settings.hintLevel = settings.showHint === 0 ? 'off' : 'short';
    }
    if (settings.smartStep == null) settings.smartStep = 1;
    if (settings.returnAfterBreak == null) settings.returnAfterBreak = 1;
    if (settings.microDeload == null) settings.microDeload = 1;
    if (settings.beep == null) settings.beep = 1;
    return { ...db, schemaVersion: 3, settings };
  },
  // v3 → v4: заметки к упражнениям и настройка Wake Lock (бэклог P2 конкурентного анализа).
  4: (db) => {
    const settings = { ...(db.settings || {}) };
    if (settings.wakeLock == null) settings.wakeLock = 0;
    return {
      ...db,
      schemaVersion: 4,
      settings,
      notes: db.notes && typeof db.notes === 'object' ? db.notes : {},
    };
  },
  // v4 → v5: замены упражнений «на сегодня» (G8).
  5: (db) => ({
    ...db,
    schemaVersion: 5,
    swaps: db.swaps && typeof db.swaps === 'object' ? db.swaps : {},
  }),
  // v5 → v6: опциональный RIR (запас повторов), по умолчанию выключен.
  6: (db) => {
    const settings = { ...(db.settings || {}) };
    if (settings.rir == null) settings.rir = 0;
    return { ...db, schemaVersion: 6, settings };
  },
  // v6 → v7: счётчик записей rev — чтобы вкладки не перетирали друг друга молча.
  7: (db) => ({
    ...db,
    schemaVersion: 7,
    rev: Number.isFinite(db.rev) && (db.rev as number) >= 0 ? (db.rev as number) : 0,
  }),
};

/** Версия схемы у «сырых» данных: отсутствие поля означает первую версию. */
export function schemaOf(db: RawDB): number {
  const v = db.schemaVersion;
  return Number.isInteger(v) && (v as number) >= 1 ? (v as number) : 1;
}

/**
 * Последовательно применяет миграции до текущей версии.
 * Возвращает null, если данные не объект, версия будущая или для шага нет миграции.
 */
export function migrateDB(raw: unknown): RawDB | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  let db = raw as RawDB;
  let v = schemaOf(db);
  if (v > SCHEMA_VERSION) return null;
  while (v < SCHEMA_VERSION) {
    const step = MIGRATIONS[v + 1];
    if (!step) return null;
    try {
      db = step(db);
    } catch {
      return null;
    }
    const next = schemaOf(db);
    v = next > v ? next : v + 1;
  }
  return db;
}

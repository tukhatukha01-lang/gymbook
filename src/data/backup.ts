// Экспорт/импорт и слияние данных (Блок B ТЗ). Чистые функции — тестируются отдельно.

import type { BodyWeight, DB, Diary, Food, LogEntry } from '../types';
import { validateBackup, validateBackupShape, SCHEMA_VERSION, type BackupError } from '../domain/backup';
import { migrateDB, type RawDB } from '../domain/migrations';
import { itemSets } from '../domain/sets';
import { clampDBNumbers, defaultDB, normalizeDB } from './db';

export interface ParsedBackup {
  db: DB;
  stats: { workouts: number; foods: number; days: number };
}

export type ParseResult = { ok: true; value: ParsedBackup } | { ok: false; error: BackupError };

/** JSON резервной копии с версией схемы и датой. */
export function buildBackup(db: DB): string {
  return JSON.stringify({ ...db, schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString() }, null, 1);
}

/**
 * Разобрать и проверить файл резервной копии. Не бросает исключений.
 *
 * Порядок (IMP-1): версия схемы → миграция → проверка структуры → строгие границы.
 * Раньше структура проверялась ДО миграции, поэтому собственный старый бэкап
 * отвергался как «не GymBook». Теперь свежий файл проверяется строго (абсурдные
 * числа — отказ), а старый мигрируется и мягко обрезается, как при загрузке из
 * localStorage: сохранность данных важнее строгости к устаревшим значениям.
 */
export function parseBackup(text: string): ParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'notJson' };
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'notGymbook' };
  }
  // Чужой JSON (без единого поля модели) не должен импортироваться как пустая база.
  const obj = parsed as Record<string, unknown>;
  const looksLikeGymbook =
    (Array.isArray(obj.log) && obj.log.length > 0) ||
    (obj.program !== null &&
      typeof obj.program === 'object' &&
      Array.isArray((obj.program as Record<string, unknown>).days));
  if (!looksLikeGymbook) return { ok: false, error: 'notGymbook' };
  const sv = (parsed as RawDB).schemaVersion;
  if (sv !== undefined && (!Number.isInteger(sv) || (sv as number) < 1)) return { ok: false, error: 'badSchema' };
  if (typeof sv === 'number' && sv > SCHEMA_VERSION) return { ok: false, error: 'newerSchema' };

  const migrated = migrateDB(parsed);
  if (!migrated) return { ok: false, error: 'badSchema' };

  const isCurrent = sv === SCHEMA_VERSION;
  // Старые версии могли не знать про foods/diary/bw — нормализация заполняет пропуски,
  // а границы чисел мягко обрезаются (как при загрузке из localStorage).
  let normalized: RawDB;
  try {
    normalized = isCurrent ? migrated : clampDBNumbers(migrated);
  } catch {
    // IMP-2: clamp не должен бросать, но контракт важнее — на любом сбое отказ, а не падение.
    return { ok: false, error: 'notGymbook' };
  }
  const db = toDB(normalized);
  if (!validateBackupShape(db)) return { ok: false, error: 'notGymbook' };
  if (isCurrent && !validateBackup(db)) return { ok: false, error: 'notGymbook' };

  return {
    ok: true,
    value: {
      db,
      stats: {
        workouts: db.log.filter((h) => h.finished).length,
        foods: db.foods.length,
        days: Object.keys(db.diary).length,
      },
    },
  };
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Нормализация импортированных данных в текущую схему — через общий normalizeDB. */
export function toDB(imported: any): DB {
  const { exportedAt: _exportedAt, ...data } = imported;
  const db = normalizeDB(data as RawDB);
  return {
    ...db,
    activeDay: typeof data.activeDay === 'number' ? data.activeDay : 0,
    // IMP-DATE-1: битая дата старта превращала неделю программы в NaN.
    progStart: typeof data.progStart === 'string' && DATE_RE.test(data.progStart) ? data.progStart : defaultDB().progStart,
    kcalGoal: typeof data.kcalGoal === 'number' ? data.kcalGoal : null,
    lastBackupAt: typeof data.lastBackupAt === 'string' ? data.lastBackupAt : null,
  };
}

/** Слияние: история, продукты, дневник, вес, заметки и замены; профиль/настройки — текущие. */
export function mergeDB(current: DB, imported: DB): DB {
  return {
    ...current,
    schemaVersion: SCHEMA_VERSION,
    log: mergeLog(current.log, imported.log),
    foods: mergeFoods(current.foods, imported.foods),
    diary: mergeDiary(current.diary, imported.diary),
    bw: mergeBw(current.bw, imported.bw),
    // Слияние заметок/замен: текущие значения приоритетнее, недостающие добавляются.
    notes: { ...(imported.notes || {}), ...(current.notes || {}) },
    swaps: { ...(imported.swaps || {}), ...(current.swaps || {}) },
  };
}

/**
 * DATA-7 (v7): разрешение конфликта двух вкладок. `remote` уже записан в localStorage,
 * `local` — состояние этой вкладки с несохранённой правкой. Данные сливаем (история и
 * дневник не теряются), но профиль/настройки/программу оставляем локальными: их менял
 * пользователь здесь.
 */
export function resolveConflict(local: DB, remote: DB): DB {
  const merged = mergeDB(remote, local);
  return {
    ...merged,
    profile: local.profile,
    settings: local.settings,
    program: local.program,
    progStart: local.progStart,
    activeDay: local.activeDay,
    kcalGoal: local.kcalGoal,
    lastBackupAt: local.lastBackupAt,
    rev: Math.max(local.rev ?? 0, remote.rev ?? 0),
  };
}

const doneCount = (h: LogEntry): number => (h.items || []).filter((i) => i.done).length;

/** Объём за тренировку (с учётом посерийной записи) — для выбора более полной версии дня. */
const entryVolume = (h: LogEntry): number =>
  (h.items || []).reduce((sum, it) => sum + itemSets(it).reduce((a, s) => a + (+s.w || 0) * (+s.r || 0), 0), 0);

export function mergeLog(a: LogEntry[], b: LogEntry[]): LogEntry[] {
  const byDate = new Map<string, LogEntry>();
  for (const h of a) byDate.set(h.d, h);
  for (const h of b) {
    const cur = byDate.get(h.d);
    if (!cur) {
      byDate.set(h.d, h);
      continue;
    }
    // Больше отмеченных упражнений — полнее; при равенстве сравниваем объём подходов.
    const better = doneCount(h) > doneCount(cur) || (doneCount(h) === doneCount(cur) && entryVolume(h) > entryVolume(cur));
    if (better) byDate.set(h.d, h);
  }
  return [...byDate.values()].sort((x, y) => x.d.localeCompare(y.d));
}

export function mergeFoods(a: Food[], b: Food[]): Food[] {
  const byName = new Map<string, Food>();
  for (const f of a) byName.set(f.n, f);
  for (const f of b) if (!byName.has(f.n)) byName.set(f.n, f);
  return [...byName.values()];
}

export function mergeDiary(a: Diary, b: Diary): Diary {
  const out: Diary = { ...a };
  for (const [date, entries] of Object.entries(b || {})) {
    if (!out[date]) {
      out[date] = entries;
      continue;
    }
    const merged = { ...out[date] };
    for (const m of ['b', 'l', 'd', 's'] as const) {
      const existing = merged[m] || [];
      const seen = new Set(existing.map((i) => i.n + ':' + i.g));
      const extra = (entries?.[m] || []).filter((i) => !seen.has(i.n + ':' + i.g));
      merged[m] = [...existing, ...extra];
    }
    out[date] = merged;
  }
  return out;
}

export function mergeBw(a: BodyWeight[], b: BodyWeight[]): BodyWeight[] {
  const byDate = new Map(a.map((x) => [x.d, x]));
  for (const x of b) if (!byDate.has(x.d)) byDate.set(x.d, x);
  return [...byDate.values()].sort((x, y) => x.d.localeCompare(y.d));
}

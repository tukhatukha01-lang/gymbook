// Экспорт/импорт и слияние данных (Блок B ТЗ). Чистые функции — тестируются отдельно.

import type { BodyWeight, DB, Diary, Food, LogEntry } from '../types';
import { validateBackup, SCHEMA_VERSION, type BackupError } from '../domain/backup';
import { migrateDB } from '../domain/migrations';
import { itemSets } from '../domain/sets';
import { defaultDB } from './db';

export interface ParsedBackup {
  db: DB;
  stats: { workouts: number; foods: number; days: number };
}

export type ParseResult = { ok: true; value: ParsedBackup } | { ok: false; error: BackupError };

/** JSON резервной копии с версией схемы и датой. */
export function buildBackup(db: DB): string {
  return JSON.stringify({ ...db, schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString() }, null, 1);
}

/** Разобрать и проверить файл резервной копии. Не бросает исключений. */
export function parseBackup(text: string): ParseResult {
  let parsed: any;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'notJson' };
  }
  if (!validateBackup(parsed)) return { ok: false, error: 'notGymbook' };
  const sv = parsed.schemaVersion;
  if (sv !== undefined && (!Number.isInteger(sv) || sv < 1)) return { ok: false, error: 'badSchema' };
  if (typeof sv === 'number' && sv > SCHEMA_VERSION) return { ok: false, error: 'newerSchema' };
  const migrated = migrateDB(parsed);
  if (!migrated) return { ok: false, error: 'badSchema' };
  const db = toDB(migrated);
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

/** Нормализация импортированных данных в текущую схему (заполняет пропуски). */
export function toDB(imported: any): DB {
  const base = defaultDB();
  const { exportedAt: _exportedAt, ...data } = imported;
  return {
    ...base,
    ...data,
    schemaVersion: SCHEMA_VERSION,
    profile: { ...base.profile, ...(imported.profile || {}) },
    settings: { ...base.settings, ...(imported.settings || {}) },
    program: imported.program || base.program,
    log: Array.isArray(imported.log) ? imported.log : [],
    foods: Array.isArray(imported.foods) ? imported.foods : [],
    diary: imported.diary && typeof imported.diary === 'object' ? imported.diary : {},
    bw: Array.isArray(imported.bw) ? imported.bw : [],
    onb: { ...base.onb, ...(imported.onb || {}) },
    activeDay: typeof imported.activeDay === 'number' ? imported.activeDay : 0,
    progStart: typeof imported.progStart === 'string' ? imported.progStart : base.progStart,
    kcalGoal: typeof imported.kcalGoal === 'number' ? imported.kcalGoal : null,
    lastBackupAt: typeof imported.lastBackupAt === 'string' ? imported.lastBackupAt : null,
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

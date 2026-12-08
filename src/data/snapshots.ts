// Авто-снимки базы в localStorage (боль конкурентов: «5 лет данных пропали»).
// Снимок делается не чаще раза в день, храним последние 3 — это страховка между ручными бэкапами.

import type { DB } from '../types';

export const SNAP_KEY = 'gymbook.snaps.v1';
const MAX_SNAPS = 3;

export interface Snapshot {
  at: string; // ISO-дата/время снимка
  db: DB;
}

/** Чистая функция: добавить снимок; force=true добавляет даже внутри дня (для страховки). */
export function pushSnapshot(list: Snapshot[], db: DB, now: string, force = false): Snapshot[] {
  const datePart = now.slice(0, 10);
  const hasToday = list.some((s) => s.at.slice(0, 10) === datePart);
  const next = !force && hasToday ? list : [...list, { at: now, db }];
  return next.slice(-MAX_SNAPS);
}

/** Снимок, который можно восстановить (последний). */
export function latestSnapshot(list: Snapshot[]): Snapshot | null {
  return list.length ? list[list.length - 1] : null;
}

/** Размер снимков в байтах — для аудита хранилища. */
export function snapshotsBytes(list: Snapshot[]): number {
  try {
    return new TextEncoder().encode(JSON.stringify(list)).length;
  } catch {
    return 0;
  }
}

function read(): Snapshot[] {
  try {
    const raw = localStorage.getItem(SNAP_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((s) => s && typeof s.at === 'string' && s.db) : [];
  } catch {
    return [];
  }
}

function write(list: Snapshot[]): void {
  try {
    localStorage.setItem(SNAP_KEY, JSON.stringify(list));
  } catch {
    /* нет места — снимки не критичны, ручной бэкап остаётся */
  }
}

/** Вызывается при старте приложения и после изменений; force — обязательный снимок. */
export function autoSnapshot(db: DB, now: string = new Date().toISOString(), force = false): Snapshot[] {
  const list = pushSnapshot(read(), db, now, force);
  write(list);
  return list;
}

export function listSnapshots(): Snapshot[] {
  return read();
}

export function clearSnapshots(): void {
  try {
    localStorage.removeItem(SNAP_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * DATA-8: освободить место, оставив только последние `keep` снимков.
 * Вызывается, когда запись базы не прошла из-за квоты: свежие данные важнее истории снимков.
 */
export function pruneSnapshots(keep = 1): number {
  const list = read();
  const target = Math.max(1, keep); // PRUNE-1: хотя бы один снимок остаётся всегда
  if (list.length <= target) return list.length;
  write(list.slice(-target));
  return target;
}

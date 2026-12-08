// Оценка объёма данных в localStorage (ТЗ 6.1: аудит хранилища до решения об IndexedDB).
// Храним одну запись gymbook.v1; типичный объём — сотни КБ при годах истории, лимит браузера ≈5 МБ.

import { getLang } from '../i18n';

/** Практический лимит localStorage в браузерах (символы UTF-16). */
export const STORAGE_LIMIT_BYTES = 5 * 1024 * 1024;

/** Приблизительный размер сериализованной базы в байтах (UTF-8). */
export function estimateBytes(db: unknown): number {
  try {
    const json = JSON.stringify(db) ?? '';
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(json).length;
    return json.length * 2;
  } catch {
    return 0;
  }
}

export interface StorageReport {
  bytes: number;
  limit: number;
  /** Доля занятого лимита, 0..1. */
  ratio: number;
  /** Пора предупредить пользователя и предложить бэкап/чистку. */
  nearLimit: boolean;
}

export function storageReport(db: unknown): StorageReport {
  const bytes = estimateBytes(db);
  const ratio = Math.min(1, bytes / STORAGE_LIMIT_BYTES);
  return { bytes, limit: STORAGE_LIMIT_BYTES, ratio, nearLimit: ratio >= 0.8 };
}

/** Префикс всех ключей приложения в localStorage. */
export const USAGE_PREFIX = 'gymbook.';

export interface UsagePiece {
  key: string;
  bytes: number;
}

export interface UsageReport extends StorageReport {
  pieces: UsagePiece[];
}

/**
 * DATA-8: реальный объём приложения — база + авто-снимки + recovery + таймер,
 * а не только одна запись базы. Считаем в UTF-16 символах (×2 байта), как браузер.
 */
export function usageFromEntries(entries: Array<[string, string | null]>): UsageReport {
  let bytes = 0;
  const pieces: UsagePiece[] = [];
  for (const [key, value] of entries) {
    if (!key.startsWith(USAGE_PREFIX)) continue;
    const size = (key.length + (value?.length ?? 0)) * 2;
    bytes += size;
    pieces.push({ key, bytes: size });
  }
  const ratio = Math.min(1, bytes / STORAGE_LIMIT_BYTES);
  return { bytes, pieces, limit: STORAGE_LIMIT_BYTES, ratio, nearLimit: ratio >= 0.8 };
}

/** Человекочитаемый размер: «812 КБ» / «1.4 MB» по текущему языку. */
export function formatBytes(bytes: number): string {
  const en = getLang() === 'en';
  const kb = bytes / 1024;
  if (kb < 1) return bytes + (en ? ' B' : ' Б');
  if (kb < 1024) return Math.round(kb) + (en ? ' KB' : ' КБ');
  const mb = (kb / 1024).toFixed(1);
  return (en ? mb.replace('.', '.') : mb.replace('.', ',')) + (en ? ' MB' : ' МБ');
}

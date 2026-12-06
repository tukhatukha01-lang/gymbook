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

/** Человекочитаемый размер: «812 КБ» / «1.4 MB» по текущему языку. */
export function formatBytes(bytes: number): string {
  const en = getLang() === 'en';
  const kb = bytes / 1024;
  if (kb < 1) return bytes + (en ? ' B' : ' Б');
  if (kb < 1024) return Math.round(kb) + (en ? ' KB' : ' КБ');
  const mb = (kb / 1024).toFixed(1);
  return (en ? mb.replace('.', '.') : mb.replace('.', ',')) + (en ? ' MB' : ' МБ');
}

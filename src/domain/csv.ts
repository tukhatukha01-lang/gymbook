// CSV-экспорт истории тренировок (локально, для таблиц и переезда в другие приложения).
// RFC 4180: поля с запятой/кавычками/переводами строк экранируются двойными кавычками.

import type { LogEntry } from '../types';
import { tonnageOf } from './progression';

const esc = (v: string | number): string => {
  const s = String(v);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

export const CSV_HEADER = ['date', 'day', 'exercise', 'weight_kg', 'reps', 'sets', 'volume_kg', 'done'];

/** Построить CSV по всей истории. `sep` — разделитель (',' по умолчанию). */
export function logToCsv(log: LogEntry[], sep = ','): string {
  const rows: string[] = [CSV_HEADER.join(sep)];
  const sorted = [...log].sort((a, b) => a.d.localeCompare(b.d));
  for (const h of sorted) {
    for (const it of h.items || []) {
      rows.push(
        [
          h.d,
          h.day || '',
          it.n,
          +it.w,
          +it.r,
          +it.s,
          it.done ? +it.w * +it.r * +it.s : 0,
          it.done ? 1 : 0,
        ]
          .map(esc)
          .join(sep),
      );
    }
    if (!(h.items || []).length) {
      rows.push([h.d, h.day || '', '', '', '', '', 0, h.finished ? 1 : 0].map(esc).join(sep));
    }
  }
  return rows.join('\r\n') + '\r\n';
}

/** Суммарный объём за всё время — для строки «экспортировано N тренировок». */
export function totalVolume(log: LogEntry[]): number {
  return log.reduce((a, h) => a + tonnageOf(h), 0);
}

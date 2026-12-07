// Даты в формате YYYY-MM-DD (локальное время, без UTC-сдвигов).

export function dkey(d: Date): string {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

export function todayKey(): string {
  return dkey(new Date());
}

/** Локальная дата из ISO-строки (снимки хранят UTC; сравнивать «сегодня» нужно по локали). */
export function isoDayKey(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : dkey(d);
}

export function daysAgoKey(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return dkey(d);
}

/** Дата с фиксированным полднем — для надёжной арифметики дней без DST-сдвигов. */
export function toNoon(ds: string): Date {
  return new Date(ds + 'T12:00:00');
}

/** Целые дни между ISO-датами (положительное — «столько дней назад»). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toNoon(to).getTime() - toNoon(from).getTime()) / 864e5);
}

// Форматирование чисел под текущий язык. В русской локали дробная часть — через запятую.

import { locale } from './i18n';

/** Число с разделителями тысяч (для объёмов и калорий). */
export const fmt = (n: number): string => Math.round(n).toLocaleString(locale());

/** Вес с точностью 0.5 (например, 32.5 → «32,5»). */
export const fmtWeight = (n: number): string => (Math.round(n * 10) / 10).toLocaleString(locale());

/**
 * Парсинг числа из поля ввода: принимает и «12,5», и «12.5».
 * Возвращает 0 для пустой/некорректной строки (раньше «12,5» превращалось в 0 из-за Number()).
 */
export function parseNum(value: string | number | null | undefined): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (value == null) return 0;
  const v = Number(String(value).trim().replace(',', '.'));
  return Number.isFinite(v) ? v : 0;
}

/** A-3: пустое поле = дефолт, а не минимум (0 — валидное число для parseNum). */
export function parseNumOr(value: string | number | null | undefined, fallback: number): number {
  if (typeof value === 'string' && value.trim() === '') return fallback;
  if (value == null) return fallback;
  return parseNum(value);
}

/** Русская плюрализация: 1 тренировка / 2 тренировки / 5 тренировок. */
export function pluralRu(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(Math.round(n));
  const n10 = abs % 10;
  const n100 = abs % 100;
  if (n10 === 1 && n100 !== 11) return one;
  if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
  return many;
}

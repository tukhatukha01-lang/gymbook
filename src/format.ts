export const fmt = (n: number): string => Math.round(n).toLocaleString('ru-RU');

/** Вес с точностью 0.5 (например, 32.5 → «32,5»). */
export const fmtWeight = (n: number): string => (Math.round(n * 10) / 10).toLocaleString('ru-RU');

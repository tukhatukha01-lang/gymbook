// Десятичный ввод: чистая логика черновика строки.
// Причина бага DATA-2: controlled input с числом + parseNum на каждый символ «съедал»
// разделитель, и «12,5» превращалось в 125. Здесь строка-черновик живёт до commit.

import { parseNum } from '../format';
import { getLang } from '../i18n';

/** Разделитель дробной части по текущей локали. */
const separator = (): string => (getLang() === 'en' ? '.' : ',');

export interface DecimalOptions {
  /** Только целые (без разделителя). */
  integer?: boolean;
  /** Максимум знаков после разделителя. */
  fraction?: number;
  min?: number;
  max?: number;
  fallback?: number;
}

/** Оставить только цифры и один разделитель; не превращать пустое в 0. */
export function sanitizeDecimal(text: string, opts: DecimalOptions = {}): string {
  const integer = !!opts.integer;
  const fraction = Math.max(0, Math.min(6, opts.fraction ?? 2));
  let out = '';
  let sepSeen = false;
  for (const ch of text) {
    if (ch >= '0' && ch <= '9') {
      const sepIndex = out.indexOf('.');
      if (sepSeen && sepIndex >= 0 && out.length - sepIndex - 1 >= fraction) continue;
      out += ch;
    } else if (!integer && (ch === ',' || ch === '.') && !sepSeen) {
      sepSeen = true;
      out += '.';
    }
  }
  return out.replace('.', separator()); // черновик в разделителе текущей локали
}

/** Превратить черновик в число с ограничениями (вызывать на blur/Enter/сохранение). */
export function commitDecimal(text: string, opts: DecimalOptions = {}): number {
  const trimmed = (text ?? '').trim();
  const parsed = trimmed === '' ? NaN : parseNum(trimmed);
  const min = opts.min ?? 0;
  const max = opts.max ?? 1000;
  const dflt = opts.fallback ?? min;
  const value = Number.isFinite(parsed) ? parsed : dflt;
  const clamped = Math.max(min, Math.min(max, value));
  return opts.integer ? Math.round(clamped) : clamped;
}

/** Показать число как черновик для поля (разделитель по локали). */
export function displayDecimal(value: number, integer = false): string {
  if (!Number.isFinite(value)) return '';
  return integer ? String(Math.round(value)) : String(value).replace('.', separator());
}

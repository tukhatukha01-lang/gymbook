import { describe, it, expect } from 'vitest';
import { sanitizeDecimal, commitDecimal, displayDecimal } from '../src/ui/decimal';
import { setLang } from '../src/i18n';

describe('sanitizeDecimal (DATA-2)', () => {
  it('сохраняет разделитель, пока идёт ввод', () => {
    expect(sanitizeDecimal('12,')).toBe('12,');
    expect(sanitizeDecimal('12,5')).toBe('12,5');
    expect(sanitizeDecimal('12.5')).toBe('12,5');
  });

  it('не даёт два разделителя и лишние дроби', () => {
    expect(sanitizeDecimal('12,,5')).toBe('12,5');
    expect(sanitizeDecimal('12,567')).toBe('12,56');
  });

  it('убирает буквы и минус', () => {
    expect(sanitizeDecimal('abc')).toBe('');
    expect(sanitizeDecimal('-3')).toBe('3');
    expect(sanitizeDecimal('1a2b3')).toBe('123');
  });

  it('целые: разделитель не нужен', () => {
    expect(sanitizeDecimal('12,5', { integer: true })).toBe('125');
  });

  it('пустая строка остаётся пустой (не 0)', () => {
    expect(sanitizeDecimal('')).toBe('');
  });
});

describe('commitDecimal', () => {
  it('применяет значение и границы', () => {
    expect(commitDecimal('12,5')).toBe(12.5);
    expect(commitDecimal('99999', { max: 1000 })).toBe(1000);
    expect(commitDecimal('-5', { min: 0 })).toBe(0);
    expect(commitDecimal('', { min: 1, fallback: 100 })).toBe(100);
  });

  it('целые округляются', () => {
    expect(commitDecimal('12,7', { integer: true })).toBe(13);
  });
});

describe('displayDecimal', () => {
  it('показывает дробь с запятой', () => {
    expect(displayDecimal(12.5)).toBe('12,5');
    expect(displayDecimal(12.5, true)).toBe('13');
  });

  it('в EN-локали — с точкой (N-5)', () => {
    setLang('en');
    expect(displayDecimal(12.5)).toBe('12.5');
    expect(sanitizeDecimal('12,5')).toBe('12.5');
    setLang('ru');
    expect(displayDecimal(12.5)).toBe('12,5');
  });
});

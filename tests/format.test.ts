import { describe, it, expect } from 'vitest';
import { parseNum, fmt, fmtWeight, pluralRu } from '../src/format';
import { setLang } from '../src/i18n';

describe('parseNum (дробный ввод)', () => {
  it('принимает запятую как разделитель', () => {
    expect(parseNum('12,5')).toBe(12.5);
    expect(parseNum('0,5')).toBe(0.5);
  });

  it('принимает точку и пробелы', () => {
    expect(parseNum(' 12.5 ')).toBe(12.5);
    expect(parseNum('60')).toBe(60);
  });

  it('некорректный ввод не превращается в NaN', () => {
    expect(parseNum('')).toBe(0);
    expect(parseNum('abc')).toBe(0);
    expect(parseNum(null)).toBe(0);
    expect(parseNum(undefined)).toBe(0);
  });

  it('число проходит насквозь', () => {
    expect(parseNum(32.5)).toBe(32.5);
    expect(parseNum(NaN)).toBe(0);
  });
});

describe('pluralRu (B-13)', () => {
  it('1 тренировка / 2 тренировки / 5 тренировок', () => {
    expect(pluralRu(1, 'тренировка', 'тренировки', 'тренировок')).toBe('тренировка');
    expect(pluralRu(2, 'тренировка', 'тренировки', 'тренировок')).toBe('тренировки');
    expect(pluralRu(4, 'тренировка', 'тренировки', 'тренировок')).toBe('тренировки');
    expect(pluralRu(5, 'тренировка', 'тренировки', 'тренировок')).toBe('тренировок');
  });

  it('исключения 11–14 и 21', () => {
    expect(pluralRu(11, 'тренировка', 'тренировки', 'тренировок')).toBe('тренировок');
    expect(pluralRu(12, 'тренировка', 'тренировки', 'тренировок')).toBe('тренировок');
    expect(pluralRu(21, 'тренировка', 'тренировки', 'тренировок')).toBe('тренировка');
    expect(pluralRu(22, 'тренировка', 'тренировки', 'тренировок')).toBe('тренировки');
  });
});

describe('форматирование под язык', () => {
  it('RU — запятая в дробях', () => {
    setLang('ru');
    expect(fmtWeight(32.5)).toBe('32,5');
    expect(fmt(1500)).toMatch(/1\s?500/);
  });

  it('EN — точка в дробях', () => {
    setLang('en');
    expect(fmtWeight(32.5)).toBe('32.5');
    setLang('ru');
  });
});

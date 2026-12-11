import { describe, it, expect } from 'vitest';
import { DICTIONARIES, ALL_KEYS, t, setLang, locale, normalizeLang, defaultLang, LANG_LABEL } from '../src/i18n';
import { muscleKey, muscleLabel } from '../src/i18n/muscle';

describe('словари i18n', () => {
  it('EN покрывает все ключи RU и наоборот', () => {
    const ru = Object.keys(DICTIONARIES.ru).sort();
    const en = Object.keys(DICTIONARIES.en).sort();
    expect(en).toEqual(ru);
  });

  it('нет пустых строк', () => {
    for (const key of ALL_KEYS) {
      expect(DICTIONARIES.ru[key]?.trim(), 'ru:' + key).toBeTruthy();
      expect(DICTIONARIES.en[key]?.trim(), 'en:' + key).toBeTruthy();
    }
  });

  it('плейсхолдеры {..} совпадают в RU и EN', () => {
    const vars = (s: string) => (s.match(/\{\w+\}/g) || []).sort();
    for (const key of ALL_KEYS) {
      expect(vars(DICTIONARIES.ru[key]), key).toEqual(vars(DICTIONARIES.en[key]));
    }
  });

  it('t() подставляет значения и переключает язык', () => {
    setLang('ru');
    expect(t('workout.title')).toBe('Тренировка');
    expect(t('workout.week', { n: 3 })).toBe('неделя 3');
    setLang('en');
    expect(t('workout.title')).toBe('Workout');
    expect(t('workout.week', { n: 3 })).toBe('week 3');
    setLang('ru');
  });

  it('неизвестный ключ не падает', () => {
    expect(t('no.such.key' as never)).toBe('no.such.key');
  });

  it('locale() и метки языков', () => {
    expect(locale('ru')).toBe('ru-RU');
    expect(locale('en')).toBe('en-GB');
    expect(LANG_LABEL.ru).toBe('Русский');
    expect(LANG_LABEL.en).toBe('English');
  });

  it('normalizeLang/defaultLang терпимы к окружению', () => {
    expect(normalizeLang('en')).toBe('en');
    expect(normalizeLang('de')).toBeUndefined();
    expect(['ru', 'en']).toContain(defaultLang());
  });
});

describe('метки групп мышц', () => {
  const PAIRS: [string, string][] = [
    ['Грудь', 'Chest'],
    ['Спина', 'Back'],
    ['Ноги', 'Legs'],
    ['Ягодицы', 'Glutes'],
    ['Плечи', 'Shoulders'],
    ['Руки', 'Arms'],
    ['Кор', 'Core'],
    ['Кардио', 'Cardio'],
  ];

  it('известные группы получают ключ, неизвестные — null', () => {
    expect(muscleKey(' Кор ')).toBe('muscle.core');
    expect(muscleKey('Своё')).toBeNull();
    expect(muscleKey('Unclassified')).toBeNull();
  });

  it('все 8 групп: RU-значение совпадает, EN переводится', () => {
    for (const [ru, en] of PAIRS) {
      const key = muscleKey(ru);
      expect(key).not.toBeNull();
      setLang('ru');
      expect(t(key!)).toBe(ru);
      setLang('en');
      expect(t(key!)).toBe(en);
    }
    setLang('ru');
  });

  it('muscleLabel переводит известное и не трогает неизвестное', () => {
    setLang('en');
    expect(muscleLabel('Грудь')).toBe('Chest');
    expect(muscleLabel('Своё')).toBe('Своё');
    setLang('ru');
    expect(muscleLabel('Грудь')).toBe('Грудь');
  });
});

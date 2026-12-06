import { describe, it, expect } from 'vitest';
import { DICTIONARIES, ALL_KEYS, t, setLang, locale, normalizeLang, defaultLang, LANG_LABEL } from '../src/i18n';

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

// Локализация UI (ТЗ, раздел 5): строки вынесены из компонентов в словари.
// RU — источник истины; EN обязан иметь те же ключи (проверяется тестом i18n.test.ts).
// Словари разбиты по фрагментам, чтобы разные части приложения не конфликтовали.

import { coreRu, coreEn } from './core';
import { screensARu, screensAEn } from './frag-screens-a';
import { screensBRu, screensBEn } from './frag-screens-b';
import { componentsRu, componentsEn } from './frag-components';

export type Lang = 'ru' | 'en';

const RU = { ...coreRu, ...screensARu, ...screensBRu, ...componentsRu };
const EN = { ...coreEn, ...screensAEn, ...screensBEn, ...componentsEn };

/** TYPE-1: ключи — литеральный union словаря, а не string: опечатка ловится typecheck. */
export type TKey = keyof typeof RU;

const DICTS: Record<Lang, Record<string, string>> = { ru: RU, en: EN };

/** Языковые метки для переключателя. */
export const LANG_LABEL: Record<Lang, string> = { ru: 'Русский', en: 'English' };

/** Язык по умолчанию до того, как пользователь выбрал его в настройках. */
export function defaultLang(): Lang {
  try {
    return /^ru\b/i.test(navigator.language || '') ? 'ru' : 'en';
  } catch {
    return 'ru';
  }
}

export function normalizeLang(v: unknown): Lang | undefined {
  return v === 'ru' || v === 'en' ? v : undefined;
}

let current: Lang = 'ru';

export function setLang(l: Lang): void {
  current = l;
}

export function getLang(): Lang {
  return current;
}

/** BCP-47 локаль для Intl/toLocaleDateString. */
export function locale(l: Lang = current): string {
  return l === 'en' ? 'en-GB' : 'ru-RU';
}

/**
 * Перевод по ключу. `{name}` подставляется из vars.
 * Неизвестный ключ в проде отдаёт сам ключ, в тестах ловится проверкой паритета словарей.
 */
export function t(key: TKey, vars?: Record<string, string | number>): string {
  const dict = DICTS[current];
  const raw = dict[key] ?? RU[key] ?? key;
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (m, name) => (name in vars ? String(vars[name]) : m));
}

/** Все ключи словаря — для проверки паритета RU/EN в тестах. */
export const ALL_KEYS: TKey[] = Object.keys(RU) as TKey[];
export const DICTIONARIES = { ru: RU, en: EN } as const;

// Локализация меток групп мышц.
// Данные (LIB и карта внешних программ) хранят русские названия, потому что это же
// название видит пользователь в конструкторе. В EN-интерфейсе метку нужно перевести.
// Неизвестная метка (пользовательская группа, «Unclassified») показывается как есть.

import type { TKey } from './index';
import { t } from './index';

const KEYS: Record<string, TKey> = {
  'Грудь': 'muscle.chest',
  'Спина': 'muscle.back',
  'Ноги': 'muscle.legs',
  'Ягодицы': 'muscle.glutes',
  'Плечи': 'muscle.shoulders',
  'Руки': 'muscle.arms',
  'Кор': 'muscle.core',
  'Кардио': 'muscle.cardio',
};

/** Ключ перевода для известной группы мышц; null — метку показываем как есть. */
export function muscleKey(name: string): TKey | null {
  return KEYS[name.trim()] ?? null;
}

/** Локализованная метка группы мышц; неизвестную группу возвращает как есть. */
export function muscleLabel(name: string): string {
  const key = muscleKey(name);
  return key ? t(key) : name;
}

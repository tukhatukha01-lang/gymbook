// Общие типы доменной модели GymBook 2.0.
// Слепок с текущей схемы localStorage (gymbook.v1), чтобы перенос был 1:1.

export type Sex = 'm' | 'f';
export type Goal = 'loss' | 'gain' | 'maintain' | 'strength' | 'sport';

/** Снаряд упражнения: штанга / гантели / тренажёр / блок / свой вес. */
export type Equip = 'bar' | 'db' | 'mach' | 'cable' | 'bw';

export interface Profile {
  sex: Sex;
  age: number;
  w: number; // вес, кг
  h: number; // рост, см
  goal: Goal;
  act: number; // множитель бытовой активности
  /** Процент жира (опционально). Если задан, базовый обмен считается по Кетч-Макардлу. */
  bodyFat?: number | null;
}

export interface Settings {
  mode: 'auto' | 'weight';
  maxR: number;
  pct: number; // процент в неделю (режим «по весу»)
  deload: number; // 0/1 — разгрузка каждые 6 недель
  rest: number; // отдых, сек (0 — выключен)
  theme?: 'auto' | 'light' | 'dark';
}

export interface ExerciseSlot {
  n: string; // название
  m?: string; // группа мышц
  eq: string; // снаряд (см. Equip; допускаем произвольный для кастомных)
  sets: number;
  minR: number;
  maxR: number;
  w: number; // стартовый вес
}

export interface ProgramDay {
  n: string;
  ex: ExerciseSlot[];
}

export interface Program {
  name: string;
  id: string;
  days: ProgramDay[];
}

export interface LogItem {
  n: string;
  w: number;
  r: number;
  s: number;
  done?: boolean;
  day?: string;
  k?: string; // ключ слота
}

export interface LogEntry {
  d: string; // ISO-дата YYYY-MM-DD
  day: string;
  items: LogItem[];
  finished?: boolean;
}

export interface Food {
  n: string;
  k: number; // ккал на 100 г
  p: number; // белки
  f: number; // жиры
  c: number; // углеводы
  cat?: string;
}

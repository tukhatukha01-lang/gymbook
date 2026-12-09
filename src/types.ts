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
  /** 1 — показывать подсказку прогрессии (вес/повторы), 0 — выкл (ТЗ D1). Устарело: см. hintLevel. */
  showHint?: number;
  /** Уровень объяснений подсказки: off | short | explain (ТЗ G4). */
  hintLevel?: 'off' | 'short' | 'explain';
  /** 1 — умный шаг веса: большой прыжок заменяем повторами (G1). Дефолт 1. */
  smartStep?: number;
  /** 1 — снижать вес после долгого перерыва в упражнении (G3). Дефолт 1. */
  returnAfterBreak?: number;
  /** 1 — микро-разгрузка упражнения после серии провалов (G7). Дефолт 1. */
  microDeload?: number;
  /** 1 — звуковой сигнал окончания отдыха (WebAudio, без сети). Дефолт 1. */
  beep?: number;
  /** 1 — держать экран включённым во время тренировки (Wake Lock). Дефолт 0. */
  wakeLock?: number;
  /** 1 — спрашивать RIR (запас повторов) после подхода. Дефолт 0 (не грузим экран). */
  rir?: number;
  /** Отдых для конкретного упражнения, сек (ТЗ E3). Нет записи — общий settings.rest. */
  restByExercise?: Record<string, number>;
  /** Язык интерфейса (ТЗ, раздел 5). Не задан — берём язык браузера. */
  lang?: 'ru' | 'en';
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

/** Один выполненный подход: свой вес и свои повторы. */
export interface SetEntry {
  w: number;
  r: number;
}

export interface LogItem {
  n: string;
  /** Агрегаты для совместимости: вес/повторы последнего подхода, число подходов. */
  w: number;
  r: number;
  s: number;
  done?: boolean;
  day?: string;
  k?: string; // ключ слота
  /** Запас повторов после подхода (0 — отказ, 3 — легко). Опционально, opt-in. */
  rir?: number;
  /** Посерийная запись (новый формат): каждый подход со своим весом и повторами. */
  setsLog?: SetEntry[];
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
  /** Проверено модерацией/куратором — выше в выдаче. */
  verified?: boolean;
}

export type Meal = 'b' | 'l' | 'd' | 's';

/** Одна запись в дневнике питания (снимок на момент добавления). */
export interface DiaryItem {
  n: string;
  g: number; // граммы
  k: number;
  p: number;
  f: number;
  c: number;
}

export type DiaryEntry = Record<Meal, DiaryItem[]>;
export type Diary = Record<string, DiaryEntry>; // ключ — ISO-дата

export interface BodyWeight {
  d: string;
  kg: number;
}

export interface Onboarding {
  quiz: number;
  prog: number;
  food: number;
  work: number;
}

/** Полная модель данных приложения (слепок с localStorage gymbook.v1). */
export interface DB {
  schemaVersion: number;
  /** DATA-7 (v7): счётчик записей — защита от молчаливой перезаписи из другой вкладки. */
  rev?: number;
  profile: Profile;
  settings: Settings;
  kcalGoal: number | null;
  progStart: string;
  activeDay: number;
  lastBackupAt: string | null;
  /** Дата закрытия напоминания (не считается экспортом). */
  backupDismissedAt?: string | null;
  program: Program;
  log: LogEntry[];
  foods: Food[];
  diary: Diary;
  bw: BodyWeight[];
  /** Заметки к упражнениям: имя → текст (локально). */
  notes?: Record<string, string>;
  /** Замены упражнений «на сегодня»: ключ слота → имя замены (программа не меняется). */
  swaps?: Record<string, string>;
  onb: Onboarding;
}

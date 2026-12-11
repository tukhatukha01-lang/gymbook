// Снимок для GymBook Coach (формат v1).
// Клиент формирует файл сам, на устройстве: агрегаты + сырые сессии, без сети.
// Тренер пересчитывает агрегаты теми же доменными функциями, поэтому формат
// версионирован, а валидация строгая: чужой/битый файл не должен ничего менять.
// Спецификация: docs/coach/snapshot-v1.md, решение: docs/adr/0002-coach-boundaries.md.

import type { DB, LogEntry, LogItem, SetEntry } from '../types';
import { hardSets, e1rmByExercise, muscleVolumeByWeek, weekTonnageSeries } from './analytics';
import { dkey } from './dates';
import { MAX_REPS, MAX_SETS, MAX_WEIGHT } from './sets';

export const COACH_SNAPSHOT_FORMAT = 'gymbook-coach-client';
export const COACH_SNAPSHOT_VERSION = 1 as const;

/** Лимиты: защита от гигантских/вредоносных файлов, а не от реального пользователя. */
export const MAX_SESSIONS = 5000;
export const MAX_ITEMS_PER_SESSION = 200;
export const MAX_BODYWEIGHT = 2000;
export const MAX_MUSCLES_PER_WEEK = 64;
export const MAX_EXERCISES = 2000;

export interface CoachSnapshotV1 {
  format: typeof COACH_SNAPSHOT_FORMAT;
  version: typeof COACH_SNAPSHOT_VERSION;
  /** ISO-дата формирования файла. */
  exportedAt: string;
  /** Период, за который собраны агрегаты и сессии. */
  period: { from: string; to: string };
  /** Минимум профиля: без имени, заметок и дневника питания. */
  client: { sex?: string; age?: number; goal?: string };
  aggregates: {
    tonnageByWeek: { week: string; from: string; tonnage: number; sessions: number }[];
    muscleVolumeByWeek: { week: string; muscles: { muscle: string; sets: number; tonnage: number }[] }[];
    e1rmByExercise: Record<string, number>;
    hardSets: number;
    sessions: number;
  };
  /** Сырые завершённые сессии за период. Поля item — только тренировочные (allowlist). */
  sessions: LogEntry[];
  /** Замеры веса за период — нужны тренеру для тренда. */
  bodyWeight: { d: string; kg: number }[];
}

export type CoachSnapshotError =
  | 'not-object'
  | 'bad-format'
  | 'bad-version'
  | 'bad-period'
  | 'bad-exported-at'
  | 'bad-client'
  | 'bad-aggregates'
  | 'bad-sessions'
  | 'bad-bodyweight'
  | 'too-many-sessions'
  | 'too-many-items'
  | 'too-many-bodyweight';

export type ParseResult = { ok: true; snapshot: CoachSnapshotV1 } | { ok: false; error: CoachSnapshotError };

/** Плоский объект (JSON-объект или null-prototype), а не класс/массив. */
function isObj(v: unknown): v is Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

/** Календарно валидная дата YYYY-MM-DD (30 февраля не пройдёт). */
function isDateKey(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + 'T12:00:00');
  return !Number.isNaN(d.getTime()) && dkey(d) === v;
}

function isNonNeg(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0;
}

/**
 * Строгий ISO-инстант: `YYYY-MM-DDTHH:mm:ss(.sss)Z` с календарно валидной датой.
 * `Date.parse` сам по себе принимает «2026-02-30» и нормализует в март — это не то,
 * что зафиксировано в спецификации.
 */
function isIsoInstant(v: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(v)) return false;
  if (!isDateKey(v.slice(0, 10))) return false;
  return !Number.isNaN(Date.parse(v));
}

/** Копия item по allowlist: новые поля LogItem не должны утекать автоматически. */
function copyItem(it: LogItem): LogItem {
  const out: LogItem = { n: it.n, w: it.w, r: it.r, s: it.s };
  if (it.done !== undefined) out.done = it.done;
  if (it.day !== undefined) out.day = it.day;
  if (it.k !== undefined) out.k = it.k;
  if (it.rir !== undefined) out.rir = it.rir;
  if (Array.isArray(it.setsLog)) out.setsLog = it.setsLog.map((s) => ({ w: s.w, r: s.r }));
  return out;
}

/**
 * Собирает снимок из локальной базы. `end` фиксирует «сегодня» (для тестов),
 * `weeks` — глубина истории агрегатов (по умолчанию 8, кламп 1..52),
 * `resolveMuscle` — функция приложения (обычно `muscleResolver(db.program)`).
 * Период: `from` = понедельник самой старой недели, `to` = дата `end`.
 */
export function buildCoachSnapshot(
  db: DB,
  opts: { weeks?: number; end?: Date; resolveMuscle?: (name: string) => string | undefined } = {},
): CoachSnapshotV1 {
  const rawWeeks = opts.weeks ?? 8;
  const weeks = Number.isFinite(rawWeeks) ? Math.max(1, Math.min(52, Math.floor(rawWeeks))) : 8;
  const end = opts.end ?? new Date();
  if (!(end instanceof Date) || Number.isNaN(end.getTime())) {
    throw new TypeError('coachSnapshot: invalid end date');
  }
  const to = dkey(end);
  const series = weekTonnageSeries(db.log, weeks, end);
  const from = series[0].from;

  const periodLog = db.log.filter((h) => h.finished && h.d >= from && h.d <= to);

  const muscleVolumeByWeekAgg = series.map((point) => ({
    week: point.week,
    muscles: muscleVolumeByWeek(periodLog, point.week, opts.resolveMuscle),
  }));

  const hardSetsTotal = periodLog.reduce(
    (a, h) => a + (h.items || []).reduce((x, it) => x + hardSets(it), 0),
    0,
  );

  return {
    format: COACH_SNAPSHOT_FORMAT,
    version: COACH_SNAPSHOT_VERSION,
    exportedAt: end.toISOString(),
    period: { from, to },
    client: {
      sex: db.profile?.sex,
      age: db.profile?.age,
      goal: db.profile?.goal,
    },
    aggregates: {
      tonnageByWeek: series,
      muscleVolumeByWeek: muscleVolumeByWeekAgg,
      e1rmByExercise: e1rmByExercise(periodLog),
      hardSets: hardSetsTotal,
      sessions: periodLog.length,
    },
    // Копии, а не ссылки: правка снимка не должна менять базу клиента.
    sessions: periodLog.map((h) => ({
      d: h.d,
      day: h.day,
      finished: h.finished,
      items: (h.items || []).map(copyItem),
    })),
    bodyWeight: (db.bw || [])
      .filter((b) => b.d >= from && b.d <= to)
      .map((b) => ({ d: b.d, kg: b.kg })),
  };
}

function validWeeks(v: unknown): boolean {
  return (
    Array.isArray(v) &&
    v.length <= 52 &&
    v.every(
      (w) =>
        isObj(w) &&
        typeof w.week === 'string' &&
        isDateKey(w.from) &&
        isNonNeg(w.tonnage) &&
        isNonNeg(w.sessions),
    )
  );
}

function validMuscleWeeks(v: unknown): boolean {
  return (
    Array.isArray(v) &&
    v.length <= 52 &&
    v.every(
      (w) =>
        isObj(w) &&
        typeof w.week === 'string' &&
        Array.isArray(w.muscles) &&
        w.muscles.length <= MAX_MUSCLES_PER_WEEK &&
        w.muscles.every(
          (m) => isObj(m) && typeof m.muscle === 'string' && isNonNeg(m.sets) && isNonNeg(m.tonnage),
        ),
    )
  );
}

function validE1rm(v: unknown): v is Record<string, number> {
  if (!isObj(v)) return false;
  const keys = Object.keys(v);
  return keys.length <= MAX_EXERCISES && keys.every((k) => isNonNeg(v[k]));
}

function validSession(s: unknown, from: string, to: string): s is LogEntry {
  if (!isObj(s)) return false;
  if (!isDateKey(s.d) || s.d < from || s.d > to) return false;
  if (s.day !== undefined && typeof s.day !== 'string') return false;
  if (s.finished !== true) return false;
  if (!Array.isArray(s.items) || s.items.length > MAX_ITEMS_PER_SESSION) return false;
  return s.items.every((it) => {
    if (!isObj(it)) return false;
    if (typeof it.n !== 'string' || !it.n.trim()) return false;
    // Те же границы, что в приложении и валидаторе импорта: 1000 кг / 999 повторов / 20 подходов.
    if (!isNonNeg(it.w) || it.w > MAX_WEIGHT) return false;
    if (!isNonNeg(it.r) || it.r > MAX_REPS) return false;
    if (!isNonNeg(it.s) || it.s > MAX_SETS) return false;
    if (it.done !== undefined && typeof it.done !== 'boolean') return false;
    if (it.rir !== undefined && !isNonNeg(it.rir)) return false;
    if (it.day !== undefined && typeof it.day !== 'string') return false;
    if (it.k !== undefined && typeof it.k !== 'string') return false;
    if (it.setsLog !== undefined) {
      if (!Array.isArray(it.setsLog) || it.setsLog.length > MAX_SETS) return false;
      if (!it.setsLog.every((x) => isObj(x) && isNonNeg(x.w) && x.w <= MAX_WEIGHT && isNonNeg(x.r) && x.r <= MAX_REPS)) {
        return false;
      }
    }
    return true;
  });
}

function copySession(s: LogEntry): LogEntry {
  return {
    d: s.d,
    day: typeof s.day === 'string' ? s.day : '',
    finished: true,
    items: s.items.map((it) => {
      const out: LogItem = { n: it.n, w: it.w, r: it.r, s: it.s };
      if (it.done !== undefined) out.done = it.done;
      if (it.day !== undefined) out.day = it.day;
      if (it.k !== undefined) out.k = it.k;
      if (it.rir !== undefined) out.rir = it.rir;
      if (Array.isArray(it.setsLog)) out.setsLog = it.setsLog.map((x: SetEntry) => ({ w: x.w, r: x.r }));
      return out;
    }),
  };
}

/** Строгая проверка чужого JSON перед импортом. Ничего не мутирует и не бросает. */
export function parseCoachSnapshot(input: unknown): ParseResult {
  if (!isObj(input)) return { ok: false, error: 'not-object' };
  if (input.format !== COACH_SNAPSHOT_FORMAT) return { ok: false, error: 'bad-format' };
  if (input.version !== COACH_SNAPSHOT_VERSION) return { ok: false, error: 'bad-version' };

  const period = input.period;
  if (!isObj(period) || !isDateKey(period.from) || !isDateKey(period.to) || period.from > period.to) {
    return { ok: false, error: 'bad-period' };
  }

  if (typeof input.exportedAt !== 'string' || !isIsoInstant(input.exportedAt)) {
    return { ok: false, error: 'bad-exported-at' };
  }

  const client = input.client;
  if (client !== undefined && !isObj(client)) return { ok: false, error: 'bad-client' };
  if (isObj(client)) {
    if (client.sex !== undefined && typeof client.sex !== 'string') return { ok: false, error: 'bad-client' };
    if (client.goal !== undefined && typeof client.goal !== 'string') return { ok: false, error: 'bad-client' };
    if (client.age !== undefined && !(isNonNeg(client.age) && client.age <= 120)) {
      return { ok: false, error: 'bad-client' };
    }
  }

  const agg = input.aggregates;
  if (
    !isObj(agg) ||
    !validWeeks(agg.tonnageByWeek) ||
    !validMuscleWeeks(agg.muscleVolumeByWeek) ||
    !validE1rm(agg.e1rmByExercise) ||
    !isNonNeg(agg.hardSets) ||
    !isNonNeg(agg.sessions)
  ) {
    return { ok: false, error: 'bad-aggregates' };
  }

  const rawSessions = input.sessions;
  if (!Array.isArray(rawSessions)) return { ok: false, error: 'bad-sessions' };
  if (rawSessions.length > MAX_SESSIONS) return { ok: false, error: 'too-many-sessions' };
  for (const s of rawSessions) {
    if (!isObj(s)) return { ok: false, error: 'bad-sessions' };
    if (Array.isArray(s.items) && s.items.length > MAX_ITEMS_PER_SESSION) {
      return { ok: false, error: 'too-many-items' };
    }
    if (!validSession(s, period.from, period.to)) return { ok: false, error: 'bad-sessions' };
  }

  const rawWeight = input.bodyWeight;
  if (rawWeight !== undefined && !Array.isArray(rawWeight)) return { ok: false, error: 'bad-bodyweight' };
  const bodyWeight = rawWeight ?? [];
  if (bodyWeight.length > MAX_BODYWEIGHT) return { ok: false, error: 'too-many-bodyweight' };
  for (const b of bodyWeight) {
    if (
      !isObj(b) ||
      !isDateKey(b.d) ||
      b.d < period.from ||
      b.d > period.to ||
      !(typeof b.kg === 'number' && Number.isFinite(b.kg) && b.kg > 0 && b.kg <= 1000)
    ) {
      return { ok: false, error: 'bad-bodyweight' };
    }
  }

  // Копии с чистыми контейнерами: __proto__ из JSON не должен становиться прототипом.
  const e1rm: Record<string, number> = Object.create(null);
  for (const [k, v] of Object.entries(agg.e1rmByExercise as Record<string, number>)) e1rm[k] = v;

  return {
    ok: true,
    snapshot: {
      format: COACH_SNAPSHOT_FORMAT,
      version: COACH_SNAPSHOT_VERSION,
      exportedAt: input.exportedAt,
      period: { from: period.from, to: period.to },
      client: {
        sex: typeof client?.sex === 'string' ? (client.sex as string) : undefined,
        age: typeof client?.age === 'number' ? (client.age as number) : undefined,
        goal: typeof client?.goal === 'string' ? (client.goal as string) : undefined,
      },
      aggregates: {
        tonnageByWeek: (agg.tonnageByWeek as CoachSnapshotV1['aggregates']['tonnageByWeek']).map((w) => ({
          week: w.week,
          from: w.from,
          tonnage: w.tonnage,
          sessions: w.sessions,
        })),
        muscleVolumeByWeek: (
          agg.muscleVolumeByWeek as CoachSnapshotV1['aggregates']['muscleVolumeByWeek']
        ).map((w) => ({
          week: w.week,
          muscles: w.muscles.map((m) => ({ muscle: m.muscle, sets: m.sets, tonnage: m.tonnage })),
        })),
        e1rmByExercise: e1rm,
        hardSets: agg.hardSets,
        sessions: agg.sessions,
      },
      sessions: rawSessions.map((s) => copySession(s as LogEntry)),
      bodyWeight: bodyWeight.map((b) => ({ d: b.d as string, kg: b.kg as number })),
    },
  };
}

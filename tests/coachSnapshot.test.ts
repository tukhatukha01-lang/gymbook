import { describe, it, expect } from 'vitest';
import {
  COACH_SNAPSHOT_FORMAT,
  COACH_SNAPSHOT_VERSION,
  MAX_BODYWEIGHT,
  MAX_EXERCISES,
  MAX_ITEMS_PER_SESSION,
  MAX_MUSCLES_PER_WEEK,
  MAX_SESSIONS,
  buildCoachSnapshot,
  parseCoachSnapshot,
} from '../src/domain/coachSnapshot';
import { hardSets, e1rmByExercise, weekTonnageSeries } from '../src/domain/analytics';
import { oneRepMax } from '../src/domain/stats';
import { defaultDB } from '../src/data/db';
import type { DB, LogEntry, LogItem } from '../src/types';

const end = new Date(2026, 11, 9); // среда 9 декабря 2026

function session(d: string, benchSets = 3, finished = true, items?: LogItem[]): LogEntry {
  return {
    d,
    day: 'Верх',
    finished,
    items: items ?? [
      { n: 'Жим штанги лёжа', w: 100, r: 5, s: benchSets, done: true },
      { n: 'Планка', w: 0, r: 30, s: 3, done: true },
    ],
  };
}

function dbWithLog(log: LogEntry[]): DB {
  const db = defaultDB();
  db.log = log;
  db.bw = [
    { d: '2026-12-01', kg: 81.9 },
    { d: '2026-12-08', kg: 81.2 },
    { d: '2026-10-01', kg: 84 }, // вне периода
  ];
  db.notes = { 'Жим штанги лёжа': 'секретная заметка' };
  return db;
}

const resolve = (n: string): string | undefined =>
  n === 'Жим штанги лёжа' ? 'Грудь' : n === 'Планка' ? 'Кор' : undefined;

describe('buildCoachSnapshot', () => {
  it('собирает период, агрегаты, группы мышц и сырые сессии', () => {
    const snap = buildCoachSnapshot(dbWithLog([session('2026-11-24'), session('2026-12-01'), session('2026-12-08')]), {
      weeks: 3,
      end,
      resolveMuscle: resolve,
    });

    expect(snap.format).toBe(COACH_SNAPSHOT_FORMAT);
    expect(snap.version).toBe(COACH_SNAPSHOT_VERSION);
    expect(snap.period).toEqual({ from: '2026-11-23', to: '2026-12-09' });
    expect(snap.aggregates.sessions).toBe(3);
    expect(snap.sessions).toHaveLength(3);
    expect(snap.aggregates.tonnageByWeek.map((w) => w.tonnage)).toEqual([1500, 1500, 1500]);
    expect(snap.aggregates.hardSets).toBe(18); // 6 подходов × 3 тренировки
    expect(snap.aggregates.e1rmByExercise['Жим штанги лёжа']).toBe(oneRepMax(100, 5));
    expect(snap.bodyWeight).toEqual([
      { d: '2026-12-01', kg: 81.9 },
      { d: '2026-12-08', kg: 81.2 },
    ]);

    const week = snap.aggregates.muscleVolumeByWeek[0];
    expect(week.week).toBe(snap.aggregates.tonnageByWeek[0].week);
    expect(week.muscles.find((m) => m.muscle === 'Грудь')).toEqual({ muscle: 'Грудь', sets: 3, tonnage: 1500 });
    expect(week.muscles.find((m) => m.muscle === 'Кор')).toEqual({ muscle: 'Кор', sets: 3, tonnage: 0 });
    // Каждая неделя серии должна иметь свой срез, а не только первая.
    expect(snap.aggregates.muscleVolumeByWeek.map((w) => w.week)).toEqual(
      snap.aggregates.tonnageByWeek.map((w) => w.week),
    );
    expect(snap.aggregates.muscleVolumeByWeek.every((w) => w.muscles.length > 0)).toBe(true);
  });

  it('границы периода: включает from и to, исключает до/после и незавершённые', () => {
    const snap = buildCoachSnapshot(
      dbWithLog([
        session('2026-11-22'), // до
        session('2026-11-23'), // ровно from
        session('2026-12-08', 3, false), // незавершённая
        session('2026-12-09'), // ровно to
        session('2026-12-10'), // после
      ]),
      { weeks: 3, end, resolveMuscle: resolve },
    );
    expect(snap.sessions.map((s) => s.d)).toEqual(['2026-11-23', '2026-12-09']);
  });

  it('пустой лог не падает: нули и нулевые недели', () => {
    const snap = buildCoachSnapshot(dbWithLog([]), { weeks: 2, end, resolveMuscle: resolve });
    expect(snap.aggregates.sessions).toBe(0);
    expect(snap.aggregates.hardSets).toBe(0);
    expect(snap.sessions).toEqual([]);
    expect(snap.aggregates.tonnageByWeek.map((w) => w.tonnage)).toEqual([0, 0]);
  });

  it('не выгружает приватные поля и не пропускает новые поля item', () => {
    const withExtra = {
      n: 'Жим штанги лёжа',
      w: 100,
      r: 5,
      s: 1,
      done: true,
      note: 'секрет подхода',
    } as unknown as LogItem;
    const db = dbWithLog([session('2026-12-08', 1, true, [withExtra])]);
    db.diary = { '2026-12-08': { b: [], l: [], d: [], s: [] } };
    const json = JSON.stringify(buildCoachSnapshot(db, { weeks: 1, end, resolveMuscle: resolve }));
    for (const needle of ['секретная заметка', 'секрет подхода', 'diary', 'notes', 'settings', 'program', 'foods', 'onb', 'rev']) {
      expect(json).not.toContain(needle);
    }
  });

  it('снимок — копия: правка не меняет базу', () => {
    const db = dbWithLog([session('2026-12-08')]);
    const snap = buildCoachSnapshot(db, { weeks: 1, end, resolveMuscle: resolve });
    snap.sessions[0].items[0].w = 999;
    expect(db.log[0].items[0].w).toBe(100);
  });

  it('нечисло недель даёт дефолт 8, невалидная дата — исключение', () => {
    const snap = buildCoachSnapshot(dbWithLog([]), { weeks: Number.NaN, end, resolveMuscle: resolve });
    expect(snap.aggregates.tonnageByWeek).toHaveLength(8);
    const bad = new Date('bad');
    expect(() => buildCoachSnapshot(dbWithLog([]), { end: bad })).toThrow(TypeError);
  });
});

describe('parseCoachSnapshot', () => {
  const snap = buildCoachSnapshot(dbWithLog([session('2026-12-08')]), { weeks: 2, end, resolveMuscle: resolve });

  it('round-trip сохраняет снимок и позволяет пересчитать агрегаты по сырым сессиям', () => {
    const parsed = parseCoachSnapshot(JSON.parse(JSON.stringify(snap)));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.snapshot).toEqual(snap);

    // Тренер считает сам, по импортированным сессиям, а не верит числам из файла.
    const recomputed = weekTonnageSeries(parsed.snapshot.sessions, 2, end);
    expect(recomputed.map((w) => w.tonnage)).toEqual(snap.aggregates.tonnageByWeek.map((w) => w.tonnage));
    const sets = parsed.snapshot.sessions.reduce(
      (a, h) => a + h.items.reduce((x, it) => x + hardSets(it), 0),
      0,
    );
    expect(sets).toBe(snap.aggregates.hardSets);
    expect(e1rmByExercise(parsed.snapshot.sessions)).toEqual(snap.aggregates.e1rmByExercise);
  });

  it('отвергает чужой формат, версию, период и календарно невозможную дату', () => {
    expect(parseCoachSnapshot(null)).toEqual({ ok: false, error: 'not-object' });
    expect(parseCoachSnapshot({ format: 'other', version: 1 })).toEqual({ ok: false, error: 'bad-format' });
    expect(parseCoachSnapshot({ ...snap, version: 2 })).toEqual({ ok: false, error: 'bad-version' });
    expect(parseCoachSnapshot({ ...snap, period: { from: '2026-12-09', to: '2026-11-23' } })).toEqual({
      ok: false,
      error: 'bad-period',
    });
    expect(parseCoachSnapshot({ ...snap, period: { from: '2026-02-30', to: '2026-03-01' } })).toEqual({
      ok: false,
      error: 'bad-period',
    });
  });

  it('требует корректный exportedAt', () => {
    expect(parseCoachSnapshot({ ...snap, exportedAt: undefined })).toEqual({ ok: false, error: 'bad-exported-at' });
    expect(parseCoachSnapshot({ ...snap, exportedAt: 'not-a-date' })).toEqual({ ok: false, error: 'bad-exported-at' });
    expect(parseCoachSnapshot({ ...snap, exportedAt: '12/11/2026' })).toEqual({ ok: false, error: 'bad-exported-at' });
    // Date.parse нормализует 30 февраля в март — формат должен отвергнуть.
    expect(parseCoachSnapshot({ ...snap, exportedAt: '2026-02-30T00:00:00.000Z' })).toEqual({
      ok: false,
      error: 'bad-exported-at',
    });
  });

  it('строго проверяет агрегаты (NaN/Infinity/отрицательные/форма)', () => {
    for (const bad of [
      { ...snap, aggregates: { ...snap.aggregates, hardSets: Number.NaN } },
      { ...snap, aggregates: { ...snap.aggregates, sessions: Number.POSITIVE_INFINITY } },
      { ...snap, aggregates: { ...snap.aggregates, hardSets: -5 } },
      { ...snap, aggregates: { ...snap.aggregates, tonnageByWeek: [{ week: 1 }] } },
      { ...snap, aggregates: { ...snap.aggregates, muscleVolumeByWeek: [{ week: 'x', muscles: 'nope' }] } },
      { ...snap, aggregates: { ...snap.aggregates, e1rmByExercise: { Bench: 'heavy' } } },
    ]) {
      expect(parseCoachSnapshot(bad)).toEqual({ ok: false, error: 'bad-aggregates' });
    }
  });

  it('строго проверяет сессии: вне периода, не завершена, null-элемент, типы day/k, лимиты', () => {
    expect(parseCoachSnapshot({ ...snap, sessions: [{ d: '2020-01-01', day: 'A', finished: true, items: [] }] })).toEqual(
      { ok: false, error: 'bad-sessions' },
    );
    expect(parseCoachSnapshot({ ...snap, sessions: [session('2026-12-08', 3, false)] })).toEqual({
      ok: false,
      error: 'bad-sessions',
    });
    expect(parseCoachSnapshot({ ...snap, sessions: [{ d: '2026-12-08', day: 'A', finished: true, items: [null] }] })).toEqual(
      { ok: false, error: 'bad-sessions' },
    );
    expect(
      parseCoachSnapshot({ ...snap, sessions: [{ d: '2026-12-08', day: 7, finished: true, items: [] }] }),
    ).toEqual({ ok: false, error: 'bad-sessions' });
    const badDay = session('2026-12-08', 1, true, [
      { n: 'Жим', w: 50, r: 5, s: 1, done: true, day: 7 as unknown as string },
    ]);
    expect(parseCoachSnapshot({ ...snap, sessions: [badDay] })).toEqual({ ok: false, error: 'bad-sessions' });
    const badK = session('2026-12-08', 1, true, [
      { n: 'Жим', w: 50, r: 5, s: 1, done: true, k: { evil: 1 } as unknown as string },
    ]);
    expect(parseCoachSnapshot({ ...snap, sessions: [badK] })).toEqual({ ok: false, error: 'bad-sessions' });
    // Границы чисел те же, что в приложении: 1000 кг / 999 повторов / 20 подходов.
    for (const bad of [
      { n: 'Жим', w: 2000, r: 5, s: 1, done: true },
      { n: 'Жим', w: 50, r: 1000, s: 1, done: true },
      { n: 'Жим', w: 50, r: 5, s: 21, done: true },
      { n: 'Жим', w: 50, r: 5, s: 1, done: true, setsLog: Array.from({ length: 21 }, () => ({ w: 50, r: 5 })) },
    ]) {
      expect(parseCoachSnapshot({ ...snap, sessions: [session('2026-12-08', 1, true, [bad])] })).toEqual({
        ok: false,
        error: 'bad-sessions',
      });
    }
    const many = Array.from({ length: MAX_SESSIONS + 1 }, () => session('2026-12-08'));
    expect(parseCoachSnapshot({ ...snap, sessions: many })).toEqual({ ok: false, error: 'too-many-sessions' });
    const wide = session('2026-12-08', 1, true, Array.from({ length: MAX_ITEMS_PER_SESSION + 1 }, () => ({
      n: 'Жим',
      w: 50,
      r: 5,
      s: 1,
      done: true,
    })));
    expect(parseCoachSnapshot({ ...snap, sessions: [wide] })).toEqual({ ok: false, error: 'too-many-items' });
  });

  it('сохраняет опциональные поля item (day/k/rir/setsLog) в round-trip', () => {
    const item: LogItem = {
      n: 'Жим штанги лёжа',
      w: 100,
      r: 5,
      s: 3,
      done: true,
      day: 'Верх',
      k: 'bench',
      rir: 2,
      setsLog: [{ w: 100, r: 5 }, { w: 100, r: 5 }, { w: 100, r: 5 }],
    };
    const db = dbWithLog([session('2026-12-08', 3, true, [item])]);
    const full = buildCoachSnapshot(db, { weeks: 1, end, resolveMuscle: resolve });
    const parsed = parseCoachSnapshot(JSON.parse(JSON.stringify(full)));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.snapshot).toEqual(full);
    expect(parsed.snapshot.sessions[0].items[0]).toMatchObject({
      day: 'Верх',
      k: 'bench',
      rir: 2,
      setsLog: [{ w: 100, r: 5 }, { w: 100, r: 5 }, { w: 100, r: 5 }],
    });
  });

  it('уважает лимиты мышц и упражнений в агрегатах', () => {
    const manyMuscles = Array.from({ length: MAX_MUSCLES_PER_WEEK + 1 }, () => ({
      muscle: 'Грудь',
      sets: 1,
      tonnage: 0,
    }));
    expect(
      parseCoachSnapshot({
        ...snap,
        aggregates: {
          ...snap.aggregates,
          muscleVolumeByWeek: [{ week: '2026-W50', muscles: manyMuscles }],
        },
      }),
    ).toEqual({ ok: false, error: 'bad-aggregates' });

    const manyExercises = Object.fromEntries(
      Array.from({ length: MAX_EXERCISES + 1 }, (_, i) => ['e' + i, 1]),
    );
    expect(
      parseCoachSnapshot({ ...snap, aggregates: { ...snap.aggregates, e1rmByExercise: manyExercises } }),
    ).toEqual({ ok: false, error: 'bad-aggregates' });
  });

  it('проверяет bodyWeight: контейнер, значения, период, лимит', () => {
    expect(parseCoachSnapshot({ ...snap, bodyWeight: { d: '2026-12-08', kg: 80 } })).toEqual({
      ok: false,
      error: 'bad-bodyweight',
    });
    expect(parseCoachSnapshot({ ...snap, bodyWeight: [{ d: '2026-12-08', kg: 'тяжёлый' }] })).toEqual({
      ok: false,
      error: 'bad-bodyweight',
    });
    expect(parseCoachSnapshot({ ...snap, bodyWeight: [{ d: '2028-01-01', kg: 80 }] })).toEqual({
      ok: false,
      error: 'bad-bodyweight',
    });
    const many = Array.from({ length: MAX_BODYWEIGHT + 1 }, () => ({ d: '2026-12-08', kg: 80 }));
    expect(parseCoachSnapshot({ ...snap, bodyWeight: many })).toEqual({ ok: false, error: 'too-many-bodyweight' });
  });

  it('__proto__ из JSON не загрязняет прототип и становится own-свойством', () => {
    const raw = JSON.parse(JSON.stringify(snap));
    raw.aggregates.e1rmByExercise = JSON.parse('{"__proto__": 1.5}');
    const parsed = parseCoachSnapshot(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(Object.getPrototypeOf(parsed.snapshot.aggregates.e1rmByExercise)).toBeNull();
    expect(Object.prototype.hasOwnProperty.call(parsed.snapshot.aggregates.e1rmByExercise, '__proto__')).toBe(true);
    expect(({} as { polluted?: number }).polluted).toBeUndefined();
  });
});

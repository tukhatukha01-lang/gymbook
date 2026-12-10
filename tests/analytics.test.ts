import { describe, it, expect } from 'vitest';
import {
  UNCLASSIFIED,
  adherence,
  e1rmByExercise,
  hardSets,
  muscleVolumeByWeek,
  weekHardSets,
  weekTonnageSeries,
} from '../src/domain/analytics';
import { weekKey } from '../src/domain/progression';
import { oneRepMax } from '../src/domain/stats';
import type { LogEntry, LogItem } from '../src/types';

function item(partial: Partial<LogItem> & { n: string }): LogItem {
  return { w: 0, r: 0, s: 0, done: true, ...partial };
}

function entry(d: string, items: LogItem[], finished = true): LogEntry {
  return { d, day: 'A', items, finished };
}

describe('weekTonnageSeries', () => {
  const end = new Date(2026, 11, 9); // среда 9 декабря 2026
  const bench = (d: string, sets = 3): LogEntry =>
    entry(d, [item({ n: 'Жим штанги лёжа', w: 100, r: 5, s: sets })]);

  it('даёт ровно N недель от старых к новым с понедельниками', () => {
    const series = weekTonnageSeries([], 3, end);
    expect(series).toHaveLength(3);
    expect(series.map((p) => p.from)).toEqual(['2026-11-23', '2026-11-30', '2026-12-07']);
    // ISO-недели проверяем литералами, а не тем же weekKey — иначе тест тавтологичен.
    expect(series.map((p) => p.week)).toEqual(['2026-W48', '2026-W49', '2026-W50']);
  });

  it('недели на стыке ISO-года: конец декабря 2026 — это 2026-W53', () => {
    const point = weekTonnageSeries([], 1, new Date(2027, 0, 1))[0];
    expect(point.from).toBe('2026-12-28');
    expect(point.week).toBe('2026-W53');
    expect(weekKey('2027-01-01')).toBe(point.week);
  });

  it('суммирует тоннаж и считает тренировки по неделям', () => {
    const log = [bench('2026-11-24'), bench('2026-12-01'), bench('2026-12-08')];
    const series = weekTonnageSeries(log, 3, end);
    expect(series.map((p) => p.tonnage)).toEqual([1500, 1500, 1500]);
    expect(series.map((p) => p.sessions)).toEqual([1, 1, 1]);
  });

  it('незавершённые тренировки не считаются', () => {
    const log = [entry('2026-12-08', [item({ n: 'Жим штанги лёжа', w: 100, r: 5, s: 3 })], false)];
    expect(weekTonnageSeries(log, 1, end)[0].tonnage).toBe(0);
    expect(weekTonnageSeries(log, 1, end)[0].sessions).toBe(0);
  });

  it('записи позже `end` в текущую неделю не попадают', () => {
    const log = [bench('2026-12-09'), bench('2026-12-11')];
    const series = weekTonnageSeries(log, 1, end);
    expect(series[0].sessions).toBe(1);
    expect(series[0].tonnage).toBe(1500);
  });

  it('пустые недели дают нули, а не пропуски', () => {
    const series = weekTonnageSeries([bench('2026-11-24')], 3, end);
    expect(series.map((p) => p.tonnage)).toEqual([1500, 0, 0]);
  });

  it('weeks = 0, отрицательное или нечисло дают пустой ряд без зависания', () => {
    expect(weekTonnageSeries([], 0, end)).toEqual([]);
    expect(weekTonnageSeries([], -3, end)).toEqual([]);
    expect(weekTonnageSeries([], Number.NaN, end)).toEqual([]);
    expect(weekTonnageSeries([], Number.POSITIVE_INFINITY, end)).toEqual([]);
  });

  it('нечисло недель не вешает цикл и не выделяет память без предела', () => {
    expect(weekTonnageSeries([], 1e9, end)).toHaveLength(104);
  });
});

describe('hardSets', () => {
  it('считает только подходы с повторами', () => {
    expect(hardSets(item({ n: 'Жим', setsLog: [{ w: 100, r: 5 }, { w: 100, r: 0 }, { w: 0, r: 12 }] }))).toBe(2);
  });

  it('старый формат (w/r/s) разворачивается в s подходов', () => {
    expect(hardSets(item({ n: 'Жим', w: 50, r: 8, s: 4 }))).toBe(4);
  });

  it('невыполненное упражнение и пустой список дают 0', () => {
    expect(hardSets(item({ n: 'Жим', w: 50, r: 8, s: 3, done: false }))).toBe(0);
    expect(hardSets(item({ n: 'Жим', setsLog: [] }))).toBe(0);
    expect(hardSets(null)).toBe(0);
  });
});

describe('weekHardSets', () => {
  it('суммирует подходы только выбранной недели', () => {
    const week = weekKey('2026-12-08');
    const log = [
      entry('2026-12-08', [item({ n: 'Жим', w: 100, r: 5, s: 3 }), item({ n: 'Тяга', w: 50, r: 10, s: 2 })]),
      entry('2026-12-01', [item({ n: 'Жим', w: 100, r: 5, s: 5 })]),
    ];
    expect(weekHardSets(log, week)).toBe(5);
  });

  it('незавершённая тренировка и запись без items не считаются', () => {
    const week = weekKey('2026-12-08');
    const log = [
      entry('2026-12-08', [item({ n: 'Жим', w: 100, r: 5, s: 3 })], false),
      { d: '2026-12-08', day: 'A', finished: true } as LogEntry,
    ];
    expect(weekHardSets(log, week)).toBe(0);
  });
});

describe('muscleVolumeByWeek', () => {
  const week = weekKey('2026-12-08');
  const log = [
    entry('2026-12-08', [
      item({ n: 'Жим штанги лёжа', w: 100, r: 5, s: 3 }),
      item({ n: 'Тяга штанги в наклоне', w: 50, r: 10, s: 3 }),
      item({ n: 'Планка', w: 0, r: 30, s: 3 }),
    ]),
    entry('2026-12-01', [item({ n: 'Жим штанги лёжа', w: 100, r: 5, s: 9 })]),
  ];
  const resolve = (n: string): string | undefined =>
    n === 'Жим штанги лёжа' ? 'Грудь' : n === 'Тяга штанги в наклоне' ? 'Спина' : undefined;

  it('группирует подходы и тоннаж по мышцам за неделю', () => {
    const out = muscleVolumeByWeek(log, week, resolve);
    expect(out.find((m) => m.muscle === 'Грудь')).toEqual({ muscle: 'Грудь', sets: 3, tonnage: 1500 });
    expect(out.find((m) => m.muscle === 'Спина')).toEqual({ muscle: 'Спина', sets: 3, tonnage: 1500 });
  });

  it('неизвестное упражнение попадает в Unclassified, а не теряется', () => {
    const out = muscleVolumeByWeek(log, week, resolve);
    expect(out.find((m) => m.muscle === UNCLASSIFIED)).toEqual({ muscle: UNCLASSIFIED, sets: 3, tonnage: 0 });
  });

  it('без resolver всё уходит в Unclassified', () => {
    const out = muscleVolumeByWeek(log, week);
    expect(out).toHaveLength(1);
    expect(out[0].muscle).toBe(UNCLASSIFIED);
    expect(out[0].sets).toBe(9);
  });

  it('порядок упражнений не влияет на результат и на порядок вывода', () => {
    const reversed = entry('2026-12-08', [...log[0].items].reverse());
    const a = muscleVolumeByWeek([log[0]], week, resolve);
    const b = muscleVolumeByWeek([reversed], week, resolve);
    // Сравниваем массивы напрямую: при недетерминированной сортировке тест упадёт.
    expect(b).toEqual(a);
  });

  it('незавершённая тренировка, чужая неделя и пустые items не учитываются', () => {
    expect(muscleVolumeByWeek([entry('2026-12-08', [item({ n: 'Жим', w: 100, r: 5, s: 3 })], false)], week)).toEqual([]);
    expect(muscleVolumeByWeek([entry('2026-12-01', [item({ n: 'Жим', w: 100, r: 5, s: 3 })])], week)).toEqual([]);
    expect(muscleVolumeByWeek([{ d: '2026-12-08', day: 'A', finished: true } as LogEntry], week)).toEqual([]);
  });
});

describe('e1rmByExercise', () => {
  it('берёт лучший расчётный 1ПМ, а не последний подход', () => {
    const log = [
      entry('2026-12-01', [item({ n: 'Жим', w: 90, r: 10, s: 1 })]),
      entry('2026-12-08', [item({ n: 'Жим', w: 100, r: 5, s: 1 })]),
    ];
    const out = e1rmByExercise(log);
    expect(out['Жим']).toBe(oneRepMax(90, 10));
    expect(out['Жим']).toBeGreaterThan(oneRepMax(100, 5));
  });

  it('bw-упражнения не дают 1ПМ, незавершённые записи не учитываются', () => {
    const log = [
      entry('2026-12-01', [item({ n: 'Планка', w: 0, r: 30, s: 1 })]),
      entry('2026-12-08', [item({ n: 'Жим', w: 200, r: 5, s: 1 })], false),
      entry('2026-12-09', [item({ n: 'Жим', w: 200, r: 5, s: 1, done: false })]),
    ];
    expect(e1rmByExercise(log)).toEqual({});
  });

  it('имена вида __proto__ не теряются и не портят прототип', () => {
    const out = e1rmByExercise([entry('2026-12-08', [item({ n: '__proto__', w: 100, r: 5, s: 1 })])]);
    expect(Object.prototype.hasOwnProperty.call(out, '__proto__')).toBe(true);
    expect(out['__proto__']).toBe(oneRepMax(100, 5));
    expect(Object.getPrototypeOf(out)).toBeNull();
  });
});

describe('adherence', () => {
  it('считает долю и не делит на ноль', () => {
    expect(adherence(4, 3)).toBe(0.75);
    expect(adherence(0, 0)).toBeNull();
    expect(adherence(0, 5)).toBeNull();
  });

  it('ограничивает результат диапазоном 0..1', () => {
    expect(adherence(4, 5)).toBe(1);
    expect(adherence(4, -2)).toBe(0);
    expect(adherence(4.9, 2.9)).toBe(0.5);
  });

  it('нечисловые значения дают null, а не NaN', () => {
    expect(adherence(Number.POSITIVE_INFINITY, 3)).toBeNull();
    expect(adherence(4, Number.NaN)).toBeNull();
  });
});

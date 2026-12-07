import { describe, it, expect } from 'vitest';
import { itemSets, itemVolume, bestSet, lastSet, addSet, updateSet, removeSet, syncAggregates } from '../src/domain/sets';
import { lastPerf, tonOf } from '../src/domain/progression';
import type { LogEntry, LogItem } from '../src/types';

const item = (patch: Partial<LogItem> = {}): LogItem => ({ n: 'Жим', w: 60, r: 8, s: 3, done: true, ...patch });

describe('itemSets: новый и старый формат', () => {
  it('новый формат — подходы как есть', () => {
    expect(itemSets(item({ setsLog: [{ w: 60, r: 8 }, { w: 65, r: 5 }] }))).toEqual([
      { w: 60, r: 8 },
      { w: 65, r: 5 },
    ]);
  });

  it('старый формат разворачивается в s одинаковых подходов', () => {
    expect(itemSets(item())).toHaveLength(3);
    expect(itemSets(item())[0]).toEqual({ w: 60, r: 8 });
  });

  it('пустая запись — пустой список подходов', () => {
    expect(itemSets(null)).toEqual([]);
  });
});

describe('объём и рекорды по подходам', () => {
  it('itemVolume суммирует вес×повторы только для выполненного', () => {
    const it = item({ setsLog: [{ w: 60, r: 8 }, { w: 65, r: 5 }] });
    expect(itemVolume(it)).toBe(60 * 8 + 65 * 5);
    expect(itemVolume({ ...it, done: false })).toBe(0);
  });

  it('tonOf использует посерийный объём', () => {
    expect(tonOf(item({ setsLog: [{ w: 60, r: 8 }, { w: 60, r: 8 }] }))).toBe(960);
  });

  it('bestSet — по расчётному 1ПМ', () => {
    // 60×10 (e1RM 80) лучше 70×5 (e1RM 81.7)? нет: 70*1.166=81.7 > 80
    expect(bestSet(item({ setsLog: [{ w: 60, r: 10 }, { w: 70, r: 5 }] }))).toEqual({ w: 70, r: 5 });
  });

  it('lastSet — последний подход', () => {
    expect(lastSet(item({ setsLog: [{ w: 60, r: 8 }, { w: 65, r: 5 }] }))).toEqual({ w: 65, r: 5 });
  });
});

describe('мутации подходов', () => {
  it('addSet добавляет подход и синхронизирует агрегаты', () => {
    const next = addSet(item({ setsLog: [{ w: 60, r: 8 }] }), { w: 62.5, r: 6 });
    expect(next.setsLog).toEqual([{ w: 60, r: 8 }, { w: 62.5, r: 6 }]);
    expect(next).toMatchObject({ w: 62.5, r: 6, s: 2 });
  });

  it('updateSet меняет конкретный подход', () => {
    const next = updateSet(item({ setsLog: [{ w: 60, r: 8 }, { w: 60, r: 8 }] }), 0, { w: 62.5, r: 7 });
    expect(next.setsLog![0]).toEqual({ w: 62.5, r: 7 });
    expect(next.setsLog![1]).toEqual({ w: 60, r: 8 });
  });

  it('removeSet удаляет подход и пересчитывает агрегаты', () => {
    const next = removeSet(item({ setsLog: [{ w: 60, r: 8 }, { w: 65, r: 5 }] }), 1);
    expect(next.setsLog).toEqual([{ w: 60, r: 8 }]);
    expect(next).toMatchObject({ w: 60, r: 8, s: 1 });
  });

  it('syncAggregates на пустом списке обнуляет агрегаты', () => {
    expect(syncAggregates(item({ setsLog: [] }))).toMatchObject({ w: 0, r: 0, s: 0 });
  });
});

describe('границы чисел (DATA-3)', () => {
  it('addSet обрезает вес до 1000 и повторы до 999', () => {
    const it = addSet(item({ setsLog: [] }), { w: 99999, r: 99999 });
    expect(it.setsLog![0]).toEqual({ w: 1000, r: 999 });
  });

  it('updateSet обрезает значения по границам', () => {
    const it = updateSet(item({ setsLog: [{ w: 50, r: 8 }] }), 0, { w: -10, r: 5000 });
    expect(it.setsLog![0]).toEqual({ w: 0, r: 999 });
  });
});

describe('lastPerf с посерийным логом', () => {
  const log: LogEntry[] = [
    {
      d: '2026-11-20',
      day: 'A',
      finished: true,
      items: [
        {
          n: 'Жим',
          w: 65,
          r: 5,
          s: 3,
          done: true,
          setsLog: [{ w: 60, r: 8 }, { w: 62.5, r: 6 }, { w: 65, r: 5 }],
        },
      ],
    },
  ];

  it('берёт последний подход и число подходов', () => {
    expect(lastPerf(log, 'Жим')).toMatchObject({ w: 65, r: 5, s: 3, d: '2026-11-20' });
  });
});

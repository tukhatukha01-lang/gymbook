import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  suggest,
  prefill,
  lastPerf,
  tonOf,
  tonnageOf,
  weekKey,
  weekTonnage,
  capMax,
  rnd05,
} from '../src/domain/progression';
import type { ExerciseSlot, LogEntry, Settings } from '../src/types';

afterEach(() => vi.useRealTimers());

const settings: Settings = { mode: 'auto', maxR: 16, pct: 2, deload: 0, rest: 90 };

const bench: ExerciseSlot = { n: 'Жим штанги лёжа', eq: 'bar', sets: 3, minR: 6, maxR: 10, w: 30 };
const plank: ExerciseSlot = { n: 'Планка', eq: 'bw', sets: 3, minR: 30, maxR: 45, w: 0 };

function entry(d: string, name: string, w: number, r: number, s: number, done = true): LogEntry {
  return { d, day: 'A', items: [{ n: name, w, r, s, done }], finished: true };
}

describe('вспомогательные функции', () => {
  it('rnd05 округляет до шага 0.5', () => {
    expect(rnd05(31.2)).toBe(31);
    expect(rnd05(31.3)).toBe(31.5);
    expect(rnd05(30)).toBe(30);
  });

  it('capMax ограничивает повторения 1..50', () => {
    expect(capMax(0)).toBe(16); // 0 трактуется как «по умолчанию 16»
    expect(capMax(100)).toBe(50);
    expect(capMax(16)).toBe(16);
  });

  it('weekKey считает ISO-неделю', () => {
    expect(weekKey('2024-01-01')).toBe('2024-W01');
  });
});

describe('lastPerf', () => {
  it('находит последнюю выполненную запись', () => {
    const log = [
      entry('2026-11-01', 'Жим штанги лёжа', 30, 6, 3),
      entry('2026-11-08', 'Жим штанги лёжа', 30, 7, 3),
    ];
    expect(lastPerf(log, 'Жим штанги лёжа')).toEqual({ w: 30, r: 7, s: 3, d: '2026-11-08' });
    expect(lastPerf(log, 'Приседания со штангой')).toBeNull();
  });

  it('не зависит от порядка записей в логе', () => {
    const log = [
      entry('2026-11-20', 'Жим штанги лёжа', 40, 8, 3),
      entry('2026-11-01', 'Жим штанги лёжа', 30, 6, 3),
    ];
    expect(lastPerf(log, 'Жим штанги лёжа')!.w).toBe(40);
  });
});

describe('suggest: прогрессия', () => {
  it('первая тренировка с собственным весом — минимум диапазона', () => {
    const s = suggest(plank, [], settings, 1);
    expect(s).toEqual({ w: 0, r: 30, s: 3, why: 'why.firstBw' });
  });

  it('авто-режим: +1 повторение, пока не достигнут максимум', () => {
    const log = [entry('2026-11-20', 'Жим штанги лёжа', 30, 7, 3)];
    const s = suggest(bench, log, settings, 2);
    expect(s.w).toBe(30);
    expect(s.r).toBe(8);
  });

  it('авто-режим: на максимуме растёт вес, повторения сбрасываются', () => {
    const log = [entry('2026-11-20', 'Жим штанги лёжа', 30, 10, 3)];
    const s = suggest(bench, log, settings, 2);
    expect(s.w).toBe(32.5); // 30 + INC.bar (2.5)
    expect(s.r).toBe(6); // minR
  });

  it('режим «по весу»: +2% в неделю за время с прошлой тренировки', () => {
    vi.setSystemTime(new Date('2026-11-28T12:00:00'));
    const log = [entry('2026-11-14', 'Жим штанги лёжа', 30, 8, 3)];
    const s = suggest(bench, log, { ...settings, mode: 'weight' }, 2);
    expect(s.w).toBe(31); // 30 * 1.04 → rnd05(31.2)
    expect(s.r).toBe(8);
  });

  it('неделя разгрузки (каждая 6-я): вес −10%', () => {
    const log = [entry('2026-11-20', 'Жим штанги лёжа', 30, 7, 3)];
    const s = suggest(bench, log, { ...settings, deload: 1 }, 6);
    expect(s.w).toBe(27); // 30 * 0.9
    expect(s.why).toBe('why.deload');
  });
});

describe('prefill: автоподстановка прошлых значений (ТЗ A1)', () => {
  it('берёт последний выполненный подход, даже если он был давно', () => {
    vi.setSystemTime(new Date('2026-12-01T12:00:00'));
    const log = [entry('2026-08-01', 'Жим штанги лёжа', 47.5, 9, 4), entry('2026-07-01', 'Жим штанги лёжа', 45, 8, 3)];
    expect(prefill(bench, log)).toEqual({ w: 47.5, r: 9, s: 4, fromHistory: true });
  });

  it('пропускает записи без отметки done', () => {
    const log = [entry('2026-11-01', 'Жим штанги лёжа', 60, 5, 3, false), entry('2026-11-20', 'Жим штанги лёжа', 50, 8, 3)];
    expect(prefill(bench, log)).toEqual({ w: 50, r: 8, s: 3, fromHistory: true });
  });

  it('новое упражнение — стартовые значения из программы', () => {
    expect(prefill(bench, [])).toEqual({ w: 30, r: 6, s: 3, fromHistory: false });
  });

  it('собственный вес — w=0, повторы из истории', () => {
    const log = [entry('2026-11-01', 'Планка', 0, 40, 3)];
    expect(prefill(plank, log)).toEqual({ w: 0, r: 40, s: 3, fromHistory: true });
  });
});

describe('тоннаж', () => {
  it('tonOf считает вес×повторы×подходы только для выполненных', () => {
    expect(tonOf({ n: 'x', w: 30, r: 10, s: 3, done: true })).toBe(900);
    expect(tonOf({ n: 'x', w: 30, r: 10, s: 3, done: false })).toBe(0);
    expect(tonOf({ n: 'x', w: 0, r: 10, s: 3, done: true })).toBe(0);
  });

  it('tonnageOf суммирует тоннаж', () => {
    const rec = {
      items: [
        { n: 'a', w: 30, r: 10, s: 3, done: true },
        { n: 'b', w: 20, r: 10, s: 4, done: true },
        { n: 'c', w: 40, r: 5, s: 3, done: false },
      ],
    };
    expect(tonnageOf(rec)).toBe(900 + 800);
  });

  it('weekTonnage учитывает только завершённые тренировки нужной недели', () => {
    const log = [
      { d: '2024-01-01', day: 'A', items: [{ n: 'x', w: 30, r: 10, s: 3, done: true }], finished: true },
      { d: '2024-01-03', day: 'A', items: [{ n: 'x', w: 30, r: 10, s: 3, done: true }], finished: true },
      { d: '2024-01-08', day: 'A', items: [{ n: 'x', w: 30, r: 10, s: 3, done: true }], finished: true },
      { d: '2024-01-10', day: 'A', items: [{ n: 'x', w: 30, r: 10, s: 3, done: true }], finished: false },
    ];
    expect(weekTonnage(log, '2024-W01')).toBe(1800);
  });
});

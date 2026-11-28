import { describe, it, expect, vi, afterEach } from 'vitest';
import { dayVolume, rangeVolume, weekStreak, lastWeekMondays, bestRecords, oneRepMax } from '../src/domain/stats';
import { dkey } from '../src/domain/dates';
import type { LogEntry } from '../src/types';

afterEach(() => vi.useRealTimers());

const done: LogEntry = { d: '2026-11-20', day: 'A', items: [{ n: 'x', w: 30, r: 10, s: 3, done: true }], finished: true };

describe('объёмы', () => {
  it('dayVolume возвращает тоннаж дня', () => {
    expect(dayVolume([done], '2026-11-20')).toBe(900);
    expect(dayVolume([done], '2026-11-21')).toBe(0);
  });

  it('rangeVolume учитывает только завершённые тренировки', () => {
    const un = { ...done, d: '2026-11-25', finished: false };
    expect(rangeVolume([done, un], '2026-11-01')).toBe(900);
  });
});

describe('weekStreak', () => {
  it('считает подряд идущие недели с тренировками', () => {
    vi.setSystemTime(new Date('2026-11-28T12:00:00'));
    const mk = (iso: string): LogEntry => ({ d: iso, day: 'A', items: [{ n: 'x', w: 30, r: 10, s: 3, done: true }], finished: true });
    const log = [mk('2026-11-26'), mk('2026-11-19'), mk('2026-11-12')];
    expect(weekStreak(log)).toBe(3);
  });
});

describe('lastWeekMondays', () => {
  it('возвращает понедельники по возрастанию', () => {
    vi.setSystemTime(new Date('2026-11-28T12:00:00'));
    const mons = lastWeekMondays(3);
    expect(mons.length).toBe(3);
    for (const d of mons) expect((d.getDay() + 6) % 7).toBe(0);
    expect(dkey(mons[2])).toBe('2026-11-23');
  });
});

describe('bestRecords / oneRepMax', () => {
  it('выбирает лучший вес по упражнению и сортирует', () => {
    const log: LogEntry[] = [
      { d: '2026-11-01', day: 'A', items: [{ n: 'Жим', w: 40, r: 5, s: 3, done: true }], finished: true },
      { d: '2026-11-08', day: 'A', items: [{ n: 'Жим', w: 42, r: 3, s: 3, done: true }, { n: 'Присед', w: 60, r: 5, s: 3, done: true }], finished: true },
      { d: '2026-11-10', day: 'A', items: [{ n: 'Планка', w: 0, r: 60, s: 3, done: true }], finished: true },
    ];
    const recs = bestRecords(log);
    expect(recs[0]).toEqual({ n: 'Присед', w: 60, r: 5 });
    expect(recs[1]).toEqual({ n: 'Жим', w: 42, r: 3 });
    expect(recs.some((r) => r.n === 'Планка')).toBe(false);
  });

  it('oneRepMax по Эппли', () => {
    expect(oneRepMax(30, 8)).toBe(38);
    expect(oneRepMax(0, 10)).toBe(0);
  });
});

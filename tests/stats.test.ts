import { describe, it, expect, vi, afterEach } from 'vitest';
import { dayVolume, rangeVolume, weekStreak } from '../src/domain/stats';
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

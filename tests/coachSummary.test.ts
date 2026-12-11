import { describe, expect, it } from 'vitest';
import { topE1rm, weightTrend, recentWeeks } from '../coach/src/summary';
import type { CoachSnapshotV1 } from '../src/domain/coachSnapshot';

function snap(patch: Partial<CoachSnapshotV1> = {}): CoachSnapshotV1 {
  return {
    format: 'gymbook-coach-client',
    version: 1,
    exportedAt: '2026-12-11T12:00:00.000Z',
    period: { from: '2026-11-30', to: '2026-12-11' },
    client: {},
    aggregates: {
      tonnageByWeek: [],
      muscleVolumeByWeek: [],
      e1rmByExercise: {},
      hardSets: 0,
      sessions: 0,
    },
    sessions: [],
    bodyWeight: [],
    ...patch,
  };
}

describe('topE1rm', () => {
  it('сортирует по силе и ограничивает список', () => {
    const s = snap();
    s.aggregates.e1rmByExercise = { Жим: 120, Присед: 150, Тяга: 150 };
    expect(topE1rm(s)).toEqual([
      { name: 'Присед', value: 150 },
      { name: 'Тяга', value: 150 },
      { name: 'Жим', value: 120 },
    ]);
    expect(topE1rm(s, 1)).toEqual([{ name: 'Присед', value: 150 }]);
  });
});

describe('weightTrend', () => {
  it('считает дельту по крайним замерам', () => {
    expect(
      weightTrend([
        { d: '2026-12-08', kg: 81.2 },
        { d: '2026-11-30', kg: 82 },
      ]),
    ).toEqual({ start: 82, end: 81.2, delta: -0.8 });
  });

  it('нужен хотя бы один замер', () => {
    expect(weightTrend([])).toBeNull();
    expect(weightTrend([{ d: '2026-12-08', kg: 81.2 }])).toBeNull();
  });
});

describe('recentWeeks', () => {
  it('берёт последние недели, сохраняя порядок', () => {
    const s = snap();
    s.aggregates.tonnageByWeek = [
      { week: 'W1', from: '2026-11-30', tonnage: 1000, sessions: 1 },
      { week: 'W2', from: '2026-12-07', tonnage: 2000, sessions: 2 },
    ];
    expect(recentWeeks(s, 1)).toEqual([{ week: 'W2', from: '2026-12-07', tonnage: 2000, sessions: 2 }]);
  });
});

// Чистые функции для экранов Coach: без DOM и хранилища, чтобы их можно было тестировать.

import type { CoachSnapshotV1 } from '../../src/domain/coachSnapshot';

export function topE1rm(snapshot: CoachSnapshotV1, limit = 5): { name: string; value: number }[] {
  return Object.entries(snapshot.aggregates.e1rmByExercise)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name))
    .slice(0, limit);
}

export function weightTrend(
  bodyWeight: CoachSnapshotV1['bodyWeight'],
): { start: number; end: number; delta: number } | null {
  const sorted = [...bodyWeight].sort((a, b) => a.d.localeCompare(b.d));
  if (sorted.length < 2) return null;
  const start = sorted[0].kg;
  const end = sorted[sorted.length - 1].kg;
  return { start, end, delta: Math.round((end - start) * 10) / 10 };
}

/** Последние недели тоннажа (уже в порядке старых → новых). */
export function recentWeeks(
  snapshot: CoachSnapshotV1,
  limit = 4,
): { week: string; tonnage: number; sessions: number }[] {
  const weeks = snapshot.aggregates.tonnageByWeek;
  return weeks.slice(-Math.max(1, limit));
}

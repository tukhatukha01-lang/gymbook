// Импорт снимка клиента в Coach.
// Контракт: сначала валидация (общий парсер), потом пересчёт агрегатов по сырым
// сессиям, и только затем запись. Несошедшиеся агрегаты по умолчанию — отказ:
// тренер не должен молча сохранять «красивые» числа, которые не воспроизводятся.

import { parseCoachSnapshot, type CoachSnapshotV1 } from '../../src/domain/coachSnapshot';
import { e1rmByExercise, hardSets, weekHardSets, weekTonnageSeries } from '../../src/domain/analytics';
import type { CoachClient, CoachRepo, StoredSnapshot } from './store';
import { newId } from './store';

export type ImportError =
  | 'invalid-snapshot'
  | 'already-imported'
  | 'aggregates-mismatch'
  | 'client-not-found'
  | 'storage-failed';

export type ImportResult =
  | {
      ok: true;
      client: CoachClient;
      snapshotId: string;
      createdClient: boolean;
      verified: boolean;
      mismatches: string[];
    }
  | { ok: false; error: ImportError; reason?: string; mismatches?: string[]; snapshotId?: string };

const EPS = 1e-6;

function close(a: number, b: number): boolean {
  return Math.abs(a - b) <= EPS;
}

/**
 * Пересчитывает агрегаты по сырым сессиям и возвращает список расхождений.
 * Группы мышц по названиям не пересчитываются (у тренера нет резолвера клиента),
 * но суммы подходов и тоннажа по мышцам сверяются с неделей и участвуют в `verified`.
 */
export function recomputeMismatches(snapshot: CoachSnapshotV1): string[] {
  const out: string[] = [];
  const end = new Date(snapshot.period.to + 'T12:00:00');
  const weeks = Math.max(1, snapshot.aggregates.tonnageByWeek.length);
  const series = weekTonnageSeries(snapshot.sessions, weeks, end);

  // Период должен начинаться с понедельника первой недели, иначе часть сессий
  // окажется «скрытой» вне окна тоннажа и проверка станет фиктивной.
  if (series.length !== snapshot.aggregates.tonnageByWeek.length) {
    out.push('tonnage:length');
  } else {
    if (snapshot.period.from !== series[0].from) out.push('period:from');
    series.forEach((week, i) => {
      const claimed = snapshot.aggregates.tonnageByWeek[i];
      if (week.week !== claimed.week) out.push('tonnage:week:' + i);
      if (week.from !== claimed.from) out.push('tonnage:from:' + week.week);
      if (!close(week.tonnage, claimed.tonnage)) out.push('tonnage:' + week.week);
      if (week.sessions !== claimed.sessions) out.push('sessions:' + week.week);
    });
  }

  // Число сессий — часть контракта; без сверки можно завысить его в отчёте.
  if (snapshot.aggregates.sessions !== snapshot.sessions.length) out.push('sessions:count');

  const sets = snapshot.sessions.reduce(
    (a, h) => a + h.items.reduce((x, it) => x + hardSets(it), 0),
    0,
  );
  if (sets !== snapshot.aggregates.hardSets) out.push('hardSets');

  const e1rm = e1rmByExercise(snapshot.sessions);
  const claimed = snapshot.aggregates.e1rmByExercise;
  const names = new Set([...Object.keys(claimed), ...Object.keys(e1rm)]);
  for (const name of names) {
    const a = claimed[name] ?? 0;
    const b = e1rm[name] ?? 0;
    if (!close(a, b)) out.push('e1rm:' + name);
  }

  // Группы мышц по названиям не пересчитать без резолвера клиента, но внутренняя
  // согласованность проверяема: сумма подходов и тоннажа по мышцам должна совпадать
  // с неделей, а число muscle-недель — с числом недель тоннажа.
  if (snapshot.aggregates.muscleVolumeByWeek.length !== snapshot.aggregates.tonnageByWeek.length) {
    out.push('muscle:length');
  }
  snapshot.aggregates.muscleVolumeByWeek.forEach((mw, i) => {
    const week = snapshot.aggregates.tonnageByWeek[i];
    if (!week) {
      out.push('muscle:length');
      return;
    }
    if (mw.week !== week.week) out.push('muscle:week:' + i);
    const mSets = mw.muscles.reduce((a, m) => a + m.sets, 0);
    const mTon = mw.muscles.reduce((a, m) => a + m.tonnage, 0);
    if (mSets !== weekHardSets(snapshot.sessions, week.week)) out.push('muscle:sets:' + week.week);
    if (!close(mTon, week.tonnage)) out.push('muscle:tonnage:' + week.week);
  });

  return out;
}

/**
 * Импортирует снимок: валидирует, проверяет дубликат, пересчитывает агрегаты,
 * создаёт клиента (или пишет в существующего) и сохраняет снимок.
 * `force: true` разрешает сохранить снимок с расхождениями — `verified: false`.
 */
export async function importCoachSnapshot(
  raw: unknown,
  repo: CoachRepo,
  opts: { label?: string; clientId?: string; force?: boolean; now?: Date } = {},
): Promise<ImportResult> {
  const parsed = parseCoachSnapshot(raw);
  if (!parsed.ok) return { ok: false, error: 'invalid-snapshot', reason: parsed.error };
  const snapshot = parsed.snapshot;
  const at = (opts.now ?? new Date()).toISOString();

  const duplicate = await repo.findSnapshot(snapshot.exportedAt, snapshot.period, opts.clientId);
  if (duplicate) return { ok: false, error: 'already-imported', snapshotId: duplicate.id };

  const mismatches = recomputeMismatches(snapshot);
  if (mismatches.length && !opts.force) {
    return { ok: false, error: 'aggregates-mismatch', mismatches };
  }

  let client: CoachClient | null = null;
  let createdClient = false;
  if (opts.clientId) {
    client = await repo.getClient(opts.clientId);
    if (!client) return { ok: false, error: 'client-not-found' };
  } else {
    client = await repo.createClient(opts.label?.trim() || 'Клиент', at);
    createdClient = true;
  }

  const stored: StoredSnapshot = {
    id: newId(),
    clientId: client.id,
    importedAt: at,
    period: snapshot.period,
    verified: mismatches.length === 0,
    snapshot,
  };
  try {
    await repo.addSnapshot(stored);
  } catch {
    // Компенсация: созданный клиент не должен остаться без снимка. Если удаление
    // тоже не удалось, честно сообщаем о сбое — «сироту» разберёт тренер вручную.
    if (createdClient) await repo.deleteClient(client.id).catch(() => {});
    return { ok: false, error: 'storage-failed' };
  }
  // touchClient — метаданные (updatedAt): сбой не должен отменять уже сохранённый снимок.
  await repo.touchClient(client.id, at).catch(() => {});

  return {
    ok: true,
    client,
    snapshotId: stored.id,
    createdClient,
    verified: stored.verified,
    mismatches,
  };
}

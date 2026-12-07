import type { LogEntry } from '../types';
import { tonnageOf, weekKey, weekTonnage, rnd05 } from './progression';
import { dkey } from './dates';
import { bestSet, itemSets } from './sets';

/** Тоннаж за конкретный день. */
export function dayVolume(log: LogEntry[], ds: string): number {
  const rec = log.find((h) => h.d === ds);
  return rec ? tonnageOf(rec) : 0;
}

/** Тоннаж завершённых тренировок начиная с даты (включительно). */
export function rangeVolume(log: LogEntry[], from: string): number {
  return log.filter((h) => h.finished && h.d >= from).reduce((a, h) => a + tonnageOf(h), 0);
}

/** Сколько недель подряд были тренировки (текущая пустая неделя серию не рвёт). */
export function weekStreak(log: LogEntry[]): number {
  let n = 0;
  for (let i = 0; i < 26; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i * 7);
    const wk = weekKey(dkey(d));
    if (weekTonnage(log, wk) > 0) n++;
    else if (i === 0) continue; // текущая неделя ещё может быть пустой
    else break;
  }
  return n;
}

/** Понедельники последних n недель (от старых к новым). */
export function lastWeekMondays(n: number): Date[] {
  const out: Date[] = [];
  const now = new Date();
  const dow = (now.getDay() + 6) % 7;
  for (let i = n - 1; i >= 0; i--) {
    out.push(new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow - 7 * i));
  }
  return out;
}

/** Личные рекорды: лучший подход (по весу, при равенстве — по повторам) по упражнению. */
export function bestRecords(log: LogEntry[]): { n: string; w: number; r: number }[] {
  const best: Record<string, { w: number; r: number }> = {};
  log.forEach((h) =>
    (h.items || []).forEach((i) => {
      if (!i.done) return;
      const b = bestSet(i);
      if (!b || !(b.w > 0)) return;
      const cur = best[i.n];
      if (!cur || b.w > cur.w || (b.w === cur.w && b.r > cur.r)) best[i.n] = { w: +b.w, r: +b.r };
    }),
  );
  return Object.entries(best)
    .map(([n, v]) => ({ n, w: v.w, r: v.r }))
    .sort((a, b) => b.w - a.w);
}

/** Оценка 1ПМ по формуле Эппли (как в текущей версии). */
export function oneRepMax(w: number, r: number): number {
  return r > 0 ? rnd05(w * (1 + r / 30)) : 0;
}

/** Обратная формула Эппли: вес под целевое число повторов при известном 1ПМ. */
export function weightForReps(e1rm: number, reps: number): number {
  if (!(e1rm > 0) || reps < 1) return 0;
  return rnd05(e1rm / (1 + reps / 30));
}

/** Таблица «расчётный вес на N повторов» из личного рекорда (локально, без сети). */
export function rmTable(e1rm: number, repsList: number[] = [1, 3, 5, 8, 10, 12]): { r: number; w: number }[] {
  return repsList.map((r) => ({ r, w: weightForReps(e1rm, r) }));
}

/** Серия расчётного 1ПМ по упражнению (для графика): от старых к новым, последние n записей. */
export function exerciseSeries(log: LogEntry[], name: string, n = 12): { d: string; e1rm: number }[] {
  const out: { d: string; e1rm: number }[] = [];
  for (const h of log) {
    const it = (h.items || []).find((i) => i.n === name && i.done);
    if (!it) continue;
    const b = bestSet(it);
    if (b && +b.w > 0) out.push({ d: h.d, e1rm: oneRepMax(+b.w, +b.r) });
  }
  return out.slice(-n);
}

/** Личный рекорд: подход побил лучший расчётный 1ПМ по этому упражнению (с учётом сегодняшней даты). */
export function isRecord(log: LogEntry[], name: string, w: number, r: number, excludeDate?: string): boolean {
  const e1 = oneRepMax(w, r);
  if (!(e1 > 0)) return false;
  return !log.some(
    (h) =>
      h.d !== excludeDate &&
      (h.items || []).some(
        (i) =>
          i.done &&
          i.n === name &&
          itemSets(i).some((s) => +s.w > 0 && oneRepMax(+s.w, +s.r) >= e1),
      ),
  );
}

export interface SessionSummary {
  /** Объём текущей сессии, кг. */
  volume: number;
  /** Объём прошлой завершённой тренировки, кг (0 — если её нет). */
  prevVolume: number;
  /** Изменение объёма в % к прошлой (null — нет базы для сравнения). */
  deltaPct: number | null;
  /** Сколько личных рекордов в сессии. */
  prs: number;
}

/** Короткий итог тренировки (G16): объём, динамика к прошлой, рекорды. */
export function sessionSummary(log: LogEntry[], today: string): SessionSummary {
  const cur = log.find((h) => h.d === today);
  const volume = cur ? tonnageOf(cur) : 0;
  const prev = log
    .filter((h) => h.finished && h.d < today)
    .sort((a, b) => a.d.localeCompare(b.d))
    .pop();
  const prevVolume = prev ? tonnageOf(prev) : 0;
  const prs = cur
    ? cur.items.filter((i) => {
        if (!i.done) return false;
        return itemSets(i).some((s) => +s.w > 0 && isRecord(log, i.n, +s.w, +s.r, today));
      }).length
    : 0;
  const deltaPct = prevVolume > 0 ? Math.round(((volume - prevVolume) / prevVolume) * 100) : null;
  return { volume, prevVolume, deltaPct, prs };
}

/** Последние выполненные подходы упражнения (от новых к старым; лучший подход сессии). */
export function recentResults(log: LogEntry[], name: string, n = 3): { d: string; w: number; r: number }[] {
  const out: { d: string; w: number; r: number }[] = [];
  for (let i = log.length - 1; i >= 0 && out.length < n; i--) {
    const it = (log[i].items || []).find((x) => x.n === name && x.done);
    if (!it) continue;
    const b = bestSet(it);
    out.push({ d: log[i].d, w: b ? +b.w : +it.w, r: b ? +b.r : +it.r });
  }
  return out;
}

import type { LogEntry } from '../types';
import { tonnageOf, weekKey, weekTonnage, rnd05 } from './progression';
import { dkey } from './dates';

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

/** Личные рекорды: лучший вес (а при равном весе — больше повторов) по упражнению. */
export function bestRecords(log: LogEntry[]): { n: string; w: number; r: number }[] {
  const best: Record<string, { w: number; r: number }> = {};
  log.forEach((h) =>
    (h.items || []).forEach((i) => {
      if (!i.done || !(+i.w > 0)) return;
      const b = best[i.n];
      if (!b || +i.w > b.w || (+i.w === b.w && +i.r > b.r)) best[i.n] = { w: +i.w, r: +i.r };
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

/** Последние выполненные подходы упражнения (от новых к старым). */
export function recentResults(log: LogEntry[], name: string, n = 3): { d: string; w: number; r: number }[] {
  const out: { d: string; w: number; r: number }[] = [];
  for (let i = log.length - 1; i >= 0 && out.length < n; i--) {
    const it = (log[i].items || []).find((x) => x.n === name && x.done);
    if (it) out.push({ d: log[i].d, w: +it.w, r: +it.r });
  }
  return out;
}

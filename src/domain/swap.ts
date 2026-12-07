// Замена упражнения «на сегодня» (G8): тренажёр занят — берём аналог из локальной
// библиотеки. Программа не меняется; замена живёт в db.swaps и сбрасывается вручную.

import type { ExerciseSlot } from '../types';
import { STARTW } from './progression';

/** Минимальная запись библиотеки упражнений (совместима с LIB из data/programs). */
export interface LibExercise {
  n: string;
  m: string;
  eq: string;
}

/**
 * Альтернативы для слота: та же группа мышц, кроме текущего упражнения.
 * Сначала — тот же снаряд (минимальные изменения), затем остальные; до `limit`.
 */
export function alternatives(slot: ExerciseSlot, lib: LibExercise[], limit = 3): LibExercise[] {
  const muscle = slot.m;
  const same = lib.filter((x) => x.n !== slot.n && (!muscle || x.m === muscle));
  const rank = (x: LibExercise): number => (x.eq === slot.eq ? 0 : 1);
  return same
    .map((x, i) => ({ x, i }))
    .sort((a, b) => rank(a.x) - rank(b.x) || a.i - b.i)
    .map(({ x }) => x)
    .slice(0, limit);
}

/** Слот с подменённым упражнением: снаряд/группа — из библиотеки, подходы/повторы — из программы. */
export function applySwap(slot: ExerciseSlot, pick: LibExercise): ExerciseSlot {
  return {
    ...slot,
    n: pick.n,
    m: pick.m,
    eq: pick.eq,
    w: STARTW[pick.eq] ?? slot.w,
  };
}

/** Ключ слота с учётом замены: заменённое упражнение логируется отдельно от исходного. */
export function swapKey(baseKey: string, swapName?: string | null): string {
  return swapName ? baseKey + '~' + swapName : baseKey;
}

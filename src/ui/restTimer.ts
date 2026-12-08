// TIMER-1: таймер отдыха живёт на уровне App, а не экрана тренировки — иначе
// переход на другую вкладку размонтирует экран и теряет сигнал окончания отдыха.
// Состояние переживает и перезагрузку страницы (люди обновляют PWA в зале).

const REST_KEY = 'gymbook.rest';

export function loadRestUntil(now = Date.now()): number | null {
  try {
    const v = Number(localStorage.getItem(REST_KEY));
    return Number.isFinite(v) && v > now ? v : null;
  } catch {
    return null;
  }
}

/** Синхронная запись: если сразу перезагрузить страницу, эффект может не успеть. */
export function saveRestUntil(until: number | null): void {
  try {
    if (until == null) localStorage.removeItem(REST_KEY);
    else localStorage.setItem(REST_KEY, String(until));
  } catch {
    /* ignore */
  }
}

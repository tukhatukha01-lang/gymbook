import { useEffect, useRef, useState } from 'preact/hooks';
import { beep } from './feedback';
import { loadRestUntil, saveRestUntil } from './restTimer';

export interface RestTimerApi {
  restUntil: number | null;
  restDone: boolean;
  /** Запустить отдых на N секунд; 0 или меньше — остановить. */
  start: (seconds: number) => void;
  add: (seconds: number) => void;
  stop: () => void;
}

/** Единый таймер отдыха приложения: тикает один timeout, не перерисовывает экраны. */
export function useRestTimer(beepEnabled: () => boolean): RestTimerApi {
  const [restUntil, setRestUntil] = useState<number | null>(loadRestUntil);
  const [restDone, setRestDone] = useState(false);
  const beepRef = useRef(beepEnabled);
  beepRef.current = beepEnabled;

  const set = (until: number | null) => {
    setRestUntil(until);
    saveRestUntil(until);
  };

  useEffect(() => {
    if (restUntil == null) return;
    const ms = Math.max(0, restUntil - Date.now());
    const id = setTimeout(() => {
      set(null);
      setRestDone(true);
      try {
        if (navigator.vibrate) navigator.vibrate([150, 80, 150]);
      } catch {
        /* вибрация не поддерживается */
      }
      if (beepRef.current()) beep();
      setTimeout(() => setRestDone(false), 4000);
    }, ms);
    return () => clearTimeout(id);
  }, [restUntil]);

  return {
    restUntil,
    restDone,
    start: (seconds: number) => set(seconds > 0 ? Date.now() + seconds * 1000 : null),
    add: (seconds: number) => set((restUntil ?? Date.now()) + seconds * 1000),
    stop: () => set(null),
  };
}

import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { DB } from '../types';
import type { RestTimerApi } from './useRestTimer';

export type Tab = 'home' | 'work' | 'prog' | 'food' | 'stat';

export interface AppState {
  db: DB;
  tab: Tab;
  setTab: (t: Tab) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  /** Функциональное обновление из актуального состояния — не теряет быстрые правки. */
  update: (mutate: (db: DB) => DB) => boolean;
  openSettings: () => void;
  /** A-1: после восстановления из снимка/замены/сброса убрать recovery-баннер и копию. */
  dismissRecovery: () => void;
  /** TIMER-1: единый таймер отдыха на всё приложение (переживает смену вкладки). */
  rest: RestTimerApi;
}

export const AppCtx = createContext<AppState>(null as unknown as AppState);

export function useApp(): AppState {
  return useContext(AppCtx);
}

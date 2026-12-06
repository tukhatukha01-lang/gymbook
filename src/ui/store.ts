import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { DB } from '../types';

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
}

export const AppCtx = createContext<AppState>(null as unknown as AppState);

export function useApp(): AppState {
  return useContext(AppCtx);
}

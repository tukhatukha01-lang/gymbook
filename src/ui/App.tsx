import { useEffect, useMemo, useState } from 'preact/hooks';
import { loadDB, saveDB } from '../data/db';
import type { DB } from '../types';
import { AppCtx, type Tab } from './store';
import { TopBar } from './components/TopBar';
import { BottomNav } from './components/BottomNav';
import { Home } from './screens/Home';
import { Workout } from './screens/Workout';
import { Programs } from './screens/Programs';
import { Nutrition } from './screens/Nutrition';
import { Progress } from './screens/Progress';

function resolveTheme(mode?: 'auto' | 'light' | 'dark'): 'light' | 'dark' {
  if (mode === 'light') return 'light';
  if (mode === 'dark') return 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function App() {
  const [db, setDb] = useState<DB>(loadDB);
  const [tab, setTab] = useState<Tab>('home');
  const [themeMode, setThemeMode] = useState<'auto' | 'light' | 'dark'>(db.settings.theme || 'auto');

  const theme = useMemo(() => resolveTheme(themeMode), [themeMode]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setThemeMode(next);
    db.settings.theme = next;
    saveDB(db);
  };

  const update = (patch: Partial<DB>) => {
    const next = { ...db, ...patch };
    setDb(next);
    saveDB(next);
  };

  return (
    <AppCtx.Provider value={{ db, tab, setTab, theme, toggleTheme, update }}>
      <TopBar theme={theme} onToggleTheme={toggleTheme} />
      <main>
        {tab === 'home' && <Home />}
        {tab === 'work' && <Workout />}
        {tab === 'prog' && <Programs />}
        {tab === 'food' && <Nutrition />}
        {tab === 'stat' && <Progress />}
      </main>
      <BottomNav tab={tab} setTab={setTab} />
    </AppCtx.Provider>
  );
}

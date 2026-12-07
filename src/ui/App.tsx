import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { loadDB, saveDB } from '../data/db';
import { autoSnapshot, listSnapshots } from '../data/snapshots';
import { initInstallPrompt } from './installPrompt';
import { todayKey } from '../domain/dates';
import type { DB } from '../types';
import { setLang, defaultLang, normalizeLang, t } from '../i18n';
import { AppCtx, type Tab } from './store';
import { TopBar } from './components/TopBar';
import { BottomNav } from './components/BottomNav';
import { Home } from './screens/Home';
import { Workout } from './screens/Workout';
import { Programs } from './screens/Programs';
import { Nutrition } from './screens/Nutrition';
import { Progress } from './screens/Progress';
import { Settings } from './screens/Settings';

function resolveTheme(mode?: 'auto' | 'light' | 'dark'): 'light' | 'dark' {
  if (mode === 'light') return 'light';
  if (mode === 'dark') return 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

// Deep links: #home #work #prog #food #stat (совместимо с текущей версией).
const HASH_TABS: Record<string, Tab> = { home: 'home', work: 'work', prog: 'prog', food: 'food', stat: 'stat' };

function tabFromHash(): Tab {
  const h = window.location.hash.replace(/^#/, '');
  return HASH_TABS[h] || 'home';
}

export function App() {
  const [db, setDb] = useState<DB>(loadDB);
  const [tab, setTabState] = useState<Tab>(tabFromHash);
  const [themeMode, setThemeMode] = useState<'auto' | 'light' | 'dark'>(db.settings.theme || 'auto');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [offline, setOffline] = useState(typeof navigator !== 'undefined' && !navigator.onLine);

  // Актуальная копия состояния для функциональных обновлений без stale-замыканий.
  const dbRef = useRef(db);

  const theme = useMemo(() => resolveTheme(themeMode), [themeMode]);

  // Язык интерфейса (ТЗ, раздел 5): настройка → язык браузера. setLang синхронизирует
  // модуль i18n до отрисовки дочерних экранов, поэтому переключение применяется сразу.
  const lang = normalizeLang(db.settings.lang) ?? defaultLang();
  setLang(lang);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Перехват beforeinstallprompt для ненавязчивой карточки установки PWA.
  useEffect(() => initInstallPrompt(), []);

  // Авто-снимок базы раз в день: страховка от случайной потери данных (боль конкурентов).
  useEffect(() => {
    try {
      const today = todayKey();
      if (!listSnapshots().some((s) => s.at.slice(0, 10) === today)) autoSnapshot(db);
    } catch {
      /* снимки не критичны */
    }
  }, [db]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    const onHash = () => setTabState(tabFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  const setTab = (t: Tab) => {
    setTabState(t);
    try {
      history.replaceState(null, '', '#' + t);
    } catch {
      /* ignore */
    }
  };

  const setAndSave = (next: DB) => {
    if (!saveDB(next)) {
      window.alert(t('app.saveFailed'));
      return false;
    }
    dbRef.current = next;
    setDb(next);
    return true;
  };

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setThemeMode(next);
    setAndSave({ ...dbRef.current, settings: { ...dbRef.current.settings, theme: next } });
  };

  const update = (mutate: (d: DB) => DB) => setAndSave(mutate(dbRef.current));

  const openSettings = () => setSettingsOpen(true);

  return (
    <AppCtx.Provider value={{ db, tab, setTab, theme, toggleTheme, update, openSettings }}>
      <TopBar theme={theme} onToggleTheme={toggleTheme} onOpenSettings={openSettings} />
      {offline && <div class="offline-bar">{t('app.offline')}</div>}
      <main>
        {tab === 'home' && <Home />}
        {tab === 'work' && <Workout />}
        {tab === 'prog' && <Programs />}
        {tab === 'food' && <Nutrition />}
        {tab === 'stat' && <Progress />}
      </main>
      <BottomNav tab={tab} setTab={setTab} />
      <Settings open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </AppCtx.Provider>
  );
}


import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { loadDB, saveDB, defaultDB, parseStoredDB, DBKEY, readRev, writeRev, type RecoveryInfo } from '../data/db';
import { resolveConflict } from '../data/backup';
import { restoreWorkoutItem } from '../data/workout';
import { autoSnapshot, listSnapshots, pruneSnapshots } from '../data/snapshots';
import { initInstallPrompt } from './installPrompt';
import { RestTimer } from './components/RestTimer';
import { useRestTimer } from './useRestTimer';
import { todayKey, isoDayKey } from '../domain/dates';
import type { DB } from '../types';
import { setLang, defaultLang, normalizeLang, t } from '../i18n';
import { AppCtx, type Tab, type UndoState } from './store';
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
  const [loaded] = useState(loadDB);
  const [db, setDb] = useState<DB>(loaded.db);
  const [recovery, setRecovery] = useState<RecoveryInfo | null>(() => {
    if (loaded.recovery) return loaded.recovery;
    // N-1: баннер не должен исчезать после перезагрузки, пока пользователь не решил.
    try {
      const pending = localStorage.getItem('gymbook.recovery');
      return pending ? { raw: pending, code: 'invalid' as const } : null;
    } catch {
      return null;
    }
  });
  const [tab, setTabState] = useState<Tab>(tabFromHash);
  const [themeMode, setThemeMode] = useState<'auto' | 'light' | 'dark'>(db.settings.theme || 'auto');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [offline, setOffline] = useState(typeof navigator !== 'undefined' && !navigator.onLine);

  // Актуальная копия состояния для функциональных обновлений без stale-замыканий.
  const dbRef = useRef(db);

  const theme = useMemo(() => resolveTheme(themeMode), [themeMode]);

  // TIMER-1: единый таймер отдыха приложения (звук берём из актуальных настроек).
  const rest = useRestTimer(() => dbRef.current.settings.beep !== 0);

  // QA-05: undo-тост живёт здесь, чтобы не исчезать при смене вкладки.
  const [undo, setUndo] = useState<UndoState | null>(null);
  useEffect(() => {
    if (!undo) return;
    const id = setTimeout(() => setUndo(null), 6000);
    return () => clearTimeout(id);
  }, [undo]);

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
  // При recovery не делаем снимок дефолтной базы — сначала пусть пользователь решит судьбу данных.
  // PERF-1: проверяем день один раз, а не на каждое изменение базы — иначе каждый символ
  // заметки парсит и перезаписывает три снимка (десятки миллисекунд на главном потоке).
  const snapDayRef = useRef<string | null>(null);
  useEffect(() => {
    if (recovery) return;
    let today: string;
    try {
      today = todayKey();
    } catch {
      return;
    }
    if (snapDayRef.current === today) return;
    try {
      if (!listSnapshots().some((s) => isoDayKey(s.at) === today)) autoSnapshot(db);
      snapDayRef.current = today;
    } catch {
      /* снимки не критичны */
    }
  }, [db, recovery]);

  // DATA-7: вторая вкладка того же профиля не должна молча перетирать данные.
  // Слушаем запись в общий ключ и подхватываем чужую версию (без recovery-подмены).
  useEffect(() => {
    // На старте выравниваем счётчик: база могла прийти из бэкапа/миграции.
    if (readRev() < (dbRef.current.rev ?? 0)) writeRev(dbRef.current.rev ?? 0);
    const onStorage = (ev: StorageEvent) => {
      if (ev.key !== DBKEY) return;
      const res = parseStoredDB(ev.newValue);
      if (res.recovery) return; // чужие/битые данные не подменяют текущее состояние
      dbRef.current = res.db;
      setDb(res.db);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Пока пользователь не решил, что делать с нечитаемой базой, храним её копию отдельно:
  // даже если основная запись будет перезаписана, сырые данные останутся доступны.
  useEffect(() => {
    if (!recovery) return;
    try {
      localStorage.setItem('gymbook.recovery', recovery.raw);
    } catch {
      /* нет места — остаётся оригинал в gymbook.v1 */
    }
  }, [recovery]);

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

  const setAndSave = (incoming: DB) => {
    let next = incoming;
    // DATA-7 (v7): если другая вкладка успела записать, не затираем её вслепую —
    // сливаем историю/дневник, локальные профиль/настройки/программу оставляем.
    const storedRev = readRev();
    const localRev = dbRef.current.rev ?? 0;
    if (storedRev > localRev) {
      try {
        const remote = loadDB();
        if (!remote.recovery) next = resolveConflict(next, remote.db);
      } catch {
        /* не смогли прочитать — записываем как есть */
      }
    }
    const rev = Math.max(storedRev, localRev, next.rev ?? 0) + 1;
    next = { ...next, rev };
    let ok = saveDB(next);
    if (!ok) {
      // DATA-8: квота. Свежая тренировка важнее истории авто-снимков — пробуем освободить место.
      try {
        pruneSnapshots(1);
      } catch {
        /* ignore */
      }
      ok = saveDB(next);
    }
    if (!ok) {
      window.alert(t('app.saveFailed'));
      return false;
    }
    writeRev(rev);
    dbRef.current = next;
    setDb(next);
    return true;
  };

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setThemeMode(next);
    setAndSave({ ...dbRef.current, settings: { ...dbRef.current.settings, theme: next } });
  };

  // DATA-7 (v7): осознанная замена базы (replace/сброс/восстановление) — без слияния,
  // иначе старые данные из другой вкладки «воскресают» поверх импортированных.
  const replaceAndSave = (next: DB) => {
    const rev = readRev() + 1;
    const withRev = { ...next, rev };
    let ok = saveDB(withRev);
    if (!ok) {
      try {
        pruneSnapshots(1);
      } catch {
        /* ignore */
      }
      ok = saveDB(withRev);
    }
    if (!ok) {
      window.alert(t('app.saveFailed'));
      return false;
    }
    writeRev(rev);
    dbRef.current = withRev;
    setDb(withRev);
    return true;
  };

  const update = (mutate: (d: DB) => DB) => setAndSave(mutate(dbRef.current));

  const openSettings = () => setSettingsOpen(true);

  // Скачать нечитаемые данные, не трогая их.
  const downloadRecovery = () => {
    if (!recovery) return;
    try {
      const blob = new Blob([recovery.raw], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'gymbook-recovery-' + todayKey() + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch {
      /* ignore */
    }
  };

  // N-1: продолжить работу с текущими данными, забыв про нечитаемый оригинал.
  // Важно: чиним основную запись, иначе после reload снова будет recovery-баннер.
  const forgetRecovery = () => {
    try {
      saveDB(dbRef.current);
      localStorage.removeItem('gymbook.recovery');
    } catch {
      /* ignore */
    }
    setRecovery(null);
  };

  // Осознанно начать с пустой базы (оригинал лучше сначала скачать).
  const discardRecovery = () => {
    if (!recovery) return;
    if (!window.confirm(t('app.recoveryDiscardConfirm'))) return;
    try {
      localStorage.removeItem(DBKEY);
      localStorage.removeItem('gymbook.recovery');
    } catch {
      /* ignore */
    }
    const fresh = defaultDB();
    setRecovery(null);
    saveDB(fresh);
    dbRef.current = fresh;
    setDb(fresh);
  };

  return (
    <AppCtx.Provider value={{ db, tab, setTab, theme, toggleTheme, update, replaceDB: replaceAndSave, openSettings, dismissRecovery: forgetRecovery, rest, undo, setUndo }}>
      <TopBar theme={theme} onToggleTheme={toggleTheme} onOpenSettings={openSettings} />
      {recovery && (
        <div class="recovery-bar" role="alert">
          <div class="recovery-title">{t('app.recoveryTitle')}</div>
          <p class="caption">{t('app.recoveryText')}</p>
          <div class="recovery-actions">
            <button class="btn sm" onClick={downloadRecovery}>
              {t('app.recoveryDownload')}
            </button>
            <button class="btn ghost sm" onClick={openSettings}>
              {t('app.recoveryRestore')}
            </button>
            <button class="link" onClick={discardRecovery}>
              {t('app.recoveryDiscard')}
            </button>
            <button class="link" onClick={forgetRecovery}>
              {t('app.recoveryForget')}
            </button>
          </div>
        </div>
      )}
      {offline && <div class="offline-bar">{t('app.offline')}</div>}
      <main>
        {tab === 'home' && <Home />}
        {tab === 'work' && <Workout />}
        {tab === 'prog' && <Programs />}
        {tab === 'food' && <Nutrition />}
        {tab === 'stat' && <Progress />}
      </main>
      <BottomNav tab={tab} setTab={setTab} />
      {/* TIMER-1: таймер и сигнал отдыха живут вне экрана — смена вкладки их не теряет. */}
      <RestTimer until={rest.restUntil} onAdd={rest.add} onStop={rest.stop} />
      {rest.restDone && (
        <div class="restdone" role="status" aria-live="assertive">
          {t('workout.restDone')}
        </div>
      )}
      {/* QA-05: тост вне экрана тренировки — переживает переключение вкладок. */}
      {undo && (
        <div class="undo-toast" role="status" aria-live="polite">
          <span>{t('workout.removed', { name: undo.name })}</span>
          <button
            class="link"
            onClick={() => {
              update((d) => restoreWorkoutItem(d, todayKey(), undo.item));
              setUndo(null);
            }}
          >
            {t('workout.undo')}
          </button>
        </div>
      )}
      {settingsOpen && <Settings open onClose={() => setSettingsOpen(false)} />}
    </AppCtx.Provider>
  );
}


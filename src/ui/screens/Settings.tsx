import { useEffect, useState } from 'preact/hooks';
import { useApp } from '../store';
import { BottomSheet } from '../components/BottomSheet';
import { SheetHandle } from '../components/SheetHandle';
import { buildBackup, parseBackup, mergeDB } from '../../data/backup';
import { defaultDB } from '../../data/db';
import { autoSnapshot, listSnapshots, type Snapshot } from '../../data/snapshots';
import { SCHEMA_VERSION, type BackupError } from '../../domain/backup';
import { storageReport, formatBytes } from '../../domain/storage';
import { logToCsv } from '../../domain/csv';
import { todayKey } from '../../domain/dates';
import { t, locale, LANG_LABEL, getLang, type Lang, type TKey } from '../../i18n';
import { parseNum, parseNumOr } from '../../format';
import { sanitizeDecimal } from '../decimal';
import type { DB, Goal, Profile, Sex } from '../../types';

const clamp = (v: number, min: number, max: number, dflt: number) =>
  Math.max(min, Math.min(max, Number.isFinite(v) ? v : dflt));

/** Ключи i18n для причин отказа импорта. */
const ERROR_KEY: Record<BackupError, TKey> = {
  notJson: 'backup.err.notJson',
  notGymbook: 'backup.err.notGymbook',
  badSchema: 'backup.err.badSchema',
  newerSchema: 'backup.err.newerSchema',
};

interface Pending {
  db: DB;
  stats: { workouts: number; foods: number; days: number };
}

export function Settings({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { db, update, dismissRecovery } = useApp();
  const [sex, setSex] = useState<Sex>(db.profile.sex);
  const [age, setAge] = useState(String(db.profile.age));
  const [w, setW] = useState(String(db.profile.w));
  const [h, setH] = useState(String(db.profile.h));
  const [goal, setGoal] = useState<Goal>(db.profile.goal);
  const [act, setAct] = useState(String(db.profile.act));
  const [msg, setMsg] = useState('');
  const [pending, setPending] = useState<Pending | null>(null);
  const [snaps, setSnaps] = useState<Snapshot[]>([]);

  // При открытии синхронизируем форму с актуальным профилем.
  useEffect(() => {
    if (!open) return;
    setSex(db.profile.sex);
    setAge(String(db.profile.age));
    setW(String(db.profile.w));
    setH(String(db.profile.h));
    setGoal(db.profile.goal);
    setAct(String(db.profile.act));
    setMsg('');
    setPending(null);
    setSnaps(listSnapshots());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const saveProfile = () => {
    const p: Profile = {
      sex,
      age: clamp(parseNumOr(age, 25), 10, 90, 25),
      w: clamp(parseNumOr(w, 75), 30, 250, 75),
      h: clamp(parseNumOr(h, 175), 120, 220, 175),
      goal,
      act: parseNum(act) || 1.375,
    };
    update((d) => ({ ...d, profile: p }));
    setMsg(t('settings.profileSaved'));
  };

  const setLanguage = (lang: Lang) => {
    update((d) => ({ ...d, settings: { ...d.settings, lang } }));
  };

  const exportData = () => {
    const json = buildBackup({ ...db, lastBackupAt: todayKey() });
    const blob = new Blob([json], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'gymbook-backup-' + todayKey() + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    update((d) => ({ ...d, lastBackupAt: todayKey() }));
    setMsg(t('settings.backupSaved'));
  };

  const exportCsv = () => {
    const csv = logToCsv(db.log);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'gymbook-history-' + todayKey() + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    setMsg(t('settings.csvSaved'));
  };

  const onFile = (e: Event) => {
    const input = e.target as HTMLInputElement;
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setMsg(t('settings.tooBig'));
      return;
    }
    const rd = new FileReader();
    rd.onload = () => {
      const res = parseBackup(String(rd.result));
      if (!res.ok) {
        setPending(null);
        setMsg('⚠️ ' + t(ERROR_KEY[res.error]));
        return;
      }
      setMsg('');
      setPending({ db: res.value.db, stats: res.value.stats });
    };
    rd.onerror = () => setMsg(t('settings.readError'));
    rd.readAsText(file);
  };

  const doMerge = () => {
    if (!pending) return;
    if (!update((d) => mergeDB(d, pending.db))) return;
    setPending(null);
    setMsg(t('settings.mergeDone'));
  };

  const doReplace = () => {
    if (!pending) return;
    if (!confirm(t('settings.replaceConfirm'))) return;
    autoSnapshot(db, undefined, true); // DATA-7: принудительный снимок перед перезаписью
    const p = pending.db;
    if (!update(() => p)) return;
    dismissRecovery(); // A-1: данные заменены — recovery больше не нужен
    setPending(null);
    setSnaps(listSnapshots());
    setMsg(t('settings.replaceDone'));
  };

  const reset = () => {
    if (!confirm(t('settings.resetConfirm1'))) return;
    if (!confirm(t('settings.resetConfirm2'))) return;
    autoSnapshot(db, undefined, true); // DATA-7: страховка перед сбросом
    update(() => defaultDB());
    dismissRecovery(); // A-1: данные заменены осознанно — recovery больше не нужен
    setSnaps(listSnapshots());
    setMsg(t('settings.resetDone'));
  };

  const restoreSnapshot = (s: Snapshot) => {
    if (!confirm(t('settings.restoreConfirm'))) return;
    autoSnapshot(db, undefined, true); // DATA-7: сохранить текущее перед восстановлением
    if (!update(() => s.db)) return;
    dismissRecovery(); // A-1: пользователь выбрал снимок — баннер больше не нужен
    setSnaps(listSnapshots());
    setMsg(t('settings.snapshotRestored'));
  };

  const lastBackup = db.lastBackupAt
    ? new Date(db.lastBackupAt + 'T12:00:00').toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' })
    : t('settings.never');

  const storage = storageReport(db);
  const lang: Lang = getLang();
  const hintLevel = db.settings.hintLevel ?? (db.settings.showHint === 0 ? 'off' : 'short');

  const setHint = (level: 'off' | 'short' | 'explain') =>
    update((d) => ({ ...d, settings: { ...d.settings, hintLevel: level, showHint: level === 'off' ? 0 : 1 } }));
  const toggleSetting = (key: 'smartStep' | 'returnAfterBreak' | 'microDeload' | 'beep' | 'wakeLock' | 'rir') =>
    update((d) => ({ ...d, settings: { ...d.settings, [key]: d.settings[key] === 0 ? 1 : 0 } }));

  return (
    <BottomSheet open={open} onClose={onClose} label={t('settings.title')}>
      <div>
        <SheetHandle onClose={onClose} />
        <div class="headline" style="margin-bottom:4px">
          {t('settings.title')}
        </div>
        <div class="caption" style="margin-bottom:14px">
          {t('settings.subtitle')}
        </div>

        <div class="exs-title">{t('settings.language')}</div>
        <div class="segmented" style="margin-bottom:16px">
          {(['ru', 'en'] as Lang[]).map((l) => (
            <button key={l} class={lang === l ? 'on' : ''} onClick={() => setLanguage(l)}>
              {LANG_LABEL[l]}
            </button>
          ))}
        </div>

        <div class="exs-title">{t('settings.profile')}</div>
        <div class="frow2">
          <div class="fld">
            <label>{t('settings.sex')}</label>
            <select aria-label={t('settings.sex')} value={sex} onChange={(e) => setSex((e.target as HTMLSelectElement).value as Sex)}>
              <option value="m">{t('settings.sex.m')}</option>
              <option value="f">{t('settings.sex.f')}</option>
            </select>
          </div>
          <div class="fld">
            <label>{t('settings.age')}</label>
            <input type="number" aria-label={t('settings.age')} min="10" max="90" value={age} onInput={(e) => setAge((e.target as HTMLInputElement).value)} />
          </div>
          <div class="fld">
            <label>{t('settings.weight')}</label>
            <input
              type="text"
              inputMode="decimal"
              aria-label={t('settings.weight')}
              value={w}
              onInput={(e) => setW(sanitizeDecimal((e.target as HTMLInputElement).value))}
            />
          </div>
          <div class="fld">
            <label>{t('settings.height')}</label>
            <input type="number" aria-label={t('settings.height')} min="120" max="220" value={h} onInput={(e) => setH((e.target as HTMLInputElement).value)} />
          </div>
        </div>
        <div class="frow2">
          <div class="fld">
            <label>{t('settings.goal')}</label>
            <select aria-label={t('settings.goal')} value={goal} onChange={(e) => setGoal((e.target as HTMLSelectElement).value as Goal)}>
              <option value="loss">{t('settings.goal.loss')}</option>
              <option value="gain">{t('settings.goal.gain')}</option>
              <option value="maintain">{t('settings.goal.maintain')}</option>
              <option value="strength">{t('settings.goal.strength')}</option>
              <option value="sport">{t('settings.goal.sport')}</option>
            </select>
          </div>
          <div class="fld">
            <label>{t('settings.activity')}</label>
            <select aria-label={t('settings.activity')} value={act} onChange={(e) => setAct((e.target as HTMLSelectElement).value)}>
              <option value="1.2">{t('settings.activity.1.2')}</option>
              <option value="1.375">{t('settings.activity.1.375')}</option>
              <option value="1.55">{t('settings.activity.1.55')}</option>
              <option value="1.725">{t('settings.activity.1.725')}</option>
            </select>
          </div>
        </div>
        <div class="exs-title">{t('settings.hints')}</div>
        <div class="segmented" style="margin-bottom:8px">
          {(['off', 'short', 'explain'] as const).map((level) => (
            <button key={level} class={hintLevel === level ? 'on' : ''} onClick={() => setHint(level)}>
              {t(('settings.hint.' + level) as TKey)}
            </button>
          ))}
        </div>
        <label class="toggle-row">
          <span>{t('settings.smartStep')}</span>
          <input type="checkbox" checked={db.settings.smartStep !== 0} onChange={() => toggleSetting('smartStep')} />
        </label>
        <label class="toggle-row">
          <span>{t('settings.returnAfterBreak')}</span>
          <input type="checkbox" checked={db.settings.returnAfterBreak !== 0} onChange={() => toggleSetting('returnAfterBreak')} />
        </label>
        <label class="toggle-row">
          <span>{t('settings.microDeload')}</span>
          <input type="checkbox" checked={db.settings.microDeload !== 0} onChange={() => toggleSetting('microDeload')} />
        </label>
        <label class="toggle-row">
          <span>{t('settings.beep')}</span>
          <input type="checkbox" checked={db.settings.beep !== 0} onChange={() => toggleSetting('beep')} />
        </label>
        <label class="toggle-row">
          <span>{t('settings.rir')}</span>
          <input type="checkbox" checked={db.settings.rir === 1} onChange={() => toggleSetting('rir')} />
        </label>
        <label class="toggle-row">
          <span>{t('settings.wakeLock')}</span>
          <input
            type="checkbox"
            checked={db.settings.wakeLock === 1}
            onChange={() => toggleSetting('wakeLock')}
          />
        </label>
        <button class="btn block" onClick={saveProfile}>
          {t('settings.saveProfile')}
        </button>

        <div class="exs-title" style="margin-top:20px">
          {t('settings.backup')}
        </div>
        <div class="caption" style="margin-bottom:8px">
          {t('settings.lastBackup', { date: lastBackup })}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn sm" onClick={exportData}>
            {t('settings.export')}
          </button>
          <button
            class="btn ghost sm"
            onClick={() => (document.getElementById('settingsImport') as HTMLInputElement | null)?.click()}
          >
            {t('settings.import')}
          </button>
          <button class="btn ghost sm" onClick={exportCsv}>
            {t('settings.exportCsv')}
          </button>
          <input id="settingsImport" type="file" accept=".json,application/json" style="display:none" onChange={onFile} />
        </div>

        {pending && (
          <div class="note b" style="margin-top:10px">
            {t('settings.pending', { workouts: pending.stats.workouts, foods: pending.stats.foods, days: pending.stats.days })}
            <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">
              <button class="btn sm" onClick={doMerge}>
                {t('settings.merge')}
              </button>
              <button class="btn red sm" onClick={doReplace}>
                {t('settings.replace')}
              </button>
              <button class="btn ghost sm" onClick={() => setPending(null)}>
                {t('settings.cancel')}
              </button>
            </div>
          </div>
        )}

        <div class="exs-title" style="margin-top:20px">
          {t('settings.snapshots')}
        </div>
        <div class="caption" style="margin-bottom:6px">
          {t('settings.snapshotsHint')}
        </div>
        {snaps.length ? (
          [...snaps].reverse().map((s) => (
            <div class="row" key={s.at}>
              <span class="rn">
                {new Date(s.at).toLocaleDateString(locale(), { day: 'numeric', month: 'long' })}
              </span>
              <button class="link" onClick={() => restoreSnapshot(s)}>
                {t('settings.restore')}
              </button>
            </div>
          ))
        ) : (
          <div class="caption">{t('settings.noSnapshots')}</div>
        )}

        <div class="exs-title" style="margin-top:20px">
          {t('settings.about')}
        </div>
        <p class="caption" style="margin:0 0 6px">
          {t('settings.about.text')}
        </p>
        <div class="caption" style="margin-bottom:6px">
          {t('settings.about.version', { version: '2.0', schema: SCHEMA_VERSION })}
        </div>
        <div class="caption" style="margin-bottom:6px">
          {t('settings.dataSources')}
        </div>
        <div class="caption" style="margin-bottom:12px">
          {t('settings.storage', { used: formatBytes(storage.bytes), limit: formatBytes(storage.limit) })}
        </div>

        <button class="btn red block" onClick={reset}>
          {t('settings.reset')}
        </button>

        {msg && (
          <div class="caption" role="status" aria-live="polite" style="margin-top:12px;text-align:center">
            {msg}
          </div>
        )}
      </div>
    </BottomSheet>
  );
}


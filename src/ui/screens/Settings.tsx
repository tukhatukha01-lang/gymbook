import { useEffect, useState } from 'preact/hooks';
import { useApp } from '../store';
import { BottomSheet } from '../components/BottomSheet';
import { buildBackup, parseBackup, mergeDB } from '../../data/backup';
import { defaultDB } from '../../data/db';
import { SCHEMA_VERSION } from '../../domain/backup';
import { todayKey } from '../../domain/dates';
import type { DB, Goal, Profile, Sex } from '../../types';

const clamp = (v: number, min: number, max: number, dflt: number) => Math.max(min, Math.min(max, v || dflt));

interface Pending {
  db: DB;
  stats: { workouts: number; foods: number; days: number };
}

export function Settings({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { db, update } = useApp();
  const [sex, setSex] = useState<Sex>(db.profile.sex);
  const [age, setAge] = useState(String(db.profile.age));
  const [w, setW] = useState(String(db.profile.w));
  const [h, setH] = useState(String(db.profile.h));
  const [goal, setGoal] = useState<Goal>(db.profile.goal);
  const [act, setAct] = useState(String(db.profile.act));
  const [msg, setMsg] = useState('');
  const [pending, setPending] = useState<Pending | null>(null);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const saveProfile = () => {
    const p: Profile = {
      sex,
      age: clamp(Number(age), 10, 90, 25),
      w: clamp(Number(w), 30, 250, 75),
      h: clamp(Number(h), 120, 220, 175),
      goal,
      act: Number(act) || 1.375,
    };
    update((d) => ({ ...d, profile: p }));
    setMsg('Профиль сохранён');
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
    setMsg('Копия сохранена в файл');
  };

  const onFile = (e: Event) => {
    const input = e.target as HTMLInputElement;
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setMsg('Файл слишком большой');
      return;
    }
    const rd = new FileReader();
    rd.onload = () => {
      const res = parseBackup(String(rd.result));
      if (!res.ok) {
        setPending(null);
        setMsg('⚠️ ' + res.error);
        return;
      }
      setMsg('');
      setPending({ db: res.value.db, stats: res.value.stats });
    };
    rd.onerror = () => setMsg('Не удалось прочитать файл');
    rd.readAsText(file);
  };

  const doMerge = () => {
    if (!pending) return;
    update((d) => mergeDB(d, pending.db));
    setPending(null);
    setMsg('Данные объединены');
  };

  const doReplace = () => {
    if (!pending) return;
    if (!confirm('Заменить ВСЕ текущие данные импортом? Это необратимо.')) return;
    const p = pending.db;
    update(() => p);
    setPending(null);
    setMsg('Данные заменены');
  };

  const reset = () => {
    if (!confirm('Удалить ВСЕ данные (тренировки, еду, настройки)?')) return;
    if (!confirm('Точно? Сначала лучше сохранить резервную копию.')) return;
    update(() => defaultDB());
    setMsg('Данные сброшены');
  };

  const lastBackup = db.lastBackupAt
    ? new Date(db.lastBackupAt + 'T12:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
    : 'никогда';

  return (
    <BottomSheet open={open} onClose={onClose}>
      <div>
        <div class="sheet-handle" onClick={onClose} />
        <div class="headline" style="margin-bottom:4px">
          ⚙️ Настройки
        </div>
        <div class="caption" style="margin-bottom:14px">
          GymBook · данные только на этом устройстве
        </div>

        <div class="exs-title">Профиль</div>
        <div class="frow2">
          <div class="fld">
            <label>Пол</label>
            <select value={sex} onChange={(e) => setSex((e.target as HTMLSelectElement).value as Sex)}>
              <option value="m">Мужской</option>
              <option value="f">Женский</option>
            </select>
          </div>
          <div class="fld">
            <label>Возраст</label>
            <input type="number" min="10" max="90" value={age} onInput={(e) => setAge((e.target as HTMLInputElement).value)} />
          </div>
          <div class="fld">
            <label>Вес, кг</label>
            <input type="number" min="30" max="250" value={w} onInput={(e) => setW((e.target as HTMLInputElement).value)} />
          </div>
          <div class="fld">
            <label>Рост, см</label>
            <input type="number" min="120" max="220" value={h} onInput={(e) => setH((e.target as HTMLInputElement).value)} />
          </div>
        </div>
        <div class="frow2">
          <div class="fld">
            <label>Цель</label>
            <select value={goal} onChange={(e) => setGoal((e.target as HTMLSelectElement).value as Goal)}>
              <option value="loss">Похудение</option>
              <option value="gain">Набор массы</option>
              <option value="maintain">Поддержание</option>
              <option value="strength">Сила</option>
              <option value="sport">Спорт</option>
            </select>
          </div>
          <div class="fld">
            <label>Активность</label>
            <select value={act} onChange={(e) => setAct((e.target as HTMLSelectElement).value)}>
              <option value="1.2">Сидячая</option>
              <option value="1.375">Лёгкая</option>
              <option value="1.55">Средняя</option>
              <option value="1.725">Высокая</option>
            </select>
          </div>
        </div>
        <button class="btn block" onClick={saveProfile}>
          Сохранить профиль
        </button>

        <div class="exs-title" style="margin-top:20px">
          Резервная копия
        </div>
        <div class="caption" style="margin-bottom:8px">
          Последняя копия: {lastBackup}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn sm" onClick={exportData}>
            ⬇️ Экспортировать
          </button>
          <button
            class="btn ghost sm"
            onClick={() => (document.getElementById('settingsImport') as HTMLInputElement | null)?.click()}
          >
            ⬆️ Импортировать
          </button>
          <input id="settingsImport" type="file" accept=".json,application/json" style="display:none" onChange={onFile} />
        </div>

        {pending && (
          <div class="note b" style="margin-top:10px">
            Прочитано: {pending.stats.workouts} тренировок, {pending.stats.foods} продуктов, {pending.stats.days} дней дневника.
            <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">
              <button class="btn sm" onClick={doMerge}>
                Объединить
              </button>
              <button class="btn red sm" onClick={doReplace}>
                Заменить
              </button>
              <button class="btn ghost sm" onClick={() => setPending(null)}>
                Отмена
              </button>
            </div>
          </div>
        )}

        <div class="exs-title" style="margin-top:20px">
          О приложении
        </div>
        <p class="caption" style="margin:0 0 6px">
          Данные хранятся только на твоём устройстве. Без аккаунта, ленты и подписок. Резервная копия — вручную.
        </p>
        <div class="caption" style="margin-bottom:12px">
          GymBook 2.0 · схема v{SCHEMA_VERSION}
        </div>

        <button class="btn red block" onClick={reset}>
          Удалить все данные
        </button>

        {msg && (
          <div class="caption" style="margin-top:12px;text-align:center">
            {msg}
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
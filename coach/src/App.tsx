import { useEffect, useState } from 'preact/hooks';
import { IdbCoachRepo } from './idb';
import { importCoachSnapshot } from './importer';
import type { CoachClient, StoredSnapshot } from './store';
import { recentWeeks, topE1rm, weightTrend } from './summary';
import type { ImportError } from './importer';

const repo = new IdbCoachRepo();
const MAX_FILE_BYTES = 5 * 1024 * 1024;

const ERRORS: Record<ImportError, string> = {
  'invalid-snapshot': 'Это не снимок GymBook Coach или файл повреждён',
  'already-imported': 'Этот снимок уже импортирован',
  'aggregates-mismatch': 'Агрегаты не сошлись с сырыми сессиями',
  'client-not-found': 'Клиент не найден — обновите список',
  'storage-failed': 'Не удалось сохранить снимок',
};

type Message =
  | { kind: 'ok' | 'warn' | 'err'; text: string; details?: string[] }
  | null;

function plural(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(Math.round(n));
  const n10 = abs % 10;
  const n100 = abs % 100;
  if (n10 === 1 && n100 !== 11) return one;
  if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
  return many;
}

function fmtDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' });
}

function fmtKg(n: number): string {
  return n.toLocaleString('ru-RU', { maximumFractionDigits: 1 });
}

/** Коды расхождений из импортёра — в понятные тренеру формулировки. */
function mismatchText(code: string): string {
  if (code === 'hardSets') return 'подходы';
  if (code === 'sessions:count') return 'число тренировок';
  if (code === 'period:from') return 'начало периода';
  if (code === 'muscle:length' || code.startsWith('muscle:')) return 'объём по мышцам';
  if (code.startsWith('tonnage:length')) return 'длина ряда тоннажа';
  if (code.startsWith('tonnage:week')) return 'недели тоннажа';
  if (code.startsWith('tonnage:from')) return 'даты недель';
  if (code.startsWith('tonnage:')) return 'тоннаж ' + code.slice('tonnage:'.length);
  if (code.startsWith('sessions:')) return 'тренировки ' + code.slice('sessions:'.length);
  if (code.startsWith('e1rm:')) return '1ПМ: ' + code.slice('e1rm:'.length);
  return code;
}

function Detail({ stored }: { stored: StoredSnapshot }) {
  const snap = stored.snapshot;
  const e1rm = topE1rm(snap);
  const weights = weightTrend(snap.bodyWeight);
  const weeks = recentWeeks(snap);
  const lastMuscles = snap.aggregates.muscleVolumeByWeek.length
    ? snap.aggregates.muscleVolumeByWeek[snap.aggregates.muscleVolumeByWeek.length - 1].muscles
    : [];
  const workouts = plural(snap.aggregates.sessions, 'тренировка', 'тренировки', 'тренировок');
  const sets = plural(snap.aggregates.hardSets, 'подход', 'подхода', 'подходов');

  return (
    <div class="detail">
      <div class="badges">
        <span class={stored.verified ? 'badge ok' : 'badge warn'}>
          {stored.verified ? 'агрегаты проверены' : 'без проверки'}
        </span>
        <span class="badge">импорт: {fmtDate(stored.importedAt)}</span>
        <span class="badge">
          период: {snap.period.from} — {snap.period.to}
        </span>
      </div>
      <div class="stats">
        <div><b>{snap.aggregates.sessions}</b><span>{workouts}</span></div>
        <div><b>{snap.aggregates.hardSets}</b><span>{sets}</span></div>
        <div><b>{fmtKg(weeks.reduce((a, w) => a + w.tonnage, 0))}</b><span>кг объёма</span></div>
      </div>

      <h3>Объём по неделям</h3>
      <ul class="list">
        {weeks.map((w) => (
          <li key={w.week}>
            <span>{w.week}</span>
            <span>
              {fmtKg(w.tonnage)} кг · {w.sessions} тр.
            </span>
          </li>
        ))}
      </ul>

      <h3>Объём по мышцам (последняя неделя)</h3>
      {lastMuscles.length ? (
        <ul class="list">
          {lastMuscles.map((m) => (
            <li key={m.muscle}>
              <span>{m.muscle === 'Unclassified' ? 'Без группы' : m.muscle}</span>
              <span>
                {m.sets} подх.{m.tonnage > 0 ? ` · ${fmtKg(m.tonnage)} кг` : ''}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p class="muted">Нет данных по группам мышц.</p>
      )}

      <h3>Сила (расчётный 1ПМ)</h3>
      {e1rm.length ? (
        <ul class="list">
          {e1rm.map((e) => (
            <li key={e.name}>
              <span>{e.name}</span>
              <span>{fmtKg(e.value)} кг</span>
            </li>
          ))}
        </ul>
      ) : (
        <p class="muted">Нет данных по силовым упражнениям.</p>
      )}

      <h3>Вес</h3>
      {weights ? (
        <p>
          {fmtKg(weights.start)} → {fmtKg(weights.end)} кг{' '}
          <span class={weights.delta <= 0 ? 'down' : 'up'}>
            ({weights.delta > 0 ? '+' : ''}
            {fmtKg(weights.delta)})
          </span>
        </p>
      ) : (
        <p class="muted">Недостаточно замеров веса.</p>
      )}
    </div>
  );
}

export function App() {
  const [clients, setClients] = useState<CoachClient[]>([]);
  const [selected, setSelected] = useState<CoachClient | null>(null);
  const [snapshots, setSnapshots] = useState<StoredSnapshot[]>([]);
  const [label, setLabel] = useState('');
  const [target, setTarget] = useState('new');
  const [msg, setMsg] = useState<Message>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async (pick?: CoachClient | null): Promise<void> => {
    try {
      const list = await repo.listClients();
      setClients(list);
      const next = pick ?? selected ?? list[0] ?? null;
      setSelected(next);
      setTarget(next ? next.id : 'new');
      setSnapshots(next ? await repo.listSnapshots(next.id) : []);
      setFatal(null);
    } catch {
      setFatal('Не удалось открыть локальное хранилище. Проверьте, что IndexedDB доступен.');
    }
  };

  useEffect(() => {
    void load();
    // load зависит от selected; первичная загрузка — один раз.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSelect = async (client: CoachClient): Promise<void> => {
    setSelected(client);
    setTarget(client.id);
    setMsg(null);
    try {
      setSnapshots(await repo.listSnapshots(client.id));
    } catch {
      setMsg({ kind: 'err', text: 'Не удалось прочитать снимки клиента' });
    }
  };

  const onFile = async (ev: Event): Promise<void> => {
    const input = ev.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setMsg({ kind: 'err', text: 'Файл больше 5 МБ — это не снимок GymBook Coach' });
      input.value = '';
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const text = await file.text();
      let raw: unknown;
      try {
        raw = JSON.parse(text);
      } catch {
        setMsg({ kind: 'err', text: 'Файл не является JSON' });
        return;
      }
      const name = label.trim() || file.name.replace(/\.json$/i, '');
      const clientId = target === 'new' ? undefined : target;
      const res = await importCoachSnapshot(raw, repo, { label: name, clientId });
      if (!res.ok) {
        setMsg({ kind: 'err', text: ERRORS[res.error], details: res.mismatches?.map(mismatchText) });
        return;
      }
      setMsg(
        res.verified
          ? { kind: 'ok', text: 'Снимок импортирован и проверен' }
          : { kind: 'warn', text: 'Снимок импортирован без проверки', details: res.mismatches.map(mismatchText) },
      );
      setLabel('');
      await load(res.client);
    } catch {
      setMsg({ kind: 'err', text: 'Не удалось сохранить снимок: хранилище недоступно' });
    } finally {
      setBusy(false);
      input.value = '';
    }
  };

  return (
    <div class="wrap">
      <header class="top">
        <div>
          <h1>GymBook Coach</h1>
          <p class="muted">Локально, без сети. Данные клиента не покидают это устройство.</p>
        </div>
        <span class="badge">coach.v1</span>
      </header>

      {fatal && (
        <div class="msg err" role="alert">
          {fatal}
        </div>
      )}

      <section class="import">
        <h2>Импорт снимка клиента</h2>
        <p class="muted">Файл <code>gymbook-coach-client.v1.json</code>, который клиент выгрузил сам.</p>
        <div class="row">
          <label class="fld">
            <span>Клиент</span>
            <select value={target} onChange={(e) => setTarget(e.currentTarget.value)} disabled={busy || !!fatal}>
              <option value="new">Новый клиент</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label class="fld">
            <span>Имя нового клиента</span>
            <input
              type="text"
              placeholder="необязательно"
              value={label}
              onInput={(e) => setLabel(e.currentTarget.value)}
              disabled={busy || target !== 'new'}
            />
          </label>
          <label class={busy ? 'file disabled' : 'file'}>
            {busy ? 'Импорт…' : 'Выбрать файл'}
            <input
              type="file"
              accept="application/json,.json"
              onChange={onFile}
              disabled={busy || !!fatal}
              aria-label="Выбрать файл снимка клиента"
            />
          </label>
        </div>
        {msg && (
          <div
            class={`msg ${msg.kind}`}
            role={msg.kind === 'err' ? 'alert' : 'status'}
            aria-live={msg.kind === 'err' ? 'assertive' : 'polite'}
          >
            {msg.text}
            {msg.details?.length ? <div class="muted">{msg.details.slice(0, 6).join(', ')}</div> : null}
          </div>
        )}
      </section>

      <div class="grid">
        <section class="clients">
          <h2>Клиенты</h2>
          {clients.length ? (
            <ul class="list">
              {clients.map((c) => (
                <li key={c.id}>
                  <button
                    class={selected?.id === c.id ? 'client active' : 'client'}
                    aria-pressed={selected?.id === c.id}
                    onClick={() => void onSelect(c)}
                  >
                    <span>{c.label}</span>
                    <span class="muted">{fmtDate(c.updatedAt)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p class="muted">Пока никого. Импортируйте первый снимок.</p>
          )}
        </section>

        <section class="client-detail">
          <h2>{selected ? selected.label : 'Клиент'}</h2>
          {snapshots.length ? (
            <>
              <Detail stored={snapshots[0]} />
              {snapshots.length > 1 && (
                <p class="muted">
                  История: {snapshots.length}{' '}
                  {plural(snapshots.length, 'снимок', 'снимка', 'снимков')}, показан последний.
                </p>
              )}
            </>
          ) : (
            <p class="muted">Выберите клиента или импортируйте снимок.</p>
          )}
        </section>
      </div>
    </div>
  );
}

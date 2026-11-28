import { useState } from 'preact/hooks';
import { useApp } from '../store';
import { BottomSheet } from '../components/BottomSheet';
import { LIB } from '../../data/programs';
import { STARTW } from '../../domain/progression';
import { applyProgram } from '../../data/mutations';
import type { ExerciseSlot, Program, ProgramDay } from '../../types';

interface BuilderProps {
  initial: Program | null;
  onDone: () => void;
}

function defaultDays(): ProgramDay[] {
  return [
    { n: 'День A', ex: [] },
    { n: 'День B', ex: [] },
  ];
}

export function Builder({ initial, onDone }: BuilderProps) {
  const { update } = useApp();
  const [name, setName] = useState(initial?.name || 'Моя программа');
  const [days, setDays] = useState<ProgramDay[]>(initial ? JSON.parse(JSON.stringify(initial.days)) : defaultDays());
  const [pickDay, setPickDay] = useState<number | null>(null);
  const [query, setQuery] = useState('');

  const addExercise = (di: number, ex: ExerciseSlot) => {
    setDays((ds) => ds.map((d, i) => (i === di ? { ...d, ex: [...d.ex, ex] } : d)));
    setPickDay(null);
    setQuery('');
  };

  const save = () => {
    if (!days.some((d) => d.ex.length)) return;
    const prog: Program = { name: name.trim() || 'Моя программа', id: 'custom', days };
    update((d) => applyProgram(d, prog));
    onDone();
  };

  const setField = (di: number, ei: number, field: 'sets' | 'minR' | 'maxR' | 'w', value: number) => {
    setDays((ds) =>
      ds.map((d, i) => (i === di ? { ...d, ex: d.ex.map((e, j) => (j === ei ? { ...e, [field]: value } : e)) } : d)),
    );
  };

  const results = query.trim() ? LIB.filter((x) => x.n.toLowerCase().includes(query.trim().toLowerCase())) : LIB;

  return (
    <div>
      <div class="fld" style="margin-bottom:12px">
        <label>Название программы</label>
        <input value={name} maxlength={40} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
      </div>

      {days.map((d, di) => (
        <div class="bday" key={di}>
          <div class="bday-head">
            <input
              class="bday-name"
              value={d.n}
              onInput={(e) => setDays((ds) => ds.map((x, i) => (i === di ? { ...x, n: (e.target as HTMLInputElement).value } : x)))}
            />
            {days.length > 1 && (
              <button class="x" onClick={() => setDays((ds) => ds.filter((_, i) => i !== di))} aria-label="Удалить день">
                ✕
              </button>
            )}
            <button class="link" onClick={() => setPickDay(di)}>
              + упр.
            </button>
          </div>

          {d.ex.length ? (
            d.ex.map((e, ei) => (
              <div class="bex" key={ei}>
                <span class="bn">{e.n}</span>
                <input type="number" min="1" max="10" value={e.sets} aria-label="Подходы" onInput={(ev) => setField(di, ei, 'sets', Number((ev.target as HTMLInputElement).value) || 1)} />
                <input type="number" min="1" max="50" value={e.minR} aria-label="Повторы от" onInput={(ev) => setField(di, ei, 'minR', Number((ev.target as HTMLInputElement).value) || 1)} />
                <input type="number" min="1" max="50" value={e.maxR} aria-label="Повторы до" onInput={(ev) => setField(di, ei, 'maxR', Number((ev.target as HTMLInputElement).value) || 1)} />
                <input type="number" min="0" step="0.5" value={e.w} aria-label="Вес" onInput={(ev) => setField(di, ei, 'w', Number((ev.target as HTMLInputElement).value) || 0)} />
                <button class="x" onClick={() => setDays((ds) => ds.map((x, i) => (i === di ? { ...x, ex: x.ex.filter((_, j) => j !== ei) } : x)))} aria-label="Удалить упражнение">
                  ✕
                </button>
              </div>
            ))
          ) : (
            <div class="empty">Пока пусто — добавь упражнения</div>
          )}
        </div>
      ))}

      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">
        <button class="btn ghost sm" onClick={() => setDays((ds) => [...ds, { n: 'День ' + String.fromCharCode(65 + ds.length), ex: [] }])}>
          ➕ Добавить день
        </button>
        <button class="btn sm" onClick={save} disabled={!days.some((d) => d.ex.length)}>
          💾 Сохранить
        </button>
        <button class="btn ghost sm" onClick={onDone}>
          Отмена
        </button>
      </div>

      <BottomSheet
        open={pickDay != null}
        onClose={() => {
          setPickDay(null);
          setQuery('');
        }}
      >
        {pickDay != null && (
          <div>
            <div class="sheet-handle" />
            <div class="headline" style="margin-bottom:12px">
              Добавить упражнение
            </div>
            <input
              class="search"
              type="search"
              placeholder="Поиск упражнения…"
              value={query}
              autoFocus
              onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
            />
            <div class="flist">
              {results.map((x) => (
                <div
                  class="pick"
                  key={x.n}
                  onClick={() => addExercise(pickDay, { n: x.n, m: x.m, eq: x.eq, sets: 3, minR: 8, maxR: 12, w: STARTW[x.eq] ?? 0 })}
                >
                  <span class="pn">{x.n}</span>
                  <span class="pv">{x.m}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}

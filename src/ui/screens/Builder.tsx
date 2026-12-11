import { useState } from 'preact/hooks';
import { useApp } from '../store';
import { BottomSheet } from '../components/BottomSheet';
import { LIB } from '../../data/programs';
import { STARTW } from '../../domain/progression';
import { applyProgram, updateProgram } from '../../data/mutations';
import { t } from '../../i18n';
import { muscleLabel } from '../../i18n/muscle';
import { parseNum } from '../../format';
import { DecimalInput } from '../components/DecimalInput';
import { SheetHandle } from '../components/SheetHandle';
import type { ExerciseSlot, Program, ProgramDay } from '../../types';

interface BuilderProps {
  initial: Program | null;
  onDone: () => void;
}

function defaultDays(): ProgramDay[] {
  return [
    { n: t('builder.dayN', { letter: 'A' }), ex: [] },
    { n: t('builder.dayN', { letter: 'B' }), ex: [] },
  ];
}

export function Builder({ initial, onDone }: BuilderProps) {
  const { update } = useApp();
  const [name, setName] = useState(initial?.name || t('builder.defaultName'));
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
    const prog: Program = { name: name.trim() || t('builder.defaultName'), id: initial?.id || 'custom', days };
    // PROG-1: правка существующей программы не должна сбрасывать неделю/день/тег «активна».
    update((d) => (initial ? updateProgram(d, prog) : applyProgram(d, prog)));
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
        <label>{t('builder.programName')}</label>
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
              <button class="x" onClick={() => setDays((ds) => ds.filter((_, i) => i !== di))} aria-label={t('builder.removeDay')}>
                ✕
              </button>
            )}
            <button class="link" onClick={() => setPickDay(di)}>
              {t('builder.addExerciseShort')}
            </button>
          </div>

          {d.ex.length ? (
            d.ex.map((e, ei) => (
              <div class="bex" key={ei}>
                <span class="bn">{e.n}</span>
                <input type="number" min="1" max="20" value={e.sets} aria-label={t('builder.sets')} onInput={(ev) => setField(di, ei, 'sets', Math.max(1, Math.min(20, parseNum((ev.target as HTMLInputElement).value) || 1)))} />
                <input type="number" min="1" max="90" value={e.minR} aria-label={t('builder.repsFrom')} onInput={(ev) => setField(di, ei, 'minR', Math.max(1, Math.min(90, parseNum((ev.target as HTMLInputElement).value) || 1)))} />
                <input type="number" min="1" max="90" value={e.maxR} aria-label={t('builder.repsTo')} onInput={(ev) => setField(di, ei, 'maxR', Math.max(1, Math.min(90, parseNum((ev.target as HTMLInputElement).value) || 1)))} />
                <DecimalInput class="set-input" value={e.w} min={0} max={1000} fallback={0} ariaLabel={t('builder.weight')} onCommit={(w) => setField(di, ei, 'w', w)} />
                <button class="x" onClick={() => setDays((ds) => ds.map((x, i) => (i === di ? { ...x, ex: x.ex.filter((_, j) => j !== ei) } : x)))} aria-label={t('builder.removeExercise')}>
                  ✕
                </button>
              </div>
            ))
          ) : (
            <div class="empty">{t('builder.empty')}</div>
          )}
        </div>
      ))}

      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">
        <button class="btn ghost sm" onClick={() => setDays((ds) => [...ds, { n: t('builder.dayN', { letter: String.fromCharCode(65 + ds.length) }), ex: [] }])}>
          {t('builder.addDay')}
        </button>
        <button class="btn sm" onClick={save} disabled={!days.some((d) => d.ex.length)}>
          {t('builder.save')}
        </button>
        <button class="btn ghost sm" onClick={onDone}>
          {t('builder.cancel')}
        </button>
      </div>

      <BottomSheet
        label={t('builder.addExercise')}
        open={pickDay != null}
        onClose={() => {
          setPickDay(null);
          setQuery('');
        }}
      >
        {pickDay != null && (
          <div>
            <SheetHandle
              onClose={() => {
                setPickDay(null);
                setQuery('');
              }}
            />
            <div class="headline" style="margin-bottom:12px">
              {t('builder.addExercise')}
            </div>
            <input
              class="search"
              type="search"
              placeholder={t('builder.searchPlaceholder')}
              value={query}
              autoFocus
              onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
            />
            <div class="flist">
              {results.map((x) => (
                <div
                  class="pick"
                  key={x.n}
                  role="button"
                  tabIndex={0}
                  onClick={() => addExercise(pickDay, { n: x.n, m: x.m, eq: x.eq, sets: 3, minR: 8, maxR: 12, w: STARTW[x.eq] ?? 0 })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      addExercise(pickDay, { n: x.n, m: x.m, eq: x.eq, sets: 3, minR: 8, maxR: 12, w: STARTW[x.eq] ?? 0 });
                    }
                  }}
                >
                  <span class="pn">{x.n}</span>
                  <span class="pv">{muscleLabel(x.m)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}

import { useEffect, useRef, useState } from 'preact/hooks';
import type { ExerciseSlot, LogEntry, Settings } from '../../types';
import { suggest } from '../../domain/progression';
import { warmupSets, plateCalculator } from '../../domain/plates';
import { recentResults, oneRepMax, exerciseSeries, rmTable } from '../../domain/stats';
import { fmtWeight } from '../../format';
import { locale, t, type TKey } from '../../i18n';
import { muscleLabel } from '../../i18n/muscle';
import { beep } from '../feedback';
import { SheetHandle } from './SheetHandle';

/** QA-04: черновик заметки в sessionStorage — дёшево (десятки байт) и переживает reload. */
const NOTE_DRAFT_KEY = 'gymbook.noteDraft';

function readNoteDraft(exerciseName: string): string | null {
  try {
    const raw = sessionStorage.getItem(NOTE_DRAFT_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as { n?: string; t?: string };
    return v && v.n === exerciseName && typeof v.t === 'string' ? v.t : null;
  } catch {
    return null;
  }
}

function writeNoteDraft(exerciseName: string, text: string): void {
  try {
    sessionStorage.setItem(NOTE_DRAFT_KEY, JSON.stringify({ n: exerciseName, t: text }));
  } catch {
    /* нет места/доступа — черновик не критичен, база всё равно получит текст по blur */
  }
}

function clearNoteDraft(): void {
  try {
    sessionStorage.removeItem(NOTE_DRAFT_KEY);
  } catch {
    /* ignore */
  }
}

/** Подписи снарядов: ключи i18n для известных eq, иначе — сырое значение. */
const EQ_KEY: Record<string, TKey> = {
  bar: 'eq.bar',
  db: 'eq.db',
  mach: 'eq.mach',
  cable: 'eq.cable',
  bw: 'eq.bw',
};

interface ExerciseSheetProps {
  exercise: ExerciseSlot;
  log: LogEntry[];
  settings: Settings;
  week: number;
  /** Заметка пользователя к упражнению (локально). */
  note?: string;
  /** Предложенные замены «на сегодня» (G8). */
  alternatives?: { n: string; m: string; eq: string }[];
  /** true — упражнение уже заменено на сегодня. */
  swapped?: boolean;
  onNote: (text: string) => void;
  onSwap: (name: string) => void;
  onRevert: () => void;
  onRest: (seconds: number | null) => void;
  onClose: () => void;
}

export function ExerciseSheet({
  exercise,
  log,
  settings,
  week,
  note,
  alternatives: alts,
  swapped,
  onNote,
  onSwap,
  onRevert,
  onClose,
  onRest,
}: ExerciseSheetProps) {
  const sg = suggest(exercise, log, settings, week);
  const isBodyweight = exercise.eq === 'bw';
  const warmup = isBodyweight ? [] : warmupSets(sg.w);
  const plates = isBodyweight ? null : plateCalculator(sg.w);
  const hist = recentResults(log, exercise.n, 4);
  const series = exerciseSeries(log, exercise.n, 12);
  const bestE1rm = series.reduce((a, s) => Math.max(a, s.e1rm), 0);

  // PERF-1/QA-04: заметка не пишется в базу на каждый символ (каждая запись = сериализация
  // всей базы). Ввод складывается в sessionStorage-черновик — он переживает reload и смену
  // вкладки, а в базу текст уходит по паузе 500 мс, по blur и при закрытии листа.
  const draftText = readNoteDraft(exercise.n) ?? note ?? '';
  const [noteDraft, setNoteDraft] = useState(draftText);
  const draftRef = useRef(draftText);
  const savedRef = useRef(note ?? '');
  const noteTimer = useRef<number | null>(null);
  useEffect(() => {
    const restored = readNoteDraft(exercise.n) ?? note ?? '';
    draftRef.current = restored;
    savedRef.current = note ?? '';
    setNoteDraft(restored);
    // Синхронизируем черновик только при смене упражнения: иначе ответ родителя на
    // собственный коммит затирал бы символы, набранные в момент дебаунса.
  }, [exercise.n]);
  const commitNote = () => {
    if (noteTimer.current != null) {
      clearTimeout(noteTimer.current);
      noteTimer.current = null;
    }
    if (draftRef.current === savedRef.current) return;
    savedRef.current = draftRef.current;
    onNote(draftRef.current);
    clearNoteDraft();
  };
  useEffect(
    () => () => {
      // Закрытие листа без blur не должно терять набранный текст.
      if (noteTimer.current != null) clearTimeout(noteTimer.current);
      if (draftRef.current !== savedRef.current) {
        savedRef.current = draftRef.current;
        onNote(draftRef.current);
      }
    },
    [],
  );
  // QA-04: reload/уход со страницы в окне дебаунса тоже не должен терять заметку.
  useEffect(() => {
    const flush = () => {
      if (noteTimer.current != null) {
        clearTimeout(noteTimer.current);
        noteTimer.current = null;
      }
      if (draftRef.current !== savedRef.current) {
        savedRef.current = draftRef.current;
        onNote(draftRef.current);
      }
    };
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, []);

  // Отдельный таймер разминки: не смешивается с таймером отдыха рабочих подходов.
  const [warmLeft, setWarmLeft] = useState<number | null>(null);
  useEffect(() => {
    if (warmLeft == null) return;
    const id = setInterval(() => {
      setWarmLeft((v) => {
        if (v == null) return null;
        if (v <= 1) {
          beep();
          return null;
        }
        return v - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [warmLeft]);

  return (
    <div>
      <SheetHandle onClose={onClose} />
      <div class="headline" style="margin-bottom:4px">
        {exercise.n}
      </div>
      <div class="caption" style="margin-bottom:8px">
        {exercise.m ? muscleLabel(exercise.m) + ' · ' : ''}
        {EQ_KEY[exercise.eq] ? t(EQ_KEY[exercise.eq]) : exercise.eq}
      </div>

      {!isBodyweight && (
        <div class="exs-block">
          <div class="exs-title">{t('ex.warmup', { weight: fmtWeight(sg.w) })}</div>
          {warmup.map((s, i) => (
            <div class="row" key={i}>
              <span class="rn">{fmtWeight(s.weight) + ' ' + t('ex.kg')}</span>
              <span class="rv">
                {s.reps + ' ' + t('ex.reps') + ' · ' + t(s.noteKey)}
              </span>
            </div>
          ))}
          {/* Разминочный таймер: отдельно от отдыха между рабочими подходами. */}
          <div class="warm-timer" role="group" aria-label={t('ex.warmupTimer')}>
            <span class="num">{warmLeft != null ? `${Math.floor(warmLeft / 60)}:${String(warmLeft % 60).padStart(2, '0')}` : t('ex.warmupTimer')}</span>
            {[45, 60, 90].map((sec) => (
              <button key={sec} type="button" class="link" onClick={() => setWarmLeft(sec)} aria-label={t('ex.startWarm', { sec })}>
                {sec} {t('ex.secShort')}
              </button>
            ))}
            {warmLeft != null && (
              <button type="button" class="link" onClick={() => setWarmLeft(null)}>
                {t('ex.stopWarm')}
              </button>
            )}
          </div>
        </div>
      )}

      {!isBodyweight && plates && (
        <div class="exs-block">
          <div class="exs-title">{t('ex.plates')}</div>
          <div class="caption">
            {(plates.perSide.length ? t('ex.perSide', { list: plates.perSide.join(' + ') }) : t('ex.barOnly')) + ' · ' + t('ex.total', { weight: fmtWeight(plates.total) })}
          </div>
        </div>
      )}

      <div class="exs-block">
        <div class="exs-title">{t('ex.recentResults')}</div>
        {hist.length ? (
          hist.map((h, i) => (
            <div class="row" key={i}>
              <span class="rn">{new Date(h.d + 'T12:00:00').toLocaleDateString(locale(), { day: 'numeric', month: 'short' })}</span>
              <span class="rv">{isBodyweight ? t('ex.repsCount', { n: h.r }) : fmtWeight(h.w) + ' ' + t('ex.kg') + ' × ' + h.r}</span>
              {!isBodyweight && h.r > 0 && <b class="vol">{t('ex.oneRm', { value: fmtWeight(oneRepMax(h.w, h.r)) })}</b>}
            </div>
          ))
        ) : (
          <div class="empty">{t('ex.noResults')}</div>
        )}
      </div>

      {/* Прогресс упражнения: sparkline расчётного 1ПМ + таблица RM (локально, без библиотек). */}
      {!isBodyweight && series.length >= 2 && (
        <div class="exs-block">
          <div class="exs-title">{t('ex.trend')}</div>
          {(() => {
            const vals = series.map((s) => s.e1rm);
            const max = Math.max(...vals);
            const min = Math.min(...vals);
            const span = Math.max(1, max - min);
            const pts = series
              .map((s, i) => `${(i / (series.length - 1)) * 100},${28 - ((s.e1rm - min) / span) * 26}`)
              .join(' ');
            return (
              <svg class="spark" viewBox="0 0 100 30" preserveAspectRatio="none" role="img" aria-label={t('ex.trend')}>
                <polyline points={pts} fill="none" stroke="var(--accent)" strokeWidth="1.6" vector-effect="non-scaling-stroke" />
              </svg>
            );
          })()}
          <div class="caption" style="margin-top:8px">
            {t('ex.rmTable')}
          </div>
          {rmTable(bestE1rm).map((row) => (
            <div class="row" key={row.r}>
              <span class="rn">{t('ex.repsCount', { n: row.r })}</span>
              <span class="rv">{fmtWeight(row.w)} {t('ex.kg')}</span>
            </div>
          ))}
        </div>
      )}

      {/* G8: замена «на сегодня» — локальная библиотека, программа не меняется. */}
      <div class="exs-block">
        <div class="exs-title">{t('ex.swapTitle')}</div>
        <div class="caption" style="margin-bottom:8px">
          {t('ex.swapHint')}
        </div>
        {alts && alts.length > 0 ? (
          <div class="chips">
            {alts.map((a) => (
              <button key={a.n} class="chip" onClick={() => onSwap(a.n)}>
                {a.n}
              </button>
            ))}
          </div>
        ) : (
          <div class="caption">{t('ex.swapNone')}</div>
        )}
        {swapped && (
          <button class="link" style="margin-top:8px" onClick={onRevert}>
            {t('ex.swapRevert')}
          </button>
        )}
      </div>

      <label class="fld">{t('ex.note')}
        <textarea
          class="note-input"
          rows={2}
          placeholder={t('ex.notePlaceholder')}
          value={noteDraft}
          onInput={(ev) => {
            draftRef.current = (ev.target as HTMLTextAreaElement).value;
            setNoteDraft(draftRef.current);
            // QA-04: черновик в sessionStorage — reload в окне дебаунса не теряет текст.
            writeNoteDraft(exercise.n, draftRef.current);
            // Пауза в наборе = одна запись; закрытие/blur коммитят немедленно.
            if (noteTimer.current != null) clearTimeout(noteTimer.current);
            noteTimer.current = window.setTimeout(() => {
              noteTimer.current = null;
              commitNote();
            }, 500);
          }}
          onBlur={commitNote}
        />
      </label>

      <label class="fld">{t('ex.restAfter')}
        <select value={settings.restByExercise?.[exercise.n] ?? ''} onChange={ev => onRest(ev.currentTarget.value === '' ? null : Number(ev.currentTarget.value))}>
          <option value="">{t('ex.defaultRest', { rest: settings.rest })}</option>
          {[0, 30, 45, 60, 90, 120, 180, 300].map(s => <option key={s} value={s}>{s ? t('ex.sec', { s }) : t('ex.noTimer')}</option>)}
        </select>
      </label>
      <button class="btn ghost block" style="margin-top:16px" onClick={onClose}>
        {t('ex.close')}
      </button>
    </div>
  );
}

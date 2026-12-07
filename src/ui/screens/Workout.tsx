import { useEffect, useState } from 'preact/hooks';
import { useApp } from '../store';
import { RestTimer } from '../components/RestTimer';
import { BottomSheet } from '../components/BottomSheet';
import { ExerciseSheet } from '../components/ExerciseSheet';
import { todayKey } from '../../domain/dates';
import { weekNo, workoutSlotKey, findItem } from '../../domain/workout';
import { suggest, prefill, INC } from '../../domain/progression';
import { restForExercise } from '../../domain/rest';
import { isRecord, sessionSummary } from '../../domain/stats';
import { primeAudio, beep } from '../feedback';
import { fmt, parseNum } from '../../format';
import { t, locale } from '../../i18n';
import { setWorkoutField, toggleWorkoutDone, finishWorkout, setActiveDay, removeWorkoutItem, setWorkoutValues, setExerciseNote, setSwap, setRir, type WorkoutField } from '../../data/workout';
import { applySwap, swapKey, alternatives } from '../../domain/swap';
import { LIB } from '../../data/programs';
import type { DB, ExerciseSlot } from '../../types';

const REST_KEY = 'gymbook.rest';

/** Таймер отдыха переживает перезагрузку страницы (UX-отчёт: люди обновляют PWA в зале). */
function loadRestUntil(): number | null {
  try {
    const v = Number(localStorage.getItem(REST_KEY));
    return Number.isFinite(v) && v > Date.now() ? v : null;
  } catch {
    return null;
  }
}

export function Workout() {
  const { db, update } = useApp();
  const [restUntil, setRestUntil] = useState<number | null>(loadRestUntil);
  const [restDone, setRestDone] = useState(false);
  const [sheetEx, setSheetEx] = useState<ExerciseSlot | null>(null);
  const [sheetBaseKey, setSheetBaseKey] = useState<string | null>(null);
  const [whyOpen, setWhyOpen] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ db: DB; name: string } | null>(null);
  const [, setTick] = useState(0);
  const today = todayKey();

  // Сохраняем/чистим таймер отдыха между перезагрузками.
  useEffect(() => {
    try {
      if (restUntil == null) localStorage.removeItem(REST_KEY);
      else localStorage.setItem(REST_KEY, String(restUntil));
    } catch {
      /* ignore */
    }
  }, [restUntil]);

  // Undo-тост живёт 6 секунд.
  useEffect(() => {
    if (!undo) return;
    const id = setTimeout(() => setUndo(null), 6000);
    return () => clearTimeout(id);
  }, [undo]);

  // Wake Lock (опция): не гасить экран во время тренировки. Без разрешений и сети.
  useEffect(() => {
    if (db.settings.wakeLock !== 1) return;
    let sentinel: { release?: () => Promise<void> } | null = null;
    let cancelled = false;
    const request = async () => {
      try {
        const wl = (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<typeof sentinel> } }).wakeLock;
        if (!wl) return;
        sentinel = await wl.request('screen');
        if (cancelled) void sentinel?.release?.();
      } catch {
        /* браузер не поддерживает или нет фокуса — не критично */
      }
    };
    void request();
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !sentinel) void request();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      try {
        void sentinel?.release?.();
      } catch {
        /* ignore */
      }
    };
  }, [db.settings.wakeLock]);

  const pr = db.program;
  const days = pr.days;
  const activeDay = Math.max(0, db.activeDay || 0) % (days.length || 1);
  const day = days[activeDay];
  const entry = db.log.find((h) => h.d === today);
  const week = weekNo(db.progStart);

  useEffect(() => {
    if (restUntil == null) return;
    const id = setInterval(() => {
      if (Date.now() >= restUntil) {
        setRestUntil(null);
        setRestDone(true);
        try {
          if (navigator.vibrate) navigator.vibrate([150, 80, 150]);
        } catch {
          /* ignore */
        }
        if (db.settings.beep !== 0) beep();
        setTimeout(() => setRestDone(false), 4000);
      } else setTick((t) => t + 1);
    }, 250);
    return () => clearInterval(id);
  }, [restUntil]);

  if (!days.length || !day) {
    return (
      <section class="screen">
        <div class="section-title">{t('workout.title')}</div>
        <div class="section-sub">{t('workout.noProgram')}</div>
        <div class="card empty">
          <div class="big">📚</div>
          <p>{t('workout.noProgram.text')}</p>
        </div>
      </section>
    );
  }

  const keyOf = (e: ExerciseSlot, ei: number) => workoutSlotKey(pr.name, activeDay, day.n, e.n, ei);

  // Эффективные слоты: замены «на сегодня» (G8) меняют упражнение, но не программу.
  const rows = day.ex.map((e, ei) => {
    const baseK = keyOf(e, ei);
    const swapName = db.swaps?.[baseK];
    const picked = swapName ? LIB.find((x) => x.n === swapName) : undefined;
    const ex = picked ? applySwap(e, picked) : e;
    const k = swapKey(baseK, picked?.n);
    return { ex, baseK, k, swapped: !!picked };
  });

  const doneCount = rows.filter(({ ex, k }) => {
    const it = findItem(entry, k, ex.n, day.n);
    return !!(it && it.done);
  }).length;
  const total = day.ex.length;
  const pct = total ? Math.round((doneCount / total) * 100) : 0;
  const finished = !!(entry && entry.finished);
  const summary = finished ? sessionSummary(db.log, today) : null;

  const openSheet = (ex: ExerciseSlot, baseK: string) => {
    setSheetEx(ex);
    setSheetBaseKey(baseK);
  };

  /** Альтернативы для листа: по исходному слоту программы (до замены). */
  const alternativesOf = (baseK: string | null) => {
    if (!baseK) return [];
    const idx = day.ex.findIndex((s, i) => keyOf(s, i) === baseK);
    return idx >= 0 ? alternatives(day.ex[idx], LIB) : [];
  };

  const onToggle = (ex: ExerciseSlot, k: string) => {
    primeAudio(); // разрешаем звук после жеста пользователя
    const it = findItem(entry, k, ex.n, day.n);
    const wasDone = !!(it && it.done);
    const pre = prefill(ex, db.log);
    update((d) => toggleWorkoutDone(d, today, k, ex.n, day.n, { w: pre.w, r: pre.r, s: pre.s }));
    const rest = restForExercise(db.settings, ex.n);
    if (!wasDone) { setRestDone(false); setRestUntil(rest > 0 ? Date.now() + rest * 1000 : null); }
  };

  const onField = (ex: ExerciseSlot, k: string, field: WorkoutField, value: number) => {
    const pre = prefill(ex, db.log);
    update((d) => setWorkoutField(d, today, k, ex.n, day.n, ex.sets, field, value, { w: pre.w, r: pre.r, s: pre.s }));
  };

  const onRemove = (ex: ExerciseSlot, k: string) => {
    // Без confirm(): удаляем сразу и даём 6 секунд на «Вернуть» (UX-отчёт: модалки рвут ритм).
    const snapshot = db;
    update((d) => removeWorkoutItem(d, today, k, ex.n, day.n));
    setUndo({ db: snapshot, name: ex.n });
  };

  return (
    <section class="screen">
      <div class="section-title">{t('workout.title')}</div>
      <div class="section-sub">
        {pr.name} · {t('workout.week', { n: week })}
      </div>

      {days.length > 1 && (
        <div class="segmented" style="margin-bottom:16px">
          {days.map((d, di) => (
            <button key={d.n} class={di === activeDay ? 'on' : ''} onClick={() => update((x) => setActiveDay(x, di))}>
              {d.n}
            </button>
          ))}
        </div>
      )}

      <div class="card">
        <div class="headline" style="margin-bottom:6px">
          {day.n}
        </div>
        <div class="caption" style="margin-bottom:4px">
          {t('workout.progress', { done: doneCount, total })}
        </div>
        <div class="pbar">
          <i style={{ width: pct + '%' }} />
        </div>

        {rows.map(({ ex, baseK, k, swapped }) => {
          const it = findItem(entry, k, ex.n, day.n);
          // A1: поля предзаполнены значениями последнего подхода; подсказка прогрессии — рядом.
          const pre = prefill(ex, db.log);
          const sg = suggest(ex, db.log, db.settings, week);
          const { w, r, s } = it ?? pre;
          const done = !!(it && it.done);
          const canApply = !done && (sg.w !== w || sg.r !== r);
          const step = INC[ex.eq] || 2.5;
          const dateStr = pre.d ? new Date(pre.d + 'T12:00:00').toLocaleDateString(locale(), { day: 'numeric', month: 'short' }) : '';
          return (
            <div class={`ex ${done ? 'done' : ''}`} key={k}>
              <div class="ex-top">
                <button class="ex-name" onClick={() => openSheet(ex, baseK)}>
                  {ex.n}
                </button>
                {swapped && <span class="swap-tag">{t('workout.swapped')}</span>}
                {done && isRecord(db.log, ex.n, w, r, today) && (
                  <span class="pr-badge" title={t('workout.pr')} aria-label={t('workout.pr')}>
                    🏆
                  </span>
                )}
                {done && <span class="ex-check">✓</span>}
              </div>
              {!done && pre.fromHistory && pre.d && (
                <div class="ex-last">
                  {ex.eq === 'bw'
                    ? t('workout.lastBw', { r: pre.r, s: pre.s, date: dateStr })
                    : t('workout.lastTime', { w: pre.w, r: pre.r, s: pre.s, date: dateStr })}
                </div>
              )}
              {db.notes?.[ex.n] && <div class="ex-note">📝 {db.notes[ex.n]}</div>}
              {sg.why && !done && (
                <div class="ex-hint">
                  <span title={t('why.ruleTip')}>{t(sg.why, sg.whyVars)}</span>
                  {db.settings.hintLevel === 'explain' && sg.whyDetail && (
                    <button
                      class="link why-toggle"
                      aria-expanded={whyOpen === k}
                      onClick={() => setWhyOpen((cur) => (cur === k ? null : k))}
                    >
                      {t(whyOpen === k ? 'workout.whyHide' : 'workout.whyMore')}
                    </button>
                  )}
                  {canApply && (
                    <button
                      class="link"
                      aria-label={t('workout.applyHint')}
                      onClick={() => update((d) => setWorkoutValues(d, today, k, ex.n, day.n, { w: sg.w, r: sg.r, s: sg.s }))}
                    >
                      → {ex.eq === 'bw' ? '' : fmt(sg.w) + ' кг × '}
                      {sg.r}
                    </button>
                  )}
                </div>
              )}
              {whyOpen === k && sg.whyDetail && !done && (
                <div class="ex-why">
                  {sg.whyDetail.prev && (
                    <p class="caption">
                      {sg.whyDetail.prev.w > 0 && ex.eq !== 'bw'
                        ? t('why.factPrev', {
                            w: sg.whyDetail.prev.w,
                            r: sg.whyDetail.prev.r,
                            s: sg.whyDetail.prev.s,
                            date: new Date(sg.whyDetail.prev.d + 'T12:00:00').toLocaleDateString(locale(), { day: 'numeric', month: 'short' }),
                          })
                        : t('why.factPrevBw', {
                            r: sg.whyDetail.prev.r,
                            s: sg.whyDetail.prev.s,
                            date: new Date(sg.whyDetail.prev.d + 'T12:00:00').toLocaleDateString(locale(), { day: 'numeric', month: 'short' }),
                          })}
                    </p>
                  )}
                  <p class="caption">{t(sg.whyDetail.rule, sg.whyDetail.ruleVars)}</p>
                  <p class="caption muted-small">{t('why.controls')}</p>
                </div>
              )}
              <div class="ex-ctl">
                {ex.eq !== 'bw' && (
                  <label>
                    <span>{t('workout.weight')}</span>
                    <div class="stepper">
                      <button type="button" aria-label={t('workout.decrease')} onClick={() => onField(ex, k, 'w', Math.max(0, Math.round((w - step) * 2) / 2))}>
                        −
                      </button>
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label={t('workout.weight')}
                        value={w}
                        onInput={(ev) => onField(ex, k, 'w', parseNum((ev.target as HTMLInputElement).value))}
                      />
                      <button type="button" aria-label={t('workout.increase')} onClick={() => onField(ex, k, 'w', Math.round((w + step) * 2) / 2)}>
                        +
                      </button>
                    </div>
                  </label>
                )}
                <label>
                  <span>{t('workout.reps')}</span>
                  <div class="stepper">
                    <button type="button" aria-label={t('workout.decrease')} onClick={() => onField(ex, k, 'r', Math.max(0, r - 1))}>
                      −
                    </button>
                    <input type="number" inputMode="numeric" min="0" aria-label={t('workout.reps')} value={r} onInput={(ev) => onField(ex, k, 'r', parseNum((ev.target as HTMLInputElement).value))} />
                    <button type="button" aria-label={t('workout.increase')} onClick={() => onField(ex, k, 'r', r + 1)}>
                      +
                    </button>
                  </div>
                </label>
                <label>
                  <span>{t('workout.sets')}</span>
                  <div class="stepper">
                    <button type="button" aria-label={t('workout.decrease')} onClick={() => onField(ex, k, 's', Math.max(1, s - 1))}>
                      −
                    </button>
                    <input type="number" inputMode="numeric" min="1" aria-label={t('workout.sets')} value={s} onInput={(ev) => onField(ex, k, 's', parseNum((ev.target as HTMLInputElement).value) || 1)} />
                    <button type="button" aria-label={t('workout.increase')} onClick={() => onField(ex, k, 's', s + 1)}>
                      +
                    </button>
                  </div>
                </label>
              </div>
              <button class={`btn block confirm ${done ? 'ghost' : ''}`} onClick={() => onToggle(ex, k)}>
                {done ? t('workout.done') : t('workout.markDone')}
              </button>
              {db.settings.rir === 1 && done && (
                <div class="rir-row">
                  <span>{t('workout.rirTitle')}</span>
                  {[0, 1, 2, 3].map((v) => (
                    <button
                      type="button"
                      key={v}
                      class={`rir-chip ${it?.rir === v ? 'on' : ''}`}
                      aria-pressed={it?.rir === v}
                      onClick={() => update((d) => setRir(d, today, k, ex.n, day.n, v))}
                    >
                      {v === 3 ? '3+' : v}
                    </button>
                  ))}
                </div>
              )}
              {done && (
                <div class="ex-actions">
                  <button class="link" onClick={() => onRemove(ex, k)}>
                    {t('workout.remove')}
                  </button>
                  <button class="link" onClick={() => openSheet(ex, baseK)}>
                    {t('workout.asLastTime')}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <button
        class="btn block"
        disabled={doneCount === 0 || finished}
        onClick={() => update((d) => finishWorkout(d, today))}
      >
        {finished ? t('workout.finished') : doneCount === 0 ? t('workout.markFirst') : t('workout.finish')}
      </button>

      {finished && summary && (
        <div class="card summary">
          <div class="headline" style="margin-bottom:8px">
            {t('workout.summaryTitle')}
          </div>
          <p class="caption">
            {t('workout.summaryVolume', { v: fmt(summary.volume) })}
            {summary.deltaPct != null &&
              ' · ' + t('workout.summaryDelta', { sign: summary.deltaPct > 0 ? '+' : '', pct: summary.deltaPct })}
          </p>
          {summary.prs > 0 && (
            <p class="caption" style="margin-top:4px">
              🏆 {t('workout.summaryPrs', { n: summary.prs })}
            </p>
          )}
        </div>
      )}

      <RestTimer
        until={restUntil}
        onAdd={(sec) => setRestUntil((u) => (u ?? Date.now()) + sec * 1000)}
        onStop={() => setRestUntil(null)}
      />
      {restDone && (
        <div class="restdone" role="status" aria-live="assertive">
          {t('workout.restDone')}
        </div>
      )}
      {(restUntil != null || restDone) && <div class="rest-spacer" aria-hidden="true" />}

      {undo && (
        <div class="undo-toast" role="status" aria-live="polite">
          <span>{t('workout.removed', { name: undo.name })}</span>
          <button
            class="link"
            onClick={() => {
              update(() => undo.db);
              setUndo(null);
            }}
          >
            {t('workout.undo')}
          </button>
        </div>
      )}

      <BottomSheet
        open={sheetEx != null}
        onClose={() => {
          setSheetEx(null);
          setSheetBaseKey(null);
        }}
      >
        {sheetEx && (
          <ExerciseSheet
            exercise={sheetEx}
            log={db.log}
            settings={db.settings}
            week={week}
            note={db.notes?.[sheetEx.n]}
            onNote={(text) => update((d) => setExerciseNote(d, sheetEx.n, text))}
            swapped={!!(sheetBaseKey && db.swaps?.[sheetBaseKey])}
            alternatives={alternativesOf(sheetBaseKey)}
            onSwap={(name) => sheetBaseKey && update((d) => setSwap(d, sheetBaseKey, name))}
            onRevert={() => sheetBaseKey && update((d) => setSwap(d, sheetBaseKey, null))}
            onRest={(seconds) => update(d => {
              const restByExercise = { ...d.settings.restByExercise };
              if (seconds == null) delete restByExercise[sheetEx.n];
              else Object.defineProperty(restByExercise, sheetEx.n, { value: seconds, enumerable: true, configurable: true, writable: true });
              return { ...d, settings: { ...d.settings, restByExercise } };
            })}
            onClose={() => {
              setSheetEx(null);
              setSheetBaseKey(null);
            }}
          />
        )}
      </BottomSheet>
    </section>
  );
}

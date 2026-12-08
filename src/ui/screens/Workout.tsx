import { useEffect, useState } from 'preact/hooks';
import { useApp } from '../store';
import { RestTimer } from '../components/RestTimer';
import { BottomSheet } from '../components/BottomSheet';
import { ExerciseSheet } from '../components/ExerciseSheet';
import { todayKey } from '../../domain/dates';
import { weekNo, workoutSlotKey, findItem } from '../../domain/workout';
import { suggest, prefill } from '../../domain/progression';
import { itemSets, MAX_WEIGHT, MAX_REPS } from '../../domain/sets';
import { DecimalInput } from '../components/DecimalInput';
import { restForExercise } from '../../domain/rest';
import { isRecord, sessionSummary } from '../../domain/stats';
import { primeAudio, beep } from '../feedback';
import { fmt, fmtWeight } from '../../format';
import { t, locale } from '../../i18n';
import { finishWorkout, setActiveDay, removeWorkoutItem, restoreWorkoutItem, setExerciseNote, setSwap, setRir, addWorkoutSet, updateWorkoutSet, removeWorkoutSet } from '../../data/workout';
import { applySwap, swapKey, alternatives } from '../../domain/swap';
import { LIB } from '../../data/programs';
import type { ExerciseSlot, LogItem } from '../../types';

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
  // Синхронно сохраняем таймер: если сразу перезагрузить страницу, useEffect может не успеть.
  const persistRest = (until: number | null) => {
    setRestUntil(until);
    try {
      if (until == null) localStorage.removeItem(REST_KEY);
      else localStorage.setItem(REST_KEY, String(until));
    } catch {
      /* ignore */
    }
  };
  const [restDone, setRestDone] = useState(false);
  const [sheetEx, setSheetEx] = useState<ExerciseSlot | null>(null);
  const [sheetBaseKey, setSheetBaseKey] = useState<string | null>(null);
  const [whyOpen, setWhyOpen] = useState<string | null>(null);
  // UNDO-1: запоминаем только удалённый элемент, а не всю базу — иначе «Вернуть»
  // откатывает и посторонние правки за последние секунды.
  const [undo, setUndo] = useState<{ item: LogItem; name: string } | null>(null);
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

  // Окончание отдыха — один timeout вместо интервала: Workout не перерисовывается каждые 250 мс.
  useEffect(() => {
    if (restUntil == null) return;
    const ms = Math.max(0, restUntil - Date.now());
    const id = setTimeout(() => {
      persistRest(null);
      setRestDone(true);
      try {
        if (navigator.vibrate) navigator.vibrate([150, 80, 150]);
      } catch {
        /* ignore */
      }
      if (db.settings.beep !== 0) beep();
      setTimeout(() => setRestDone(false), 4000);
    }, ms);
    return () => clearTimeout(id);
  }, [restUntil, db.settings.beep]);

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

  // Записать подход (посерийно) и запустить отдых.
  const addSetTo = (ex: ExerciseSlot, k: string, w: number, r: number) => {
    if (finished) return; // DATA-4: завершённую тренировку не меняем
    primeAudio(); // разрешаем звук после жеста пользователя
    update((d) => addWorkoutSet(d, today, k, ex.n, day.n, { w, r }));
    const rest = restForExercise(db.settings, ex.n);
    setRestDone(false);
    persistRest(rest > 0 ? Date.now() + rest * 1000 : null);
  };

  const editSet = (ex: ExerciseSlot, k: string, index: number, patch: { w?: number; r?: number }) => {
    if (finished) return;
    update((d) => updateWorkoutSet(d, today, k, ex.n, day.n, index, patch));
  };

  const deleteSet = (ex: ExerciseSlot, k: string, index: number) => {
    if (finished) return;
    update((d) => removeWorkoutSet(d, today, k, ex.n, day.n, index));
  };

  const onRemove = (ex: ExerciseSlot, k: string) => {
    // Без confirm(): удаляем сразу и даём 6 секунд на «Вернуть» (UX-отчёт: модалки рвут ритм).
    const entry = db.log.find((h) => h.d === today);
    const item = entry ? findItem(entry, k, ex.n, day.n) : null;
    if (!item) return;
    update((d) => removeWorkoutItem(d, today, k, ex.n, day.n));
    setUndo({ item, name: ex.n });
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
          const pre = prefill(ex, db.log);
          const sg = suggest(ex, db.log, db.settings, week);
          const sets = itemSets(it);
          const last = sets.length ? sets[sets.length - 1] : null;
          const curW = last ? +last.w : pre.w;
          const curR = last ? +last.r : pre.r;
          const done = !!(it && it.done);
          const hasPr = sets.some((set) => +set.w > 0 && isRecord(db.log, ex.n, +set.w, +set.r, today));
          const canApplySg = sg.w !== curW || sg.r !== curR;
          const dateStr = pre.d ? new Date(pre.d + 'T12:00:00').toLocaleDateString(locale(), { day: 'numeric', month: 'short' }) : '';
          return (
            <div class={`ex ${done ? 'done' : ''}`} key={k}>
              <div class="ex-top">
                <button class="ex-name" onClick={() => openSheet(ex, baseK)}>
                  {ex.n}
                </button>
                {swapped && <span class="swap-tag">{t('workout.swapped')}</span>}
                {hasPr && (
                  <span class="pr-badge" title={t('workout.pr')} aria-label={t('workout.pr')}>
                    🏆
                  </span>
                )}
                {done && <span class="ex-check">✓</span>}
              </div>
              {sets.length === 0 && pre.fromHistory && pre.d && (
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
                  {canApplySg && (
                    <button
                      class="link"
                      disabled={finished}
                      aria-label={t('workout.applyHint')}
                      onClick={() => addSetTo(ex, k, sg.w, sg.r)}
                    >
                      → {ex.eq === 'bw' ? '' : fmtWeight(sg.w) + ' ' + t('workout.kg') + ' × '}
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

              {sets.length > 0 && (
                <div class="sets-list">
                  {sets.map((set, i) => (
                    <div class="set-row" key={i}>
                      <span class="set-no">{t('workout.setN', { n: i + 1 })}</span>
                      {ex.eq !== 'bw' && (
                        <DecimalInput
                          class="set-input"
                          value={+set.w}
                          min={0}
                          max={MAX_WEIGHT}
                          fallback={0}
                          disabled={finished}
                          ariaLabel={t('workout.weightSet', { n: i + 1 })}
                          onCommit={(w) => editSet(ex, k, i, { w })}
                        />
                      )}
                      <span class="set-x">×</span>
                      <DecimalInput
                        class="set-input"
                        integer
                        value={+set.r}
                        min={0}
                        max={MAX_REPS}
                        fallback={0}
                        disabled={finished}
                        ariaLabel={t('workout.repsSet', { n: i + 1 })}
                        onCommit={(r) => editSet(ex, k, i, { r })}
                      />
                      <button
                        type="button"
                        class="x"
                        disabled={finished}
                        aria-label={t('workout.removeSet', { n: i + 1 })}
                        onClick={() => deleteSet(ex, k, i)}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <button class="btn block confirm" disabled={finished} onClick={() => addSetTo(ex, k, curW, curR)}>
                ＋ {t('workout.addSet')}
                {last && !finished ? ` · ${ex.eq === 'bw' ? '' : fmtWeight(curW) + ' ' + t('workout.kg') + ' × '}${curR}` : ''}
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
                      disabled={finished}
                      onClick={() => update((d) => setRir(d, today, k, ex.n, day.n, v))}
                    >
                      {v === 3 ? '3+' : v}
                    </button>
                  ))}
                </div>
              )}
              {sets.length > 0 && (
                <div class="ex-actions">
                  <button class="link" disabled={finished} onClick={() => onRemove(ex, k)}>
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
        onAdd={(sec) => persistRest((restUntil ?? Date.now()) + sec * 1000)}
        onStop={() => persistRest(null)}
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
              update((d) => restoreWorkoutItem(d, today, undo.item));
              setUndo(null);
            }}
          >
            {t('workout.undo')}
          </button>
        </div>
      )}

      <BottomSheet
        label={sheetEx?.n ?? t('workout.title')}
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

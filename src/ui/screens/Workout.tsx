import { useEffect, useState } from 'preact/hooks';
import { useApp } from '../store';
import { RestTimer } from '../components/RestTimer';
import { BottomSheet } from '../components/BottomSheet';
import { ExerciseSheet } from '../components/ExerciseSheet';
import { todayKey } from '../../domain/dates';
import { weekNo, workoutSlotKey, findItem } from '../../domain/workout';
import { suggest } from '../../domain/progression';
import { setWorkoutField, toggleWorkoutDone, finishWorkout, setActiveDay, type WorkoutField } from '../../data/workout';
import type { ExerciseSlot } from '../../types';

export function Workout() {
  const { db, update } = useApp();
  const [restUntil, setRestUntil] = useState<number | null>(null);
  const [restDone, setRestDone] = useState(false);
  const [sheetEx, setSheetEx] = useState<ExerciseSlot | null>(null);
  const [, setTick] = useState(0);
  const today = todayKey();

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
        setTimeout(() => setRestDone(false), 4000);
      } else setTick((t) => t + 1);
    }, 250);
    return () => clearInterval(id);
  }, [restUntil]);

  if (!days.length || !day) {
    return (
      <section class="screen">
        <div class="section-title">Тренировка</div>
        <div class="section-sub">программа не выбрана</div>
        <div class="card empty">
          <div class="big">📚</div>
          <p>Выбери программу во вкладке «Программы» — здесь появится тренировка на сегодня.</p>
        </div>
      </section>
    );
  }

  const keyOf = (e: ExerciseSlot, ei: number) => workoutSlotKey(pr.name, activeDay, day.n, e.n, ei);

  const doneCount = day.ex.filter((e, ei) => {
    const it = findItem(entry, keyOf(e, ei), e.n, day.n);
    return !!(it && it.done);
  }).length;
  const total = day.ex.length;
  const pct = total ? Math.round((doneCount / total) * 100) : 0;
  const finished = !!(entry && entry.finished);

  const onToggle = (e: ExerciseSlot, ei: number) => {
    const k = keyOf(e, ei);
    const it = findItem(entry, k, e.n, day.n);
    const wasDone = !!(it && it.done);
    const sg = suggest(e, db.log, db.settings, week);
    update((d) => toggleWorkoutDone(d, today, k, e.n, day.n, { w: sg.w, r: sg.r, s: sg.s }));
    if (!wasDone && db.settings.rest > 0) setRestUntil(Date.now() + db.settings.rest * 1000);
  };

  const onField = (e: ExerciseSlot, ei: number, field: WorkoutField, value: number) => {
    update((d) => setWorkoutField(d, today, keyOf(e, ei), e.n, day.n, e.sets, field, value));
  };

  return (
    <section class="screen">
      <div class="section-title">Тренировка</div>
      <div class="section-sub">
        {pr.name} · неделя {week}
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
          {doneCount} из {total} упражнений
        </div>
        <div class="pbar">
          <i style={{ width: pct + '%' }} />
        </div>

        {day.ex.map((e, ei) => {
          const k = keyOf(e, ei);
          const it = findItem(entry, k, e.n, day.n);
          const sg = suggest(e, db.log, db.settings, week);
          const w = it ? it.w : sg.w;
          const r = it ? it.r : sg.r;
          const s = it ? it.s : sg.s;
          const done = !!(it && it.done);
          return (
            <div class={`ex ${done ? 'done' : ''}`} key={k}>
              <div class="ex-top">
                <button class="ex-name" onClick={() => setSheetEx(e)}>
                  {e.n}
                </button>
                {done && <span class="ex-check">✓</span>}
              </div>
              <div class="ex-hint">{sg.why}</div>
              <div class="ex-ctl">
                {e.eq !== 'bw' && (
                  <label>
                    <span>Вес, кг</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.5"
                      min="0"
                      value={w}
                      onInput={(ev) => onField(e, ei, 'w', Number((ev.target as HTMLInputElement).value) || 0)}
                    />
                  </label>
                )}
                <label>
                  <span>Повт</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={r}
                    onInput={(ev) => onField(e, ei, 'r', Number((ev.target as HTMLInputElement).value) || 0)}
                  />
                </label>
                <label>
                  <span>Подх</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    value={s}
                    onInput={(ev) => onField(e, ei, 's', Number((ev.target as HTMLInputElement).value) || 1)}
                  />
                </label>
              </div>
              <button class={`btn block confirm ${done ? 'ghost' : ''}`} onClick={() => onToggle(e, ei)}>
                {done ? 'Готово ✓' : '✓ Выполнено'}
              </button>
            </div>
          );
        })}
      </div>

      <button
        class="btn block"
        disabled={doneCount === 0 || finished}
        onClick={() => update((d) => finishWorkout(d, today))}
      >
        {finished ? '✅ Тренировка завершена' : doneCount === 0 ? 'Отметь выполненные упражнения' : '✅ Завершить тренировку'}
      </button>

      <RestTimer
        until={restUntil}
        onAdd={() => setRestUntil((u) => (u ?? Date.now()) + 30000)}
        onStop={() => setRestUntil(null)}
      />
      {restDone && <div class="restdone">✅ Отдых закончен — следующий подход</div>}

      <BottomSheet open={sheetEx != null} onClose={() => setSheetEx(null)}>
        {sheetEx && (
          <ExerciseSheet
            exercise={sheetEx}
            log={db.log}
            settings={db.settings}
            week={week}
            onClose={() => setSheetEx(null)}
          />
        )}
      </BottomSheet>
    </section>
  );
}

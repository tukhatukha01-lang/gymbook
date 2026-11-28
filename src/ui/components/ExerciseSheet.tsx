import type { ExerciseSlot, LogEntry, Settings } from '../../types';
import { suggest } from '../../domain/progression';
import { warmupSets, plateCalculator } from '../../domain/plates';
import { recentResults, oneRepMax } from '../../domain/stats';
import { fmt, fmtWeight } from '../../format';
import { EQN } from '../../data/programs';

interface ExerciseSheetProps {
  exercise: ExerciseSlot;
  log: LogEntry[];
  settings: Settings;
  week: number;
  onClose: () => void;
}

export function ExerciseSheet({ exercise, log, settings, week, onClose }: ExerciseSheetProps) {
  const sg = suggest(exercise, log, settings, week);
  const isBodyweight = exercise.eq === 'bw';
  const warmup = isBodyweight ? [] : warmupSets(sg.w);
  const plates = isBodyweight ? null : plateCalculator(sg.w);
  const hist = recentResults(log, exercise.n, 4);

  return (
    <div>
      <div class="sheet-handle" onClick={onClose} />
      <div class="headline" style="margin-bottom:4px">
        {exercise.n}
      </div>
      <div class="caption" style="margin-bottom:6px">
        {exercise.m ? exercise.m + ' · ' : ''}
        {EQN[exercise.eq] || ''}
      </div>

      {!isBodyweight && (
        <div class="exs-block">
          <div class="exs-title">Разминка к {fmt(sg.w)} кг</div>
          {warmup.map((s, i) => (
            <div class="row" key={i}>
              <span class="rn">{s.weight} кг</span>
              <span class="rv">
                {s.reps} повт · {s.note}
              </span>
            </div>
          ))}
        </div>
      )}

      {!isBodyweight && plates && (
        <div class="exs-block">
          <div class="exs-title">Блины</div>
          <div class="caption">
            {plates.perSide.length ? 'На сторону: ' + plates.perSide.join(' + ') + ' кг' : 'Только гриф'} · итого {fmtWeight(plates.total)} кг
          </div>
        </div>
      )}

      <div class="exs-block">
        <div class="exs-title">Последние результаты</div>
        {hist.length ? (
          hist.map((h, i) => (
            <div class="row" key={i}>
              <span class="rn">{new Date(h.d + 'T12:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}</span>
              <span class="rv">{isBodyweight ? h.r + ' повт' : h.w + ' кг × ' + h.r}</span>
              {!isBodyweight && h.r > 0 && <b class="vol">1ПМ ≈ {oneRepMax(h.w, h.r)} кг</b>}
            </div>
          ))
        ) : (
          <div class="empty">Пока нет записей</div>
        )}
      </div>

      <button class="btn ghost block" style="margin-top:16px" onClick={onClose}>
        Закрыть
      </button>
    </div>
  );
}

interface RestTimerProps {
  until: number | null;
  onAdd: () => void;
  onStop: () => void;
}

export function RestTimer({ until, onAdd, onStop }: RestTimerProps) {
  if (until == null) return null;
  const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
  const m = Math.floor(left / 60);
  const s = left % 60;
  return (
    <div class="rtimer" role="timer">
      <b>Отдых</b>
      <span class="num">
        {m}:{String(s).padStart(2, '0')}
      </span>
      <button onClick={onAdd}>+30 с</button>
      <button onClick={onStop} aria-label="Остановить таймер">
        ✕
      </button>
    </div>
  );
}

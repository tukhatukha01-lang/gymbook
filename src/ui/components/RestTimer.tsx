import { useEffect, useState } from 'preact/hooks';
import { t } from '../../i18n';

interface RestTimerProps {
  until: number | null;
  onAdd: (seconds: number) => void;
  onStop: () => void;
}

/** Таймер отдыха тикает сам (локальный state), чтобы не перерисовывать весь экран тренировки. */
export function RestTimer({ until, onAdd, onStop }: RestTimerProps) {
  const [, setNow] = useState(0);

  useEffect(() => {
    if (until == null) return;
    const id = setInterval(() => setNow((n) => n + 1), 250);
    return () => clearInterval(id);
  }, [until]);

  if (until == null) return null;
  const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
  const m = Math.floor(left / 60);
  const s = left % 60;
  return (
    <div class="rtimer" role="timer">
      <b>{t('timer.rest')}</b>
      <span class="num">
        {m}:{String(s).padStart(2, '0')}
      </span>
      <button onClick={() => onAdd(15)} aria-label={t('timer.add15')}>
        {t('timer.add15')}
      </button>
      <button onClick={() => onAdd(30)}>{t('timer.add30')}</button>
      <button onClick={() => onAdd(60)} aria-label={t('timer.add60')}>
        {t('timer.add60')}
      </button>
      <button onClick={onStop} aria-label={t('timer.stop')}>
        ✕
      </button>
    </div>
  );
}

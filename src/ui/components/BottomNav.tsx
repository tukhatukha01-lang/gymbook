import type { Tab } from '../store';

const TABS: { id: Tab; label: string; ic: string }[] = [
  { id: 'home', label: 'Главная', ic: '🏠' },
  { id: 'work', label: 'Тренировка', ic: '🏋️' },
  { id: 'prog', label: 'Программы', ic: '📚' },
  { id: 'food', label: 'Питание', ic: '🍽' },
  { id: 'stat', label: 'Прогресс', ic: '📈' },
];

interface BottomNavProps {
  tab: Tab;
  setTab: (t: Tab) => void;
}

export function BottomNav({ tab, setTab }: BottomNavProps) {
  return (
    <nav class="bnav" role="tablist" aria-label="Разделы приложения">
      {TABS.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={t.id === tab}
          aria-label={t.label}
          class={t.id === tab ? 'on' : ''}
          onClick={() => setTab(t.id)}
        >
          <span class="ic" aria-hidden="true">
            {t.ic}
          </span>
          {t.label}
        </button>
      ))}
    </nav>
  );
}

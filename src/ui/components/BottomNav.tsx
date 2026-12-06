import type { Tab } from '../store';
import { t } from '../../i18n';

const TABS: { id: Tab; labelKey: string; ic: string }[] = [
  { id: 'home', labelKey: 'nav.home', ic: '🏠' },
  { id: 'work', labelKey: 'nav.work', ic: '🏋️' },
  { id: 'prog', labelKey: 'nav.prog', ic: '📚' },
  { id: 'food', labelKey: 'nav.food', ic: '🍽' },
  { id: 'stat', labelKey: 'nav.stat', ic: '📈' },
];

interface BottomNavProps {
  tab: Tab;
  setTab: (t: Tab) => void;
}

export function BottomNav({ tab, setTab }: BottomNavProps) {
  return (
    <nav class="bnav" role="tablist" aria-label={t('nav.sections')}>
      {TABS.map((item) => (
        <button
          key={item.id}
          role="tab"
          aria-selected={item.id === tab}
          aria-label={t(item.labelKey)}
          class={item.id === tab ? 'on' : ''}
          onClick={() => setTab(item.id)}
        >
          <span class="ic" aria-hidden="true">
            {item.ic}
          </span>
          {t(item.labelKey)}
        </button>
      ))}
    </nav>
  );
}

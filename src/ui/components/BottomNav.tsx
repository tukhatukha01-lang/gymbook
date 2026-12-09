import type { Tab } from '../store';
import { t, type TKey } from '../../i18n';
import { Icon, type IconName } from './Icon';

const TABS: { id: Tab; labelKey: TKey; ic: IconName }[] = [
  { id: 'home', labelKey: 'nav.home', ic: 'home' },
  { id: 'work', labelKey: 'nav.work', ic: 'workout' },
  { id: 'prog', labelKey: 'nav.prog', ic: 'programs' },
  { id: 'food', labelKey: 'nav.food', ic: 'food' },
  { id: 'stat', labelKey: 'nav.stat', ic: 'progress' },
];

interface BottomNavProps {
  tab: Tab;
  setTab: (t: Tab) => void;
}

export function BottomNav({ tab, setTab }: BottomNavProps) {
  // A11Y-1: ARIA tabs должны переключаться стрелками, Home/End — крайние вкладки.
  const onKeyDown = (e: KeyboardEvent) => {
    const order = TABS.map((x) => x.id);
    const i = order.indexOf(tab);
    let next = -1;
    if (e.key === 'ArrowRight') next = (i + 1) % order.length;
    else if (e.key === 'ArrowLeft') next = (i - 1 + order.length) % order.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = order.length - 1;
    if (next < 0) return;
    e.preventDefault();
    setTab(order[next]);
    const buttons = (e.currentTarget as HTMLElement).querySelectorAll('button');
    (buttons[next] as HTMLElement | undefined)?.focus();
  };
  return (
    <nav class="bnav" role="tablist" aria-label={t('nav.sections')} onKeyDown={onKeyDown}>
      {TABS.map((item) => (
        <button
          key={item.id}
          role="tab"
          aria-selected={item.id === tab}
          aria-label={t(item.labelKey)}
          class={item.id === tab ? 'on' : ''}
          onClick={() => setTab(item.id)}
        >
          <span class="ic">
            <Icon name={item.ic} size={22} />
          </span>
          {t(item.labelKey)}
        </button>
      ))}
    </nav>
  );
}

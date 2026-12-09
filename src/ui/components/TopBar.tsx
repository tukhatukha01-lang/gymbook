import { t } from '../../i18n';
import { Icon } from './Icon';

interface TopBarProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenSettings: () => void;
}

export function TopBar({ theme, onToggleTheme, onOpenSettings }: TopBarProps) {
  return (
    <header class="topbar">
      <span class="brand">
        Gym<i>Book</i>
      </span>
      <div style="display:flex;gap:4px">
        <button class="icon-btn" onClick={onToggleTheme} aria-label={t('top.toggleTheme')} title={t('top.themeTitle')}>
          <Icon name={theme === 'light' ? 'moon' : 'sun'} size={20} />
        </button>
        <button class="icon-btn" onClick={onOpenSettings} aria-label={t('top.settings')} title={t('top.settingsAndData')}>
          <Icon name="settings" size={20} />
        </button>
      </div>
    </header>
  );
}

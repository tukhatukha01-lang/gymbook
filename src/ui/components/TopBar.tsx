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
        <button class="icon-btn" onClick={onToggleTheme} aria-label="Переключить тему" title="Тема оформления">
          {theme === 'light' ? '🌙' : '☀️'}
        </button>
        <button class="icon-btn" onClick={onOpenSettings} aria-label="Настройки" title="Настройки и данные">
          ⚙️
        </button>
      </div>
    </header>
  );
}
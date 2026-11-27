interface TopBarProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export function TopBar({ theme, onToggleTheme }: TopBarProps) {
  return (
    <header class="topbar">
      <span class="brand">
        Gym<i>Book</i>
      </span>
      <button class="icon-btn" onClick={onToggleTheme} aria-label="Переключить тему" title="Тема оформления">
        {theme === 'light' ? '🌙' : '☀️'}
      </button>
    </header>
  );
}

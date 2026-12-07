// Подсказка установки PWA: локально, без навязывания (ux-отчёт: не спамить).
// Android/Chrome — системный beforeinstallprompt; iOS Safari — текстовая инструкция.

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice?: Promise<{ outcome: string }>;
};

const DISMISS_KEY = 'gymbook.installDismissed';
let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());

export function initInstallPrompt(): () => void {
  const onPrompt = (e: Event) => {
    e.preventDefault?.();
    deferred = e as InstallEvent;
    emit();
  };
  const onInstalled = () => {
    deferred = null;
    emit();
  };
  window.addEventListener('beforeinstallprompt', onPrompt);
  window.addEventListener('appinstalled', onInstalled);
  return () => {
    window.removeEventListener('beforeinstallprompt', onPrompt);
    window.removeEventListener('appinstalled', onInstalled);
  };
}

/** Подписка на изменение доступности установки (для ререндера карточки). */
export function onInstallChange(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function canPromptInstall(): boolean {
  return deferred != null;
}

/** Показать системный диалог установки. Возвращает true, если пользователь согласился. */
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  const ev = deferred;
  deferred = null;
  emit();
  try {
    await ev.prompt();
    const choice = await ev.userChoice;
    return choice?.outcome === 'accepted';
  } catch {
    return false;
  }
}

export function isIOS(): boolean {
  try {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && (navigator as unknown as { maxTouchPoints?: number }).maxTouchPoints! > 1);
  } catch {
    return false;
  }
}

export function isStandalone(): boolean {
  try {
    const mm = window.matchMedia?.('(display-mode: standalone)');
    if (mm?.matches) return true;
    return (navigator as unknown as { standalone?: boolean }).standalone === true;
  } catch {
    return false;
  }
}

export function installDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissInstall(): void {
  try {
    localStorage.setItem(DISMISS_KEY, '1');
  } catch {
    /* ignore */
  }
}

/** Показывать карточку: уже есть история, не установлено, не закрыто ранее, есть способ установки. */
export function shouldShowInstallCard(workouts: number): boolean {
  return workouts >= 2 && !isStandalone() && !installDismissed() && (canPromptInstall() || isIOS());
}

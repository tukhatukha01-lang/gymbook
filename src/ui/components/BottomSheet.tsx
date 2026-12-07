import { useEffect, useRef } from 'preact/hooks';
import type { ComponentChildren } from 'preact';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  /** Доступное имя диалога (WCAG 4.1.2 / ARIA dialog pattern). */
  label: string;
  children: ComponentChildren;
}

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Нижний лист: закрывается по фону, Esc и ручке; удерживает фокус внутри,
 * делает фон inert — модалка корректна для клавиатуры и скринридеров.
 */
export function BottomSheet({ open, onClose, label, children }: BottomSheetProps) {
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const body = bodyRef.current;
    const prevActive = document.activeElement as HTMLElement | null;
    const list = () =>
      body
        ? Array.from(body.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
            (el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true',
          )
        : [];

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !body) return;
      const els = list();
      if (!els.length) return;
      const first = els[0];
      const last = els[els.length - 1];
      const active = document.activeElement as HTMLElement | null;
      const outside = !active || !body.contains(active);
      if (e.shiftKey && (active === first || outside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || outside)) {
        e.preventDefault();
        first.focus();
      }
    };

    // Фон недоступен для фокуса/скринридера. `main` не инертим: лист рендерится внутри
    // экрана (внутри main), и inert на предке отключил бы сам диалог. Поэтому — topbar и навигация.
    const background = Array.from(document.querySelectorAll('.topbar, .bnav')) as HTMLElement[];
    for (const el of background) el.setAttribute('inert', '');

    document.addEventListener('keydown', onKey);
    body?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      for (const el of background) el.removeAttribute('inert');
      try {
        prevActive?.focus?.();
      } catch {
        /* ignore */
      }
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div class="sheet" role="dialog" aria-modal="true" aria-label={label}>
      <div class="sheet-backdrop" onClick={onClose} aria-hidden="true" />
      <div class="sheet-body" ref={bodyRef} tabIndex={-1}>
        {children}
      </div>
    </div>
  );
}

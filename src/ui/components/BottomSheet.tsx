import { useEffect, useRef } from 'preact/hooks';
import type { ComponentChildren } from 'preact';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  children: ComponentChildren;
}

/** Нижний лист: закрывается по фону, Esc и кнопке-ручке; удерживает фокус. */
export function BottomSheet({ open, onClose, children }: BottomSheetProps) {
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    // Фокус внутрь листа — чтобы Esc и Tab работали с клавиатуры (десктопный веб).
    bodyRef.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div class="sheet" role="dialog" aria-modal="true">
      <div class="sheet-backdrop" onClick={onClose} />
      <div class="sheet-body" ref={bodyRef} tabIndex={-1}>
        {children}
      </div>
    </div>
  );
}

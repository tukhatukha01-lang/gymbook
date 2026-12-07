import { t } from '../../i18n';

interface SheetHandleProps {
  onClose: () => void;
  /** Подпись для скринридера (по умолчанию «Закрыть»). */
  label?: string;
}

/** Ручка нижнего листа: кликабельна мышью и доступна с клавиатуры (B-15). */
export function SheetHandle({ onClose, label }: SheetHandleProps) {
  const text = label ?? t('sheet.closeHandle');
  return (
    <div
      class="sheet-handle"
      role="button"
      tabIndex={0}
      aria-label={text}
      onClick={onClose}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClose();
        }
      }}
    />
  );
}

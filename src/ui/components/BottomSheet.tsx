import type { ComponentChildren } from 'preact';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  children: ComponentChildren;
}

export function BottomSheet({ open, onClose, children }: BottomSheetProps) {
  if (!open) return null;
  return (
    <div class="sheet" role="dialog" aria-modal="true">
      <div class="sheet-backdrop" onClick={onClose} />
      <div class="sheet-body">{children}</div>
    </div>
  );
}

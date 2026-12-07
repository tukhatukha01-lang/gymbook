import { useEffect, useRef, useState } from 'preact/hooks';
import { commitDecimal, displayDecimal, sanitizeDecimal, type DecimalOptions } from '../decimal';
import { getLang } from '../../i18n';

interface DecimalInputProps {
  value: number;
  onCommit: (value: number) => void;
  ariaLabel: string;
  class?: string;
  integer?: boolean;
  min?: number;
  max?: number;
  fallback?: number;
  disabled?: boolean;
}

/**
 * Числовое поле с черновиком строки: посимвольный ввод «12,5» не искажается,
 * значение применяется по blur/Enter.
 */
export function DecimalInput({ value, onCommit, ariaLabel, class: cls, integer, min, max, fallback, disabled }: DecimalInputProps) {
  const opts: DecimalOptions = { integer, min, max, fallback };
  const lang = getLang();
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(() => displayDecimal(value, integer));

  // Синхронизация с внешним значением — только когда поле не в фокусе.
  // Иначе эффект может затереть черновик между вводом и Enter (флейк в CI).
  useEffect(() => {
    if (document.activeElement === inputRef.current) return;
    setText(displayDecimal(value, integer));
  }, [value, integer, lang]);

  const commit = () => {
    const next = commitDecimal(text, opts);
    setText(displayDecimal(next, integer));
    if (next !== value) onCommit(next);
  };

  return (
    <input
      ref={inputRef}
      class={cls}
      type="text"
      inputMode={integer ? 'numeric' : 'decimal'}
      aria-label={ariaLabel}
      value={text}
      disabled={disabled}
      onInput={(ev) => setText(sanitizeDecimal((ev.target as HTMLInputElement).value, { integer, fraction: 2 }))}
      onBlur={commit}
      onKeyDown={(ev) => {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          commit();
          (ev.target as HTMLInputElement).blur();
        }
      }}
    />
  );
}

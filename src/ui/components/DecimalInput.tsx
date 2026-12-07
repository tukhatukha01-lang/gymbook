import { useEffect, useState } from 'preact/hooks';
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
  const [text, setText] = useState(() => displayDecimal(value, integer));

  useEffect(() => {
    setText(displayDecimal(value, integer));
  }, [value, integer, lang]);

  const commit = () => {
    const next = commitDecimal(text, opts);
    setText(displayDecimal(next, integer));
    if (next !== value) onCommit(next);
  };

  return (
    <input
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

import { fmt } from '../../format';
import { t } from '../../i18n';

interface RingProps {
  value: number;
  max: number;
  color: string;
  label: string;
  goal: number;
}

export function Ring({ value, max, color, label, goal }: RingProps) {
  const size = 76;
  const stroke = 8;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(1, value / max) : 0;
  const dash = c * pct;

  return (
    <div class="ring">
      <div class="ring-svg">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--section)" strokeWidth={stroke} />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${dash} ${c}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </svg>
        <span class="ring-val">{fmt(value)}</span>
      </div>
      <span class="lbl">{label}</span>
      <span class="sub">{t('ring.goal', { goal: fmt(goal) })}</span>
    </div>
  );
}

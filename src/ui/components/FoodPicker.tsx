import { useState } from 'preact/hooks';
import type { Food } from '../../types';
import { searchFoods } from '../../data/foods';
import { fmt, parseNum } from '../../format';
import { sanitizeDecimal } from '../decimal';
import { t } from '../../i18n';
import { SheetHandle } from './SheetHandle';

interface FoodPickerProps {
  foods: Food[];
  mealLabel: string;
  onAdd: (food: Food, grams: number) => void;
  onClose: () => void;
}

export function FoodPicker({ foods, mealLabel, onAdd, onClose }: FoodPickerProps) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Food | null>(null);
  const [grams, setGrams] = useState('100');

  const results = searchFoods(query, foods, 30);

  const commit = () => {
    if (!selected) return;
    const g = Math.max(1, Math.min(5000, parseNum(grams) || 100));
    onAdd(selected, g);
  };

  return (
    <div>
      <SheetHandle onClose={onClose} />
      <div class="headline" style="margin-bottom:12px">
        {mealLabel}
      </div>

      {!selected ? (
        <div>
          <input
            class="search"
            type="search"
            placeholder={t('picker.searchPlaceholder')}
            value={query}
            autoFocus
            onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
          />
          <div class="flist">
            {results.map((f) => {
              const pick = () => {
                setSelected(f);
                setGrams('100');
              };
              return (
                <div
                  class="pick"
                  key={f.n}
                  role="button"
                  tabIndex={0}
                  onClick={pick}
                  onKeyDown={(ev) => {
                    if (ev.key === 'Enter' || ev.key === ' ') {
                      ev.preventDefault();
                      pick();
                    }
                  }}
                >
                  <span class="pn">
                    {f.n}
                    {f.verified ? ' ✓' : ''}
                  </span>
                  <span class="pv">
                    {t('picker.kcal', { kcal: fmt(f.k) }) + (f.cat ? ' · ' + f.cat : '')}
                  </span>
                </div>
              );
            })}
            {results.length === 0 && <div class="empty">{t('picker.empty')}</div>}
          </div>
        </div>
      ) : (
        <div>
          <div class="headline" style="margin-bottom:4px">
            {selected.n}
          </div>
          <div class="caption" style="margin-bottom:16px">
            {t('picker.per100', { kcal: fmt(selected.k) }) + ' · ' + (selected.cat || '')}
          </div>
          <div style="display:flex;align-items:center;gap:10px">
            <input
              class="ginput"
              type="text"
              inputMode="decimal"
              aria-label={t('picker.grams')}
              value={grams}
              autoFocus
              onInput={(e) => setGrams(sanitizeDecimal((e.target as HTMLInputElement).value))}
            />
            <span class="caption">{t('picker.grams')}</span>
          </div>
          <button class="btn block" style="margin-top:16px" onClick={commit}>
            {t('picker.add')}
          </button>
          <button class="btn ghost block" style="margin-top:8px" onClick={() => setSelected(null)}>
            {t('picker.other')}
          </button>
        </div>
      )}
    </div>
  );
}

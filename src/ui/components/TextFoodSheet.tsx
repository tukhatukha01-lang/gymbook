import { useState } from 'preact/hooks';
import { useApp } from '../store';
import { BottomSheet } from './BottomSheet';
import { SheetHandle } from './SheetHandle';
import { parseFoodText, type ParsedItem } from '../../domain/foodText';
import { CURATED_FOODS } from '../../data/foods';
import { addDiaryItem, fromFood } from '../../data/mutations';
import { todayKey } from '../../domain/dates';
import { fmt } from '../../format';
import { t, type TKey } from '../../i18n';
import type { Meal } from '../../types';

const MEAL_KEYS: Record<Meal, TKey> = { b: 'textfood.breakfast', l: 'textfood.lunch', d: 'textfood.dinner', s: 'textfood.snack' };
const MEALS: Meal[] = ['b', 'l', 'd', 's'];

export function TextFoodSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { db, update } = useApp();
  const [meal, setMeal] = useState<Meal>('b');
  const [text, setText] = useState('');
  const [items, setItems] = useState<ParsedItem[] | null>(null);

  const foods = [...CURATED_FOODS, ...db.foods];

  const parse = () => setItems(parseFoodText(text, foods));

  const addAll = () => {
    if (!items) return;
    const today = todayKey();
    update((d) => {
      let next = d;
      for (const it of items) {
        if (it.food) next = addDiaryItem(next, today, meal, fromFood(it.food.n, it.grams, it.food));
      }
      return next;
    });
    setText('');
    setItems(null);
    onClose();
  };

  const matched = items ? items.filter((i) => i.food).length : 0;

  return (
    <BottomSheet open={open} onClose={onClose} label={t('textfood.title')}>
      <SheetHandle onClose={onClose} />
      <div class="headline" style="margin-bottom:12px">
        {t('textfood.title')}
      </div>

      <div class="segmented" style="margin-bottom:12px">
        {MEALS.map((m) => (
          <button key={m} class={m === meal ? 'on' : ''} onClick={() => setMeal(m)}>
            {t(MEAL_KEYS[m])}
          </button>
        ))}
      </div>

      <input
        class="search"
        type="text"
        placeholder={t('textfood.placeholder')}
        value={text}
        onInput={(e) => setText((e.target as HTMLInputElement).value)}
      />
      <button class="btn block" onClick={parse}>
        {t('textfood.parse')}
      </button>

      {items && (
        <div class="flist" style="margin-top:12px">
          {items.map((it, i) => (
            <div class="pick" key={i}>
              <span class="pn">{it.food ? it.food.n : it.raw}</span>
              <span class="pv">
                {it.food ? t('textfood.gramsKcal', { g: fmt(it.grams), kcal: fmt((it.food.k * it.grams) / 100) }) : t('textfood.notFound')}
              </span>
            </div>
          ))}
          <div class="caption" style="margin:10px 0">
            {t('textfood.found', { matched, total: items.length })}
          </div>
          <button class="btn block" onClick={addAll} disabled={matched === 0}>
            {t('textfood.addMatched', { matched })}
          </button>
        </div>
      )}
    </BottomSheet>
  );
}

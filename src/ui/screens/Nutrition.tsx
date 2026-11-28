import { useState } from 'preact/hooks';
import { useApp } from '../store';
import { Ring } from '../components/Ring';
import { BottomSheet } from '../components/BottomSheet';
import { FoodPicker } from '../components/FoodPicker';
import { TextFoodSheet } from '../components/TextFoodSheet';
import { ProductCatalog } from './ProductCatalog';
import { fmt } from '../../format';
import { todayKey } from '../../domain/dates';
import { dayTotal, mealTotal } from '../../domain/diary';
import { dailyPlan, defaultPace, PRESET_LABELS } from '../../domain/calories';
import { CURATED_FOODS } from '../../data/foods';
import { addDiaryItem, removeDiaryItem, fromFood } from '../../data/mutations';
import type { DiaryItem, Food, Meal } from '../../types';

const MEAL_NAMES: Record<Meal, string> = { b: 'Завтрак', l: 'Обед', d: 'Ужин', s: 'Перекус' };
const MEALS: Meal[] = ['b', 'l', 'd', 's'];
type NutritionMode = 'diary' | 'products';

export function Nutrition() {
  const { db, update } = useApp();
  const [addMeal, setAddMeal] = useState<Meal | null>(null);
  const [textOpen, setTextOpen] = useState(false);
  const [mode, setMode] = useState<NutritionMode>('diary');
  const today = todayKey();

  const pace = defaultPace(db.profile.goal);
  const plan = dailyPlan(db.profile, db.kcalGoal);
  const eaten = dayTotal(db.diary, today);

  const entry = db.diary[today] || { b: [], l: [], d: [], s: [] };
  const foods: Food[] = [...CURATED_FOODS, ...db.foods];

  const onAdd = (food: Food, grams: number) => {
    if (addMeal == null) return;
    const item = fromFood(food.n, grams, food);
    update((d) => addDiaryItem(d, today, addMeal, item));
    setAddMeal(null);
  };

  const onRemove = (meal: Meal, index: number) => {
    update((d) => removeDiaryItem(d, today, meal, index));
  };

  const paceLabel = pace === 0 ? 'поддержание' : (pace > 0 ? '+' : '') + pace.toFixed(2) + ' кг/нед';

  const nav = (
    <div class="segmented" style="margin-bottom:16px">
      <button class={mode === 'diary' ? 'on' : ''} onClick={() => setMode('diary')}>
        Дневник
      </button>
      <button class={mode === 'products' ? 'on' : ''} onClick={() => setMode('products')}>
        База продуктов
      </button>
    </div>
  );

  if (mode === 'products') {
    return (
      <section class="screen">
        <div class="section-title">Питание</div>
        {nav}
        <ProductCatalog />
      </section>
    );
  }

  return (
    <section class="screen">
      <div class="section-title">Питание</div>
      <div class="section-sub">норма и дневник еды</div>
      {nav}

      <div class="card">
        <div class="headline" style="margin-bottom:10px">
          Моя норма
        </div>
        <div class="norm">
          <div class="norm-kcal">{fmt(plan.k)} <span class="hero-unit" style="font-size:15px">ккал</span></div>
          <div class="norm-macros">
            <span>Белки <b>{fmt(plan.p)} г</b></span>
            <span>Жиры <b>{fmt(plan.f)} г</b></span>
            <span>Углеводы <b>{fmt(plan.c)} г</b></span>
          </div>
        </div>
        <div class="caption" style="margin-top:10px">
          {PRESET_LABELS.balanced} · темп {paceLabel}
        </div>
      </div>

      <div class="card">
        <div class="rings">
          <Ring value={eaten.k} max={plan.k} color="#0071e3" label="ккал" goal={plan.k} />
          <Ring value={eaten.p} max={plan.p} color="#34c759" label="белки" goal={plan.p} />
          <Ring value={eaten.f} max={plan.f} color="#ff9f0a" label="жиры" goal={plan.f} />
          <Ring value={eaten.c} max={plan.c} color="#bf5af2" label="углеводы" goal={plan.c} />
        </div>
      </div>

      <div class="card">
        <div class="headline" style="margin-bottom:4px;display:flex;align-items:center;gap:8px">
          Дневник
          <button class="link" style="margin-left:auto" onClick={() => setTextOpen(true)}>
            ✍️ Текст
          </button>
        </div>
        {MEALS.map((meal) => {
          const items: DiaryItem[] = entry[meal] || [];
          return (
            <div class="meal" key={meal}>
              <div class="meal-head">
                <span class="meal-name">{MEAL_NAMES[meal]}</span>
                <span class="meal-kcal">{fmt(mealTotal(items).k)} ккал</span>
                <button class="link" onClick={() => setAddMeal(meal)}>
                  + Добавить
                </button>
              </div>
              {items.length === 0 ? (
                <div class="caption" style="padding:4px 0 8px">
                  Пока пусто
                </div>
              ) : (
                items.map((it, i) => (
                  <div class="row" key={i}>
                    <span class="rn">{it.n}</span>
                    <span class="rv">{it.g} г · {fmt(it.k)} ккал</span>
                    <button class="x" aria-label="Удалить" onClick={() => onRemove(meal, i)}>
                      ✕
                    </button>
                  </div>
                ))
              )}
            </div>
          );
        })}
      </div>

      <BottomSheet open={addMeal != null} onClose={() => setAddMeal(null)}>
        {addMeal != null && (
          <FoodPicker
            foods={foods}
            mealLabel={'Добавить · ' + MEAL_NAMES[addMeal]}
            onAdd={onAdd}
            onClose={() => setAddMeal(null)}
          />
        )}
      </BottomSheet>

      <TextFoodSheet open={textOpen} onClose={() => setTextOpen(false)} />
    </section>
  );
}

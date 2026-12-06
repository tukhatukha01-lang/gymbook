import { useState } from 'preact/hooks';
import { useApp } from '../store';
import { Ring } from '../components/Ring';
import { BottomSheet } from '../components/BottomSheet';
import { FoodPicker } from '../components/FoodPicker';
import { TextFoodSheet } from '../components/TextFoodSheet';
import { fmt } from '../../format';
import { todayKey } from '../../domain/dates';
import { dayTotal, mealTotal } from '../../domain/diary';
import { dailyPlan, defaultPace } from '../../domain/calories';
import { CURATED_FOODS } from '../../data/foods';
import { addDiaryItem, removeDiaryItem, fromFood } from '../../data/mutations';
import { t } from '../../i18n';
import type { DiaryItem, Food, Meal } from '../../types';

const MEALS: Meal[] = ['b', 'l', 'd', 's'];

export function Nutrition() {
  const { db, update } = useApp();
  const [addMeal, setAddMeal] = useState<Meal | null>(null);
  const [textOpen, setTextOpen] = useState(false);
  const today = todayKey();

  const MEAL_NAMES: Record<Meal, string> = {
    b: t('nutrition.mealBreakfast'),
    l: t('nutrition.mealLunch'),
    d: t('nutrition.mealDinner'),
    s: t('nutrition.mealSnack'),
  };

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

  const paceLabel =
    pace === 0
      ? t('nutrition.maintenance')
      : t('nutrition.pacePerWeek', { pace: (pace > 0 ? '+' : '') + pace.toFixed(2) });

  return (
    <section class="screen">
      <div class="section-title">{t('nutrition.title')}</div>
      <div class="section-sub">{t('nutrition.subtitle')}</div>

      <div class="card">
        <div class="headline" style="margin-bottom:10px">
          {t('nutrition.myNorm')}
        </div>
        <div class="norm">
          <div class="norm-kcal">{fmt(plan.k)} <span class="hero-unit" style="font-size:15px">{t('stat.kcal')}</span></div>
          <div class="norm-macros">
            <span>{t('nutrition.protein')} <b>{fmt(plan.p)} {t('stat.gram')}</b></span>
            <span>{t('nutrition.fat')} <b>{fmt(plan.f)} {t('stat.gram')}</b></span>
            <span>{t('nutrition.carbs')} <b>{fmt(plan.c)} {t('stat.gram')}</b></span>
          </div>
        </div>
        <div class="caption" style="margin-top:10px">
          {t('nutrition.presetBalanced')} · {t('nutrition.tempo', { pace: paceLabel })}
        </div>
      </div>

      <div class="card">
        <div class="rings">
          <Ring value={eaten.k} max={plan.k} color="#0071e3" label={t('stat.kcal')} goal={plan.k} />
          <Ring value={eaten.p} max={plan.p} color="#34c759" label={t('stat.protein')} goal={plan.p} />
          <Ring value={eaten.f} max={plan.f} color="#ff9f0a" label={t('stat.fat')} goal={plan.f} />
          <Ring value={eaten.c} max={plan.c} color="#bf5af2" label={t('stat.carbs')} goal={plan.c} />
        </div>
      </div>

      <div class="card">
        <div class="headline" style="margin-bottom:4px;display:flex;align-items:center;gap:8px">
          {t('nutrition.diary')}
          <button class="link" style="margin-left:auto" onClick={() => setTextOpen(true)}>
            {t('nutrition.text')}
          </button>
        </div>
        {MEALS.map((meal) => {
          const items: DiaryItem[] = entry[meal] || [];
          return (
            <div class="meal" key={meal}>
              <div class="meal-head">
                <span class="meal-name">{MEAL_NAMES[meal]}</span>
                <span class="meal-kcal">{fmt(mealTotal(items).k)} {t('stat.kcal')}</span>
                <button class="link" onClick={() => setAddMeal(meal)}>
                  {t('nutrition.add')}
                </button>
              </div>
              {items.length === 0 ? (
                <div class="caption" style="padding:4px 0 8px">
                  {t('nutrition.emptyMeal')}
                </div>
              ) : (
                items.map((it, i) => (
                  <div class="row" key={i}>
                    <span class="rn">{it.n}</span>
                    <span class="rv">{it.g} {t('stat.gram')} · {fmt(it.k)} {t('stat.kcal')}</span>
                    <button class="x" aria-label={t('nutrition.deleteItem')} onClick={() => onRemove(meal, i)}>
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
            mealLabel={t('nutrition.addMeal', { meal: MEAL_NAMES[addMeal] })}
            onAdd={onAdd}
            onClose={() => setAddMeal(null)}
          />
        )}
      </BottomSheet>

      <TextFoodSheet open={textOpen} onClose={() => setTextOpen(false)} />
    </section>
  );
}

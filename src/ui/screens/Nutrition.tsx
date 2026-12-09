import { useState } from 'preact/hooks';
import { useApp } from '../store';
import { Ring } from '../components/Ring';
import { BottomSheet } from '../components/BottomSheet';
import { Icon } from '../components/Icon';
import { FoodPicker } from '../components/FoodPicker';
import { TextFoodSheet } from '../components/TextFoodSheet';
import { fmt } from '../../format';
import { todayKey } from '../../domain/dates';
import { dayTotal, mealTotal } from '../../domain/diary';
import { dailyPlan, defaultPace } from '../../domain/calories';
import { CURATED_FOODS } from '../../data/foods';
import { MEAL_PLANS } from '../../data/mealPlans';
import { planFitScore, planToDiary } from '../../domain/mealPlans';
import { addDiaryItem, removeDiaryItem, fromFood } from '../../data/mutations';
import { t } from '../../i18n';
import type { DiaryItem, Food, Meal } from '../../types';

const MEALS: Meal[] = ['b', 'l', 'd', 's'];

export function Nutrition() {
  const { db, update } = useApp();
  const [addMeal, setAddMeal] = useState<Meal | null>(null);
  const [textOpen, setTextOpen] = useState(false);
  const [showPlans, setShowPlans] = useState(false);
  const [planMsg, setPlanMsg] = useState('');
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
  // Дизайн: пустой день — одна карточка с CTA вместо четырёх строк «Пока пусто».
  const dayEmpty = MEALS.every((m) => (entry[m] || []).length === 0);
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

  // Собрать готовый рацион в дневник: все позиции добавляются одним обновлением базы.
  const addPlan = (planId: string) => {
    const plan = MEAL_PLANS.find((p) => p.id === planId);
    if (!plan) return;
    const items = planToDiary(plan, foods);
    if (!items.length) return;
    update((d) => items.reduce((acc, { meal, item }) => addDiaryItem(acc, today, meal, item), d));
    setPlanMsg(t('nutrition.planAdded', { name: plan.name }));
  };
  const sortedPlans = [...MEAL_PLANS].sort((a, b) => planFitScore(a, plan.k) - planFitScore(b, plan.k));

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

      {/* Готовые рационы: локальные шаблоны, свёрнуты по умолчанию (guardrail: без перегрузки). */}
      <div class="card">
        <div class="headline" style="display:flex;align-items:center;gap:8px">
          <span>{t('nutrition.plansTitle')}</span>
          <button class="link" style="margin-left:auto" onClick={() => setShowPlans((v) => !v)}>
            {showPlans ? t('nutrition.planHide') : t('nutrition.planShow')}
          </button>
        </div>
        {showPlans &&
          (sortedPlans.length ? (
            sortedPlans.map((p) => (
              <div class="row plan-row" key={p.id}>
                <div>
                  <b>{p.name}</b>
                  <div class="caption">
                    {fmt(p.kcal)} {t('stat.kcal')} · {t('nutrition.protein')} {fmt(p.p)} · {t('nutrition.fat')} {fmt(p.f)} ·{' '}
                    {t('nutrition.carbs')} {fmt(p.c)}
                  </div>
                </div>
                <button class="btn sm" onClick={() => addPlan(p.id)}>
                  {t('nutrition.planAdd')}
                </button>
              </div>
            ))
          ) : (
            <div class="caption">{t('nutrition.plansEmpty')}</div>
          ))}
        {planMsg && (
          <div class="caption" style="margin-top:8px">
            {planMsg}
          </div>
        )}
      </div>

      <div class="card">
        <div class="headline" style="margin-bottom:4px;display:flex;align-items:center;gap:8px">
          {t('nutrition.diary')}
          <button class="link" style="margin-left:auto" onClick={() => setTextOpen(true)}>
            {t('nutrition.text')}
          </button>
        </div>
        {dayEmpty ? (
          <div class="empty-day">
            <Icon name="food" size={36} />
            <p class="caption">{t('nutrition.emptyDay')}</p>
            <button class="btn sm" onClick={() => setAddMeal('b')}>
              {t('nutrition.addFirst')}
            </button>
          </div>
        ) : (
          MEALS.map((meal) => {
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
        })
        )}
      </div>

      <BottomSheet open={addMeal != null} onClose={() => setAddMeal(null)} label={t('nutrition.diary')}>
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

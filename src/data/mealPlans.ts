// Готовые шаблоны рационов: данные из docs/research/nutrition-plans.md (открытые схемы).
import RAW from './mealPlans.json';
import type { MealPlanJson } from '../domain/mealPlans';

export const MEAL_PLANS: MealPlanJson[] = RAW as unknown as MealPlanJson[];

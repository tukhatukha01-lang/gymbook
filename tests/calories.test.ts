import { describe, it, expect } from 'vitest';
import {
  bmrMifflin,
  bmrKatch,
  bmr,
  tdee,
  kcalTarget,
  macros,
  paceToKcalDelta,
  kcalTargetByPace,
  defaultPace,
  clampPace,
  macrosByPreset,
  trainingDayKcal,
  PACE_MIN,
  PACE_MAX,
} from '../src/domain/calories';
import type { Profile } from '../src/types';

const male: Profile = { sex: 'm', age: 25, w: 75, h: 175, goal: 'gain', act: 1.375 };
const female: Profile = { sex: 'f', age: 30, w: 60, h: 165, goal: 'loss', act: 1.2 };

describe('Миффлин-Сан Жеор', () => {
  it('мужчина', () => {
    // 10*75 + 6.25*175 - 5*25 + 5
    expect(bmrMifflin(male)).toBeCloseTo(1723.75);
  });

  it('женщина', () => {
    // 10*60 + 6.25*165 - 5*30 - 161
    expect(bmrMifflin(female)).toBeCloseTo(1320.25);
  });
});

describe('Кетч-Макардл', () => {
  it('считает по безжировой массе', () => {
    // LBM = 75 * 0.85 = 63.75; 370 + 21.6 * 63.75
    expect(bmrKatch({ w: 75, bodyFat: 15 })).toBeCloseTo(1747);
  });

  it('bmr выбирает Кетч-Макардл при заданном проценте жира', () => {
    expect(bmr({ ...male, bodyFat: 15 })).toBeCloseTo(1747);
    expect(bmr(male)).toBeCloseTo(1723.75);
  });
});

describe('TDEE и цель', () => {
  it('tdee учитывает активность', () => {
    expect(tdee(male)).toBeCloseTo(1723.75 * 1.375);
  });

  it('похудение = −20% от TDEE (мужчины)', () => {
    const loss: Profile = { ...male, goal: 'loss' };
    expect(kcalTarget(loss)).toBeCloseTo(1723.75 * 1.375 * 0.8);
  });

  it('набор = +12% от TDEE', () => {
    expect(kcalTarget(male)).toBeCloseTo(1723.75 * 1.375 * 1.12);
  });

  it('нижний ограничитель 1200/1500 ккал', () => {
    // Очень низкий TDEE: женщина 45 кг / 150 см / 60 лет / сидячая
    const tiny: Profile = { sex: 'f', age: 60, w: 45, h: 150, goal: 'loss', act: 1.2 };
    expect(kcalTarget(tiny)).toBe(1200);
    const tinyM: Profile = { sex: 'm', age: 60, w: 45, h: 150, goal: 'loss', act: 1.2 };
    expect(kcalTarget(tinyM)).toBe(1500);
  });
});

describe('макросы', () => {
  it('белок 1.8 г/кг, жиры 0.9 г/кг на наборе', () => {
    const m = macros(male);
    expect(m.p).toBeCloseTo(135);
    expect(m.f).toBeCloseTo(67.5);
    expect(m.k).toBeCloseTo(1723.75 * 1.375 * 1.12);
    const carb = (m.k - m.p * 4 - m.f * 9) / 4;
    expect(m.c).toBeCloseTo(carb);
  });
});

describe('ТЗ 3.1: темп изменения веса', () => {
  it('темп −0.5 кг/нед = −550 ккал/день', () => {
    expect(paceToKcalDelta(-0.5)).toBeCloseTo(-550);
  });

  it('цель по темпу не опускается ниже ограничителя', () => {
    const target = kcalTargetByPace(male, -0.5);
    expect(target).toBeCloseTo(1723.75 * 1.375 - 550);
    const tiny: Profile = { sex: 'f', age: 60, w: 45, h: 150, goal: 'loss', act: 1.2 };
    expect(kcalTargetByPace(tiny, -1)).toBe(1200);
  });
});

describe('ТЗ 3.1: темп и ограничители', () => {
  it('рекомендованный темп по цели', () => {
    expect(defaultPace('loss')).toBe(-0.5);
    expect(defaultPace('gain')).toBe(0.25);
    expect(defaultPace('maintain')).toBe(0);
  });

  it('clampPace ограничивает диапазон и шаг 0.25', () => {
    expect(clampPace(0.3, 75)).toBe(0.25); // округление к шагу
    expect(clampPace(2, 75)).toBe(PACE_MAX); // не быстрее +0.5
    expect(clampPace(-2, 75)).toBe(-0.75); // не быстрее 1% массы (75 кг → 0.75)
    expect(clampPace(-0.5, 75)).toBe(-0.5);
  });

  it('для лёгкого веса 1%-ограничитель жёстче', () => {
    // 40 кг → 1% = 0.4 кг/нед → ближайший шаг в пределах лимита = 0.25
    expect(clampPace(-2, 40)).toBe(-0.25);
  });

  it('константы диапазона', () => {
    expect(PACE_MIN).toBe(-1);
    expect(PACE_MAX).toBe(0.5);
  });
});

describe('пресеты макросов', () => {
  it('сбалансированно: белок 1.8 г/кг, жиры 0.9 г/кг', () => {
    const m = macrosByPreset(2500, 75, 'balanced');
    expect(m.p).toBeCloseTo(135);
    expect(m.f).toBeCloseTo(67.5);
    expect(m.c).toBeCloseTo((2500 - 135 * 4 - 67.5 * 9) / 4);
  });

  it('высокобелково: белок 2.2 г/кг', () => {
    expect(macrosByPreset(2500, 75, 'highProtein').p).toBeCloseTo(165);
  });

  it('углеводы не уходят в минус', () => {
    const m = macrosByPreset(1000, 120, 'balanced');
    expect(m.c).toBeGreaterThanOrEqual(0);
  });
});

describe('дни тренировок/отдыха', () => {
  it('в день тренировки норма выше', () => {
    expect(trainingDayKcal(2400, true)).toBe(2600);
    expect(trainingDayKcal(2400, false)).toBe(2400);
  });
});

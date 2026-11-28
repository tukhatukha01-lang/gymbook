// Внешние программы (liftosaur → GymBook). Конвертация в модель приложения.

import type { Program } from '../types';

export interface ExternalExercise {
  n: string;
  en: string;
  eq: string;
  sets: number;
  minR: number;
  maxR: number;
  w: number;
}

export interface ExternalProgram {
  id: string;
  name: string;
  desc: string;
  url: string | null;
  freq: number | null;
  goal: string | null;
  days: { n: string; ex: ExternalExercise[] }[];
}

export function externalToProgram(p: ExternalProgram): Program {
  return {
    name: p.name,
    id: 'ext:' + p.id,
    days: p.days.map((d) => ({
      n: d.n,
      ex: d.ex.map((e) => ({ n: e.n, eq: e.eq, sets: e.sets, minR: e.minR, maxR: e.maxR, w: e.w })),
    })),
  };
}
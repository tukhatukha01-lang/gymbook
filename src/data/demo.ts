import type { DB } from '../types';
import { rnd05, STARTW } from '../domain/progression';
import { dkey } from '../domain/dates';
import { defaultDB } from './db';

// Продукты для демо-дневника: [название, ккал/100г, белки, жиры, углеводы]
const F: [string, number, number, number, number][] = [
  ['Овсянка', 88, 3, 1.7, 15],
  ['Яйцо куриное', 157, 12.7, 11.5, 0.7],
  ['Куриная грудка', 165, 31, 3.6, 0],
  ['Гречка', 100, 4, 1, 20],
  ['Творог 5%', 121, 17, 5, 1.8],
  ['Банан', 96, 1.5, 0.2, 21],
  ['Лосось', 208, 20, 13, 0],
  ['Рис', 116, 2.4, 0.4, 25],
];

const DEMO_EX: [string, string][] = [
  ['Приседания со штангой', 'bar'],
  ['Жим штанги лёжа', 'bar'],
  ['Тяга штанги в наклоне', 'bar'],
  ['Жим штанги стоя', 'bar'],
];

function food(name: string, g: number) {
  const f = F.find((x) => x[0] === name)!;
  const [n, k, p, ff, c] = f;
  return { n, g, k: (k * g) / 100, p: (p * g) / 100, f: (ff * g) / 100, c: (c * g) / 100 };
}

/** Демо-данные для показа дизайна: 8 недель тренировок + 7 дней питания. */
export function makeDemoDB(): DB {
  const db = defaultDB();
  db.program = {
    name: 'Полный корпус · База',
    id: 'fb3',
    days: [
      { n: 'День A', ex: DEMO_EX.slice(0, 3).map(([n, eq]) => ({ n, eq, sets: 3, minR: 6, maxR: 10, w: STARTW[eq] })) },
      { n: 'День B', ex: DEMO_EX.map(([n, eq]) => ({ n, eq, sets: 3, minR: 6, maxR: 10, w: STARTW[eq] })) },
    ],
  };

  const now = new Date();
  const dow = (now.getDay() + 6) % 7;
  let session = 0;
  for (let wk = 8; wk >= 1; wk--) {
    const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow - 7 * (wk - 1));
    for (const dd of [0, 2, 4]) {
      const d = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + dd);
      if (d > now) continue;
      const day = db.program.days[session % db.program.days.length];
      const items = day.ex.map((e) => ({
        n: e.n,
        w: e.eq === 'bw' ? 0 : rnd05(STARTW[e.eq] * (1 + 0.02 * (8 - wk))),
        r: e.minR + (session % 3),
        s: e.sets,
        done: true,
        day: day.n,
      }));
      db.log.push({ d: dkey(d), day: day.n, items, finished: true });
      session++;
    }
  }

  for (let i = 0; i < 7; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const k = dkey(d);
    db.diary[k] = {
      b: [food('Овсянка', 200), food('Яйцо куриное', 110)],
      l: [food('Куриная грудка', 150), food('Гречка', 180)],
      d: [food('Лосось', 130), food('Рис', 150)],
      s: [food('Творог 5%', 150), food('Банан', 100)],
    };
  }

  db.onb = { quiz: 1, prog: 1, food: 1, work: 1 };
  return db;
}

// Разбор текста «2 яйца, 100г гречки и банан» в продукты дневника.
// Локальный rule-based парсер (без LLM/сервера): количество + единица + продукт.

import type { Food } from '../types';

/** Типичная масса одной штуки, г (для «шт»/«ед» и ввода без единицы). */
export const PORTIONS: Record<string, number> = {
  'яйцо куриное': 55,
  'банан': 120,
  'яблоко': 180,
  'апельсин': 150,
  'авокадо': 160,
  'хлеб белый': 25,
  'хлеб чёрный': 25,
  'сыр российский': 20,
  'сыр плавленый': 20,
  'грецкие орехи': 10,
  'миндаль': 5,
};

/** Разговорные формы → каноническое название продукта. */
export const LEMMAS: Record<string, string> = {
  яйцо: 'Яйцо куриное', яйца: 'Яйцо куриное', яиц: 'Яйцо куриное', яичница: 'Яйцо куриное',
  гречка: 'Гречка отварная', гречки: 'Гречка отварная', гречку: 'Гречка отварная',
  рис: 'Рис белый отварной', риса: 'Рис белый отварной',
  молоко: 'Молоко 2,5%', молока: 'Молоко 2,5%',
  творог: 'Творог 5%', творога: 'Творог 5%',
  овсянка: 'Овсянка на воде', овсянки: 'Овсянка на воде', овсянку: 'Овсянка на воде',
  банан: 'Банан', банана: 'Банан',
  яблоко: 'Яблоко', яблока: 'Яблоко',
  апельсин: 'Апельсин', апельсина: 'Апельсин',
  грудка: 'Куриная грудка (готовая)', куриная: 'Куриная грудка (готовая)', курица: 'Куриная грудка (готовая)',
  индейка: 'Индейка, филе',
  говядина: 'Говядина отварная, постная',
  лосось: 'Лосось запечённый', лосося: 'Лосось запечённый',
  хлеб: 'Хлеб белый', тост: 'Хлеб белый',
  масло: 'Сливочное масло', масла: 'Сливочное масло', маслом: 'Сливочное масло',
  сыр: 'Сыр российский', сыра: 'Сыр российский',
  кефир: 'Кефир 1%', кефира: 'Кефир 1%',
  йогурт: 'Греческий йогурт 2%', йогурта: 'Греческий йогурт 2%',
  картофель: 'Картофель отварной', картошка: 'Картофель отварной', картошки: 'Картофель отварной',
  макароны: 'Макароны отварные', макарон: 'Макароны отварные',
  огурец: 'Огурец', огурца: 'Огурец',
  помидор: 'Помидор', помидора: 'Помидор',
  орехи: 'Грецкие орехи', орехов: 'Грецкие орехи',
  миндаль: 'Миндаль', миндаля: 'Миндаль',
  шоколад: 'Шоколад молочный', шоколада: 'Шоколад молочный',
  мед: 'Мёд', мёд: 'Мёд', меда: 'Мёд',
  сахар: 'Сахар', сахара: 'Сахар',
  кофе: 'Чай/кофе без сахара', чай: 'Чай/кофе без сахара',
};

const normalize = (s: string): string => s.toLowerCase().replace(/ё/g, 'е').trim();

/** Лёгкий стемминг русских существительных (убираем частые окончания). */
const STEM_SUFFIXES = ['ями', 'ами', 'ов', 'ев', 'ей', 'ом', 'ем', 'ой', 'ия', 'ая', 'ое', 'ую', 'ю', 'я', 'а', 'у', 'е', 'о', 'ы', 'и'];
function stem(s: string): string {
  let t = normalize(s);
  for (const suf of STEM_SUFFIXES) {
    if (t.length > 4 && t.endsWith(suf)) return t.slice(0, t.length - suf.length);
  }
  return t;
}

function stemMatch(q: string, foodName: string): boolean {
  const qWords = normalize(q).split(/\s+/).filter((w) => w.length > 2).map(stem);
  if (!qWords.length) return false;
  const fWords = normalize(foodName).split(/\s+/).filter((w) => w.length > 2).map(stem);
  return qWords.every((qw) => fWords.includes(qw));
}

export interface ParsedItem {
  raw: string; // исходный фрагмент
  qty: number;
  unit: string;
  food: Food | null;
  grams: number;
}

const UNIT_GRAMS: Record<string, number> = {
  'кг': 1000, 'г': 1, 'л': 1000, 'мл': 1,
  'стакан': 200, 'стакана': 200, 'стаканов': 200,
  'ст.л': 15, 'ст.л.': 15, 'ложка': 15, 'ложки': 15, 'ложек': 15,
  'ч.л': 5, 'ч.л.': 5,
  'зубчик': 3, 'зубчика': 3,
};
const PIECE_UNITS = new Set(['шт', 'штук', 'штуки', 'ед']);

function matchFood(name: string, foods: Food[]): Food | null {
  const q = normalize(name);
  if (!q) return null;
  if (LEMMAS[q]) {
    const target = LEMMAS[q];
    return foods.find((f) => f.n === target) || null;
  }
  let best: Food | null = null;
  let bestScore = -1;
  for (const f of foods) {
    const fn = normalize(f.n);
    let score = -1;
    if (fn === q) score = 100;
    else if (fn.startsWith(q)) score = 60 - fn.length;
    else if (fn.includes(q)) score = 40 - fn.length;
    else if (stemMatch(q, fn)) score = 30 - fn.length;
    if (score > bestScore) {
      bestScore = score;
      best = f;
    }
  }
  return best;
}

/** Разбить фразу на фрагменты: по «и», запятым, «+», и «с» (гарнир/добавка). */
function splitFragments(text: string): string[] {
  return text
    .split(/\s+и\s+|[,;+]|\s+с\s+/i)
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseFragment(frag: string, foods: Food[]): ParsedItem {
  const m = frag.match(/(\d+(?:[.,]\d+)?)/);
  const qty = m ? parseFloat(m[1].replace(',', '.')) : 0;
  let rest = m ? frag.replace(/(\d+(?:[.,]\d+)?)/, '').trim() : frag.trim();

  let unit = '';
  let unitWeight = 0;
  for (const [u, w] of Object.entries(UNIT_GRAMS)) {
    const re = new RegExp('^(?:' + u.replace('.', '\\.') + ')(?=\\s|$)');
    const um = rest.match(re);
    if (um) {
      unit = u;
      unitWeight = w;
      rest = rest.slice(um[0].length).trim();
      break;
    }
  }
  if (!unit) {
    for (const u of PIECE_UNITS) {
      const re = new RegExp('^(?:' + u + ')(?=\\s|$)');
      const um = rest.match(re);
      if (um) {
        unit = u;
        rest = rest.slice(um[0].length).trim();
        break;
      }
    }
  }

  const food = matchFood(rest, foods);
  const portion = food ? PORTIONS[normalize(food.n)] : undefined;

  let grams: number;
  if (unit && unitWeight > 0) {
    grams = qty * unitWeight;
  } else if (PIECE_UNITS.has(unit)) {
    grams = qty * (portion ?? 100);
  } else if (m) {
    // число без единицы: маленькое → штуки, большое → граммы
    grams = qty <= 10 && portion != null ? qty * portion : qty;
  } else {
    // без числа: одна порция, если известна, иначе 100 г
    grams = portion ?? 100;
  }

  return { raw: frag, qty, unit, food, grams: Math.round(grams) };
}

export function parseFoodText(text: string, foods: Food[]): ParsedItem[] {
  return splitFragments(text).map((frag) => parseFragment(frag, foods));
}

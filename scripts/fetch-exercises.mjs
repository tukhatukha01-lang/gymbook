// GDEAR-style exercise enricher: free-exercise-db (GitHub) → компактный каталог GymBook.
// Запуск: node scripts/fetch-exercises.mjs
// Источник: https://github.com/yuhonas/free-exercise-db (Public Domain).
// Скрипт идемпотентен: детерминированная сортировка и стабильные id.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'src', 'data', 'exercises.json');
const CACHE = path.join(process.env.TEMP || process.env.TMP || '.', 'opencode', 'gdear', 'exercises.json');
const SRC = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json';
const IMG_BASE = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/';

const EQUIP = {
  barbell: ['bar', 'штанга'],
  'e-z curl bar': ['bar', 'гриф EZ'],
  dumbbell: ['db', 'гантели'],
  kettlebells: ['db', 'гиря'],
  'medicine ball': ['db', 'медбол'],
  machine: ['mach', 'тренажёр'],
  cable: ['cable', 'блок'],
  bands: ['cable', 'резинки'],
  'body only': ['bw', 'свой вес'],
  'exercise ball': ['bw', 'фитбол'],
  'foam roll': ['bw', 'ролл'],
  other: ['bw', 'другое'],
};

const MUSCLE = {
  abdominals: 'Пресс',
  hamstrings: 'Бицепс бедра',
  quads: 'Квадрицепс',
  quadriceps: 'Квадрицепс',
  glutes: 'Ягодицы',
  calves: 'Икры',
  chest: 'Грудь',
  lats: 'Широчайшие',
  'middle back': 'Середина спины',
  'lower back': 'Поясница',
  traps: 'Трапеции',
  shoulders: 'Плечи',
  biceps: 'Бицепс',
  triceps: 'Трицепс',
  forearms: 'Предплечья',
  neck: 'Шея',
  adductors: 'Приводящие',
  abductors: 'Отводящие',
};

const LEVEL = { beginner: 'Новичок', intermediate: 'Средний', expert: 'Опытный' };
const CATEGORY = {
  strength: 'Сила',
  stretching: 'Растяжка',
  plyometrics: 'Плиометрика',
  powerlifting: 'Пауэрлифтинг',
  'olympic weightlifting': 'Тяжёлая атлетика',
  strongman: 'Стронгмен',
  cardio: 'Кардио',
};

const muscles = (arr) => (Array.isArray(arr) ? arr.map((m) => MUSCLE[m] || m) : []);

function transform(ex) {
  const eq = EQUIP[ex.equipment] || EQUIP.other;
  const img = Array.isArray(ex.images) && ex.images[0] ? IMG_BASE + ex.images[0] : null;
  return {
    id: ex.id,
    name: ex.name,
    eq: eq[0],
    eqRu: eq[1],
    prim: muscles(ex.primaryMuscles),
    sec: muscles(ex.secondaryMuscles),
    level: LEVEL[ex.level] || 'Любой',
    cat: CATEGORY[ex.category] || ex.category,
    steps: (Array.isArray(ex.instructions) ? ex.instructions : []).slice(0, 6).map((s) => String(s).slice(0, 240)),
    img,
  };
}

async function load() {
  if (fs.existsSync(CACHE)) {
    console.log('  источник: локальный кэш ' + CACHE);
    return JSON.parse(fs.readFileSync(CACHE, 'utf8'));
  }
  console.log('  источник: сеть ' + SRC);
  const res = await fetch(SRC);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const data = await res.json();
  fs.mkdirSync(path.dirname(CACHE), { recursive: true });
  fs.writeFileSync(CACHE, JSON.stringify(data));
  return data;
}

const raw = await load();
console.log('  получено упражнений: ' + raw.length);

const catalog = raw
  .filter((x) => x && typeof x.name === 'string' && x.id)
  .map(transform)
  .sort((a, b) => a.name.localeCompare(b.name));

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(catalog));

const kb = (fs.statSync(OUT).size / 1024).toFixed(1);
console.log(`  записано: ${catalog.length} упражнений → ${path.relative(ROOT, OUT)} (${kb} KB)`);
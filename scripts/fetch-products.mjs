// GDEAR-style product enricher: Open Food Facts (v2 API) → каталог продуктов GymBook.
// Запуск: node scripts/fetch-products.mjs
// Публичный API без ключа; данные краудсорсинговые, поэтому валидируем макросы.
// Дополнительно тянем продукты, размеченные как российские (countries_tags_en=russia).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'src', 'data', 'products.json');
const CACHE_DIR = path.join(process.env.TEMP || process.env.TMP || '.', 'opencode', 'gdear');

const UA = 'GymBook/2.0 (data enrichment; https://github.com/tukhatukha01-lang/gymbook)';
const FIELDS = 'code,product_name,product_name_ru,product_name_en,brands,nutriments,image_front_small_url,categories_tags';
const API = 'https://world.openfoodfacts.org/api/v2/search';

// Категории для широкого покрытия.
const CATEGORIES = ['snacks', 'beverages', 'dairies', 'breakfast-cereals', 'chocolates', 'sodas', 'waters', 'breads', 'cheeses', 'yogurts', 'ice-creams', 'crisps'];
const PER_CAT = 80;
// Российские продукты (страница OFF, до 100 на страницу).
const RU_PAGES = 10;
const PER_PAGE = 100;

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function toProduct(p) {
  const n = p.nutriments || {};
  const kcal = num(n['energy-kcal_100g']);
  const protein = num(n.proteins_100g);
  const fat = num(n.fat_100g);
  const carbs = num(n.carbohydrates_100g);
  const fiber = num(n.fiber_100g);
  const name = (p.product_name_ru || p.product_name || p.product_name_en || '').trim();
  if (!p.code || !name || kcal == null || protein == null || fat == null || carbs == null) return null;
  if (kcal <= 0 || kcal > 900 || protein < 0 || fat < 0 || carbs < 0) return null;
  // Проверка «калории ≈ 4Б + 9Ж + 4У» с допуском 25% (метки бывают неточными).
  const calc = 4 * protein + 9 * fat + 4 * carbs;
  if (calc > 0 && Math.abs(calc - kcal) / kcal > 0.25) return null;
  return {
    id: String(p.code),
    name: name.slice(0, 90),
    brand: (p.brands || '').split(',')[0].trim().slice(0, 40) || null,
    kcal: Math.round(kcal),
    p: Math.round(protein * 10) / 10,
    f: Math.round(fat * 10) / 10,
    c: Math.round(carbs * 10) / 10,
    fiber: fiber == null ? null : Math.round(fiber * 10) / 10,
    img: p.image_front_small_url || null,
    cat: (p.categories_tags || [])[0] || null,
  };
}

async function fetchJson(url, cacheName) {
  const cache = path.join(CACHE_DIR, cacheName);
  if (fs.existsSync(cache)) return JSON.parse(fs.readFileSync(cache, 'utf8'));
  let lastErr;
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA } });
      if (res.ok) {
        const data = await res.json();
        fs.mkdirSync(CACHE_DIR, { recursive: true });
        fs.writeFileSync(cache, JSON.stringify(data));
        return data;
      }
      lastErr = 'HTTP ' + res.status;
    } catch (e) {
      lastErr = e.message;
    }
    if (attempt < 5) await sleep(4000 * attempt); // 503/429 — ждём и пробуем снова
  }
  throw new Error(lastErr);
}

const byId = new Map();
const addProducts = (list) => {
  let added = 0;
  for (const raw of list) {
    const prod = toProduct(raw);
    if (prod && !byId.has(prod.id)) {
      byId.set(prod.id, prod);
      added++;
    }
  }
  return added;
};

let categoriesOk = 0;
for (const cat of CATEGORIES) {
  try {
    const url = `${API}?categories_tags_en=${cat}&fields=${FIELDS}&page_size=${PER_CAT}&page=1`;
    const data = await fetchJson(url, `off-${cat}-1.json`);
    const list = data.products || [];
    const added = addProducts(list);
    categoriesOk++;
    console.log(`  ${cat}: получено ${list.length}, добавлено ${added}`);
  } catch (e) {
    console.warn(`  ${cat}: ошибка — ${e.message}`);
  }
  await sleep(1500);
}

console.log('\n  Российские продукты (countries_tags_en=russia):');
let ruPagesOk = 0;
for (let page = 1; page <= RU_PAGES; page++) {
  try {
    const url = `${API}?countries_tags_en=russia&fields=${FIELDS}&page_size=${PER_PAGE}&page=${page}`;
    const data = await fetchJson(url, `off-ru-${page}.json`);
    const list = data.products || [];
    const added = addProducts(list);
    if (list.length) ruPagesOk++;
    console.log(`  страница ${page}: получено ${list.length}, добавлено ${added}`);
    if (list.length < PER_PAGE) break; // больше нет
  } catch (e) {
    console.warn(`  страница ${page}: ошибка — ${e.message}`);
  }
  await sleep(1500);
}

const products = [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(products));
const kb = (fs.statSync(OUT).size / 1024).toFixed(1);
const cyr = products.filter((p) => /[А-Яа-яЁё]/.test(p.name)).length;
console.log(`\n  итого: ${products.length} продуктов (категории ${categoriesOk}/${CATEGORIES.length}, РФ-страниц ${ruPagesOk}, кириллица ${cyr}) → ${path.relative(ROOT, OUT)} (${kb} KB)`);
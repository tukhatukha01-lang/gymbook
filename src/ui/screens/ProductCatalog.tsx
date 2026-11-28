import { useEffect, useState } from 'preact/hooks';
import { useApp } from '../store';
import { searchProducts, type CatalogProduct } from '../../domain/productCatalog';
import productsUrl from '../../data/products.json?url';
import { BottomSheet } from '../components/BottomSheet';
import { addDiaryItem, fromFood } from '../../data/mutations';
import { todayKey } from '../../domain/dates';
import { fmt } from '../../format';
import type { Meal } from '../../types';

const MEAL_NAMES: Record<Meal, string> = { b: 'Завтрак', l: 'Обед', d: 'Ужин', s: 'Перекус' };
const MEALS: Meal[] = ['b', 'l', 'd', 's'];

export function ProductCatalog() {
  const { update } = useApp();
  const [products, setProducts] = useState<CatalogProduct[] | null>(null);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState('');
  const [sel, setSel] = useState<CatalogProduct | null>(null);
  const [meal, setMeal] = useState<Meal>('b');
  const [grams, setGrams] = useState('100');

  useEffect(() => {
    fetch(productsUrl)
      .then((r) => {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then((data: CatalogProduct[]) => setProducts(data))
      .catch(() => setError(true));
  }, []);

  if (error) return <div class="card empty">Не удалось загрузить каталог продуктов. Проверь сеть.</div>;
  if (!products) return <div class="card empty">Загружаю каталог…</div>;

  const results = searchProducts(query, products, 100);

  const open = (p: CatalogProduct) => {
    setSel(p);
    setGrams('100');
  };

  const add = () => {
    if (!sel) return;
    const g = Math.max(1, Math.min(5000, Number(grams) || 100));
    const item = fromFood(sel.name, g, { k: sel.kcal, p: sel.p, f: sel.f, c: sel.c });
    update((d) => addDiaryItem(d, todayKey(), meal, item));
    setSel(null);
  };

  return (
    <div>
      <input
        class="search"
        type="search"
        placeholder="Поиск: название, бренд или штрихкод…"
        value={query}
        onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
      />
      <div class="caption" style="margin:0 2px 10px">
        {products.length} продуктов · база Open Food Facts (данные краудсорсинговые)
      </div>

      {results.map((p) => (
        <div class="row" key={p.id} style="cursor:pointer" onClick={() => open(p)}>
          <span class="rn">
            {p.name}
            {p.brand ? <span class="caption"> · {p.brand}</span> : null}
          </span>
          <span class="rv">{fmt(p.kcal)} ккал/100 г</span>
        </div>
      ))}
      {results.length === 0 && <div class="empty">Ничего не найдено</div>}
      {results.length >= 100 && <div class="caption" style="margin-top:8px">Показаны первые 100 — уточни запрос.</div>}

      <BottomSheet open={sel != null} onClose={() => setSel(null)}>
        {sel && (
          <div>
            <div class="sheet-handle" onClick={() => setSel(null)} />
            <div class="headline" style="margin-bottom:4px">
              {sel.name}
            </div>
            <div class="caption" style="margin-bottom:10px">
              {sel.brand ? sel.brand + ' · ' : ''}штрихкод {sel.id}
            </div>

            {sel.img && (
              <img
                src={sel.img}
                alt={sel.name}
                style="width:100%;max-width:220px;display:block;margin:4px auto 12px;border-radius:16px;background:var(--section)"
              />
            )}

            <div class="kgrid" style="grid-template-columns:repeat(4,1fr)">
              <div class="kcell hi">
                <b>{fmt(sel.kcal)}</b>
                <span>ккал/100г</span>
              </div>
              <div class="kcell">
                <b>{fmt(sel.p)}</b>
                <span>белки</span>
              </div>
              <div class="kcell">
                <b>{fmt(sel.f)}</b>
                <span>жиры</span>
              </div>
              <div class="kcell">
                <b>{fmt(sel.c)}</b>
                <span>углеводы</span>
              </div>
            </div>

            <div class="segmented" style="margin-top:14px">
              {MEALS.map((m) => (
                <button key={m} class={m === meal ? 'on' : ''} onClick={() => setMeal(m)}>
                  {MEAL_NAMES[m]}
                </button>
              ))}
            </div>

            <div style="display:flex;align-items:center;gap:10px;margin-top:12px">
              <input
                class="ginput"
                type="number"
                inputMode="decimal"
                min="1"
                max="5000"
                value={grams}
                onInput={(e) => setGrams((e.target as HTMLInputElement).value)}
              />
              <span class="caption">грамм</span>
              <span class="caption" style="margin-left:auto">
                ≈ {fmt((sel.kcal * (Number(grams) || 100)) / 100)} ккал
              </span>
            </div>

            <button class="btn block" style="margin-top:14px" onClick={add}>
              Добавить в дневник
            </button>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
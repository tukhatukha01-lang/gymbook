// Каталог продуктов из Open Food Facts (обогащён через pipeline).
// Данные лежат в src/data/products.json и грузятся по требованию (не в бандле).

export interface CatalogProduct {
  id: string; // штрихкод
  name: string;
  brand: string | null;
  kcal: number; // на 100 г
  p: number;
  f: number;
  c: number;
  fiber: number | null;
  img: string | null;
  cat: string | null;
}

/** Поиск по названию/бренду; цифровой запрос — по штрихкоду. */
export function searchProducts(query: string, products: CatalogProduct[], limit = 100): CatalogProduct[] {
  const q = query.trim().toLowerCase();
  if (!q) return products.slice(0, limit);
  const digits = /^\d+$/.test(q);
  const scored = products.map((e, i) => {
    let score = -1;
    if (digits && e.id.includes(q)) score = 3;
    else if (e.name.toLowerCase().startsWith(q)) score = 2;
    else if (e.name.toLowerCase().includes(q)) score = 1;
    else if (e.brand && e.brand.toLowerCase().includes(q)) score = 1;
    return { e, score, i };
  });
  return scored
    .filter((x) => x.score >= 0)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.e);
}
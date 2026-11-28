// Каталог упражнений из внешнего источника (free-exercise-db, обогащён через pipeline).
// Данные лежат в app-public/exercises.json и грузятся по требованию (не в бандле).

export interface CatalogExercise {
  id: string;
  name: string; // английское (внешний каталог)
  eq: string;
  eqRu: string;
  prim: string[]; // основные мышцы (RU)
  sec: string[]; // вспомогательные (RU)
  level: string;
  cat: string;
  steps: string[]; // инструкция (EN)
  img: string | null;
}

export const CATALOG_URL = 'exercises.json';

/** Поиск: начало названия > вхождение > мышца/категория. */
export function searchCatalog(query: string, catalog: CatalogExercise[], limit = 100): CatalogExercise[] {
  const q = query.trim().toLowerCase();
  if (!q) return catalog.slice(0, limit);
  const scored = catalog.map((e, i) => {
    const n = e.name.toLowerCase();
    let score = -1;
    if (n.startsWith(q)) score = 3;
    else if (n.includes(q)) score = 2;
    else if (e.prim.some((m) => m.toLowerCase().includes(q)) || e.cat.toLowerCase().includes(q)) score = 1;
    return { e, score, i };
  });
  return scored
    .filter((x) => x.score >= 0)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.e);
}
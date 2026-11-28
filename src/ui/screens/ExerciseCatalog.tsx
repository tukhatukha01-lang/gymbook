import { useEffect, useState } from 'preact/hooks';
import { searchCatalog, type CatalogExercise } from '../../domain/exerciseCatalog';
import exercisesUrl from '../../data/exercises.json?url';
import { BottomSheet } from '../components/BottomSheet';

export function ExerciseCatalog() {
  const [catalog, setCatalog] = useState<CatalogExercise[] | null>(null);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState('');
  const [sel, setSel] = useState<CatalogExercise | null>(null);

  useEffect(() => {
    fetch(exercisesUrl)
      .then((r) => {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then((data: CatalogExercise[]) => setCatalog(data))
      .catch(() => setError(true));
  }, []);

  if (error) {
    return <div class="card empty">Не удалось загрузить каталог упражнений. Проверь сеть.</div>;
  }
  if (!catalog) {
    return <div class="card empty">Загружаю каталог…</div>;
  }

  const results = searchCatalog(query, catalog, 100);

  return (
    <div>
      <input
        class="search"
        type="search"
        placeholder="Поиск упражнения…"
        value={query}
        onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
      />
      <div class="caption" style="margin:0 2px 10px">
        {catalog.length} упражнений · внешний каталог free-exercise-db (названия и техника на английском)
      </div>

      {results.map((e) => (
        <div class="row" key={e.id} style="cursor:pointer" onClick={() => setSel(e)}>
          <span class="rn">{e.name}</span>
          <span class="rv">
            {e.eqRu}
            {e.prim[0] ? ' · ' + e.prim[0] : ''}
          </span>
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
              {sel.eqRu} · {sel.level} · {sel.cat}
            </div>
            {sel.prim.length > 0 && (
              <div class="caption" style="margin-bottom:4px">
                Основные мышцы: {sel.prim.join(', ')}
              </div>
            )}
            {sel.sec.length > 0 && (
              <div class="caption" style="margin-bottom:10px">
                Вспомогательные: {sel.sec.join(', ')}
              </div>
            )}
            {sel.img && (
              <img
                src={sel.img}
                alt={sel.name}
                loading="lazy"
                style="width:100%;max-width:320px;display:block;margin:6px auto 12px;border-radius:16px;background:var(--section)"
              />
            )}
            <div class="exs-title" style="margin:12px 0 4px">
              Техника (EN)
            </div>
            <ol class="ol">
              {sel.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
            <button class="btn ghost block" style="margin-top:16px" onClick={() => setSel(null)}>
              Закрыть
            </button>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
import { useEffect, useState } from 'preact/hooks';
import { searchCatalog, type CatalogExercise } from '../../domain/exerciseCatalog';
import exercisesUrl from '../../data/exercises.json?url';
import { BottomSheet } from '../components/BottomSheet';
import { SheetHandle } from '../components/SheetHandle';
import { t } from '../../i18n';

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
    return <div class="card empty">{t('catalog.error')}</div>;
  }
  if (!catalog) {
    return <div class="card empty">{t('catalog.loading')}</div>;
  }

  const results = searchCatalog(query, catalog, 100);

  return (
    <div>
      <input
        class="search"
        type="search"
        placeholder={t('catalog.searchPlaceholder')}
        value={query}
        onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
      />
      <div class="caption" style="margin:0 2px 12px">
        {t('catalog.caption', { n: catalog.length })}
      </div>

      {results.map((e) => (
        <div
          class="row"
          key={e.id}
          role="button"
          tabIndex={0}
          style="cursor:pointer"
          onClick={() => setSel(e)}
          onKeyDown={(ev) => {
            if (ev.key === 'Enter' || ev.key === ' ') {
              ev.preventDefault();
              setSel(e);
            }
          }}
        >
          <span class="rn">{e.name}</span>
          <span class="rv">
            {e.eqRu}
            {e.prim[0] ? ' · ' + e.prim[0] : ''}
          </span>
        </div>
      ))}
      {results.length === 0 && <div class="empty">{t('catalog.empty')}</div>}
      {results.length >= 100 && <div class="caption" style="margin-top:8px">{t('catalog.limit')}</div>}

      <BottomSheet open={sel != null} onClose={() => setSel(null)} label={sel?.name ?? t('prog.exerciseBase')}>
        {sel && (
          <div>
            <SheetHandle onClose={() => setSel(null)} />
            <div class="headline" style="margin-bottom:4px">
              {sel.name}
            </div>
            <div class="caption" style="margin-bottom:12px">
              {sel.eqRu} · {sel.level} · {sel.cat}
            </div>
            {sel.prim.length > 0 && (
              <div class="caption" style="margin-bottom:4px">
                {t('catalog.primary', { list: sel.prim.join(', ') })}
              </div>
            )}
            {sel.sec.length > 0 && (
              <div class="caption" style="margin-bottom:12px">
                {t('catalog.secondary', { list: sel.sec.join(', ') })}
              </div>
            )}
            {sel.img && (
              <img
                src={sel.img}
                alt={sel.name}
                style="width:100%;max-width:320px;display:block;margin:8px auto 12px;border-radius:16px;background:var(--section)"
                // CAT-1: картинки лежат на CDN; офлайн их нет — прячем битую рамку, каталог остаётся usable.
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
            )}
            <div class="exs-title" style="margin:12px 0 4px">
              {t('catalog.steps')}
            </div>
            <ol class="ol">
              {sel.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
            <button class="btn ghost block" style="margin-top:16px" onClick={() => setSel(null)}>
              {t('catalog.close')}
            </button>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}

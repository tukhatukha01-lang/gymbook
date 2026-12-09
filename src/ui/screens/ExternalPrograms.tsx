import { useEffect, useState } from 'preact/hooks';
import { useApp } from '../store';
import { externalToProgram, type ExternalProgram } from '../../domain/programsExternal';
import programsUrl from '../../data/programs-external.json?url';
import { applyProgram } from '../../data/mutations';
import { t } from '../../i18n';

export function ExternalPrograms() {
  const { update } = useApp();
  const [list, setList] = useState<ExternalProgram[] | null>(null);
  const [error, setError] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  // Дизайн: длинный каталог по умолчанию свёрнут — не растягиваем экран на 15 000 px.
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    fetch(programsUrl)
      .then((r) => {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then((d: ExternalProgram[]) => setList(d))
      .catch(() => setError(true));
  }, []);

  if (error) return <div class="empty">{t('ext.error')}</div>;
  if (!list) return <div class="empty">{t('ext.loading')}</div>;

  const copy = (p: ExternalProgram) => {
    update((d) => applyProgram(d, externalToProgram(p)));
    setCopied(p.id);
  };

  return (
    <div>
      <div class="caption" style="margin:0 2px 10px">
        {t('ext.caption', { n: list.length })}
      </div>
      {(showAll ? list : list.slice(0, 5)).map((p) => {
        const isOpen = open === p.id;
        const exCount = p.days.reduce((a, d) => a + d.ex.length, 0);
        return (
          <div class="pcard" key={p.id}>
            <div class="pcard-head" onClick={() => setOpen(isOpen ? null : p.id)}>
              <h3>{p.name}</h3>
              <div class="pcmeta">
                {p.freq ? <span class="tag">{t('ext.daysPerWeek', { n: p.freq })}</span> : null}
                {p.goal ? <span class="tag">{p.goal}</span> : null}
                <span class="tag">{t('ext.daysCount', { n: p.days.length })}</span>
                <span class="tag">{t('ext.exCount', { n: exCount })}</span>
              </div>
            </div>
            {p.desc ? <p class="pcdesc">{p.desc}</p> : null}
            {isOpen && (
              <div class="pcdays">
                {p.days.map((d) => (
                  <div class="pcday" key={d.n}>
                    <b>{d.n}</b>
                    {d.ex.map((e, i) => (
                      <div class="row" key={i}>
                        <span class="rn">{e.n}</span>
                        <span class="rv">
                          {e.sets} × {e.minR}
                          {e.maxR !== e.minR ? '–' + e.maxR : ''}
                          {e.w > 0 ? ' · ' + t('ext.weight', { w: e.w }) : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                ))}
                {p.url ? (
                  <div class="caption">
                    <a href={p.url} target="_blank" rel="noopener">
                      {t('ext.source')}
                    </a>
                  </div>
                ) : null}
              </div>
            )}
            <div class="pcard-acts">
              <button class="btn ghost sm" onClick={() => setOpen(isOpen ? null : p.id)}>
                {isOpen ? t('ext.hide') : t('ext.show')}
              </button>
              <button class="btn sm" onClick={() => copy(p)}>
                {copied === p.id ? t('ext.copied') : t('ext.copy')}
              </button>
            </div>
          </div>
        );
      })}
      {list.length > 5 && (
        <button class="btn ghost block" onClick={() => setShowAll((v) => !v)}>
          {showAll ? t('prog.showLess') : t('prog.showAll', { n: list.length })}
        </button>
      )}
    </div>
  );
}

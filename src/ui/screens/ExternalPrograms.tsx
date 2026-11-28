import { useEffect, useState } from 'preact/hooks';
import { useApp } from '../store';
import { externalToProgram, type ExternalProgram } from '../../domain/programsExternal';
import programsUrl from '../../data/programs-external.json?url';
import { applyProgram } from '../../data/mutations';

export function ExternalPrograms() {
  const { update } = useApp();
  const [list, setList] = useState<ExternalProgram[] | null>(null);
  const [error, setError] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    fetch(programsUrl)
      .then((r) => {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then((d: ExternalProgram[]) => setList(d))
      .catch(() => setError(true));
  }, []);

  if (error) return <div class="empty">Не удалось загрузить библиотеку программ.</div>;
  if (!list) return <div class="empty">Загружаю библиотеку…</div>;

  const copy = (p: ExternalProgram) => {
    update((d) => applyProgram(d, externalToProgram(p)));
    setCopied(p.id);
  };

  return (
    <div>
      <div class="caption" style="margin:0 2px 10px">
        {list.length} программ из liftosaur · упражнения переведены, веса в кг
      </div>
      {list.map((p) => {
        const isOpen = open === p.id;
        const exCount = p.days.reduce((a, d) => a + d.ex.length, 0);
        return (
          <div class="pcard" key={p.id}>
            <div class="pcard-head" onClick={() => setOpen(isOpen ? null : p.id)}>
              <h3>{p.name}</h3>
              <div class="pcmeta">
                {p.freq ? <span class="tag">{p.freq} дн/нед</span> : null}
                {p.goal ? <span class="tag">{p.goal}</span> : null}
                <span class="tag">{p.days.length} дней</span>
                <span class="tag">{exCount} упр.</span>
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
                          {e.w > 0 ? ' · ' + e.w + ' кг' : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                ))}
                {p.url ? (
                  <div class="caption">
                    <a href={p.url} target="_blank" rel="noopener">
                      Источник
                    </a>
                  </div>
                ) : null}
              </div>
            )}
            <div class="pcard-acts">
              <button class="btn ghost sm" onClick={() => setOpen(isOpen ? null : p.id)}>
                {isOpen ? 'Скрыть' : 'Показать'}
              </button>
              <button class="btn sm" onClick={() => copy(p)}>
                {copied === p.id ? '✓ Скопировано' : 'Скопировать в мои'}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
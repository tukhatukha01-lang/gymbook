import { useState } from 'preact/hooks';
import { useApp } from '../store';
import { PROGRAMS, PROGRAM_FILTERS, seedProgram, type ProgramTemplate } from '../../data/programs';
import { applyProgram } from '../../data/mutations';
import { Quiz } from './Quiz';
import { Builder } from './Builder';
import { ExternalPrograms } from './ExternalPrograms';
import { ExerciseCatalog } from './ExerciseCatalog';
import { t, type TKey } from '../../i18n';
import { Icon } from '../components/Icon';

type BuilderMode = 'none' | 'new' | 'edit';
type ProgramMode = 'programs' | 'exercises';

export function Programs() {
  const { db, update } = useApp();
  const [filter, setFilter] = useState('all');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [builder, setBuilder] = useState<BuilderMode>('none');
  const [mode, setMode] = useState<ProgramMode>('programs');
  const [showAll, setShowAll] = useState(false);

  const list = PROGRAMS.filter((p) => filter === 'all' || p.cat.includes(filter));
  // P2: каталог по умолчанию показывает 8 карточек — меньше DOM и быстрее первый рендер.
  const visible = showAll ? list : list.slice(0, 8);

  const start = (tpl: ProgramTemplate) => {
    const prog = seedProgram(tpl.id);
    if (!prog) return;
    update((d) => applyProgram(d, prog));
  };

  const nav = (
    <div class="segmented" style="margin-bottom:16px">
      <button class={mode === 'programs' ? 'on' : ''} onClick={() => setMode('programs')}>
        {t('prog.programs')}
      </button>
      <button class={mode === 'exercises' ? 'on' : ''} onClick={() => setMode('exercises')}>
        {t('prog.exerciseBase')}
      </button>
    </div>
  );

  if (mode === 'exercises') {
    return (
      <section class="screen">
        <div class="section-title">{t('prog.title')}</div>
        {nav}
        <ExerciseCatalog />
      </section>
    );
  }

  return (
    <section class="screen">
      <div class="section-title">{t('prog.title')}</div>
      <div class="section-sub">{t('prog.subtitle')}</div>
      {nav}

      <Quiz />

      <div class="card">
        <div class="headline" style="margin-bottom:12px">
          {t('prog.readyPrograms')}
        </div>
        <div class="chips">
          {PROGRAM_FILTERS.map(([id]) => (
            <button key={id} class={`chip ${filter === id ? 'on' : ''}`} onClick={() => setFilter(id)}>
              {t(('cat.' + id) as TKey)}
            </button>
          ))}
        </div>

        {visible.map((p) => {
          const active = db.program.id === p.id;
          const open = expanded === p.id;
          const exCount = p.days.reduce((a, d) => a + d.ex.length, 0);
          return (
            <div class={`pcard ${active ? 'hot' : ''}`} key={p.id}>
              <div class="pcard-head" onClick={() => setExpanded(open ? null : p.id)}>
                <h3>
                  {p.name}
                  {active && <span class="tag">{t('prog.activeTag')}</span>}
                </h3>
                <div class="pcmeta">
                  <span class="tag">{p.cat.map((c) => t(('cat.' + c) as TKey)).join(' · ')}</span>
                  <span class="tag">{p.lv}</span>
                  <span class="tag">{t('prog.daysPerWeek', { n: p.daysN })}</span>
                  <span class="tag">{t('prog.exerciseCount', { n: exCount })}</span>
                </div>
              </div>
              <p class="pcdesc">{p.desc}</p>

              {open && (
                <div class="pcdays">
                  {p.days.map((d) => (
                    <div class="pcday" key={d.n}>
                      <b>{d.n}</b>
                      {d.ex.map(([n, s, r1, r2]) => (
                        <div class="row" key={n}>
                          <span class="rn">{n}</span>
                          <span class="rv">
                            {s} × {r1}
                            {r2 !== r1 ? '–' + r2 : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  ))}
                  <div class="why">{p.why}</div>
                  {/* G5: явные правила прогрессии, чтобы не было вопроса «на сколько повышать» */}
                  <div class="rules">
                    <div class="exs-title">{t('prog.howItGrows')}</div>
                    <p class="caption">• {t('prog.ruleGrow')}</p>
                    <p class="caption">• {t('prog.ruleMiss')}</p>
                    <p class="caption">• {t('prog.ruleBreak')}</p>
                    <p class="caption rules-hint">{t('prog.rulesHint')}</p>
                  </div>
                  {p.source && (
                    <p class="caption" style="margin-top:8px">
                      <a href={p.source} target="_blank" rel="noopener noreferrer">
                        {t('prog.source')}
                      </a>
                      {p.license ? <span title={p.license}> · i</span> : null}
                    </p>
                  )}
                </div>
              )}

              <div class="pcard-acts">
                <button class="btn ghost sm" onClick={() => setExpanded(open ? null : p.id)}>
                  {open ? t('prog.hide') : t('prog.show')}
                </button>
                {active ? (
                  <span class="caption" style="align-self:center">
                    {t('prog.activeProgram')}
                  </span>
                ) : (
                  <button class="btn sm" onClick={() => start(p)}>
                    {t('prog.startProgram')}
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {list.length > 8 && (
          <button class="btn ghost sm" style="margin-top:12px" onClick={() => setShowAll((v) => !v)}>
            {showAll ? t('prog.showLess') : t('prog.showAll', { n: list.length })}
          </button>
        )}
      </div>

      <div class="card">
        <div class="headline" style="margin-bottom:12px">
          {t('prog.externalPrograms')}
        </div>
        <ExternalPrograms />
      </div>

      <div class="card">
        <div class="headline" style="margin-bottom:12px">
          {t('prog.customProgram')}
        </div>
        {builder === 'none' ? (
          <>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn ghost sm" onClick={() => setBuilder('new')}>
                {t('prog.createFromScratch')}
              </button>
              {db.program.days.length > 0 && (
                <button class="btn ghost sm" onClick={() => setBuilder('edit')}>
                  {t('prog.editCurrent')}
                </button>
              )}
            </div>
            {db.program.days.length === 0 && (
              <div class="empty" style="padding:14px 0 2px;justify-content:flex-start">
                <Icon name="programs" size={24} />
                <span class="caption" style="text-align:left">
                  {t('prog.noProgramYet')}
                </span>
              </div>
            )}
          </>
        ) : (
          <Builder
            initial={builder === 'edit' ? db.program : null}
            onDone={() => setBuilder('none')}
          />
        )}
      </div>
    </section>
  );
}

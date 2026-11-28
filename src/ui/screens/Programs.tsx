import { useState } from 'preact/hooks';
import { useApp } from '../store';
import { PROGRAMS, PROGRAM_FILTERS, CATEGORY_LABELS, seedProgram, type ProgramTemplate } from '../../data/programs';
import { applyProgram } from '../../data/mutations';
import { Quiz } from './Quiz';
import { Builder } from './Builder';
import { ExternalPrograms } from './ExternalPrograms';
import { ExerciseCatalog } from './ExerciseCatalog';

type BuilderMode = 'none' | 'new' | 'edit';
type ProgramMode = 'programs' | 'exercises';

export function Programs() {
  const { db, update } = useApp();
  const [filter, setFilter] = useState('all');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [builder, setBuilder] = useState<BuilderMode>('none');
  const [mode, setMode] = useState<ProgramMode>('programs');

  const list = PROGRAMS.filter((p) => filter === 'all' || p.cat.includes(filter));

  const start = (t: ProgramTemplate) => {
    const prog = seedProgram(t.id);
    if (!prog) return;
    update((d) => applyProgram(d, prog));
  };

  const nav = (
    <div class="segmented" style="margin-bottom:16px">
      <button class={mode === 'programs' ? 'on' : ''} onClick={() => setMode('programs')}>
        Программы
      </button>
      <button class={mode === 'exercises' ? 'on' : ''} onClick={() => setMode('exercises')}>
        База упражнений
      </button>
    </div>
  );

  if (mode === 'exercises') {
    return (
      <section class="screen">
        <div class="section-title">Программы</div>
        {nav}
        <ExerciseCatalog />
      </section>
    );
  }

  return (
    <section class="screen">
      <div class="section-title">Программы</div>
      <div class="section-sub">анкета, готовые программы и конструктор</div>
      {nav}

      <Quiz />

      <div class="card">
        <div class="headline" style="margin-bottom:12px">
          📚 Готовые программы
        </div>
        <div class="chips">
          {PROGRAM_FILTERS.map(([id, label]) => (
            <button key={id} class={`chip ${filter === id ? 'on' : ''}`} onClick={() => setFilter(id)}>
              {label}
            </button>
          ))}
        </div>

        {list.map((p) => {
          const active = db.program.id === p.id;
          const open = expanded === p.id;
          const exCount = p.days.reduce((a, d) => a + d.ex.length, 0);
          return (
            <div class={`pcard ${active ? 'hot' : ''}`} key={p.id}>
              <div class="pcard-head" onClick={() => setExpanded(open ? null : p.id)}>
                <h3>
                  {p.name}
                  {active && <span class="tag">✓ активная</span>}
                </h3>
                <div class="pcmeta">
                  <span class="tag">{p.cat.map((c) => CATEGORY_LABELS[c]).join(' · ')}</span>
                  <span class="tag">{p.lv}</span>
                  <span class="tag">{p.daysN} дн/нед</span>
                  <span class="tag">{exCount} упр.</span>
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
                </div>
              )}

              <div class="pcard-acts">
                <button class="btn ghost sm" onClick={() => setExpanded(open ? null : p.id)}>
                  {open ? 'Скрыть' : 'Показать'}
                </button>
                {active ? (
                  <span class="caption" style="align-self:center">
                    активная программа
                  </span>
                ) : (
                  <button class="btn sm" onClick={() => start(p)}>
                    🚀 Начать программу
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div class="card">
        <div class="headline" style="margin-bottom:12px">
          🌍 Внешние программы
        </div>
        <ExternalPrograms />
      </div>

      <div class="card">
        <div class="headline" style="margin-bottom:12px">
          🛠 Своя программа
        </div>
        {builder === 'none' ? (
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn ghost sm" onClick={() => setBuilder('new')}>
              ➕ Создать с нуля
            </button>
            <button class="btn ghost sm" onClick={() => setBuilder('edit')}>
              ✏️ Изменить текущую
            </button>
          </div>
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

import { useApp } from '../store';

export function Workout() {
  const { db } = useApp();
  const day = db.program.days[db.activeDay || 0];

  return (
    <section class="screen">
      <div class="section-title">Тренировка</div>
      <div class="section-sub">{db.program.name || 'Программа не выбрана'}</div>

      {day && day.ex.length > 0 ? (
        <div class="card">
          <div class="headline" style="margin-bottom:6px">
            {day.n}
          </div>
          <div class="caption" style="margin-bottom:6px">
            Ввод подходов переезжает в новый дизайн — пока список для ориентира.
          </div>
          {day.ex.map((e) => (
            <div class="row" key={e.n}>
              <span class="rn">{e.n}</span>
              <span class="rv">
                {e.sets}×{e.minR}
                {e.maxR !== e.minR ? '–' + e.maxR : ''}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div class="card empty">
          <div class="big">🏋️</div>
          <p>Экран тренировки в разработке: упражнения, подходы и прогрессия появятся здесь.</p>
        </div>
      )}
    </section>
  );
}

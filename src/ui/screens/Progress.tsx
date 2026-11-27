import { useApp } from '../store';
import { fmt } from '../../format';
import { weekKey, weekTonnage } from '../../domain/progression';
import { todayKey } from '../../domain/dates';

export function Progress() {
  const { db } = useApp();
  const wk = weekKey(todayKey());
  const week = weekTonnage(db.log, wk);
  const total = db.log.filter((h) => h.finished).length;

  return (
    <section class="screen">
      <div class="section-title">Прогресс</div>
      <div class="section-sub">объём, рекорды, календарь</div>

      <div class="card">
        <span class="hero-num">{fmt(week)}</span>
        <span class="hero-unit">кг за неделю</span>
        <div class="caption">{total} тренировок всего</div>
      </div>

      <div class="card empty">
        <div class="big">📈</div>
        <p>Графики, личные рекорды и календарь переезжают в новый дизайн в следующем шаге.</p>
      </div>
    </section>
  );
}

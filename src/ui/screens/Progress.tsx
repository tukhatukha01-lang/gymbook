import { useState } from 'preact/hooks';
import { useApp } from '../store';
import { fmt } from '../../format';
import { todayKey, dkey } from '../../domain/dates';
import { weekKey, weekTonnage, tonnageOf } from '../../domain/progression';
import { lastWeekMondays, bestRecords, oneRepMax } from '../../domain/stats';

export function Progress() {
  const { db } = useApp();
  const [monthOffset, setMonthOffset] = useState(0);
  const today = todayKey();

  const weeks = lastWeekMondays(8).map((d) => ({
    label: d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'numeric' }),
    v: weekTonnage(db.log, weekKey(dkey(d))),
    cur: false,
  }));
  weeks[weeks.length - 1].cur = true;
  const maxV = Math.max(1, ...weeks.map((w) => w.v));

  const records = bestRecords(db.log).slice(0, 5);
  const total = db.log.filter((h) => h.finished).length;

  const base = new Date();
  base.setDate(1);
  base.setMonth(base.getMonth() + monthOffset);
  const monthLabel = base.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
  const firstDow = (base.getDay() + 6) % 7;
  const dim = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
  const cells: { d: number; w: boolean; t: boolean }[] = [];
  for (let i = 0; i < firstDow; i++) cells.push({ d: 0, w: false, t: false });
  for (let i = 1; i <= dim; i++) {
    const k = base.getFullYear() + '-' + String(base.getMonth() + 1).padStart(2, '0') + '-' + String(i).padStart(2, '0');
    cells.push({ d: i, w: db.log.some((h) => h.d === k && h.finished), t: k === today });
  }

  const hist = db.log.filter((h) => h.finished || (h.items || []).some((i) => i.done)).slice(-14).reverse();

  return (
    <section class="screen">
      <div class="section-title">Прогресс</div>
      <div class="section-sub">объём, рекорды, календарь</div>

      <div class="card">
        <div class="headline" style="margin-bottom:14px">
          Объём по неделям
        </div>
        <div class="chart">
          {weeks.map((w, i) => (
            <div class={`wb ${w.cur ? 'cur' : ''}`} key={i}>
              <div class="track">
                <div class="bar" style={{ height: Math.max(3, Math.round((w.v / maxV) * 100)) + '%' }} />
              </div>
              <span class="lb">{w.label}</span>
              <span class="vl">{fmt(w.v)}</span>
            </div>
          ))}
        </div>
      </div>

      <div class="card">
        <div class="headline" style="margin-bottom:10px">
          Личные рекорды
        </div>
        {records.length ? (
          records.map((r) => (
            <div class="row" key={r.n}>
              <span class="rn">{r.n}</span>
              <span class="rv">
                {r.w} кг × {r.r}
                {r.r > 0 ? ' · 1ПМ ≈ ' + oneRepMax(r.w, r.r) + ' кг' : ''}
              </span>
            </div>
          ))
        ) : (
          <div class="empty">Выполни первую тренировку — здесь появятся рекорды</div>
        )}
      </div>

      <div class="card">
        <div class="mnav">
          <button class="btn ghost sm" onClick={() => setMonthOffset((o) => o - 1)} aria-label="Предыдущий месяц">
            ←
          </button>
          <span>{monthLabel}</span>
          <button class="btn ghost sm" onClick={() => setMonthOffset((o) => o + 1)} aria-label="Следующий месяц">
            →
          </button>
        </div>
        <div class="cal">
          {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((d) => (
            <div class="ch" key={d}>
              {d}
            </div>
          ))}
          {cells.map((c, i) => (
            <div key={i} class={`cd ${c.w ? 'w' : ''} ${c.t ? 't' : ''}`}>
              {c.d || ''}
            </div>
          ))}
        </div>
      </div>

      <div class="card">
        <div class="headline" style="margin-bottom:4px">
          История
        </div>
        <div class="caption" style="margin-bottom:6px">
          {total} тренировок всего
        </div>
        {hist.length ? (
          hist.map((h, i) => {
            const n = (h.items || []).filter((x) => x.done).length;
            return (
              <div class="row" key={i}>
                <span class="rn">{new Date(h.d + 'T12:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}</span>
                <span class="rv">
                  {h.day || ''} · {n} упр.
                </span>
                <b class="vol">{fmt(tonnageOf(h))} кг</b>
              </div>
            );
          })
        ) : (
          <div class="empty">Пока нет тренировок</div>
        )}
      </div>
    </section>
  );
}

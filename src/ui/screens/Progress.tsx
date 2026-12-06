import { useState } from 'preact/hooks';
import { useApp } from '../store';
import { fmt } from '../../format';
import { todayKey, dkey } from '../../domain/dates';
import { weekKey, weekTonnage, tonnageOf } from '../../domain/progression';
import { lastWeekMondays, bestRecords, oneRepMax } from '../../domain/stats';
import { t, locale } from '../../i18n';

export function Progress() {
  const { db } = useApp();
  const [monthOffset, setMonthOffset] = useState(0);
  const today = todayKey();

  const weeks = lastWeekMondays(8).map((d) => ({
    label: d.toLocaleDateString(locale(), { day: 'numeric', month: 'numeric' }),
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
  const monthLabel = base.toLocaleDateString(locale(), { month: 'long', year: 'numeric' });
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
      <div class="section-title">{t('stat.title')}</div>
      <div class="section-sub">{t('stat.subtitle')}</div>

      <div class="card">
        <div class="headline" style="margin-bottom:14px">
          {t('stat.volumeByWeek')}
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
          {t('stat.personalRecords')}
        </div>
        {records.length ? (
          records.map((r) => (
            <div class="row" key={r.n}>
              <span class="rn">{r.n}</span>
              <span class="rv">
                {r.w} {t('stat.kg')} × {r.r}
                {r.r > 0 ? ' · ' + t('stat.oneRepMax', { kg: oneRepMax(r.w, r.r) }) : ''}
              </span>
            </div>
          ))
        ) : (
          <div class="empty">{t('stat.emptyRecords')}</div>
        )}
      </div>

      <div class="card">
        <div class="mnav">
          <button class="btn ghost sm" onClick={() => setMonthOffset((o) => o - 1)} aria-label={t('stat.prevMonth')}>
            ←
          </button>
          <span>{monthLabel}</span>
          <button class="btn ghost sm" onClick={() => setMonthOffset((o) => o + 1)} aria-label={t('stat.nextMonth')}>
            →
          </button>
        </div>
        <div class="cal">
          {[
            t('stat.weekday.mon'),
            t('stat.weekday.tue'),
            t('stat.weekday.wed'),
            t('stat.weekday.thu'),
            t('stat.weekday.fri'),
            t('stat.weekday.sat'),
            t('stat.weekday.sun'),
          ].map((d) => (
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
          {t('stat.historyTitle')}
        </div>
        <div class="caption" style="margin-bottom:6px">
          {t('stat.totalWorkouts', { n: total })}
        </div>
        {hist.length ? (
          hist.map((h, i) => {
            const n = (h.items || []).filter((x) => x.done).length;
            return (
              <div class="row" key={i}>
                <span class="rn">{new Date(h.d + 'T12:00:00').toLocaleDateString(locale(), { day: 'numeric', month: 'short' })}</span>
                <span class="rv">
                  {h.day || ''} · {t('stat.exercisesShort', { n })}
                </span>
                <b class="vol">{fmt(tonnageOf(h))} {t('stat.kg')}</b>
              </div>
            );
          })
        ) : (
          <div class="empty">{t('stat.emptyHistory')}</div>
        )}
      </div>
    </section>
  );
}

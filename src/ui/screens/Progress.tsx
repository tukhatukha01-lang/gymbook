import { useMemo, useState } from 'preact/hooks';
import { useApp } from '../store';
import { BottomSheet } from '../components/BottomSheet';
import { SheetHandle } from '../components/SheetHandle';
import { fmt, fmtWeight, pluralRu } from '../../format';
import { todayKey, dkey } from '../../domain/dates';
import { weekKey, weekTonnage, tonnageOf } from '../../domain/progression';
import { lastWeekMondays, bestRecords, oneRepMax } from '../../domain/stats';
import { muscleVolumeByWeek, UNCLASSIFIED } from '../../domain/analytics';
import { muscleResolver } from '../../data/programs';
import { t, locale, getLang } from '../../i18n';
import { muscleLabel } from '../../i18n/muscle';
import { Icon } from '../components/Icon';

export function Progress() {
  const { db } = useApp();
  const [monthOffset, setMonthOffset] = useState(0);
  const [selDay, setSelDay] = useState<string | null>(null);
  const today = todayKey();

  // Тяжёлые агрегаты по истории — мемоизируем (ТЗ 6.2: useMemo для графиков/агрегатов).
  const lang = getLang();
  const weeks = useMemo(() => {
    const list = lastWeekMondays(8).map((d) => ({
      label: d.toLocaleDateString(locale(), { day: 'numeric', month: 'numeric' }),
      v: weekTonnage(db.log, weekKey(dkey(d))),
      cur: false,
    }));
    list[list.length - 1].cur = true;
    return list;
    // locale() зависит от языка: подписи недель пересчитываются при смене RU/EN.
  }, [db.log, lang]);
  const maxV = Math.max(1, ...weeks.map((w) => w.v));
  // Дизайн: график из нулей читается как поломка — честное пустое состояние.
  const hasVolume = weeks.some((w) => w.v > 0);

  const records = useMemo(() => bestRecords(db.log).slice(0, 5), [db.log]);
  const total = useMemo(() => db.log.filter((h) => h.finished).length, [db.log]);

  // Объём по мышцам за текущую ISO-неделю: подходы + тоннаж, неизвестное — «Без группы».
  const muscleRows = useMemo(() => {
    const resolve = muscleResolver(db.program);
    return muscleVolumeByWeek(db.log, weekKey(today), resolve);
  }, [db.log, db.program, today]);

  const base = new Date();
  base.setDate(1);
  base.setMonth(base.getMonth() + monthOffset);
  const monthLabel = base.toLocaleDateString(locale(), { month: 'long', year: 'numeric' });
  const firstDow = (base.getDay() + 6) % 7;
  const dim = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
  const cells = useMemo(() => {
    const out: { d: number; w: boolean; t: boolean }[] = [];
    for (let i = 0; i < firstDow; i++) out.push({ d: 0, w: false, t: false });
    for (let i = 1; i <= dim; i++) {
      const k = base.getFullYear() + '-' + String(base.getMonth() + 1).padStart(2, '0') + '-' + String(i).padStart(2, '0');
      out.push({ d: i, w: db.log.some((h) => h.d === k && h.finished), t: k === today });
    }
    return out;
  }, [db.log, monthOffset, today]);

  const hist = useMemo(
    () => db.log.filter((h) => h.finished || (h.items || []).some((i) => i.done)).slice(-14).reverse(),
    [db.log],
  );

  return (
    <section class="screen">
      <div class="section-title">{t('stat.title')}</div>
      <div class="section-sub">{t('stat.subtitle')}</div>

      <div class="card">
        <div class="headline" style="margin-bottom:16px">
          {t('stat.volumeByWeek')}
        </div>
        {hasVolume ? (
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
        ) : (
          <div class="empty" style="padding:20px 8px;flex-direction:column;gap:8px">
            <Icon name="progress" size={24} />
            {t('stat.emptyVolume')}
          </div>
        )}
      </div>

      <div class="card">
        <div class="headline" style="margin-bottom:4px">
          {t('stat.muscleVolume')}
        </div>
        <div class="caption" style="margin-bottom:12px">
          {t('stat.muscleVolumeSub')}
        </div>
        {muscleRows.length ? (
          muscleRows.map((m) => (
            <div class="row" key={m.muscle}>
              <span class="rn">
                {m.muscle === UNCLASSIFIED ? t('stat.unclassified') : muscleLabel(m.muscle)}
              </span>
              <span class="rv">
                {m.sets === 1 ? t('stat.setsShortOne') : t('stat.setsShort', { n: m.sets })}
                {m.tonnage > 0 ? ' · ' + fmt(m.tonnage) + ' ' + t('stat.kg') : ''}
              </span>
            </div>
          ))
        ) : (
          <div class="empty" style="padding:20px 8px;flex-direction:column;gap:8px">
            <Icon name="progress" size={24} />
            {t('stat.emptyMuscleVolume')}
          </div>
        )}
      </div>

      <div class="card">
        <div class="headline" style="margin-bottom:12px">
          {t('stat.personalRecords')}
        </div>
        {records.length ? (
          records.map((r) => (
            <div class="row" key={r.n}>
              <span class="rn">{r.n}</span>
              <span class="rv">
                {fmtWeight(r.w)} {t('stat.kg')} × {r.r}
                {r.r > 0 ? ' · ' + t('stat.oneRepMax', { kg: fmtWeight(oneRepMax(r.w, r.r)) }) : ''}
              </span>
            </div>
          ))
        ) : (
          <div class="empty"><Icon name="progress" size={16} /> {t('stat.emptyRecords')}</div>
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
          {cells.map((c, i) => {
            const key =
              c.d > 0
                ? base.getFullYear() + '-' + String(base.getMonth() + 1).padStart(2, '0') + '-' + String(c.d).padStart(2, '0')
                : '';
            return c.d > 0 ? (
              <button
                type="button"
                key={i}
                class={`cd ${c.w ? 'w' : ''} ${c.t ? 't' : ''}`}
                disabled={!c.w}
                aria-label={c.w ? t('stat.dayOpen', { date: key }) : t('stat.dayClosed', { date: key })}
                onClick={() => c.w && key && setSelDay(key)}
              >
                {c.d}
              </button>
            ) : (
              // Пустые ячейки-заполнители — не кнопки (axe: button-name).
              <span key={i} class="cd" aria-hidden="true" />
            );
          })}
        </div>
      </div>

      <BottomSheet open={selDay != null} onClose={() => setSelDay(null)} label={t('stat.historyTitle')}>
        {selDay && (
          <div>
            <SheetHandle onClose={() => setSelDay(null)} />
            <div class="headline" style="margin-bottom:8px">
              {new Date(selDay + 'T12:00:00').toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' })}
            </div>
            {(() => {
              const rec = db.log.find((h) => h.d === selDay);
              const items = (rec?.items || []).filter((i) => i.done);
              if (!rec || !items.length) return <div class="empty">{t('stat.dayEmpty')}</div>;
              return (
                <>
                  <div class="caption" style="margin-bottom:8px">
                    {t('stat.dayVolume', { v: fmt(tonnageOf(rec)) })}
                  </div>
                  {items.map((it, idx) => (
                    <div class="row" key={idx}>
                      <span class="rn">{it.n}</span>
                      <span class="rv">
                        {+it.w > 0 ? fmtWeight(it.w) + ' ' + t('ex.kg') + ' × ' : ''}
                        {it.r} × {it.s}
                      </span>
                    </div>
                  ))}
                </>
              );
            })()}
            <button class="btn ghost block" style="margin-top:16px" onClick={() => setSelDay(null)}>
              {t('ex.close')}
            </button>
          </div>
        )}
      </BottomSheet>

      <div class="card">
        <div class="headline" style="margin-bottom:4px">
          {t('stat.historyTitle')}
        </div>
        <div class="caption" style="margin-bottom:8px">
          {t('stat.totalWorkoutsLabel', {
            n: total,
            unit: getLang() === 'ru' ? pluralRu(total, 'тренировка', 'тренировки', 'тренировок') : total === 1 ? 'workout' : 'workouts',
          })}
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
          <div class="empty"><Icon name="workout" size={16} /> {t('stat.emptyHistory')}</div>
        )}
      </div>
    </section>
  );
}

import { useState } from 'preact/hooks';
import { useApp } from '../store';
import { Segmented } from '../components/Segmented';
import { Ring } from '../components/Ring';
import { fmt } from '../../format';
import { dkey, todayKey, daysAgoKey } from '../../domain/dates';
import { weekKey, weekTonnage } from '../../domain/progression';
import { dayTotal } from '../../domain/diary';
import { dailyPlan } from '../../domain/calories';
import { dayVolume, rangeVolume, weekStreak } from '../../domain/stats';
import { makeDemoDB } from '../../data/demo';

type Range = 'day' | 'week' | 'month';

const RANGE_OPTIONS: { id: Range; label: string }[] = [
  { id: 'day', label: 'День' },
  { id: 'week', label: 'Неделя' },
  { id: 'month', label: 'Месяц' },
];

export function Home() {
  const { db, setTab, update, openSettings } = useApp();
  const [range, setRange] = useState<Range>('week');

  const today = todayKey();
  const wk = weekKey(today);
  const volume =
    range === 'day' ? dayVolume(db.log, today) : range === 'week' ? weekTonnage(db.log, wk) : rangeVolume(db.log, daysAgoKey(30));

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Доброе утро' : hour < 18 ? 'Добрый день' : 'Добрый вечер';
  const dateStr = new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });

  const goal = dailyPlan(db.profile, db.kcalGoal);
  const eaten = dayTotal(db.diary, today);
  const streak = weekStreak(db.log);
  const hasData = db.log.length > 0 || Object.keys(db.diary).length > 0;

  const backupDays = db.lastBackupAt ? Math.floor((Date.now() - new Date(db.lastBackupAt + 'T12:00:00').getTime()) / 864e5) : null;
  const needBackup = hasData && (backupDays == null || backupDays >= 30);

  const DL = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  const strip = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = dkey(d);
    strip.push({ dl: DL[d.getDay()], dd: d.getDate(), w: db.log.some((h) => h.d === key && h.finished), t: i === 0 });
  }

  const rangeLabel = range === 'day' ? 'сегодня' : range === 'week' ? 'эту неделю' : 'последние 30 дней';

  return (
    <section class="screen">
      <div class="section-title">{greeting} 👋</div>
      <div class="section-sub">{dateStr}{db.program.name ? ' · ' + db.program.name : ''}</div>

      <div class="card">
        <Segmented options={RANGE_OPTIONS} value={range} onChange={setRange} />
        <div style="margin-top:16px">
          <span class="hero-num">{fmt(volume)}</span>
          <span class="hero-unit">кг объёма</span>
          <div class="caption">{rangeLabel}</div>
        </div>
      </div>

      <div class="card">
        <div class="headline" style="margin-bottom:18px">
          Сегодня
        </div>
        <div class="rings">
          <Ring value={eaten.k} max={goal.k} color="#0071e3" label="ккал" goal={goal.k} />
          <Ring value={eaten.p} max={goal.p} color="#34c759" label="белки" goal={goal.p} />
          <Ring value={eaten.f} max={goal.f} color="#ff9f0a" label="жиры" goal={goal.f} />
          <Ring value={eaten.c} max={goal.c} color="#bf5af2" label="углеводы" goal={goal.c} />
        </div>
      </div>

      {streak >= 2 && <div class="caption" style="margin:0 4px 16px">🔥 Серия: {streak} нед. подряд — не останавливайся!</div>}

      <div class="card">
        <div class="wstrip">
          {strip.map((d, i) => (
            <div key={i} class={`wd ${d.w ? 'w' : ''} ${d.t ? 't' : ''}`}>
              <span>{d.dl}</span>
              <b>{d.dd}</b>
            </div>
          ))}
        </div>
      </div>

      {needBackup && (
        <div class="card">
          <div class="headline" style="margin-bottom:4px">
            🛡 Резервная копия
          </div>
          <div class="caption" style="margin-bottom:10px">
            {backupDays == null ? 'Копии ещё не было. ' : backupDays + ' дн. без копии. '}
            Данные хранятся только на этом устройстве.
          </div>
          <button class="btn sm" onClick={openSettings}>
            Сделать копию
          </button>
        </div>
      )}

      {!hasData && (
        <div class="card empty">
          <div class="big">💪</div>
          <p>Твой дневник. Только на твоём устройстве. Без аккаунта.</p>
          <p>Здесь появятся твои тренировки и питание. Хочешь посмотреть, как выглядит GymBook с данными?</p>
          <button
            class="btn"
            onClick={() =>
              update((d) => {
                const demo = makeDemoDB();
                demo.settings.theme = d.settings.theme;
                return demo;
              })
            }
          >
            ✨ Заполнить демо-данными
          </button>
        </div>
      )}

      <button class="btn block" onClick={() => setTab('work')}>
        ▶ Начать тренировку
      </button>
    </section>
  );
}

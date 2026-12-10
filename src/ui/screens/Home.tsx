import { useEffect, useMemo, useState } from 'preact/hooks';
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
import { evaluateBackup } from '../../domain/backupReminder';
import { canPromptInstall, dismissInstall, isIOS, onInstallChange, promptInstall, shouldShowInstallCard } from '../installPrompt';
import { t, locale } from '../../i18n';
import { Icon } from '../components/Icon';

type Range = 'day' | 'week' | 'month';

export function Home() {
  const { db, setTab, update, openSettings } = useApp();
  const [range, setRange] = useState<Range>('week');
  const [, forceRender] = useState(0);

  // Карточка установки PWA: обновляемся, когда браузер разрешил установку.
  useEffect(() => onInstallChange(() => forceRender((v) => v + 1)), []);

  const RANGE_OPTIONS: { id: Range; label: string }[] = [
    { id: 'day', label: t('home.rangeDay') },
    { id: 'week', label: t('home.rangeWeek') },
    { id: 'month', label: t('home.rangeMonth') },
  ];

  const today = todayKey();
  const wk = weekKey(today);
  // Тяжёлые агрегаты по истории — мемоизируем (ТЗ 6.2: useMemo для вычислений).
  const volume = useMemo(
    () =>
      range === 'day' ? dayVolume(db.log, today) : range === 'week' ? weekTonnage(db.log, wk) : rangeVolume(db.log, daysAgoKey(30)),
    [range, db.log, today, wk],
  );

  const hour = new Date().getHours();
  const greeting =
    hour < 12
      ? t('home.greetingMorning')
      : hour < 18
        ? t('home.greetingDay')
        : t('home.greetingEvening');
  const dateStr = new Date().toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' });

  const goal = useMemo(() => dailyPlan(db.profile, db.kcalGoal), [db.profile, db.kcalGoal]);
  const eaten = useMemo(() => dayTotal(db.diary, today), [db.diary, today]);
  const streak = useMemo(() => weekStreak(db.log), [db.log]);
  const hasData = db.log.length > 0 || Object.keys(db.diary).length > 0;

  const reminder = useMemo(() => evaluateBackup(db, today), [db, today]);
  const finishedCount = db.log.filter((h) => h.finished).length;
  const showInstall = shouldShowInstallCard(finishedCount);
  const ios = isIOS();
  const canInstall = canPromptInstall();

  const DL = [
    t('home.weekday.sun'),
    t('home.weekday.mon'),
    t('home.weekday.tue'),
    t('home.weekday.wed'),
    t('home.weekday.thu'),
    t('home.weekday.fri'),
    t('home.weekday.sat'),
  ];
  const strip = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = dkey(d);
    strip.push({ dl: DL[d.getDay()], dd: d.getDate(), w: db.log.some((h) => h.d === key && h.finished), t: i === 0 });
  }

  const rangeLabel =
    range === 'day'
      ? t('home.rangeToday')
      : range === 'week'
        ? t('home.rangeThisWeek')
        : t('home.rangeLast30');

  return (
    <section class="screen">
      <div class="section-title">{greeting}</div>
      <div class="section-sub">{dateStr}{db.program.name ? ' · ' + db.program.name : ''}</div>

      <div class="card">
        <Segmented options={RANGE_OPTIONS} value={range} onChange={setRange} />
        <div style="margin-top:16px">
          <span class="hero-num">{fmt(volume)}</span>
          <span class="hero-unit">{t('home.volumeKg')}</span>
          <div class="caption">{rangeLabel}</div>
        </div>
      </div>

      <div class="card">
        <div class="headline" style="margin-bottom:20px">
          {t('home.today')}
        </div>
        <div class="rings">
          <Ring value={eaten.k} max={goal.k} color="#0071e3" label={t('stat.kcal')} goal={goal.k} />
          <Ring value={eaten.p} max={goal.p} color="#34c759" label={t('stat.protein')} goal={goal.p} />
          <Ring value={eaten.f} max={goal.f} color="#ff9f0a" label={t('stat.fat')} goal={goal.f} />
          <Ring value={eaten.c} max={goal.c} color="#bf5af2" label={t('stat.carbs')} goal={goal.c} />
        </div>
      </div>

      {streak >= 2 && <div class="caption" style="margin:0 4px 16px">{t('home.streak', { n: streak })}</div>}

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

      {reminder.need && (
        <div class="card">
          <div class="headline" style="margin-bottom:4px">
            {t('home.backupTitle')}
          </div>
          <div class="caption" style="margin-bottom:12px">
            {reminder.workouts > 20
              ? t('home.backupMany', { n: reminder.workouts }) + ' '
              : t('home.backupDue') + ' '}
            {t('home.backupLocalOnly')}
          </div>
          <button class="btn sm" onClick={openSettings}>
            {t('home.makeBackup')}
          </button>
          <button class="link" onClick={() => update(d => ({ ...d, backupDismissedAt: today }))}>{t('home.remindLater')}</button>
        </div>
      )}

      {showInstall && (
        <div class="card install">
          <div class="headline" style="margin-bottom:8px">
            📲 {t('home.installTitle')}
          </div>
          <p class="caption" style="margin-bottom:12px">
            {ios ? t('home.installIos') : t('home.installText')}
          </p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            {!ios && canInstall && (
              <button class="btn sm" onClick={() => void promptInstall()}>
                {t('home.installBtn')}
              </button>
            )}
            <button
              class="link"
              onClick={() => {
                dismissInstall();
                forceRender((v) => v + 1);
              }}
            >
              {t('home.installLater')}
            </button>
          </div>
        </div>
      )}

      {!hasData && (
        <div class="card empty">
          <div class="big"><Icon name="workout" size={44} /></div>
          <p>{t('home.emptyTitle')}</p>
          <button class="link" onClick={openSettings}>{t('home.emptySettings')}</button>
          <p>{t('home.emptyBody')}</p>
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
            {t('home.fillDemo')}
          </button>
        </div>
      )}

      <button class="btn block" style="gap:8px" onClick={() => setTab('work')}>
        <Icon name="play" size={18} />
        {t('home.startWorkout')}
      </button>
    </section>
  );
}

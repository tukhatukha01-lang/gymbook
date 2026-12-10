import { useState } from 'preact/hooks';
import { useApp } from '../store';
import { PROGRAMS, seedProgram } from '../../data/programs';
import { recommendProgramId } from '../../domain/programs';
import { applyQuiz, applyProgram } from '../../data/mutations';
import { dailyPlan } from '../../domain/calories';
import { fmt, parseNum, parseNumOr } from '../../format';
import { sanitizeDecimal } from '../decimal';
import { t, type TKey } from '../../i18n';
import type { Profile } from '../../types';

const clamp = (v: number, min: number, max: number, dflt: number) =>
  Math.max(min, Math.min(max, Number.isFinite(v) ? v : dflt));

export function Quiz() {
  const { db, update } = useApp();
  const [sex, setSex] = useState('m');
  const [age, setAge] = useState('25');
  const [w, setW] = useState('75');
  const [h, setH] = useState('175');
  const [goal, setGoal] = useState('gain');
  const [sport, setSport] = useState('cf');
  const [lvl, setLvl] = useState('mid');
  const [days, setDays] = useState('3');
  const [place, setPlace] = useState('gym');
  const [act, setAct] = useState('1.375');
  const [rec, setRec] = useState<string | null>(null);

  const GOALS: [string, string][] = [
    ['loss', t('quiz.goal.loss')],
    ['gain', t('quiz.goal.gain')],
    ['maintain', t('quiz.goal.maintain')],
    ['strength', t('quiz.goal.strength')],
    ['sport', t('quiz.goal.sport')],
  ];
  const SPORTS: [string, string][] = [
    ['cf', t('quiz.sport.cf')],
    ['pl', t('quiz.sport.pl')],
    ['bb', t('quiz.sport.bb')],
    ['run', t('quiz.sport.run')],
    ['fight', t('quiz.sport.fight')],
  ];
  const LVLS: [string, string][] = [
    ['nov', t('quiz.lvl.nov')],
    ['mid', t('quiz.lvl.mid')],
    ['exp', t('quiz.lvl.exp')],
  ];
  const ACTS: [string, string][] = [
    ['1.2', t('quiz.act.sed')],
    ['1.375', t('quiz.act.light')],
    ['1.55', t('quiz.act.med')],
    ['1.725', t('quiz.act.high')],
  ];

  const submit = () => {
    const profile: Profile = {
      sex: sex as Profile['sex'],
      age: clamp(parseNumOr(age, 25), 10, 90, 25),
      w: clamp(parseNumOr(w, 75), 30, 250, 75),
      h: clamp(parseNumOr(h, 175), 120, 220, 175),
      goal: goal === 'sport' ? 'maintain' : (goal as Profile['goal']),
      act: parseNum(act) || 1.375,
    };
    const pid = recommendProgramId({ goal, sport, lvl, days: parseNum(days), place });
    update((d) => applyQuiz(d, profile));
    setRec(pid);
  };

  const recProg = rec ? PROGRAMS.find((p) => p.id === rec) : null;
  const norm = dailyPlan(db.profile, db.kcalGoal);

  return (
    <div class="card">
      <div class="headline" style="margin-bottom:12px">
        {t('quiz.title')}
      </div>

      <div class="frow2">
        <div class="fld">
          <label>{t('quiz.sex')}</label>
          <select aria-label={t('quiz.sex')} value={sex} onChange={(e) => setSex((e.target as HTMLSelectElement).value)}>
            <option value="m">{t('quiz.sex.m')}</option>
            <option value="f">{t('quiz.sex.f')}</option>
          </select>
        </div>
        <div class="fld">
          <label>{t('quiz.age')}</label>
          <input type="number" aria-label={t('quiz.age')} min="10" max="90" value={age} onInput={(e) => setAge((e.target as HTMLInputElement).value)} />
        </div>
        <div class="fld">
          <label>{t('quiz.weight')}</label>
          <input
            type="text"
            inputMode="decimal"
            aria-label={t('quiz.weight')}
            value={w}
            onInput={(e) => setW(sanitizeDecimal((e.target as HTMLInputElement).value))}
          />
        </div>
        <div class="fld">
          <label>{t('quiz.height')}</label>
          <input type="number" aria-label={t('quiz.height')} min="120" max="220" value={h} onInput={(e) => setH((e.target as HTMLInputElement).value)} />
        </div>
      </div>

      <div class="frow2">
        <div class="fld">
          <label>{t('quiz.goal')}</label>
          <select aria-label={t('quiz.goal')} value={goal} onChange={(e) => setGoal((e.target as HTMLSelectElement).value)}>
            {GOALS.map(([id, l]) => (
              <option key={id} value={id}>
                {l}
              </option>
            ))}
          </select>
        </div>
        {goal === 'sport' && (
          <div class="fld">
            <label>{t('quiz.sport')}</label>
            <select aria-label={t('quiz.sport')} value={sport} onChange={(e) => setSport((e.target as HTMLSelectElement).value)}>
              {SPORTS.map(([id, l]) => (
                <option key={id} value={id}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        )}
        <div class="fld">
          <label>{t('quiz.experience')}</label>
          <select aria-label={t('quiz.experience')} value={lvl} onChange={(e) => setLvl((e.target as HTMLSelectElement).value)}>
            {LVLS.map(([id, l]) => (
              <option key={id} value={id}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div class="fld">
          <label>{t('quiz.days')}</label>
          <select aria-label={t('quiz.days')} value={days} onChange={(e) => setDays((e.target as HTMLSelectElement).value)}>
            {[2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div class="fld">
          <label>{t('quiz.place')}</label>
          <select aria-label={t('quiz.place')} value={place} onChange={(e) => setPlace((e.target as HTMLSelectElement).value)}>
            <option value="gym">{t('quiz.place.gym')}</option>
            <option value="home">{t('quiz.place.home')}</option>
          </select>
        </div>
        <div class="fld">
          <label>{t('quiz.activity')}</label>
          <select aria-label={t('quiz.activity')} value={act} onChange={(e) => setAct((e.target as HTMLSelectElement).value)}>
            {ACTS.map(([id, l]) => (
              <option key={id} value={id}>
                {l}
              </option>
            ))}
          </select>
        </div>
      </div>

      <button class="btn block" onClick={submit}>
        {t('quiz.submit')}
      </button>

      {rec && recProg && (
        <div class="pcard hot" style="margin-top:16px">
          <h3>{t('quiz.rec.title', { name: recProg.name })}</h3>
          <div class="pcmeta">
            <span class="tag">{recProg.cat.map((c) => t(('cat.' + c) as TKey)).join(' · ')}</span>
            <span class="tag">{recProg.lv}</span>
            <span class="tag">{t('quiz.rec.days', { n: recProg.daysN })}</span>
          </div>
          <p class="pcdesc">{recProg.desc}</p>
          <p class="caption" style="margin-top:8px">
            {t('quiz.rec.kcal', { k: fmt(norm.k), p: fmt(norm.p), f: fmt(norm.f), c: fmt(norm.c) })}
          </p>
          <div class="pcard-acts">
            <button
              class="btn sm"
              onClick={() => {
                const prog = seedProgram(rec);
                if (prog) update((d) => applyProgram(d, prog));
                setRec(null);
              }}
            >
              {t('quiz.start')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

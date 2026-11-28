import { useState } from 'preact/hooks';
import { useApp } from '../store';
import { PROGRAMS, CATEGORY_LABELS, seedProgram } from '../../data/programs';
import { recommendProgramId } from '../../domain/programs';
import { applyQuiz, applyProgram } from '../../data/mutations';
import { dailyPlan } from '../../domain/calories';
import { fmt } from '../../format';
import type { Profile } from '../../types';

const GOALS: [string, string][] = [
  ['loss', 'Похудеть'],
  ['gain', 'Набрать мышцы'],
  ['maintain', 'Поддержать форму'],
  ['strength', 'Сила'],
  ['sport', 'Спорт (выберу вид)'],
];
const SPORTS: [string, string][] = [
  ['cf', 'Кроссфит / функционалка'],
  ['pl', 'Пауэрлифтинг'],
  ['bb', 'Бодибилдинг'],
  ['run', 'Бег / выносливость'],
  ['fight', 'Единоборства'],
];
const LVLS: [string, string][] = [
  ['nov', 'Новичок (до 6 мес)'],
  ['mid', 'Средний (6 мес – 2 года)'],
  ['exp', 'Опытный (2+ года)'],
];
const ACTS: [string, string][] = [
  ['1.2', 'Сидячая'],
  ['1.375', 'Лёгкая'],
  ['1.55', 'Средняя'],
  ['1.725', 'Высокая'],
];

const clamp = (v: number, min: number, max: number, dflt: number) => Math.max(min, Math.min(max, v || dflt));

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

  const submit = () => {
    const profile: Profile = {
      sex: sex as Profile['sex'],
      age: clamp(Number(age), 10, 90, 25),
      w: clamp(Number(w), 30, 250, 75),
      h: clamp(Number(h), 120, 220, 175),
      goal: goal === 'sport' ? 'maintain' : (goal as Profile['goal']),
      act: Number(act) || 1.375,
    };
    const pid = recommendProgramId({ goal, sport, lvl, days: Number(days), place });
    update((d) => applyQuiz(d, profile));
    setRec(pid);
  };

  const recProg = rec ? PROGRAMS.find((p) => p.id === rec) : null;
  const norm = dailyPlan(db.profile, db.kcalGoal);

  return (
    <div class="card">
      <div class="headline" style="margin-bottom:12px">
        📋 Анкета — подберём программу
      </div>

      <div class="frow2">
        <div class="fld">
          <label>Пол</label>
          <select value={sex} onChange={(e) => setSex((e.target as HTMLSelectElement).value)}>
            <option value="m">Мужской</option>
            <option value="f">Женский</option>
          </select>
        </div>
        <div class="fld">
          <label>Возраст</label>
          <input type="number" min="10" max="90" value={age} onInput={(e) => setAge((e.target as HTMLInputElement).value)} />
        </div>
        <div class="fld">
          <label>Вес, кг</label>
          <input type="number" min="30" max="250" value={w} onInput={(e) => setW((e.target as HTMLInputElement).value)} />
        </div>
        <div class="fld">
          <label>Рост, см</label>
          <input type="number" min="120" max="220" value={h} onInput={(e) => setH((e.target as HTMLInputElement).value)} />
        </div>
      </div>

      <div class="frow2">
        <div class="fld">
          <label>Цель</label>
          <select value={goal} onChange={(e) => setGoal((e.target as HTMLSelectElement).value)}>
            {GOALS.map(([id, l]) => (
              <option key={id} value={id}>
                {l}
              </option>
            ))}
          </select>
        </div>
        {goal === 'sport' && (
          <div class="fld">
            <label>Вид спорта</label>
            <select value={sport} onChange={(e) => setSport((e.target as HTMLSelectElement).value)}>
              {SPORTS.map(([id, l]) => (
                <option key={id} value={id}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        )}
        <div class="fld">
          <label>Опыт</label>
          <select value={lvl} onChange={(e) => setLvl((e.target as HTMLSelectElement).value)}>
            {LVLS.map(([id, l]) => (
              <option key={id} value={id}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div class="fld">
          <label>Дней в неделю</label>
          <select value={days} onChange={(e) => setDays((e.target as HTMLSelectElement).value)}>
            {[2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div class="fld">
          <label>Где тренируюсь</label>
          <select value={place} onChange={(e) => setPlace((e.target as HTMLSelectElement).value)}>
            <option value="gym">Зал</option>
            <option value="home">Дома</option>
          </select>
        </div>
        <div class="fld">
          <label>Бытовая активность</label>
          <select value={act} onChange={(e) => setAct((e.target as HTMLSelectElement).value)}>
            {ACTS.map(([id, l]) => (
              <option key={id} value={id}>
                {l}
              </option>
            ))}
          </select>
        </div>
      </div>

      <button class="btn block" onClick={submit}>
        🎯 Подобрать программу и калории
      </button>

      {rec && recProg && (
        <div class="pcard hot" style="margin-top:14px">
          <h3>🎯 Твоя программа: {recProg.name}</h3>
          <div class="pcmeta">
            <span class="tag">{recProg.cat.map((c) => CATEGORY_LABELS[c]).join(' · ')}</span>
            <span class="tag">{recProg.lv}</span>
            <span class="tag">{recProg.daysN} дн/нед</span>
          </div>
          <p class="pcdesc">{recProg.desc}</p>
          <p class="caption" style="margin-top:8px">
            Норма калорий: {fmt(norm.k)} ккал · Б {fmt(norm.p)} · Ж {fmt(norm.f)} · У {fmt(norm.c)}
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
              🚀 Начать программу
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

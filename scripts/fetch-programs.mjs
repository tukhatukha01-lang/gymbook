// GDEAR-style program enricher: liftosaur (GitHub, MIT) → структура программ GymBook.
// Reddit r/Fitness закрыт антиботом (403), liftosaur содержит те же программы в Markdown.
// Запуск: node scripts/fetch-programs.mjs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'src', 'data', 'programs-external.json');
const CACHE_DIR = path.join(process.env.TEMP || process.env.TMP || '.', 'opencode', 'gdear', 'programs');
const BASE = 'https://raw.githubusercontent.com/astashov/liftosaur/master/programs/builtin/';
const UA = 'GymBook/2.0 (data enrichment)';

// Курируемый список известных программ (качество важнее количества).
const FILES = [
  'basicBeginner.md', 'metallicadpappl.md', 'gzclp.md', 'ss1.md', 'ss2.md', 'ss3.md',
  'coolcicada-ppl.md', 'ice-cream-fitness-5x5.md', 'phul.md', 'phat.md', 'nsuns.md',
  'madcow.md', 'texasmethod.md', 'the531bbb.md', 'candito-6-week.md', 'gzcl-general-gainz.md',
  'shortcut-to-size.md', 'recommended-routine.md',
];

// Английское название → { ru, eq }. Нет в словаре — остаётся как есть.
const EXMAP = {
  'squat': { ru: 'Приседания со штангой', eq: 'bar' },
  'front squat': { ru: 'Приседания фронтальные', eq: 'bar' },
  'bench press': { ru: 'Жим штанги лёжа', eq: 'bar' },
  'incline bench press': { ru: 'Жим гантелей на наклонной', eq: 'db' },
  'dumbbell bench press': { ru: 'Жим гантелей лёжа', eq: 'db' },
  'overhead press': { ru: 'Жим штанги стоя', eq: 'bar' },
  'military press': { ru: 'Жим штанги стоя', eq: 'bar' },
  'deadlift': { ru: 'Становая тяга', eq: 'bar' },
  'romanian deadlift': { ru: 'Румынская тяга', eq: 'bar' },
  'bent over row': { ru: 'Тяга штанги в наклоне', eq: 'bar' },
  'barbell row': { ru: 'Тяга штанги в наклоне', eq: 'bar' },
  'lat pulldown': { ru: 'Тяга верхнего блока', eq: 'cable' },
  'seated row': { ru: 'Тяга горизонтального блока', eq: 'cable' },
  'cable row': { ru: 'Тяга горизонтального блока', eq: 'cable' },
  'face pull': { ru: 'Тяга к лицу', eq: 'cable' },
  'hammer curl': { ru: 'Молотковые сгибания', eq: 'db' },
  'bicep curl': { ru: 'Подъём гантелей на бицепс', eq: 'db' },
  'barbell curl': { ru: 'Подъём штанги на бицепс', eq: 'bar' },
  'triceps pushdown': { ru: 'Разгибания на трицепс на блоке', eq: 'cable' },
  'triceps extension': { ru: 'Французский жим', eq: 'bar' },
  'lateral raise': { ru: 'Махи гантелями в стороны', eq: 'db' },
  'chin up': { ru: 'Подтягивания', eq: 'bw' },
  'pull up': { ru: 'Подтягивания', eq: 'bw' },
  'dips': { ru: 'Отжимания на брусьях', eq: 'bw' },
  'push up': { ru: 'Отжимания', eq: 'bw' },
  'leg press': { ru: 'Жим ногами', eq: 'mach' },
  'leg curl': { ru: 'Сгибания ног', eq: 'mach' },
  'leg extension': { ru: 'Разгибания ног', eq: 'mach' },
  'calf raise': { ru: 'Подъёмы на носки стоя', eq: 'mach' },
  'hip thrust': { ru: 'Ягодичный мост со штангой', eq: 'bar' },
  'cable fly': { ru: 'Сведение в кроссовере', eq: 'cable' },
  'pec deck': { ru: 'Сведение в кроссовере', eq: 'cable' },
  'machine chest press': { ru: 'Жим в тренажёре', eq: 'mach' },
  'dumbbell shoulder press': { ru: 'Жим гантелей сидя', eq: 'db' },
  'seated dumbbell press': { ru: 'Жим гантелей сидя', eq: 'db' },
  'skullcrusher': { ru: 'Французский жим', eq: 'bar' },
  'lying leg curl': { ru: 'Сгибания ног', eq: 'mach' },
  'standing calf raise': { ru: 'Подъёмы на носки стоя', eq: 'mach' },
  'seated calf raise': { ru: 'Подъёмы на носки сидя', eq: 'mach' },
  'hanging leg raise': { ru: 'Подъёмы ног в висе', eq: 'bw' },
  'stiff leg deadlift': { ru: 'Румынская тяга', eq: 'bar' },
  'sumo deadlift': { ru: 'Становая тяга', eq: 'bar' },
  'hack squat': { ru: 'Жим ногами', eq: 'mach' },
  'shrug': { ru: 'Шраги с гантелями', eq: 'db' },
  'back extension': { ru: 'Гиперэкстензия', eq: 'bw' },
  'bench press close grip': { ru: 'Жим узким хватом', eq: 'bar' },
  'close grip bench press': { ru: 'Жим узким хватом', eq: 'bar' },
};
const REF_SCHEME = {
  t1: { sets: 5, minR: 3, maxR: 6 },
  t2: { sets: 3, minR: 10, maxR: 13 },
  t3: { sets: 3, minR: 15, maxR: 18 },
  main: { sets: 3, minR: 5, maxR: 8 },
};

const roundHalf = (x) => Math.round(x * 2) / 2;
const lbToKg = (lb) => roundHalf(lb * 0.4536);

function frontmatter(txt) {
  const m = txt.match(/^---\n([\s\S]*?)\n---/);
  if (!m) return {};
  const body = m[1];
  const get = (k) => (body.match(new RegExp('^' + k + ':\\s*"?(.*?)"?\\s*$', 'm')) || [])[1] || null;
  return { name: get('name'), desc: get('shortDescription') || get('description'), url: get('url'), frequency: get('frequency'), goal: get('goal') };
}

function parseScheme(s) {
  let sets = 0;
  let baseReps = 0;
  let amrap = false;
  for (const part of s.split(',')) {
    const m = part.match(/(\d+)\s*x\s*(\d+)\s*(\+)?/i);
    if (!m) continue;
    sets += +m[1];
    baseReps = Math.max(baseReps, +m[2]);
    if (m[3]) amrap = true;
  }
  if (!sets || !baseReps) return null;
  return { sets, minR: baseReps, maxR: amrap ? baseReps + 3 : baseReps };
}

function mapExercise(rawName, eqHint) {
  const key = rawName.toLowerCase().replace(/\s+/g, ' ').trim();
  const hit = EXMAP[key];
  let name = hit ? hit.ru : rawName.trim();
  let eq = eqHint || (hit ? hit.eq : 'bar');
  if (!eqHint && !hit) {
    if (/dumbbell/i.test(rawName)) eq = 'db';
    else if (/cable|pulldown|pushdown/i.test(rawName)) eq = 'cable';
    else if (/machine/i.test(rawName)) eq = 'mach';
    else if (/chin up|pull up|dip|push up|bodyweight/i.test(rawName)) eq = 'bw';
  }
  return { n: name, en: rawName.trim(), eq };
}

function parseProgram(txt) {
  const meta = frontmatter(txt);
  const blocks = [...txt.matchAll(/```[a-z]*\n([\s\S]*?)```/g)].map((m) => m[1]);
  const code = blocks[0] || '';
  let shared = REF_SCHEME.main;
  const days = [];
  const seen = new Set();
  let cur = null;

  for (const rawLine of code.split('\n')) {
    const line = rawLine.split('//')[0].trim();
    if (!line) continue;
    if (line.startsWith('# ') && !line.startsWith('## ')) continue; // недели пропускаем
    if (line.startsWith('## ')) {
      const dn = line.slice(3).trim();
      if (!seen.has(dn)) {
        seen.add(dn);
        cur = { n: dn, ex: [] };
        days.push(cur);
      } else {
        cur = null; // дубликат воркаута между неделями — пропускаем
      }
      continue;
    }
    if (!cur) continue;

    // строка-схема: "main / used: none / 2x5, 1x5+"
    if (/^main\s*\//i.test(line)) {
      const sc = parseScheme(line);
      if (sc) shared = sc;
      continue;
    }

    let text = line.replace(/^(acc|power|t1|t2|t3|main|t[23]_[a-z]+):\s*/i, '');
    if (!text.includes('/')) continue;
    const segs = text.split('/').map((s) => s.trim());
    let rawName = segs[0].replace(/\[[^\]]*\]/g, '').trim();
    if (!rawName || rawName.length < 2 || /used:|progress:/i.test(rawName)) continue;
    if (/_/.test(rawName) || /^(power|main|t[123])$/i.test(rawName)) continue; // служебные токены

    let eqHint = null;
    let name = rawName;
    const dm = name.match(/^(.*?),\s*(dumbbell|cable|machine|barbell)\s*$/i);
    if (dm) {
      name = dm[1];
      eqHint = { dumbbell: 'db', cable: 'cable', machine: 'mach', barbell: 'bar' }[dm[2].toLowerCase()];
    }

    let scheme = null;
    let weight = null;
    for (const s of segs.slice(1)) {
      if (!scheme && /\d+\s*x\s*\d+/i.test(s)) scheme = parseScheme(s);
      if (weight == null) {
        const wm = s.match(/(\d+(?:\.\d+)?)\s*(lb|kg)/i);
        if (wm) weight = wm[2].toLowerCase() === 'lb' ? lbToKg(+wm[1]) : roundHalf(+wm[1]);
      }
    }
    if (!scheme) {
      const ref = segs.slice(1).join(' ').match(/\.\.\.(main|t1|t2|t3)/i);
      if (ref) scheme = ref[1].toLowerCase() === 'main' ? shared : REF_SCHEME[ref[1].toLowerCase()];
    }
    if (!scheme) continue;

    const mapped = mapExercise(name, eqHint);
    cur.ex.push({ ...mapped, sets: scheme.sets, minR: scheme.minR, maxR: scheme.maxR, w: weight == null ? 0 : weight });
  }

  const cleanDays = days.filter((d) => d.ex.length >= 2);
  if (cleanDays.length < 2) return null;
  return {
    id: meta.name ? meta.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : 'prog',
    name: meta.name || 'Программа',
    desc: (meta.desc || '').trim(),
    url: meta.url || null,
    freq: meta.frequency ? +meta.frequency : null,
    goal: meta.goal || null,
    days: cleanDays,
  };
}

async function fetchFile(f) {
  const cache = path.join(CACHE_DIR, f);
  if (fs.existsSync(cache)) return fs.readFileSync(cache, 'utf8');
  const res = await fetch(BASE + f, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const txt = await res.text();
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  fs.writeFileSync(cache, txt);
  return txt;
}

const out = [];
for (const f of FILES) {
  try {
    const txt = await fetchFile(f);
    const prog = parseProgram(txt);
    if (!prog) {
      console.warn(`  ${f}: пропущено (не распознана структура)`);
      continue;
    }
    const exCount = prog.days.reduce((a, d) => a + d.ex.length, 0);
    out.push(prog);
    console.log(`  ${f}: «${prog.name}» — ${prog.days.length} дней, ${exCount} упражнений`);
  } catch (e) {
    console.warn(`  ${f}: ошибка — ${e.message}`);
  }
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out));
const kb = (fs.statSync(OUT).size / 1024).toFixed(1);
console.log(`\n  итого: ${out.length} программ → ${path.relative(ROOT, OUT)} (${kb} KB)`);
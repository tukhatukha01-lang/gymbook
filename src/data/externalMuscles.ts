// Группы мышц для встроенных внешних программ (17 JSON, 260 слотов).
// В JSON у слотов есть русское имя `n` и английское `en`, но нет группы мышц.
// Ключ карты — именно `n`: лог приложения хранит название упражнения (`LogItem.n`),
// поэтому резолвер ищет по нему, а не по английскому `en`.
// Карта статическая намеренно: импорт programs-external.json в основной бандл добавлял
// ~35 кБ (каталог и так грузится лениво на экране «Программы»). Здесь 67 записей.
// Синхронность с JSON проверяет tests/programs.test.ts: каждое имя существует в каталоге,
// покрытие — не меньше 60 из 70 уникальных имён.
// Группы совпадают с LIB (`src/data/programs.ts`), чтобы карточка не смешивала таксономии.

const BY_NAME: Record<string, string> = {
  'Жим гантелей на наклонной': 'Грудь',
  'Жим ногами': 'Ноги',
  'Жим узким хватом': 'Руки',
  'Жим штанги лёжа': 'Грудь',
  'Жим штанги стоя': 'Плечи',
  'Махи гантелями в стороны': 'Плечи',
  'Молотковые сгибания': 'Руки',
  'Подтягивания': 'Спина',
  'Подъём гантелей на бицепс': 'Руки',
  'Подъёмы на носки сидя': 'Ноги',
  'Подъёмы на носки стоя': 'Ноги',
  'Подъёмы ног в висе': 'Кор',
  'Приседания со штангой': 'Ноги',
  'Приседания фронтальные': 'Ноги',
  'Разгибания на трицепс на блоке': 'Руки',
  'Разгибания ног': 'Ноги',
  'Румынская тяга': 'Ноги',
  'Сгибания ног': 'Ноги',
  'Становая тяга': 'Спина',
  'Тяга верхнего блока': 'Спина',
  'Тяга горизонтального блока': 'Спина',
  'Тяга к лицу': 'Плечи',
  'Тяга штанги в наклоне': 'Спина',
  'Французский жим': 'Руки',
  'Шраги с гантелями': 'Спина',
  'Ab Wheel': 'Кор',
  'abdom': 'Кор',
  'Back Extension, Bodyweight': 'Спина',
  'Bent Over One Arm Row': 'Спина',
  'Bicep Curl, EZ Bar': 'Руки',
  'Cable Crunch': 'Кор',
  'calf': 'Ноги',
  'Calf Press on Leg Press': 'Ноги',
  'Chest Dip': 'Грудь',
  'Chest Fly': 'Грудь',
  'Clean': 'Ноги',
  'Crunch': 'Кор',
  'Good Morning': 'Ноги',
  'hyp: Bent Over One Arm Row': 'Спина',
  'hyp: Cable Kickback': 'Руки',
  'hyp: Calf Press on Leg Press': 'Ноги',
  'hyp: Chest Press, Leverage Machine': 'Грудь',
  'hyp: Concentration Curl': 'Руки',
  'hyp: Hack Squat': 'Ноги',
  'hyp: Incline Bench Press': 'Грудь',
  'hyp: Incline Chest Fly': 'Грудь',
  'hyp: Incline Curl': 'Руки',
  'hyp: Kneeling Pulldown': 'Спина',
  'hyp: Lat Pulldown': 'Спина',
  'hyp: Lateral Raise': 'Плечи',
  'hyp: Leg Extension': 'Ноги',
  'hyp: Leg Press': 'Ноги',
  'hyp: Lying Leg Curl': 'Ноги',
  'hyp: Overhead Press': 'Плечи',
  'hyp: Preacher Curl, EZ Bar': 'Руки',
  'hyp: Romanian Deadlift': 'Ноги',
  'hyp: Seated Calf Raise': 'Ноги',
  'hyp: Seated Leg Curl': 'Ноги',
  'hyp: Seated Row': 'Спина',
  'hyp: Triceps Extension': 'Руки',
  'hyp: Triceps Pushdown': 'Руки',
  'hyp: Upright Row': 'Плечи',
  'Incline Curl': 'Руки',
  'Lunge': 'Ноги',
  'Power Clean': 'Ноги',
  'Seated Leg Curl': 'Ноги',
  'Shoulder Press': 'Плечи',
};

const MAP = new Map<string, string>(Object.entries(BY_NAME));

/** Группа мышц для имени упражнения из внешней программы; undefined — неизвестно. */
export function externalMuscle(name: string): string | undefined {
  return MAP.get(name);
}

/** Для тестов и диагностики: сколько имён внешних программ получили группу. */
export const EXTERNAL_MUSCLES = MAP;

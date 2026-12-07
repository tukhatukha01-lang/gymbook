// Компоненты: TopBar, BottomNav, BottomSheet, ExerciseSheet, FoodPicker, TextFoodSheet, RestTimer, Segmented, Ring.
// Ключи вида `top.*`, `nav.*`, `sheet.*`, `ex.*`, `picker.*`, `textfood.*`, `timer.*`, `seg.*`, `ring.*`.

export const componentsRu: Record<string, string> = {
  // TopBar
  'top.toggleTheme': 'Переключить тему',
  'top.themeTitle': 'Тема оформления',
  'top.settings': 'Настройки',
  'top.settingsAndData': 'Настройки и данные',

  // BottomNav
  'nav.home': 'Главная',
  'nav.work': 'Тренировка',
  'nav.prog': 'Программы',
  'nav.food': 'Питание',
  'nav.stat': 'Прогресс',
  'nav.sections': 'Разделы приложения',

  // ExerciseSheet
  'ex.warmup': 'Разминка к {weight} кг',
  'ex.kg': 'кг',
  'ex.reps': 'повт',
  'ex.repsCount': '{n} повт',
  'ex.plates': 'Блины',
  'ex.perSide': 'На сторону: {list} кг',
  'ex.barOnly': 'Только гриф',
  'ex.total': 'итого {weight} кг',
  'ex.recentResults': 'Последние результаты',
  'ex.oneRm': '1ПМ ≈ {value} кг',
  'ex.noResults': 'Пока нет записей',
  'ex.restAfter': 'Отдых после упражнения',
  'ex.defaultRest': 'По умолчанию ({rest} с)',
  'ex.sec': '{s} с',
  'ex.noTimer': 'Без таймера',
  'ex.close': 'Закрыть',
  'ex.note': 'Заметка к упражнению',
  'ex.notePlaceholder': 'Например: следить за поясницей, хват чуть шире',
  'ex.swapTitle': 'Заменить на сегодня',
  'ex.swapHint': 'Программа не меняется — замена только для этой тренировки.',
  'ex.swapNone': 'Подходящих замен в библиотеке нет',
  'ex.swapRevert': 'Вернуть исходное упражнение',
  'ex.warmupTimer': 'Таймер разминки',
  'ex.startWarm': 'Запустить таймер разминки на {sec} с',
  'ex.secShort': 'с',
  'ex.stopWarm': 'Стоп',

  // FoodPicker
  'picker.searchPlaceholder': 'Поиск продукта…',
  'picker.empty': 'Ничего не найдено',
  'picker.kcal': '{kcal} ккал',
  'picker.per100': '{kcal} ккал на 100 г',
  'picker.grams': 'грамм',
  'picker.add': 'Добавить',
  'picker.other': '← Другой продукт',

  // TextFoodSheet
  'textfood.title': '✍️ Быстрый ввод текстом',
  'textfood.breakfast': 'Завтрак',
  'textfood.lunch': 'Обед',
  'textfood.dinner': 'Ужин',
  'textfood.snack': 'Перекус',
  'textfood.placeholder': 'Например: 2 яйца, 100г гречки и банан',
  'textfood.parse': '🔍 Разобрать',
  'textfood.notFound': 'не найдено',
  'textfood.gramsKcal': '{g} г · {kcal} ккал',
  'textfood.found': 'Найдено: {matched} из {total}',
  'textfood.addMatched': 'Добавить найденное ({matched})',

  // RestTimer
  'timer.rest': 'Отдых',
  'timer.add15': '+15 с',
  'timer.add30': '+30 с',
  'timer.add60': '+60 с',
  'timer.stop': 'Остановить таймер',

  // Segmented
  'seg.period': 'Период',

  // Ring
  'ring.goal': 'цель {goal}',
  'ex.trend': 'Прогресс упражнения',
  'ex.rmTable': 'Расчётный вес на повторы',
};

export const componentsEn: Record<string, string> = {
  // TopBar
  'top.toggleTheme': 'Switch theme',
  'top.themeTitle': 'Appearance theme',
  'top.settings': 'Settings',
  'top.settingsAndData': 'Settings and data',

  // BottomNav
  'nav.home': 'Home',
  'nav.work': 'Workout',
  'nav.prog': 'Programs',
  'nav.food': 'Nutrition',
  'nav.stat': 'Progress',
  'nav.sections': 'App sections',

  // ExerciseSheet
  'ex.warmup': 'Warm-up to {weight} kg',
  'ex.kg': 'kg',
  'ex.reps': 'reps',
  'ex.repsCount': '{n} reps',
  'ex.plates': 'Plates',
  'ex.perSide': 'Per side: {list} kg',
  'ex.barOnly': 'Bar only',
  'ex.total': 'total {weight} kg',
  'ex.recentResults': 'Recent results',
  'ex.oneRm': '1RM ≈ {value} kg',
  'ex.noResults': 'No entries yet',
  'ex.restAfter': 'Rest after exercise',
  'ex.defaultRest': 'Default ({rest} s)',
  'ex.sec': '{s} s',
  'ex.noTimer': 'No timer',
  'ex.close': 'Close',
  'ex.note': 'Exercise note',
  'ex.notePlaceholder': 'For example: watch your lower back, grip a bit wider',
  'ex.swapTitle': 'Swap for today',
  'ex.swapHint': 'The program stays the same — this swap is for this workout only.',
  'ex.swapNone': 'No suitable swaps in the library',
  'ex.swapRevert': 'Restore the original exercise',
  'ex.warmupTimer': 'Warm-up timer',
  'ex.startWarm': 'Start a {sec} s warm-up timer',
  'ex.secShort': 's',
  'ex.stopWarm': 'Stop',

  // FoodPicker
  'picker.searchPlaceholder': 'Search food…',
  'picker.empty': 'Nothing found',
  'picker.kcal': '{kcal} kcal',
  'picker.per100': '{kcal} kcal per 100 g',
  'picker.grams': 'grams',
  'picker.add': 'Add',
  'picker.other': '← Another food',

  // TextFoodSheet
  'textfood.title': '✍️ Quick text entry',
  'textfood.breakfast': 'Breakfast',
  'textfood.lunch': 'Lunch',
  'textfood.dinner': 'Dinner',
  'textfood.snack': 'Snack',
  'textfood.placeholder': 'For example: 2 eggs, 100 g buckwheat and a banana',
  'textfood.parse': '🔍 Parse',
  'textfood.notFound': 'not found',
  'textfood.gramsKcal': '{g} g · {kcal} kcal',
  'textfood.found': 'Found: {matched} of {total}',
  'textfood.addMatched': 'Add found ({matched})',

  // RestTimer
  'timer.rest': 'Rest',
  'timer.add15': '+15 s',
  'timer.add30': '+30 s',
  'timer.add60': '+60 s',
  'timer.stop': 'Stop timer',

  // Segmented
  'seg.period': 'Period',

  // Ring
  'ring.goal': 'goal {goal}',
  'ex.trend': 'Exercise progress',
  'ex.rmTable': 'Estimated weight per rep count',
};

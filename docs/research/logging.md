# Конкурентный анализ: логгирование тренировок
## Hevy · Strong · FitNotes · Gravitus · Simple Workout Log

**Проект:** GymBook — офлайн PWA-дневник тренировок (Preact + localStorage, без аккаунта и сервера).
**Зона:** логгирование подходов, routines/программы, история и статистика, дизайн-система, монетизация, жалобы пользователей.
**Дата:** 7 декабря 2026. **Статус:** исследование завершено, файл — вход для продуктовых решений.

---

## 0. Метод и границы

Собрано из четырёх независимых типов источников:

1. **Официальные сайты и help-документация** приложений (Hevy, Strong, FitNotes, Gravitus, Simple Workout Log) — функциональность, free/Pro-лимиты, цены.
2. **Страницы App Store / Google Play** — описания, рейтинги, число оценок, свежие обновления.
3. **Отзывы App Store через RSS-ленту** (последние ~500 отзывов на приложение): Hevy — 500, Strong — 500, Gravitus — 297. Это «сырые» пользовательские формулировки, по ним считалась доля низких оценок и собирались цитаты.
4. **Reddit** (r/Hevy, r/strongapp, r/Fitness, r/workout, r/beginnerfitness, r/bodyweightfitness и др.) — 794 комментария по запросам «hevy app», «strong app workout», «fitnotes», «hevy vs strong», «strong app subscription», «hevy rest timer», «hevy export», «strong app sync». Прямой доступ к reddit.com из исследовательской среды блокируется (HTTP 403), поэтому использовалось зеркало PullPush API; ссылки ведут на оригинальные permalink-и Reddit.

**Ограничения, которые важно знать:**
- Выборка отзывов — «последние», а не все исторические; она показывает **свежее** настроение (например, у Strong — волну недовольства после редизайна 6.0), но не полную картину за 5 лет.
- Скриншоты App Store были скачаны, но модель не может их визуально просматривать (нет image-входа). Раздел о визуальном языке построен на **измеренной палитре скриншотов** (скрипт на Pillow) + описаниях самих пользователей и официальных страницах. Это честно помечено в разделе 8.
- Цены — US-регион App Store/сайтов, на декабрь 2026; в других регионах отличаются.
- Tap-count — реконструкция потока по документации и отзывам; точное число тапов в конкретной сборке может отличаться на 1.

**Что уже есть в GymBook (сверка по коду):** `src/ui/screens/Workout.tsx`, `src/ui/components/ExerciseSheet.tsx`, `src/domain/progression.ts`, `src/data/backup.ts`, `src/styles/tokens.css`. Это нужно, чтобы не предлагать то, что уже сделано: у GymBook есть предзаполнение полей, подсказка прогрессии, автостарт таймера отдыха, настройка отдыха по упражнению, калькулятор блинов и разминки, JSON-бэкап с импортом и слиянием, недельный объём, топ-5 PR, календарь и история. **Нет**: детализации по подходам, live-PR, графика по упражнению, CSV-экспорта, заметок к упражнениям, целей, итогового экрана тренировки.

---

## 1. Резюме

- Категория сошлась к одному «золотому циклу»: **прошлые значения уже стоят в полях → один тап «готово» → автоматически стартует таймер отдыха**. Всё остальное (графики, PR, соцфид, программы) навешивается вокруг этого цикла. Hevy и Gravitus прямо продают это как «2-tap logging» / «log a set in a tap».
- **Hevy** — лидер по бесплатному тиру и скорости итераций: 4 рутины, 7 кастомных упражнений, графики за 3 месяца бесплатно; Pro $2.99/мес, $23.99/год, $74.99 lifetime. Сила — поток логгирования, календарь, PR-трофеи, мышечные графики. Слабость — соцфид и аккаунт как центр продукта, «современный» воздушный UI, периодические глюки часов, ультиматум по согласию на обработку health-данных (декабрь 2026).
- **Strong** — эталон «табличной» плотности и скорости, но пережил болезненный редизайн 6.0: часовой sync годами теряет подходы, базовая аналитика за пейволлом, 3 шаблона на free. Свежая выборка отзывов: **35,6% оценок ≤3★** — это самая проблемная зона категории.
- **FitNotes** — ближайший идейный родственник GymBook: Android-only, бесплатно, без рекламы, без аккаунта, «No data collected», локальный бэкап-файл, CSV-экспорт, 13 типов графиков по упражнению, estimated/actual RM, тёмная тема только в 2025 (!). Слабость — устаревшая навигация и «тяжёлые» сценарии (4 нажатия, чтобы вернуться к тренировке, нет массового удаления подходов, нет нескольких сессий в день).
- **Gravitus** — сильнейшая эстетика «силового» трекера: почти чёрный фон, красные PR-бейджи, plate math, strength score, live-PR. Но история продукта — череда пейволлов на базовое (таймер отдыха стал платным в 2023) и облачная зависимость («stuck on loading initial data»).
- **Simple Workout Log** — минимализм 2012 года: быстрый ввод, история, графики, бэкапы; монетизация — реклама + разовый PRO-ключ. Подтверждает спрос на «просто лог, без комьюнити».
- **Главный вывод для GymBook:** не догонять по фичам, а занять позицию «самый быстрый и надёжный локальный лог + честная аналитика без пейволла». Три боли, которые можно закрыть без сервера: потеря/привязка данных, пейволл на базовое, перегруженный UI. Все три — прямое следствие архитектуры конкурентов (аккаунт + облако + подписка), а не их небрежности.

---

## 2. Источники

| # | Источник | URL | Что взято |
|---|---|---|---|
| 1 | Hevy — официальный сайт | https://www.hevyapp.com/ | Позиционирование, free, платформы |
| 2 | Hevy — список фич | https://www.hevyapp.com/features/ | Каталог возможностей (логгирование, прогресс, соц) |
| 3 | Hevy vs Strong (24 категории) | https://www.hevyapp.com/compare/strong/ | Тапы, free-лимиты, таймеры, экспорт, офлайн |
| 4 | Hevy — App Store | https://apps.apple.com/us/app/hevy-workout-tracker-gym-log/id1458862350 | Описание, Pro-фичи, рейтинг 4.9 / 108K |
| 5 | Hevy — Google Play | https://play.google.com/store/apps/details?id=com.hevy | Android-присутствие, рейтинг |
| 6 | Hevy — лента отзывов (RSS) | https://itunes.apple.com/us/rss/customerreviews/id=1458862350/sortBy=mostRecent/json | 500 отзывов, цитаты |
| 7 | Strong — официальный сайт | https://www.strong.app/ | Позиционирование, фичи, «Strong Accounts are Free Forever» |
| 8 | Strong — App Store | https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577 | Free/Pro-лимиты, цены, описание |
| 9 | Strong — Google Play | https://play.google.com/store/apps/details?id=io.strongapp.strong | Android-версия, рейтинг |
| 10 | Strong — лента отзывов (RSS) | https://itunes.apple.com/us/rss/customerreviews/id=464254577/sortBy=mostRecent/json | 500 отзывов, 178 низких |
| 11 | FitNotes — сайт | https://www.fitnotesapp.com/ | «Free, no ads, Android only» |
| 12 | FitNotes — Workout Tracking | https://www.fitnotesapp.com/workout_tracking/ | Поток записи, поля, комментарии, группы |
| 13 | FitNotes — Progress Tracking | https://www.fitnotesapp.com/progress_tracking/ | История, 13 графиков, estimated/actual RM, goals |
| 14 | FitNotes — Settings / Data | https://www.fitnotesapp.com/settings/ | Бэкап/восстановление, CSV, тёмная тема |
| 15 | FitNotes — Version 25 | https://www.fitnotesapp.com/release_25/ | Тёмная тема и авто-бэкап спустя 11 лет |
| 16 | FitNotes — Google Play | https://play.google.com/store/apps/details?id=com.github.jamesgay.fitnotes | 4.8 / 31.7K, 1M+ установок, «No data collected» |
| 17 | Gravitus — сайт | https://gravitus.com/ | Live-PR, plate math, strength score, программы |
| 18 | Gravitus — Pro | https://gravitus.com/pro/ | $9.99/мес, $59.99/год, $149.99 lifetime |
| 19 | Gravitus — App Store | https://apps.apple.com/us/app/id965383840 | 4.8 / 3.4K, описание потока |
| 20 | Gravitus — лента отзывов (RSS) | https://itunes.apple.com/us/rss/customerreviews/id=965383840/sortBy=mostRecent/json | 297 отзывов, пейволл-история |
| 21 | Simple Workout Log — Google Play | https://play.google.com/store/apps/details?id=com.selahsoft.workoutlog | 4.9 / 15.6K, 500K+, «Contains ads» |
| 22 | Simple Workout Log — сайт | http://www.simpleworkoutlog.com/ | Фичи, «works without a data connection» |
| 23 | Simple Workout Log — FAQ | http://www.simpleworkoutlog.com/faq | Поток, бэкапы, Excel-экспорт |
| 24 | Reddit — r/bodyweightfitness, «data held hostage» | https://www.reddit.com/r/bodyweightfitness/comments/1mz504n/anyone_else_feel_like_their_workout_data_is_being/ | Владение данными |
| 25 | Reddit — r/strongapp, «Cancelled my subscription» | https://www.reddit.com/r/strongapp/comments/147svtc/cancelled_my_subscription/jnxh1aw/ | Плотность UI, сравнение с Liftin |
| 26 | Reddit — r/strongapp, «Hevy vs Strong» | https://www.reddit.com/r/strongapp/comments/1im2bn8/hevy_vs_strong/mc5bwsr/ | Реальный опыт перехода, PR, таймеры |
| 27 | Reddit — r/strongapp, «Features Strong has over Hevy» | https://www.reddit.com/r/strongapp/comments/1t6o7yy/what_are_the_features_that_strong_has_over_hevy/ol81ai5/ | $99 lifetime, «no social media» |
| 28 | Reddit — r/Hevy, «driving me crazy» | https://www.reddit.com/r/Hevy/comments/1m0h8xp/this_app_has_been_driving_me_crazy/n3awvua/ | Глюки синхронизации часов |
| 29 | Reddit — r/Hevy, feature request megathread | https://www.reddit.com/r/Hevy/comments/1n6ohrp/feature_request_megathread/nc1yrbe/ | Разминочные таймеры, перенос статистики |
| 30 | Reddit — r/workout, «How do you track progress» | https://www.reddit.com/r/workout/comments/1p1aev5/lifters_how_do_you_track_your_progress/npoq0u5/ | «Просто чекбокс» как суть логгирования |
| 31 | Reddit — r/workout, запрос импорта данных | https://www.reddit.com/r/workout/comments/1p4fy5g/question_for_lifters_who_log_their_workouts_i/nqboxue/ | Импорт из других приложений |
| 32 | Reddit — r/strongapp, «Is Strong worth premium» | https://www.reddit.com/r/strongapp/comments/1t57be2/is_strong_worth_premium/okemlex/ | Нет Dynamic Island/Live Activities, медленные апдейты |
| 33 | Reddit — r/PlanetFitnessMembers, free-приложения | https://www.reddit.com/r/PlanetFitnessMembers/comments/1s14597/hey_whats_some_good_totally_free_workout_apps_to/obyax7v/ | Описание free-потока Hevy изнутри |
| 34 | GymBook — репозиторий | https://github.com/tukhatukha01-lang/gymbook | Текущее состояние (README) + код в `src/` |
| 35 | App Store — «GymBook» (сторонний) | https://apps.apple.com/us/app/id650113307 | Побочная находка: коллизия имени |

---

## 3. Сравнительная карта

### 3.1 Доступ, платформы, монетизация

| | **Hevy** | **Strong** | **FitNotes** | **Gravitus** | **Simple Workout Log** | **GymBook (сейчас)** |
|---|---|---|---|---|---|---|
| Платформы | iOS, Android, Apple Watch, Wear OS, Web | iOS, Android, Apple Watch | Android | iOS, Android, Apple Watch, web-профили | Android + web | PWA (iOS/Android/десктоп) |
| Аккаунт | Обязателен (email/Apple/Google) | Обязателен (email/Apple/Google/Facebook) | **Нет** | Обязателен | Не обязателен для локального режима; есть облачный | **Нет** |
| Облако/синк | Да, мультидевайс | Да (Strong Cloud) | **Нет** (только Google Backup в v25) | Да | Опционально (cloud backup) | **Нет**, только локально |
| Офлайн | Почти всё работает, синк позже | Почти всё, синк позже | Полностью | Исторически зависел от сервера | Полностью | Полностью |
| Реклама | Нет | Нет | Нет | Нет | **Есть** (PRO-ключ убирает) | Нет |
| Цена | $2.99/мес · $23.99/год · $74.99 lifetime | $4.99/мес · $29.99/год · $99.99 lifetime | Бесплатно; Supporter (разово) | $9.99/мес · $59.99/год · $149.99 lifetime | Бесплатно + разовый PRO-ключ | Бесплатно |
| Free-лимиты | 4 рутины · 7 кастомных упражнений · графики за 3 мес | **3 рутины** · графики только в Pro · plate calc в Pro | Практически без лимитов | Пейволл на таймер отдыха (2023), часть графиков/аналитики | Реклама | — |
| Рейтинг | 4.9 (108K) | 4.9 App Store (109K), **4.3 Play (40K)** | 4.8 (31.7K), 1M+ | 4.8 (3.4K) | 4.9 (15.6K), 500K+ | — |
| Размер | ~320 МБ (iOS) | ~148 МБ | лёгкое | ~52 МБ | лёгкое | PWA без стора; каталог упражнений — ленивый кэш |

### 3.2 Логгирование, таймер, прошлые результаты

| | **Hevy** | **Strong** | **FitNotes** | **Gravitus** | **SWL** | **GymBook** |
|---|---|---|---|---|---|---|
| Цикл записи | Start empty workout → упражнение → значения уже стоят → чекбокс → таймер | Старт → упражнение → значения → чекбокс | Поля веса/повторов уже стоят → Save → (таймер вручную) | «Log a set in a tap» → авто-таймер | Упражнение → значения → ✓ | Поля стоят → правка если нужно → «Отметить» → таймер |
| Тапов на подход (если не менял) | 1–2 (официально «2-tap») | 2–3 | 1 (Save) | 1 | 2 | **1** |
| Если менять вес | тап по полю → клавиатура/± | тап → клавиатура | тап/± → Save | тап → клавиатура | тап → клавиатура | тап → клавиатура |
| Прошлые значения | В строке упражнения | Prefill + история | Prefill (первый подход прошлой тренировки) + вкладка History | В строке сета | Превью прошлого | Подсказка прогрессии + предзаполнение (но не «прошлый раз» явно) |
| Таймер отдыха | Авто после сета, дефолт на упражнение, правка на лету | Авто; **своё время на каждый сет**; в 6.0 — инлайн у каждого сета | Ручной запуск; дефолт по упражнению | Авто; исторически — платный | Опциональный countdown | Авто, дефолт по упражнению, +30 c, вибро |
| Разминочные подходы | Отдельный тип + warm-up calculator | Тип сета + warm-up calculator | Нет типа, есть комментарий | Warmups с чекбоксами | Нет | Есть warm-up calculator |
| Суперсеты | Да + «smart superset scroll» | Да | Группы с авто-переходом | Да | Да (линковка) | Нет |
| Типы сетов | warm-up / failure / drop | warm-up / failure / drop | только комментарий | warm-up | нет | нет |
| Детализация | по сетам | по сетам | по сетам | по сетам | по сетам | **по упражнению (w×r×s)** |

### 3.3 Программы, история, статистика, PR, данные

| | **Hevy** | **Strong** | **FitNotes** | **Gravitus** | **SWL** | **GymBook** |
|---|---|---|---|---|---|---|
| Программы | 26 сплитов бесплатно + Trainer (Pro) | Нет библиотеки; только свои рутины (3 free) | Рутины с днями, без библиотеки | Программы + AI-билдер (Pro) | Рутины + суперсеты | 13 программ + конструктор + квиз |
| Повторение тренировки | Repeat / copy | Copy | Copy sets из истории | — | Copy previous workout | Нет |
| Календарь | Месяц/год/мультигод, streak | Только месяц | Календарь с фильтрами | Год тренировок, analytics | История по дате | Месяц, без деталей |
| Графики | По упражнению (3 мес free), объём, 1RM, max weight, reps | Только Pro: 1RM, max weight, volume, PR, max reps | **13 типов**, включая Estimated 1RM, Rep Maxes, Weight&Reps | 1RM, rep-max table, volume, weight, strength score | Несколько типов | Недельный объём (бар-чарт) |
| PR | Live-уведомление при сете + трофеи | Только после тренировки (и багует) | Иконка PR у сета + estimated/actual RM | **Live PR-бейдж на сете** | — | Список топ-5 в «Прогрессе» |
| Мышечное распределение | Да (мускул-чарт, sets per muscle) | Нет | Нет | Да (Muscle Engagement) | Нет | Нет (в каталоге есть `m`) |
| Экспорт | CSV (тренировки, замеры) + импорт **только Strong CSV** | CSV (тренировки, замеры), **импорта нет** | CSV + бэкап-файл `.fitnotes` + restore | CSV-экспорт и веб-импорт | Локальный/облачный бэкап, Excel | **JSON-бэкап + импорт + merge** |
| Заметки | К упражнению, к сету | К сету + к упражнению | К сету + к упражнению (Exercise Notes) | К упражнению/сету | К упражнению | **Нет** |
| Замеры тела | Вес, waist, фото | Вес, body fat, калории, замеры | Body Tracker | Вес, замеры | Вес | Только вес |

**Примечание:** в Strong RPE вводится «под reps» — лишний тап; в Hevy RPE в той же строке.

---

## 4. Поток записи подхода: пошагово

### 4.1 Hevy
1. Вкладка Workout → **Start Empty Workout** (или выбрать рутину).
2. **Add Exercise** → поиск/категории (≈450 упражнений с анимациями) → выбрать.
3. Строка сета уже заполнена прошлыми значениями; при необходимости правишь вес/повторы/RPE (вес, повторы и RPE — в одной строке).
4. Тап по **чекбоксу** → сет сохранён, **автоматически стартует таймер отдыха** (дефолт на упражнение, можно менять на лету), всплывает live-PR, если побит рекорд.
5. **Finish** → сводка тренировки (объём, PR, мышечное распределение), запись в календарь и фид.

Официально это «2-tap logging» ([Hevy vs Strong](https://www.hevyapp.com/compare/strong/)), по факту при неизменных значениях — один тап. Пользователь: *«most sets the actual recording is just hitting a check box»* ([r/workout](https://www.reddit.com/r/workout/comments/1p1aev5/lifters_how_do_you_track_your_progress/npoq0u5/)).

### 4.2 Strong
1. Start Workout → выбрать рутину или пустую.
2. Добавить упражнение (~250 в базе) → строка сета с prefill.
3. Вес+повторы — один ввод; **RPE — под «reps», отдельный тап**.
4. Чекбокс → таймер. В 6.0 таймер показывается **у каждого сета** (это ключевая причина оттока, см. 7.6).
5. Finish → 3 варианта завершения (обновить шаблон / не обновлять / …), что само по себе раздражает; PR считается после тренировки.

### 4.3 FitNotes
1. FAB «+» на Home → список категорий/поиск → упражнение.
2. Training Screen: поля Weight/Reps (или Distance/Time) **уже заполнены первым сетом прошлой тренировки**; правишь клавиатурой или кнопками ± (шаг настраивается по упражнению).
3. **Save** → сет в списке. Таймер отдыха **не стартует автоматически** — его надо запустить иконкой часов (дефолт по упражнению задаётся в Exercise Notes). Опция «Mark Sets Complete» превращает экран в чек-лист запланированной тренировки с авто-переходом к следующему упражнению.
4. Вкладки History / Graph — прямо на Training Screen; свайп по прошлым тренировкам.
5. Бэкап — вручную: файл `.fitnotes` через Save/Share; CSV — отдельно ([Settings](https://www.fitnotesapp.com/settings/)).

### 4.4 Gravitus
1. Программа/пустая тренировка → упражнение.
2. Строка сета: прошлые числа, plate math, «сколько нужно для PR».
3. **Один тап** → сет зафиксирован, PR-бейдж, авто-таймер, «strain»/«max»/«trend» в Pro.
4. Финиш → сводка с PR и процентилем силы.

### 4.5 Simple Workout Log
1. Таб Exercise → выбрать упражнение (или Routine → Run).
2. Ввести вес/повторы → **✓**.
3. Свайп на History — история по упражнению; свайп на Graph — график.
4. Бэкап/Excel — через Tools → Import/Export ([FAQ](http://www.simpleworkoutlog.com/faq)). Таймер — опциональный countdown, не авто.

### 4.6 «Золотой цикл» категории

```
[упражнение уже в шаблоне]
        ↓ 0 тапов
поля предзаполнены прошлым результатом
        ↓ 1 тап (если не менял)
сет записан → таймер стартовал → (PR-фидбэк)
        ↓ 1 тап
следующий сет / упражнение
```

Всё, что не встраивается в этот цикл (соцфид, программы, аналитика), у лидеров вынесено **за пределы экрана тренировки** — в отдельные табы. Это ровно тот guardrail, который зафиксирован в ТЗ GymBook: второстепенное — в меню.

---

## 5. Паттерны категории (что повторяется у всех/лидеров)

1. **Prefill + один тап = ядро продукта.** Прошлый результат сам появляется в полях; пользователь только подтверждает. Это одновременно и «прогрессивная перегрузка»: видно, что было в прошлый раз.
2. **Автостарт таймера отдыха — самая любимая фича.** В опросах и тредах её называют «game changer»: *«Best thing the Hevy app gave me was the timer to the next set»* ([r/workout](https://www.reddit.com/r/workout/comments/1s00go8/do_you_use_a_countdown_timer_to_time_rest_periods/obq2el4/)). Поломка/пейволл таймера воспринимается как предательство.
3. **История по упражнению — это и есть «прогресс».** Не общий дашборд, а «это упражнение: прошлые результаты → график → таблица RM» (FitNotes, Hevy, Strong Pro).
4. **PR в момент подхода, а не после.** Hevy (live PR), Gravitus (PR badge) выигрывают эмоционально; Strong считает PR после тренировки и багует — на это жалуются.
5. **Программы = рутина + диапазон повторений + отдых на упражнение.** Hevy добавляет rep ranges и smart superset scroll; Strong — pre-logged RPE; FitNotes — дни внутри рутины.
6. **Календарь — точка входа в историю.** Есть у всех пяти.
7. **Free-тир почти у всех щедрый, но лимиты — «на количестве»:** рутины, кастомные упражнения, глубина графиков. Пейволл на *таймер* или *базовый график* — красная линия, вызывающая отток.
8. **CSV-экспорт есть у всех, импорт — почти ни у кого.** Hevy импортирует только Strong CSV; Strong не импортирует вообще. Это создаёт «lock-in» и страх потерять историю.
9. **Аккаунт/облако = хрупкость.** Часы/сервер/логин ломаются — и пользователь теряет тренировку. Локальные FitNotes/SWL не имеют этого класса отказов.
10. **Соцфид поляризует.** Часть пользователей любит, часть уходит («If you want your workout log to function like Instagram, Hevy is for you»).
11. **Плотность vs воздух.** Фанаты Strong ценят «таблицу» (2 колонки, меньше скролла), фанаты Hevy — «современный» вид; на экране тренировки плотность важнее.
12. **Библиотека упражнений и кастомизация — реальная боль.** Strong ругают за ~250 упражнений и невозможность добавить фото/инструкции своим; Hevy ограничивает 7 кастомных на free.
13. **Локальный минимализм востребован.** FitNotes (4.8/31.7K, 1M+, «No data collected») и SWL (4.9/15.6K) подтверждают нишу «просто лог, без аккаунта».

---

## 6. Что хвалят

**Hevy**
- Щедрый free: *«Not much is free these days but this app’s free version is all I needed for years! … rest timers … seeing all your finished workouts back to back is so motivating»* (5★, App Store, 2026-12).
- Скорость и простота: *«Concise, useful, and clear workout tracker»*; *«Straightforward… Easily the best free tracking app»* (App Store, 2026-12).
- Прогресс и PR: *«it tracks my progressive overload»*, *«the trophy you get when you hit more reps pr higher weights»*.
- Календарь и месячные отчёты: *«love seeing the calendar view and history per workout»*.
- Библиотека и обучающие анимации: *«Has like all exercises with animations showing correct technique»*.
- Экспорт: *«gives you the option to export what you have done into a spreadsheet»* ([r/Fitness](https://www.reddit.com/r/Fitness/comments/s8fkjj/quarterly_apps_gadgets_and_gear_megathread/htgv9qq/)).

**Strong**
- Чистота и скорость: *«It is the cleanest interface for creating templates and logging workouts»* (3★, App Store, 2025-07-27); «spreadsheet-style logging» — формулировка самого Hevy в сравнении ([Hevy vs Strong](https://www.hevyapp.com/compare/strong/)).
- Надёжность ядра: *«Strong is like a hammer — basic, ugly and reliable»* ([r/strongapp](https://www.reddit.com/r/strongapp/comments/1qd3aof/macrofactor_workout_strong/nzote1o/)).
- Часовое приложение (когда работает): *«the watch app is really well designed… you can adjust the upcoming set weight/reps while rest timer is running»* ([r/strongapp](https://www.reddit.com/r/strongapp/comments/1im2bn8/hevy_vs_strong/mc08zck/)).
- Портативность: *«Strong's biggest underrated advantage is data portability and your workout history exports cleanly and you own it completely»* ([r/strongapp](https://www.reddit.com/r/strongapp/comments/1t6o7yy/what_are_the_features_that_strong_has_over_hevy/ow2uune/)).
- Lifetime-цена: $99 один раз против подписок.

**FitNotes**
- «No bloat»: *«This app knows what it is and does it well, without the bloat of other apps»* (Google Play, 2019).
- Prefill: *«it prefills what your prior weight and reps were so you have a quick reference»* (Google Play).
- Бесплатно, без рекламы, без сбора данных: *«Kostenlos, keine Werbung, hat alles, was man braucht»* ([r/FitnessDE](https://www.reddit.com/r/FitnessDE/comments/1nien26/welche_fitness_apps_verwendet_ihr_f%C3%BCr_gym_laufen/nei7wwg/)).
- Простота для «просто трекинга»: *«Fitnotes is extremely easy to use if you just want straight up tracking»* ([r/swoletariat](https://www.reddit.com/r/swoletariat/comments/1lfdwjz/does_anybody_have_a_suggestion_for_a_simple/mynpsor/)).

**Gravitus**
- PR-момент: *«Gravitus catches your PRs the moment they happen»*; *«Just log what you do and Gravitus naturally pushes you further… by showing you the old performance»* (сайт/App Store).
- Данные и аналитика: *«You get so much data and insight from your lifts»* (App Store, на сайте).
- Нет рекламы, силовой фокус, plate math.

**Simple Workout Log**
- Скорость и минимализм: *«Easy Easy Easy to use. Tracks history… none were as simple to use»* (Google Play).
- Работает без интернета; бэкапы/Excel.

---

## 7. На что жалуются (цитаты + источники)

### 7.1 Потеря данных и синхронизация — боль №1

Strong, часы↔телефон (десятки отзывов 2025–2026):
> *«The Apple Watch <-> iPhone sync engine is terrible. … I’ll mark a set as done on my phone then my watch won’t see it so I do it there, then I go back to my phone and I’ve lost like 5 sets and have to re-enter them.»* — 1★, App Store, 2026-06-03, v6.4.0.

> *«Workouts have to start on the Apple Watch… then you have to sync it to the phone… Workouts aren’t being recorded or it’s only recording partial workouts.»* — 2★, 2025-06-08, v6.0.4.

> *«Every workout I waste 15–20 minutes at the gym trying to get my watch to the home page.»* — 2★, 2026-05-05.

> *«I’ve been using Strong app for 4–5 years but recently my workout history has disappeared.»* — 1★, 2026-09-24.

Hevy:
> *«The latest release has a bug that will delete your entire workout before you can save it. I just lost all my data after recording a routine for an hour.»* — 1★, App Store, 2026-11-24, v3.2.8.

> *«Apple Watch integration broken for years… I’m not paying for an app with an advertised feature that has not actually worked for years.»* — 2★, 2026-11-18.

Gravitus (облачная зависимость):
> *«Years of workout data, gone in an instant.»* — 1★, 2022-06-06.
> *«…stuck on “loading initial data”… Years of logged workouts that I can’t access now.»* — 1★, 2022-01-10.
> *«I often have trouble saving workouts and get server errors almost every time I use the app. An offline mode would be nice.»* — 3★, 2022-06-06.

Вывод: даже у лидеров с облаком и часами базовое обещание «тренировка не потеряется» не выполняется. Для локального GymBook это **главная возможность**: «данные у тебя, потерять их сложно, экспорт в один файл».

### 7.2 Пейволл на базовое

Gravitus, таймер отдыха (2023):
> *«Latest update made the timer a PREMIUM feature. The timer. Little to no improvements in the last few years and then out of no where, the timer is no longer free.»* — 1★, 2023-11-30.
> *«…the only option you have is 2 minutes or pay for the pro version.»* — 1★, 2023-11-11.
> *«$70 on a recurring basis is absolutely insane.»* — 1★, 2023-11-10.

Strong:
> *«I’m also annoyed at the paywall, which removes the most basic features such as graphs.»* — 3★, 2026-09-30.
> *«…not allowing users to create more than 3 diy workout templates unless they pay a subscription should be borderline illegal.»* — 2★, 2026-08-07.
> *«3 templates only on the free tier is highway robbery.»* — 1★, 2025-11-27.

Hevy (мягче, но есть):
> Free-лимиты подтверждены официально: 4 рутины, 7 кастомных упражнений, графики за 3 месяца ([Hevy vs Strong](https://www.hevyapp.com/compare/strong/)).
> *«I also decided to try the paid version… because having only three workouts I could create wasn’t enough for me.»* — r/xxfitness, 2023-07-21 (исторический free-лимит).

Simple Workout Log: **реклама** в бесплатной версии («Contains ads», Google Play), PRO-ключ — разовая покупка.

### 7.3 Аккаунт, облако, приватность

Hevy (декабрь 2026):
> *«Hevy now requires consent to sensitive health data processing OR account deletion. App is no longer accessible… I wanted a fitness tracker not another data ecosystem.»* — 1★, 2026-12-02.
> *«…they recently forced an update that makes you share all of your PHI with them… You have to delete the app if you don’t agree.»* — 1★, 2026-12-03.

Strong:
> *«Stop forcing me to create an account… Why am I being bombarded by multiple pop up dialogs telling me to create an account within seconds of one another?»* — 2★, 2025-10-02.
> *«I was forced to logout and now everything is gone! I never had to login before and assumed everything was local on my phone.»* — 1★, 2025-08-15.

Gravitus:
> *«…cannot sign up without using Facebook… awful UI.»* — 1★, 2020-06-01.
> *«I signed in with Facebook… now the app no longer allows me to login… Years of workouts saved that I can no longer access.»* — 1★, 2020-09-17.

### 7.4 Навязанный соцфид

Hevy:
> *«I do not need the social features, but my workout log forces a “Discovery” feed… If you want your workout log to function like Instagram, Hevy is for you.»* — 1★, 2026-12-01.
> *«Don’t like the social aspect. This can be turned off, but it is the focus of the home page.»* — [r/strongapp](https://www.reddit.com/r/strongapp/comments/yhlijc/update_for_more_exercise/iufztk2/).

При этом есть и обратная сторона — часть пользователей соцфид любит и просит клубы/друзей ([r/Hevy](https://www.reddit.com/r/Hevy/comments/1q6e2fx/2025_hevy_recap_update/ny7dv2j/)). Для GymBook это анти-цель, но важно не «уходить в другую крайность» — не добавлять соревновательность, если она требует аккаунта.

### 7.5 Библиотека упражнений и кастомизация

Strong:
> *«Majority of popular exercises are excluded from this app… Great app if you want 15 exercises to choose from.»* — 2★, 2026-11-03.
> *«…you can’t add pictures or instructions to the exercises you create.»* — 2★, 2026-01-31.
> *«…when you create exercises, you’re unable to assign body parts to them after saving them initially… There’s no way to add photos.»* — 2★, 2026-07-03.
> *«Search is trash… I search “dumbbell incline press” — nothing… I gotta say “Lateral raises (cable)”.»* — 2★, 2026-02-04.

Hevy: 7 кастомных упражнений на free-тире — ограничение, но кастомизация богаче (видео, оборудование, мышцы, дублирование).

### 7.6 UI-регрессии и плотность

Strong 6.0 (массовая волна 1–3★):
> *«New UI elements are a regression… Having a rest time below each set bloats up the entire workout view. I liked the one in the corner a lot better.»* — 3★, 2025-08-27.
> *«These new timers added to every set that you have to swipe away are incredibly annoying… no default option for NO TIMERS!»* — 1★, 2025-06-29.
> *«inline timer, hard to reach +/-, removed the total rest time… should have tested this for left-hand single-hand use.»* — 1★, 2025-06-28.
> *«Everything is bigger now and I can’t see as much of my workout at a glance.»* — 1★, 2025-05-28.
> *«…the interface isn’t as user friendly as the original. Same functions just in different less convenient places.»* — 3★, 2026-08-01.

Hevy, «воздух» против плотности:
> *«Hevy has a more “modern” feel, which means more whitespace. Which I actually don’t care for. I would rather see more data on the screen and less scrolling.»* — [r/strongapp](https://www.reddit.com/r/strongapp/comments/yhlijc/update_for_more_exercise/iufztk2/).

FitNotes, навигация:
> *«Add an exercise, takes 4 presses to get back to your workout. Can’t delete more than 1 set at a time, and have to confirm each one, no swipe actions. Copying previous workouts or setting up a routine is a mess. No built in way to do multiple sessions on same day.»* — Google Play, 2026-08-30.

### 7.7 Данные заперты / экспорт и импорт

Hevy (восприятие пользователей, даже при наличии CSV):
> *«…I don’t actually own that badge. It lives and dies inside Hevy’s app… that entire history and my years of work is basically held hostage.»* — [r/bodyweightfitness, тред «Anyone else feel like their workout data is being held hostage by apps?»](https://www.reddit.com/r/bodyweightfitness/comments/1mz504n/anyone_else_feel_like_their_workout_data_is_being/) (2025).
> В том же треде ответ: CSV действительно есть, но люди **не знают** об этом — проблема коммуникации экспорта, а не только его наличия.

Strong:
> *«Exporting workout data are buried under paths that don’t make sense… you clearly have a dedicated history button… it’s buried way over under settings with an option to do a CSV.»* — 2★, 2026-07-03.
> *«After a recent update, our exported data (CSV) always lists weight in Kilograms, even though the unit set in the app is lbs.»* — 1★, 2025-09-29.

Переход между приложениями:
> *«If at all possible, you should also include a feature for exporting data from other apps… people have been using Lyfta, Hevy, etc. for months/years… I personally would not want to start feeding data into your app from zero.»* — [r/workout](https://www.reddit.com/r/workout/comments/1p4fy5g/question_for_lifters_who_log_their_workouts_i/nqboxue/).
> Strong не импортирует ничего; Hevy импортирует только Strong. *«Both apps have an export feature, but neither have an import feature»* — [r/strongapp](https://www.reddit.com/r/strongapp/comments/rfvjh7/for_those_who_switched_come_join_us_over_on_rhevy/hogh9zt/).

### 7.8 Мелкие, но системные раздражители

- Strong: *«Stop telling me to log in, sync, and subscribe every time I open.»* (1★, 2025-10-03) — ровно то, чего нет у GymBook.
- Strong: *«Hitting PAUSE doesn’t pause the workout timer nor the rest timer.»* (3★, 2026-01-06); «нельзя поставить паузу тренировки» (3★, 2025).
- Strong: preload веса/повторов кому-то мешает: *«Hate that it preloads the weight and reps. I want to input those manually.»* (3★, 2026-07-25).
- Strong: нет учёта односторонних движений: *«No easy way to track single arm/leg movements?»* (1★, 2025-12-11).
- Strong: нет Live Activity / Dynamic Island: *«Update: uninstalled and went with Hevy… this is such a critical feature.»* (1★, 2026-04-24); подтверждено в [r/strongapp](https://www.reddit.com/r/strongapp/comments/1t57be2/is_strong_worth_premium/okemlex/).
- Hevy: строгий поиск и неудобные фильтры мышечных групп: *«Too much flexibility in the filters… Hevy splitting them across upper, lower»* ([r/strongapp](https://www.reddit.com/r/strongapp/comments/yhlijc/update_for_more_exercise/iufztk2/)).
- Hevy: просят отдельный разминочный таймер и исключение разминки из PR ([feature megathread](https://www.reddit.com/r/Hevy/comments/1n6ohrp/feature_request_megathread/nc1yrbe/)).
- Hevy: ось X графиков по тренировкам, а не по времени; отсечение высокоповторных сетов из 1RM ([r/Hevy](https://www.reddit.com/r/Hevy/comments/1q6e2fx/2025_hevy_recap_update/ny7dv2j/)).
- Gravitus: суперсетный таймер перезаписывается вторым упражнением (3★, 2020) — классический баг «одного таймера на всё».

### 7.9 Сводка болей по приложениям

| Приложение | Главная боль | Вторая | Третья |
|---|---|---|---|
| Hevy | Соцфид/аккаунт как центр, приватность (ультиматум PHI) | Часы и sync-глюки | Free-лимиты (4 рутины, 7 упражнений, 3 мес графиков) |
| Strong | **Sync часов, потеря подходов/истории** | Пейволл на графики + 3 шаблона | UI-регрессия 6.0 (таймеры в строках, плотность) |
| FitNotes | Устаревшая навигация (4 нажатия, нет swipe) | Нет нескольких сессий в день | Таймер не авто; бэкап вручную |
| Gravitus | Пейволл на базовое (таймер!) | Облачная зависимость/потеря данных | Нет free-триала (историческая жалоба) |
| SWL | Реклама и устаревший вид | Нет авто-таймера | Слабая статистика |

---

## 8. Визуальный язык и дизайн-система

> **Метод:** палитры измерены скриптом по маркетинговым скриншотам App Store / сайтов (Pillow, квантование цветов); остальное — официальные описания, отзывы и Reddit-описания UI. Прямой визуальный осмотр изображений моделью был недоступен — это ограничение, а не «впечатление».

### 8.1 Измеренные палитры

| Приложение | Средняя яркость | Доля тёмных пикселей | Доминирующие цвета | Акценты |
|---|---|---|---|---|
| **Hevy** | ~198–210 (светлая) | 3–12% | `#f0f0f0` 49–68%, `#181818` 8–12% | **синий `#0080e0`** (52–69% насыщенных), зелёный `#c0f090` на мышечном экране |
| **Strong** | ~125–144 (смешанная, тёмные карточки) | ~16% | `#f0f0f0` 28–34%, `#303030` ~20%, `#000000` ~15% | зелёный `#20a060`, голубой `#20a0e0` |
| **FitNotes** | ~146–151 | ~15% | `#f0f0f0` 25–33%, тёмный `#304848` ~23% | голубой/циан `#80c0e0`, `#00a080` |
| **Gravitus** | 21–33 (**очень тёмная**) | **85–93%** | `#000000` 30–87%, `#181818` 38–56% | **красный/кримзон `#c00020`** (25–38% насыщенных) |
| **GymBook (токены)** | light `#fbfbfd` / dark `#000000` | — | `#ffffff/#1c1c1e` | **Apple blue `#0071e3` / `#2997ff`** |

Читаемые выводы:
- **Hevy** — светлый, «воздушный», синий как единственный акцент. Синий = действие/ссылка, всё остальное нейтральное. Это близко к дизайн-системе GymBook (Apple blue), но GymBook плотнее по контенту.
- **Strong** — смешанный: тёмные карточки на светлом фоне, нейтральная типографика, цвет только в статусах (зелёный/голубой). Это «таблица», а не «дашборд».
- **Gravitus** — почти чёрный фон + красный акцент. Красный = PR/усилие/опасность, очень «силовой» язык. Для GymBook это чужой тон (у нас спокойный apple-стиль), но приём «цвет только для рекорда» переносим.
- **FitNotes** — Material-стиль, тёмно-бирюзовые поверхности, голубой акцент, плотные списки. Утилитарно и дёшево по восприятию, но функционально.

### 8.2 Типографика и числа

- Все нативные приложения используют системный шрифт (SF Pro на iOS, Roboto на Android). GymBook уже на `-apple-system, SF Pro Display, Segoe UI, Roboto` — совпадает.
- **Крупные цифры — главный носитель смысла.** В маркетинговом скриншоте Gravitus — «255 × 5» и PR-бейдж; у Hevy вес/повторы — визуально доминирующий элемент строки; у Strong цифры в «коробках» (пользователь: *«Ideally boxes around the numbers like Strong… more refined»*).
- Табличные цифры: у GymBook есть `.num { font-variant-numeric: tabular-nums }` — обязательно применять к весу/повторам/таймеру, чтобы числа не «прыгали».
- Иерархия: название упражнения — вторично (13–17 px, muted), вес×повторы — primary (20–28 px, semibold). У GymBook сейчас наоборот: заголовок упражнения 20 px, а инпуты — обычные поля. **Это точка роста: сделать «прошлый результат» крупным, а не только подсказку.**

### 8.3 Плотность

- Три школы: **таблица** (Strong: 2 колонки, минимум воздуха, максимум строк), **карточки** (Hevy: воздух, крупные блоки, меньше строк), **список** (FitNotes: плотные строки, Material).
- Пользователи Strong прямо просят плотность (*«less scrolling», «2 columns like Strong»*), пользователи Hevy — наоборот, «modern» вид. Но **на экране тренировки** запрос всегда один: меньше скролла, больше строк. Соцфид/аналитика — где угодно, только не там.
- GymBook сейчас — карточки с крупными отступами + отдельная кнопка на упражнение. Это ближе к Hevy, но с меньшим числом сущностей. Резерв: уменьшить вертикальные отступы строки упражнения и вынести второстепенное (история, блины, отдых) в bottom sheet (уже так).

### 8.4 Акценты и статусы

- Синий — действие (Hevy, GymBook), зелёный — «сделано/успех» (Strong, GymBook `--ok`), красный — PR/усилие (Gravitus) или ошибка (GymBook `--err`).
- **Цвет как награда:** PR-бейдж/трофей — единственный момент, где цвет уместен на экране тренировки. Это переносимо без повышения когнитивной нагрузки (один маленький бейдж).
- Не использовать красный для PR в GymBook: красный занят ошибкой (`--err`), а PR должен быть позитивным — лучше акцентный синий + золотой/зелёный бейдж, либо `--ok`.

### 8.5 Тёмная тема

- Gravitus — тёмная по умолчанию (85–93% тёмных пикселей), это часть бренда.
- Hevy/Strong — полноценные тёмные темы; FitNotes добавил тёмную **только в v25 (2025), спустя 11 лет** — и это подано как «NEW» ([release 25](https://www.fitnotesapp.com/release_25/)). Пользователи такое ждут и ценят.
- GymBook уже имеет `[data-theme='dark']` с `#000` фоном и `#1c1c1e` карточками — это современнее, чем тёмно-серые темы конкурентов. Вывод: не менять, но проверить контраст «muted» текста на карточках (у нас `#a1a1a6` — ок для AA на `#1c1c1e`).

### 8.6 Анимации

- Конкурентный минимум: haptic/вибро на завершении таймера (Strong, Hevy), плавное появление PR-бейджа (Gravitus), «trophy» в Hevy.
- GymBook: `prefers-reduced-motion` уже уважается. Рекомендация — только микроанимации 150–200 мс: появление бейджа PR, «пульс» таймера на последних 3 секундах, подсветка выполненного упражнения. Никаких конфетти/фейерверков на весь экран — это увеличивает воспринимаемую нагрузку и мешает следующему подходу.

### 8.7 Навигация и bottom sheet

- Все: нижняя таб-панель 3–5 табов; ключевые действия — в табах, второстепенные — в sheet/модалках.
- Hevy: Workout / Feed / Profile + «Start» — логгирование в центре.
- Strong: Workout / History / Exercises / Profile.
- FitNotes: Home + FAB «+» + боковой drawer — самая устаревшая модель, и именно на неё жалуются («4 presses to get back»).
- GymBook: нижняя панель + bottom sheet для упражнения — современно и достаточно. **Не переходить на drawer/FAB-модель FitNotes.**

### 8.8 Что взять в GymBook (визуально)

1. **Крупная строка «прошлый раз: 80 кг × 8 × 3»** под названием упражнения — primary-числа, muted-подпись (S).
2. **PR-бейдж** (маленький, у числа/строки) + haptic; цвет — `--ok`/accent (S).
3. **Плотнее строки упражнений** на экране тренировки: уменьшить вертикальные отступы, оставить 1 строку контролов (S).
4. **Таймер как «плавающая пилюля»** снизу, не инлайн в каждой строке — прямой урок из провала Strong 6.0 (у нас уже так — сохранить).
5. **Единый акцент** (Apple blue) + семантика: зелёный = выполнено, синий = действие, золото/зелёный = PR; красный только ошибки (правило дизайн-системы).
6. **Тёмная тема — не «серый», а истинно чёрный** (уже есть) — конкурентное преимущество перед FitNotes и «синевато-серыми» темами.

---

## 9. Что переносить в GymBook

Легенда: **S** — до 1 дня, **M** — 2–4 дня, **L** — неделя+. Ценность — для пользователя (не для метрик). Guardrails: **(а)** без сервера/аккаунта; **(б)** не добавляет обязательных шагов в запись подхода; **(в)** не растит когнитивную нагрузку на экране тренировки.

### 9.1 P0 — делать первым (высокая ценность, S/M, все guardrails соблюдены)

**P0-1. Inline «прошлый раз» в строке упражнения.**
Показывать под названием: `прошлый раз: 80 кг × 8 × 3 · 12 дек` (или «новое упражнение»). Сейчас есть только подсказка прогрессии («+1 повтор»), но нет явного прошлого результата — а именно он у конкурентов стоит в поле и создаёт эффект «я просто подтверждаю». **0 тапов**, только чтение. Источник: Hevy/Strong/FitNotes (prefill), Gravitus («previous numbers in view»).
Сложность **S**. Guardrails: а ✓, б ✓, в ✓ (одна muted-строка).

**P0-2. Live-PR при отметке подхода.**
При «Отметить» считать e1RM/вес/объём по истории и, если рекорд, показать бейдж «PR» + короткая вибрация + подсветка строки на 2–3 с. Сейчас PR видны только в «Прогрессе» постфактум. Источник: Gravitus (PR badge), Hevy (live PR/trophy). Это чистая эмоция без нового шага.
Сложность **S**. Guardrails: а ✓ (локальный расчёт), б ✓ (происходит внутри уже существующего тапа), в ✓ (маленький бейдж).

**P0-3. Экран итогов тренировки.**
После «Завершить» — sheet/экран: объём, число упражнений/подходов, новые PR, сравнение с прошлой такой же тренировкой (±%), «повторить». Источник: Hevy (summary/monthly report), Gravitus (Workout Complete), FitNotes (Workout Overview). Один экран, закрывается свайпом; не обязателен для сохранения.
Сложность **M**. Guardrails: а ✓, б ✓, в ✓ (после тренировки, не во время).

**P0-4. Таймер отдыха уровня «pro», но бесплатный.**
Отдельный разминочный таймер (просят в Hevy), +15/+30/+60 с, Wake Lock (экран не гаснет во время таймера — как FitNotes «Keep Screen On»), вибрация/звук по завершении, сохранение позиции при перезагрузке (timestamp уже есть). Источник: Strong (пер-сетовый отдых — но не копировать инлайн-UI), FitNotes (keep screen on, rest per exercise), Gravitus (таймер — их провал с пейволлом).
Сложность **M** (Wake Lock + настройки). Guardrails: а ✓ (Screen Wake Lock API), б ✓, в ✓ (таймер уже вне строк).

**P0-5. График и таблица RM по упражнению в bottom sheet.**
В существующем `ExerciseSheet` добавить мини-график (SVG) e1RM/объёма/макс. веса за всё время + таблицу estimated RM (1, 3, 5, 8, 10) + «последние 5 результатов». Сейчас там только 4 последних результата списком. Источник: FitNotes (13 графиков, estimated/actual RM), Strong (Pro-графики — у нас бесплатно = дифференциатор), Hevy.
Сложность **M**. Guardrails: а ✓, б ✓ (в sheet, 1 тап по желанию), в ✓.

**P0-6. Защита от потери данных: авто-снапшоты + напоминание.**
Rolling-снапшоты в localStorage (3 последних, раз в N тренировок) + напоминание «выгрузите JSON-бэкап» (механизм `backupReminder` уже есть) + кнопка «Скачать бэкап» на видном месте. Источник: боль №1 у всех (Strong watch, Gravitus cloud, Hevy PHI), а также FitNotes/Strong — экспорт «похоронен в настройках».
Сложность **S/M**. Guardrails: а ✓, б ✓, в ✓ (настройки/после тренировки).

### 9.2 P1 — следующие (ценность высокая, но M/L или требуют данных)

**P1-1. CSV-экспорт всех данных + импорт своего CSV.**
CSV: дата, тренировка, упражнение, вес, повторы, подходы, объём, e1RM, заметки; кг/фунты — в отдельных колонках или с явным unit-полем (урок Strong: экспорт всегда в кг — баг). Импорт своего CSV/JSON — «данные не заперты». Источники: все; запрос импорта — [r/workout](https://www.reddit.com/r/workout/comments/1p4fy5g/question_for_lifters_who_log_their_workouts_i/nqboxue/).
Сложность **M** (экспорт) / **L** (импорт чужого формата). Guardrails: а ✓, б ✓, в ✓.

**P1-2. «Повторить прошлую тренировку» одним тапом.**
Кнопка на Home/Workout: подставить прошлые значения в сегодняшнюю сессию (не создавая дублей). Источник: FitNotes (Copy Sets), SWL (Copy previous workout), Hevy (Repeat).
Сложность **S/M**. Guardrails: а ✓, б ✓ (тап в шапке, не в цикле), в ✓.

**P1-3. Заметки к упражнению.**
Поле «заметка» в ExerciseSheet + отображение в истории/итогах. Сейчас заметок нет вообще — а это дешёвый способ запомнить настройку тренажёра/угол скамьи, которого не хватает пользователям Strong и Hevy («можно добавить заметку к сету, но в истории её не видно»).
Сложность **S**. Guardrails: а ✓, б ✓ (в sheet), в ✓.

**P1-4. Календарь: тап по дню → детали тренировки.**
Сейчас клетки календаря только подсвечены. Тап → sheet: упражнения, вес×повторы, объём, PR. Источник: FitNotes (попап дня), Hevy (календарь → тренировка).
Сложность **S**. Guardrails: а ✓, б ✓, в ✓.

**P1-5. Цели по упражнению.**
«Цель: 100 кг × 5 к дате» + прогресс-бар в ExerciseSheet и на «Прогрессе». Источник: FitNotes (Goals). Мотивация без соцфида и аккаунта.
Сложность **M**. Guardrails: а ✓, б ✓, в ✓ (в sheet).

**P1-6. Streak/регулярность.**
«N тренировок подряд / N недель без пропусков» — локально, на Progress. Источник: Hevy (streak), нравится пользователям как мягкая мотивация.
Сложность **S**. Guardrails: а ✓, б ✓, в ✓.

**P1-7. Итоговая аналитика: распределение по мышцам.**
Использовать поле `m` из каталога `exercises.json`, показать «за неделю: грудь 8 подходов, спина 6…». Источник: Hevy (muscle distribution, sets per muscle), Gravitus (Muscle Engagement).
Сложность **M**. Guardrails: а ✓, б ✓, в ✓ (на Progress).

### 9.3 P2 — потом/по желанию (L или спорная ценность)

**P2-1. Опциональная детализация по подходам.**
Сейчас GymBook хранит один `LogItem` на упражнение (w×r×s). Конкуренты логируют каждый сет. Не ломать текущую модель; добавить **опциональный** «развёрнутый лог» в ExerciseSheet (список подходов с галочками), который по умолчанию свёрнут. Сложность **L** (схема, миграции, UI). Guardrails: б ✓ (необязательно), в — риск: держать строго в sheet.
Решение: делать только если пользователи просят; текущая модель покрывает 80% сценариев и быстрее.

**P2-2. Суперсеты/группы упражнений.**
Механика «после сета A → сразу B» (FitNotes Groups, Hevy smart superset scroll) — требует модели групп и авто-переходов. Сложность **L**, ценность средняя для нашей аудитории (больше для продвинутых).
Guardrails: б — авто-переход может добавить шаг → делать только как опцию в настройках.

**P2-3. Разминочные подходы как отдельная сущность.**
Сейчас есть только калькулятор разминки. Полноценные warm-up-сеты с отдельным таймером — S/M, но повышает сложность экрана; лучше ограничиться отдельным разминочным таймером (P0-4).

**P2-4. RPE/RIR (опционально, в sheet).**
Поле «RPE» — off by default; включается в настройках. Конкуренты дают, но для новичков это лишний шум (жалобы на перегрузку интерфейса).
Сложность **S/M**. Guardrails: в — только в sheet.

**P2-5. Body Tracker (обхваты).**
Вес уже есть; добавить грудь/талия/бёдра — M. Конкуренты (FitNotes, Strong, Hevy) имеют; для GymBook это вторично по сравнению с тренировками.

**P2-6. Заметки к подходу.**
Комментарий к сету (FitNotes) — возможно только вместе с P2-1.

### 9.4 Сводная таблица идей и guardrail-проверка

| № | Идея | Откуда | Ценность | Сложн. | (а) без сервера | (б) без новых шагов | (в) нагрузка | Приоритет |
|---|---|---|---|---|---|---|---|---|
| 1 | Inline «прошлый раз» | Hevy, Strong, FitNotes, Gravitus | Высокая: «подтверждаю, а не ввожу» | **S** | ✓ | ✓ 0 тапов | ✓ muted-строка | **P0** |
| 2 | Live-PR бейдж + haptic | Gravitus, Hevy | Высокая: эмоция/мотивация | **S** | ✓ | ✓ внутри тапа | ✓ бейдж 2–3 с | **P0** |
| 3 | Экран итогов тренировки | Hevy, Gravitus, FitNotes | Высокая: закрепление прогресса | **M** | ✓ | ✓ после финиша | ✓ вне экрана | **P0** |
| 4 | Таймер: разминка, wake lock, +15/30/60 | Strong, FitNotes | Высокая: ежедневный цикл | **M** | ✓ | ✓ | ✓ вне строк | **P0** |
| 5 | График + RM-таблица в sheet | FitNotes, Strong (Pro) | Высокая: «прогресс по упражнению» бесплатно | **M** | ✓ | ✓ 1 тап по желанию | ✓ в sheet | **P0** |
| 6 | Авто-снапшоты + напоминание бэкапа | боль всех | Критическая: доверие | **S/M** | ✓ | ✓ | ✓ | **P0** |
| 7 | CSV-экспорт (+ импорт) | все | Высокая: portability | **M/L** | ✓ | ✓ | ✓ | **P1** |
| 8 | «Повторить тренировку» | FitNotes, SWL, Hevy | Средне-высокая: экономия времени | **S/M** | ✓ | ✓ | ✓ | **P1** |
| 9 | Заметки к упражнению | FitNotes, Strong | Средняя: память настроек | **S** | ✓ | ✓ в sheet | ✓ | **P1** |
| 10 | Календарь → детали дня | FitNotes, Hevy | Средняя: история | **S** | ✓ | ✓ | ✓ | **P1** |
| 11 | Цели по упражнению | FitNotes | Средняя: мотивация | **M** | ✓ | ✓ в sheet | ✓ | **P1** |
| 12 | Streak | Hevy | Средняя: привычка | **S** | ✓ | ✓ | ✓ | **P1** |
| 13 | Распределение по мышцам | Hevy, Gravitus | Средняя: баланс | **M** | ✓ | ✓ | ✓ | **P1** |
| 14 | Детализация по подходам (опц.) | все | Средняя: продвинутые | **L** | ✓ | ✓ (опция) | ⚠ риск | **P2** |
| 15 | Суперсеты/группы | FitNotes, Hevy | Средняя | **L** | ✓ | ⚠ авто-переход | ⚠ | **P2** |
| 16 | RPE/RIR (опц.) | Hevy, Strong | Низкая/средняя | **S/M** | ✓ | ✓ (опция) | ⚠ в sheet | **P2** |
| 17 | Body Tracker (обхваты) | FitNotes, Strong | Низкая для ядра | **M** | ✓ | ✓ | ✓ | **P2** |

**Как читать guardrail-проверку:**
- (а) — ни одна идея выше не требует сервера/аккаунта: графики и PR считаются локально по `db.log`; Wake Lock/вибро — браузерные API; CSV/бэкап — файлы.
- (б) — «обязательный шаг» = действие, без которого подход не записывается. Все новые сущности (графики, заметки, цели, итоги) либо появляются **после** уже существующего тапа, либо живут в sheet/меню.
- (в) — единственные элементы, которые добавляются на экран тренировки: одна muted-строка «прошлый раз» и бейдж PR. Остальное — вне экрана. Это соответствует правилу «второстепенное — в меню».

### 9.5 Приоритизация по «цена/эффект»

- **Быстрые победы (S, P0):** прошлый результат, live-PR, авто-снапшоты. Дают максимальный эмоциональный и «доверительный» эффект за 1–3 дня.
- **Ядро дифференциации (M, P0):** график+RM в sheet, итоги тренировки, апгрейд таймера. Это то, за что конкуренты берут подписку (Strong Pro, Gravitus Pro) — а у нас будет бесплатно и локально.
- **Portability (M/L, P1):** CSV. Именно этот пункт снимает страх «данные заперты» и отличает локальный продукт от облачных.
- **Не делать сейчас:** per-set логирование, суперсеты, соцфид, любые облачные/аккаунтные механики.

---

## 10. Чего НЕ переносить (анти-цели)

1. **Соцфид, лента, подписки на атлетов, лидерборды** — противоречит позиционированию «без аккаунта и сервера»; у Hevy это ещё и главный источник жалоб.
2. **Аккаунты, облачная синхронизация, «войдите, чтобы…»** — прямой источник потери данных у Strong/Gravitus/Hevy и главная причина, по которой пользователи уходят.
3. **Подписки и пейволл на базовое** (таймер, графики, шаблоны) — доказанный отток (Gravitus, Strong).
4. **Реклама** (SWL) — несовместимо с «no ads» позиционированием и приватностью.
5. **Обязательная детализация по каждому подходу** — усложняет наш главный сценарий (1 тап). Только опционально и позже.
6. **AI-генерация программ, требующая сервера** — у Hevy Trainer/Gravitus AI это Pro-фича с бэкендом; у GymBook уже есть офлайн-квиз и 13 программ — этого достаточно.
7. **Watch-приложения** — вне scope PWA; не обещать.
8. **Перегруженные инлайн-контролы** (таймеры у каждого сета, «всё крупнее») — прямой урок регрессии Strong 6.0.

---

## 11. Где GymBook уже сильнее (и это надо коммуницировать)

- **Нет аккаунта и облака** → нет класса отказов «sync потерял подходы», «сервер не отвечает», «забыл пароль — потерял историю».
- **Данные физически у пользователя** + JSON-бэкап с импортом и слиянием (у Strong импорта нет, у Hevy — только Strong CSV).
- **Бесплатно и без рекламы** (SWL — с рекламой; Strong/Gravitus/Hevy — подписки).
- **Комбо «тренировки + питание»** в одном офлайн-приложении — у конкурентов питание либо отсутствует, либо сведено к полю «калории» (Strong), без базы продуктов и дневника приёмов пищи.
- **Размер/установка:** PWA-кэш против 320 МБ у Hevy и 148 МБ у Strong.
- **Локализация RU/EN** — у Hevy пользователь жалуется, что упражнения только на английском и не поддержаны языки.
- **Каталог 876 упражнений** с мышцами/оборудованием/техникой — у Strong ~250, у Hevy ~450 (но у Hevy анимации лучше).

---

## 12. Риски и открытые вопросы

1. **Модель логгирования.** GymBook пишет один агрегат на упражнение (w×r×s), конкуренты — каждый сет. Для новичков и среднего уровня это плюс (быстрее), для продвинутых — минус. Решение: не ломать, добавить опциональную детализацию (P2) при подтверждённом спросе.
2. **PR-алгоритм.** Нужно определить, что считать PR: max weight, e1RM (Epley), объём за тренировку, повторы при весе. Конкуренты делают 3 типа (Gravitus: 1RM/rep/volume); для GymBook достаточно e1RM + max weight, с отсечением высокоповторных сетов (жалоба на Hevy).
3. **Wake Lock и фоновые уведомления** в PWA ограничены iOS Safari. Реалистично: Wake Lock на Android/десктопе, на iOS — вибро/звук при активной вкладке; честно указать ограничение в UI.
4. **Экспорт «в один клик» vs приватность.** CSV содержит историю; напоминать, что файл локальный, и не отправлять никуда.
5. **Название.** В App Store уже есть «GymBook: Workout Tracker & Log» (Appwise GmbH, 4.8, 2457 оценок) — [apps.apple.com](https://apps.apple.com/us/app/id650113307). Для PWA не блокер, но при выходе в сторы — риск путаницы/товарного знака. Стоит проверить до релиза в сторах.
6. **Не переоценить «фичи».** Данные показывают: пользователи уходят не из-за нехватки графиков, а из-за потери данных, пейволлов и раздражения. Инвестировать в надёжность и скорость, а не в количество экранов.

---

## Приложение A. Методика подсчёта отзывов

- Лента `itunes.apple.com/.../sortBy=mostRecent/json`, страницы 1–10 (последовательные, без пересечений).
- Итог: Hevy — 500 отзывов (9 с оценкой ≤3★, **1,8%**); Strong — 500 (**178 ≤3★, 35,6%**); Gravitus — 297 (**63 ≤3★, 21,2%**).
- «Низкие» отзывы выгружены в `docs/research/raw/low_reviews.txt`, полные CSV — `docs/research/raw/appstore_reviews.csv`, Reddit-выгрузка — `docs/research/raw/reddit_comments.json`, палитры — `docs/research/raw/palette*.py` (сырьё для перепроверки).
- Высокая доля низких оценок у Strong объясняется волной после редизайна 6.0 и проблемами sync часов; это не значит, что приложение «плохое» — это значит, что **надёжность и предсказуемость UI** в категории ценятся выше фич.

## Приложение B. Побочные находки

- У Hevy и Strong почти одинаковые рейтинги в App Store (4.9), но у Strong **4.3 в Google Play** — разрыв между платформами (в отзывах: Android-версия слабее, нет папок для тренировок).
- Strong и Gravitus исторически меняли цену в сторону роста ($6 → $9.99/мес у Gravitus; $60 → $70/год в отзывах), что усиливает негатив к подпискам.
- FitNotes за 11 лет так и не сделал тёмную тему до v25 — и всё равно 4.8; значит, «функциональная надёжность» перевешивает визуальную современность.
- Пользователи Hevy часто не знают о существующем CSV-экспорте (в треде «data hostage» им пришлось объяснять, что экспорт есть) — в GymBook кнопку экспорта надо показывать, а не прятать в настройках.

## Приложение C. Сводный список URL (все источники, на которые есть ссылки в тексте)

Официальные и сторы:
1. https://www.hevyapp.com/
2. https://www.hevyapp.com/features/
3. https://www.hevyapp.com/compare/strong/
4. https://apps.apple.com/us/app/hevy-workout-tracker-gym-log/id1458862350
5. https://play.google.com/store/apps/details?id=com.hevy
6. https://www.strong.app/
7. https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577
8. https://play.google.com/store/apps/details?id=io.strongapp.strong
9. https://www.fitnotesapp.com/
10. https://www.fitnotesapp.com/workout_tracking/
11. https://www.fitnotesapp.com/progress_tracking/
12. https://www.fitnotesapp.com/settings/
13. https://www.fitnotesapp.com/release_25/
14. https://play.google.com/store/apps/details?id=com.github.jamesgay.fitnotes
15. https://gravitus.com/
16. https://gravitus.com/pro/
17. https://apps.apple.com/us/app/id965383840
18. https://play.google.com/store/apps/details?id=com.selahsoft.workoutlog
19. http://www.simpleworkoutlog.com/
20. http://www.simpleworkoutlog.com/faq

Отзывы (RSS, Apple):
21. https://itunes.apple.com/us/rss/customerreviews/id=1458862350/sortBy=mostRecent/json
22. https://itunes.apple.com/us/rss/customerreviews/id=464254577/sortBy=mostRecent/json
23. https://itunes.apple.com/us/rss/customerreviews/id=965383840/sortBy=mostRecent/json

Reddit:
24. https://www.reddit.com/r/bodyweightfitness/comments/1mz504n/anyone_else_feel_like_their_workout_data_is_being/
25. https://www.reddit.com/r/strongapp/comments/147svtc/cancelled_my_subscription/jnxh1aw/
26. https://www.reddit.com/r/strongapp/comments/1im2bn8/hevy_vs_strong/mc5bwsr/
27. https://www.reddit.com/r/strongapp/comments/1t6o7yy/what_are_the_features_that_strong_has_over_hevy/ol81ai5/
28. https://www.reddit.com/r/strongapp/comments/1t57be2/is_strong_worth_premium/okemlex/
29. https://www.reddit.com/r/strongapp/comments/yhlijc/update_for_more_exercise/iufztk2/
30. https://www.reddit.com/r/Hevy/comments/1m0h8xp/this_app_has_been_driving_me_crazy/n3awvua/
31. https://www.reddit.com/r/Hevy/comments/1n6ohrp/feature_request_megathread/nc1yrbe/
32. https://www.reddit.com/r/Hevy/comments/1q6e2fx/2025_hevy_recap_update/ny7dv2j/
33. https://www.reddit.com/r/workout/comments/1p1aev5/lifters_how_do_you_track_your_progress/npoq0u5/
34. https://www.reddit.com/r/workout/comments/1s00go8/do_you_use_a_countdown_timer_to_time_rest_periods/obq2el4/
35. https://www.reddit.com/r/workout/comments/1p4fy5g/question_for_lifters_who_log_their_workouts_i/nqboxue/
36. https://www.reddit.com/r/PlanetFitnessMembers/comments/1s14597/hey_whats_some_good_totally_free_workout_apps_to/obyax7v/
37. https://www.reddit.com/r/FitnessDE/comments/1nien26/welche_fitness_apps_verwendet_ihr_f%C3%BCr_gym_laufen/nei7wwg/
38. https://www.reddit.com/r/swoletariat/comments/1lfdwjz/does_anybody_have_a_suggestion_for_a_simple/mynpsor/
39. https://www.reddit.com/r/strongapp/comments/1qd3aof/macrofactor_workout_strong/nzote1o/
40. https://www.reddit.com/r/strongapp/comments/1im2bn8/hevy_vs_strong/mc08zck/
41. https://www.reddit.com/r/strongapp/comments/1t6o7yy/what_are_the_features_that_strong_has_over_hevy/ow2uune/
42. https://www.reddit.com/r/strongapp/comments/rfvjh7/for_those_who_switched_come_join_us_over_on_rhevy/hogh9zt/
43. https://www.reddit.com/r/Fitness/comments/s8fkjj/quarterly_apps_gadgets_and_gear_megathread/htgv9qq/

Прочее:
44. https://github.com/tukhatukha01-lang/gymbook
45. https://apps.apple.com/us/app/id650113307

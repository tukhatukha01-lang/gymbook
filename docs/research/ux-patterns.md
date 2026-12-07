# UX/дизайн-паттерны fitness-трекеров: что перенести в GymBook (и что не переносить)

**Дата:** 7 декабря 2026
**Автор:** UX-исследователь (comp-ux)
**Статус:** research-артефакт, не спека. Служит входом для дизайна/бэклога GymBook.
**Область:** сквозные паттерны всей категории (Hevy, Strong, Jefit, Fitbod, Progression, Boostcamp, Garmin/Apple Watch, MyFitnessPal, Fitbit), а не разбор отдельных приложений.
**Ground truth:** рекомендации сверены с текущим кодом `C:\Users\tukha\gymbook` (`src/ui/screens/Workout.tsx`, `src/ui/components/RestTimer.tsx`, `src/styles/app.css`, `src/styles/tokens.css`, `src/i18n/*`). Всё, что уже сделано правильно, помечено «не трогать».

---

## 0. TL;DR

1. Категория массово страдает **не от нехватки функций, а от их количества**: «too many metrics, too many tabs, too many advanced options right away» ([r/beginnerfitness](#src-12)).
2. Главный дефицит — **скорость одного действия**: «tap-once logging» выигрывает у «настрой сначала программу» ([r/workout](#src-9)). GymBook уже близок: вес/повторы предзаполнены, таймер стартует сам — но до «одного тапа» мешают мелочи (confirm-диалог, мелкие кнопки таймера, ввод дробей).
3. **Таймер отдыха и его сигнал** — самый частый предмет жалоб и костылей: люди держат второе приложение-таймер, потому что нужна вибрация/звук ([r/AppleWatch](#src-16), [r/AppleWatch](#src-17)).
4. **Потеря данных** — самый тяжёлый и непрощаемый провал: «What’s the point of having a workout tracker app if it doesn’t maintain your logs!» ([r/fitbod](#src-13)).
5. Для GymBook оптимум: **один экран, ≥44px тапы, ноль обязательных шагов, полный офлайн, тихие празднования, никаких аккаунтов/соцфида/стриков**. Топ-10 — в [разделе 8](#8-топ-10-улучшений-ux-для-gymbook).

---

## 1. Метод и ограничения (читать до цитат)

* `web_search` в этой сессии недоступен (HTTP 402, Insufficient Balance), поэтому поиск шёл через **Brave Search** (сниппеты с цитатами Reddit) + прямые fetch'и первоисточников.
* Reddit отдаёт 403 на прямые запросы; цитаты получены из поисковых сниппетов Brave (даты и названия тредов сохранены) и частично через PullPush API. Где ID треда не восстановился, ссылка ведёт на **поиск Reddit по точному названию** — так ссылка остаётся рабочей.
* App Store/Play Store не отдают отзывы в HTML без JS, поэтому «общие тренды отзывов» собраны по форумам (r/…, GitHub issues продуктов) — это тот же пользовательский голос, но с атрибуцией.
* Ни одна рекомендация не требует сервера, аккаунта или сети. Это проверяется в [guardrail-таблице](#8-топ-10-улучшений-ux-для-gymbook).
* Легенда сложности: **S** ≤ 1 день · **M** 2–5 дней · **L** > 1 недели (для одного разработчика).
* Влияние на «нулевое трение»: **🔴 высокое** (убирает барьер) · **🟡 среднее** · **⚪ низкое/отложить**.

---

## 2. Что в GymBook уже правильно (не ломать при редизайне)

| # | Уже есть | Где в коде | Почему это ценно (источник) |
|---|----------|-----------|------------------------------|
| A1 | Предзаполнение вес/повторы/подходы из прошлой тренировки | `Workout.tsx:122`, `domain/progression.ts` | Убирает главный источник тапов: «All I need to do is tap once after each set» ([r/workout](#src-9)) |
| A2 | Подсказка прогрессии + «применить» одной ссылкой | `Workout.tsx:135-149` | Решает «how much did I lift last time / am I improving» без графиков ([r/beginnerfitness](#src-12)) |
| A3 | Таймер отдыха автостартует по ✓ и настраивается per-exercise | `Workout.tsx:76-78`, `domain/rest.ts` | Паттерн «Strong: custom rest timers that start automatically» ([r/AppleWatch](#src-16)) |
| A4 | Тапы ≥44px у основных кнопок (.btn, .segmented, inputs, chips) | `app.css:249,293,430,444,523,553,587,691` | 44×44 = WCAG 2.5.5 Enhanced; 1 см по NN/g ([WCAG](#src-4), [NN/g](#src-2)) |
| A5 | `:focus-visible` + `prefers-reduced-motion` | `tokens.css:96-106` | Готовность к клавиатуре и вестибулярной чувствительности ([NN/g](#src-3)) |
| A6 | Тёмная тема на токенах `color-scheme`, OLED-чёрный фон | `tokens.css:24-39` | Экономия батареи + меньше слепящего света в зале; контраст заявлен как AA |
| A7 | RU/EN i18n вынесен в `src/i18n/*`, есть плюрализация-инфраструктура | `i18n/core.ts` | Локализация — не «потом», а часть каркаса |
| A8 | Бэкап/миграции/напоминание о бэкапе | `data/backup.ts`, `domain/backupReminder.ts`, `domain/migrations.ts` | Прямая профилактика «потерял 5 лет истории» ([r/progressionapp](#src-18), [GitHub #616](#src-21)) |

**Вывод:** GymBook уже на 70% соответствует лучшим практикам. Дальше — точечная шлифовка, а не перестройка. Любое новое улучшение должно оставлять A1–A8 включёнными по умолчанию.

---

## 3. Сводная таблица паттернов

Проблема → что делают лучшие → как применить в GymBook (один экран, ≥44px, офлайн).

| # | Проблема пользователя | Паттерн лучших | Как в GymBook | S/M/L | Влияние |
|---|----------------------|----------------|----------------|-------|---------|
| P1 | «Логирование ломает ритм»: слишком много тапов, правка веса/повторов выбивает из потока | Одна карточка упражнения, степперы ±, предзаполнение, ✓ на весь ряд | Степперы ±2.5 кг / ±1 повтор вокруг полей; «✓ подход» — одна кнопка ≥44px на всю ширину; убрать `confirm()` | S | 🔴 |
| P2 | Мелкие кнопки, «constantly hitting the wrong button» | Крупные тапы, минимум элементов, «фокус-режим» | Все интерактивные элементы ≥44×44; таймер и его кнопки увеличить; убрать 40px `.toggle-row` | S | 🔴 |
| P3 | Таймер отдыха приходится держать в другом приложении | Встроенный таймер: автостарт, per-exercise, +30 с, стоп | Уже есть; добавить персистентность и кнопки ≥44px | S | 🔴 |
| P4 | Пропустил сигнал окончания отдыха (телефон в кармане/без звука) | Звук + вибро + визуальный флеш, настраиваемо | iOS Safari не умеет `navigator.vibrate` → нужен WebAudio-«динь» + флеш + Wake Lock | S/M | 🔴 |
| P5 | Экран гаснет / вкладка выгружается — таймер и подход потеряны | Wake Lock + восстановление состояния из хранилища | `navigator.wakeLock` (Baseline 2025) на время отдыха; `restUntil` сохранять в localStorage | S | 🔴 |
| P6 | PR незаметен или, наоборот, бесит попапом | Тихий inline-бейдж «PR» + haptic, без модалки, отключаемо | Детект PR в момент ✓ (вес×повторы vs история), бейдж в строке, без диалога | S/M | 🟡 |
| P7 | «Progress» — это стена цифр или пусто | Sparkline e1RM/объёма по упражнению, тренд, а не дашборд | Мини-график на экране упражнения/истории; без новых вкладок | S | 🟡 |
| P8 | Карта мышц — просят, но неточная бесит | Heatmap как *награда* после тренировки, только с корректными данными | Не делать центральной фичей; позже — на экране итога, с дисклеймером и правкой распределения | L | ⚪ |
| P9 | «Что я делал в прошлый раз?» — надо копаться | Inline «прошлый раз» + лента/календарь, фильтр по упражнению | «Прошлый раз» уже inline; добавить историю с фильтром, без модалок | S/M | 🟡 |
| P10 | Сложный старт: аккаунт, квиз, «создай программу» | Пустое состояние = один CTA, 3 шаблона, пропустить квиз | Разрешить пропуск Quiz и старт «пустой тренировки»; 2–3 готовых шаблона локально | S/M | 🔴 |
| P11 | Пустые состояния пугают («ничего нет») | Empty state объясняет пользу и даёт 1 действие | Переписать пустые экраны: заголовок + 1 строка + 1 кнопка; без иллюстраций-заглушек | S | 🟡 |
| P12 | Установка PWA непонятна, «где приложение?» | Не блокировать; подсказка в момент пользы; на iOS — инструкция | Карточка «Установить» после 2-й тренировки; iOS: «Поделиться → На экран Домой» со скриншотом | S | 🟡 |
| P13 | Нет сети в подвале зала — приложение мертво | Полный офлайн-first, ноль спиннеров, статус «сохранено локально» | GymBook уже локальный; убрать любые сетевые зависимости из критического пути; индикатор «офлайн — ок» | S | 🔴 |
| P14 | Тёмная тема слепит/не следует системе | Авто по `prefers-color-scheme` + ручной переключатель | Проверить, что авто-режим есть по умолчанию; контраст ≥4.5:1 в обеих темах | S | 🟡 |
| P15 | Перегруженность: 60% экрана — кнопки, «data nerds» | Progressive disclosure: главное сейчас, остальное в лист | Свернуть подсказки/настройки в bottom sheet; не добавлять вкладок | M | 🔴 |
| P16 | Доступность: скринридер не читает подход, фокус теряется | Явные `aria-label`, `aria-live` для таймера/статусов, логичный tab-order | Пройти чек-лист [раздела 5](#5-доступность-wcag-aa--screen-readers) | M | 🟡 |
| P17 | RU/EN: «12,5» превращается в 0, кривые плюрали, кг/фунты | Парсинг локали, `Intl`, канонические единицы | Фикс `Number('12,5') → 0`; единицы хранить в кг, показывать в кг/фунтах | S | 🔴 |
| P18 | На десктопе неудобно: нет горячих клавиш, фокус не виден | Tab/Enter/Space, шорткаты, видимый фокус | Focus-visible есть; добавить Space=✓, +/− вес, Esc=закрыть лист | S/M | ⚪ |
| P19 | Страх потерять данные после апдейта | Экспорт JSON + версия схемы + «не перезаписывать нечитаемое» | Бэкап есть; добавить авто-экспорт по расписанию и защиту от silent overwrite | S/M | 🔴 |
| P20 | Наг-уведомления и «мотивационные» попапы | Ноль пушей, ноль стриков, никакой давящей геймификации | Не добавлять push/streak-давление; максимум — локальная сводка «неделя закрыта» | — | 🟡 |

---

## 4. Паттерны детально

### 4.1. Ввод подхода одной рукой

**Что делают лучшие.** Логирование сводится к одному тапу по заранее заполненной строке. Эталон, который дословно совпадает с целями GymBook, — «focus mode» в открытом трекере: «exercise name, „Sæt 3 af 4“, big weight and reps steppers (±2,5 kg, ±1 rep) prefilled from last time, and one huge „✓ Udført“ button» ([GitHub #275](#src-19)). Второй паттерн — «плавающая кнопка завершения всегда под рукой» ([GitHub #534](#src-22)).

**Что бесит.** «takes just a bit too many taps · adjusting weight/reps interrupts the rhythm · you end up thinking about the app instead of lifting» ([r/workout](#src-9)). И обратная крайность — когда «интерфейс настройки» съедает экран: «60% of the screen is buttons so you cant even see what is being logged» ([GitHub #205](#src-20)).

**Как в GymBook.** Карточка `P1`:
1. Строка упражнения: название + «3 из 4» + прошлый результат.
2. Крупные степперы `−/+` слева и справа от значения (вес — шаг 2.5 кг, повторы — 1), сами значения остаются полем ввода для точного ввода.
3. Одна кнопка `✓ Подход` на всю ширину (≥52px), автостарт таймера сохраняется.
4. Убрать `confirm()` при удалении (`Workout.tsx:86`): заменить на «удалено · Вернуть» тостом — это убирает блокирующий диалог и не теряет данные.
5. Не добавлять новых экранов: всё в существующем `Workout.tsx`.

**Guardrail:** не вводить «мастер подхода», не требовать заполнить все поля — значения уже предзаполнены.

---

### 4.2. Крупные тапы и один экран

**Что делают лучшие.** Apple HIG/практика: тап-таргет ≥44pt; NN/g: минимум 1×1 см, потому что «the impact area of the typical thumb is… 2.5 cm wide» ([NN/g](#src-2)). WCAG 2.5.8 (AA) требует 24×24 CSS px как минимум, а 2.5.5 (Enhanced) — 44×44 ([WCAG](#src-4)).

**Что бесит.** «Touch targets are way too small… I have to tap the play button several times… The play button should be large and easy to tap even with winter gloves on» ([r/AppleWatch](#src-15)). «tiny buttons and extra steps… I’m constantly hitting the wrong button» ([r/AppleWatch](#src-16)).

**Как в GymBook.** Аудит уже почти пройден (A4), но есть три дырки:
* кнопки таймера отдыха: `padding: 7px 12px` при `font-size: 13px` → высота ~31px (`app.css:628-638`) — **поднять до 44px**, «+30 с» сделать крупной кнопкой, «✕» — 44×44 иконкой с `aria-label`;
* `.toggle-row` 40px (`app.css:1021`) → 44px;
* чекбоксы 22×22 (`app.css:1024`) — увеличить кликабельную область лейбла до 44px (сам чекбокс можно оставить).

**Правило для будущих фич:** новый интерактивный элемент без `min-height: 44px` не проходит ревью.

---

### 4.3. Таймер отдыха

**Что делают лучшие.** Автостарт по завершению подхода, индивидуальная длительность для упражнения, «+30 с», стоп, мини-бар поверх контента, не перекрывающий кнопку «готово».

**Что бесит.** «Each time I switch back to my times app and select the 45 second timer. It’s an annoying but necessary process… I feel the need to use the timer app so I have the vibration to remind me that rest is over» ([r/AppleWatch](#src-17)). Люди ставят таймер отдельно, потому что встроенный не сигналит ([r/AppleWatch](#src-17)).

**Как в GymBook.** Уже есть A3/A4. Добавить:
* **персистентность**: `restUntil` хранить в localStorage и восстанавливать при монтировании; сейчас это state компонента (`Workout.tsx:17`) → потеряется при перезагрузке/выгрузке вкладки;
* кнопки ≥44px (см. 4.2);
* «−15 с» и «+30 с» вместо только «+30»;
* не показывать таймер, если пользователь сам его остановил, и не автостартовать повторно при повторном ✓ (сейчас `!wasDone` — ок).

**Почему важно:** таймер — единственная фича, ради которой пользователи готовы держать второе приложение. Это дешёвая победа.

---

### 4.4. Сигналы окончания (и ограничения iOS)

**Что делают лучшие.** Три канала одновременно: звук, вибрация, визуальный флеш. Настройка «только вибро/без звука» для тех, кто в наушниках.

**Что бесит.** Пропущенный сигнал = сорванный отдых; громкий сигнал в наушниках = стыд.

**Как в GymBook (технически важно):**
1. `navigator.vibrate` есть в Android Chrome, но **не реализован в Safari/iOS** и помечен MDN как «Limited availability / not Baseline» ([MDN vibrate](#src-5)). Сейчас `Workout.tsx:37` полагается только на него — на iPhone сигнала нет вообще.
2. Добавить **WebAudio**: короткий «динь» через `AudioContext`, разблокированный на первом пользовательском тапе (иначе autoplay-политика заглушит). Громкость — системная, без собственного микшера.
3. **Визуальный флеш**: `restdone` уже есть (`app.css:1034`), но без `role="status"`; добавить `aria-live="polite"` и не гасить через 4 с при `prefers-reduced-motion` (текст важнее анимации).
4. **Wake Lock**: `navigator.wakeLock.request('screen')` на время отдыха, `Baseline 2025`, https-only ([MDN Wake Lock](#src-6)). Освобождать при уходе с экрана; если API нет — тихо игнорировать.
5. Настройка в Settings: «сигнал: звук / вибро / оба / только экран».

**Guardrail:** никаких Notifications API и разрешений — сигнал работает только при открытом приложении; это честно и офлайн-совместимо.

---

### 4.5. PR / празднование

**Что делают лучшие.** Момент узнавания без прерывания: бейдж в строке подхода, haptic, короткая анимация; сводка PR — в конце тренировки. «A gold badge appears on the set immediately when a PR is detected… no popup or modal that interrupts their flow» ([FitPros](#src-23)). Геймификация работает: «The little ‘achievements’ are fun» ([r/workout](#src-8)).

**Что бесит.** «PR notifications can become noisy if you do not adjust them» ([GetHealthyCalculators](#src-24)); модалка поверх тренировки — худший вариант.

**Как в GymBook.** Детект в момент `onToggle`: сравнить `w × r` (или e1RM) с максимумом по упражнению в `db.log`. Показать:
* бейдж `PR` в строке + короткая подсветка (≤600 мс, отключается `prefers-reduced-motion`);
* `navigator.vibrate` там, где есть;
* в конце — 1 строка «Сегодня 2 PR» в итогах, без отдельного экрана;
* тумблер «праздновать PR» в Settings (по умолчанию вкл).

**Guardrail:** никаких конфетти-оверлеев, никаких «поделиться в соцсети», никаких обязательных экранов.

---

### 4.6. Графики и карта мышц

**Что делают лучшие.** Sparkline e1RM/объёма на экране упражнения, «прошлый раз» рядом с текущим подходом. Карта мышц — как визуальная награда в конце, а не как обязательный экран.

**Что бесит.** Неточность: «on seated row, it says upper back. It says nothing about lat engagement… I don’t think there’s a way to modify the muscle map» ([r/Hevy](#src-25)); «Yes, but is pretty useless» про heatmap часов ([r/Coros](#src-26)). И противоположное: «You’re severely overcomplicating doing pushups» — карта не нужна новичку ([r/bodyweightfitness](#src-27)).

**Как в GymBook.**
* **Сейчас:** минимальный sparkline (последние 8–12 точек e1RM) в карточке упражнения или в истории. Без новых вкладок.
* **Позже:** heatmap на экране итога тренировки, только если маппинг упражнение→мышцы курируемый и его можно поправить; иначе не выпускать — неточная карта хуже отсутствующей.
* Не делать карту центральной фичей и не строить вокруг неё онбординг.

**Сложность:** sparkline S; heatmap L (контент + UI правки + i18n названий мышц).

---

### 4.7. История

**Что делают лучшие.** Лента/календарь завершённых тренировок, фильтр по упражнению, быстрый возврат «повторить тренировку». Данные всегда доступны локально.

**Что бесит.** «Что я делал в прошлый раз?» при отсутствии истории; и обратное — простыня всех подходов без группировки.

**Как в GymBook.** История уже опирается на `db.log`; добавить: список по датам (неделя → тренировка → упражнения), фильтр по упражнению, «повторить» = создать черновик из прошлой. Ничего не грузить из сети.

---

### 4.8. Onboarding и пустые состояния

**Что делают лучшие.** Первая польза за 30 секунд: либо готовый шаблон, либо «пустая тренировка» с добавлением упражнения. Пустое состояние объясняет, что здесь появится, и даёт один CTA.

**Что бесит.** «Too many metrics, too many tabs, too many „advanced“ options right away… A beginner usually just wants: What am I doing today? How much did I lift last time? Am I improving?… simplicity + clarity > features» ([r/beginnerfitness](#src-12)). «Some are too complicated. Others are super basic. A few just feel like glorified spreadsheets» ([r/workout](#src-11)).

**Как в GymBook.** `Quiz.tsx` уже есть; критично, чтобы квиз можно было **пропустить** и сразу начать пустую тренировку. В пустом состоянии — 2–3 локальных шаблона (Full Body A/B, Верх/Низ) и «Создать самому». Без аккаунта, без «выберите цель», без обязательных шагов.

---

### 4.9. Установка PWA и офлайн

**Что делают лучшие.** Не блокируют интерфейс баннером; предлагают установку в момент пользы (после 2-й тренировки), объясняют выгоду («работает без интернета, иконка на экране»). На iOS нет `beforeinstallprompt`: только «Поделиться → На экран „Домой“», и это надо показать картинкой ([web.dev](#src-7)).

**Что бесит.** «The worst is needing connectivity… you need connectivity to see the workout, instant delete» ([r/workout](#src-11)).

**Как в GymBook.**
* Android/Chrome: перехватить `beforeinstallprompt`, показать карточку в Home после 2-й завершённой тренировки; кнопка «Позже» сохраняется навсегда.
* iOS: карточка-инструкция со скриншотом меню «Поделиться» (текст локализован — названия пунктов меню зависят от языка).
* После установки — ничего не менять в UI; никаких «rate us» и «включите уведомления».
* Офлайн: критический путь не должен делать ни одного `fetch`; индикатор «всё сохранено на устройстве» вместо спиннеров.

---

### 4.10. Тёмная тема

**Что делают лучшие.** Следование системной теме по умолчанию + ручной выбор (светлая/тёмная/системная), OLED-чёрный, контраст AA в обеих темах.

**Что бесит.** Слепящий белый экран в тёмном зале и «тёмная тема, в которой серый текст не читается».

**Как в GymBook.** Проверить, что по умолчанию `prefers-color-scheme`, а не жёсткий light; контраст `--mut` на `--card` в тёмной теме ≥4.5:1 (сейчас `#a1a1a6` на `#1c1c1e` — проходит, но проверить мелкий `caption` на `--section`). Не добавлять «AMOLED-режим» отдельным тумблером.

---

### 4.11. Перегруженность интерфейса

**Что делают лучшие.** Убирают, а не добавляют: «I thought the ideal workout screen would be packed with information… Then I actually started training with it, and realized that most of what I had built wasn’t adding much value… I ended up removing far more than I added» ([r/GarageGym](#src-28)).

**Что бесит.** «60% of the screen is buttons» ([GitHub #205](#src-20)); «data nerds»-дизайн ([r/beginnerfitness](#src-12)); попапы-обучалки.

**Как в GymBook.** Правило: на экране тренировки одновременно не больше **двух** «второстепенных» элементов (подсказка прогрессии, история, настройки упражнения). Всё остальное — в bottom sheet по тапу. Новые фичи не увеличивают количество тапов до ✓.

---

### 4.12. Данные и доверие

**Что делают лучшие.** Экспорт/импорт JSON, версия схемы, атомарная запись, бэкап-напоминание, «не перезаписывать нечитаемое пустым состоянием».

**Что бесит.** «I lost all my workout logs going back to mid December!… the second time updating has caused me to loose my workout data. What’s the point of having a workout tracker app if it doesn’t maintain your logs!» ([r/fitbod](#src-13)). «5 to 6 years of data gone» ([r/progressionapp](#src-18)). Классический баг: «unreadable saved data is silently replaced with an empty state… the store then immediately writes that empty state back to localStorage» ([GitHub #616](#src-21)).

**Как в GymBook.** A8 уже есть; добавить:
* при ошибке парсинга — не писать пустое состояние, показать «данные не прочитаны, скачать файл»;
* экспорт JSON в один тап в Settings + авто-напоминание раз в N тренировок;
* импорт с миграцией схемы и предпросмотром («12 тренировок, 340 подходов»).
* Ничего не удалять без возможности отмены.

---

## 5. Доступность (WCAG AA + screen readers)

### 5.1. Чек-лист WCAG 2.2 AA для GymBook

| SC | Требование | Действие в GymBook | Статус |
|----|-----------|--------------------|--------|
| 1.4.3 | Контраст текста 4.5:1 (3:1 для крупного) | Проверить `--mut`/`caption` в обеих темах; подписи полей не светлее 4.5:1 | 🟡 проверить |
| 1.4.11 | Контраст нетекстовых элементов 3:1 | Границы полей, иконки +/−, прогресс-бар | 🟡 |
| 1.4.4 | Масштаб 200% | Проверить, что ввод и кнопки не обрезаются | 🟡 |
| 1.4.10 | Reflow при 320px | Карточка упражнения должна складываться в столбец | 🟡 |
| 2.1.1 | Клавиатура | Все действия доступны с Tab/Enter/Space | 🟡 (см. §7) |
| 2.4.7 / 2.4.11 | Видимый фокус, не перекрыт | `:focus-visible` есть; фиксированный таймер не должен закрывать фокус | 🟢/🟡 |
| 2.5.8 | Тап ≥24×24 CSS px (AA) | Уже ≥44 у основных; починить таймер и toggle-row | 🟢/🟡 |
| 2.5.5 | Тап ≥44×44 (Enhanced) | Держать как внутренний стандарт | 🟢 |
| 2.2.1 | Управление временем | Таймер: «+30», «−15», «стоп»; не блокирует действия | 🟢 |
| 3.3.1/3.3.3 | Понятные ошибки и подсказки | Ошибка ввода веса/повторов текстом, не только красной рамкой | 🟡 |
| 4.1.2 | Name/Role/Value | У степперов `aria-label="Вес, кг"`, значение в `aria-valuenow`/тексте | 🟡 |
| 4.1.3 | Status messages | `role="status"`/`aria-live="polite"` для «отдых окончен», «сохранено», «PR» | 🟡 |

Легенда: 🟢 есть, 🟡 требует проверки/доработки.

### 5.2. Screen readers: что важно именно в зале

* **Порядок чтения** карточки: упражнение → «подход 3 из 4» → вес → повторы → ✓. Сейчас вложенные `<label>` читаются, но без контекста «какого упражнения»; добавить `aria-labelledby` на карточку.
* **Степперы** — это `button` с `aria-label` («Увеличить вес на 2.5 кг»), а не «+» без подписи.
* **Таймер** не должен перебивать речь каждую секунду: `role="timer"` + обновление только на значимых порогах (60/30/10/0) либо `aria-live="off"` с объявлением старта и финиша.
* **Статусы** («подход сохранён», «отдых окончен») — `aria-live="polite"`, не `assertive`.
* **Не прятать** смысл в цвете: «PR» — текст+иконка, «сохранено» — текст.
* Тест: VoiceOver (iOS) пройти сценарий «открыть тренировку → изменить вес → отметить подход → дождаться таймера» без зрения.

### 5.3. Тёмная тема и моторика

Тёмная тема — не только эстетика: меньше засветки в зале и экономия батареи. Для моторики критичны зоны попадания, а не визуальный размер: увеличивать padding/хитбокс, не обязательно иконку.

---

## 6. Локализация RU/EN

| Риск | Пример | Решение |
|------|--------|---------|
| Десятичная запятая | `Number('12,5') === NaN`, а в `Workout.tsx:160` стоит `Number(value) или 0` → вес обнуляется | Парсить через `parseFloat(v.replace(',', '.'))`; для полей — `inputMode="decimal"` и `type="text"` (не `number`, который в части браузеров отбрасывает запятую) |
| Единицы | кг vs lb | Хранить канонически в кг; конвертировать только при отображении/вводе; шаг 2.5 кг ↔ 5 lb |
| Плюрализация | «3 подхода / 1 подход / 5 подходов», «неделя/недели/недель» | `Intl.PluralRules` в `i18n/core.ts`; проверить все строки с числами |
| Даты/недели | Пн vs Вс как первый день; формат ДД.ММ.ГГГГ | `Intl.DateTimeFormat`; неделя начинается с понедельника в RU |
| Длина строк | DE/EN длиннее на 30% | Кнопки с `min-height`, текст переносится, не обрезается |
| Имена упражнений | RU-названия из каталога и EN-импорт | Не переводить пользовательские названия; каталог — с алиасами для поиска на двух языках |
| Доступность | скринридер читает «12.5» как «двенадцать точка пять» | Озвучивать через `aria-label` с полной фразой («вес 12 целых 5 десятых килограмма») только там, где это критично |

Правило: **никаких строк в JSX** — только `t('key')`; i18n-ключи с плюрализацией тестируются юнит-тестом на 3 языка.

---

## 7. Клавиатура и десктоп

GymBook — мобильный first, но десктоп используется для планирования и истории.

* **Tab-order** = визуальный порядок: упражнение → вес → повторы → подходы → ✓.
* **Enter/Space** на кнопке ✓ отмечает подход; **Esc** закрывает bottom sheet; **стрелки** меняют значение в степпере, если он в фокусе.
* **Шорткаты** (только вне полей ввода, не мешать печати): `Space` = отметить подход, `+`/`−` = вес ±2.5, `R` = таймер +30, `N` = следующее упражнение. Показывать подсказку `?` один раз.
* **Видимый фокус** уже есть; проверить, что фиксированный таймер не перекрывает сфокусированный элемент (SC 2.4.11).
* **Не ловить** глобальные хоткеи, когда фокус в `input`/`textarea`.
* На десктопе тап-таргеты можно уменьшить до 32–36px, но не ниже 24 (WCAG AA).

---

## 8. Топ-10 улучшений UX для GymBook

Приоритеты: **P0** — до следующего релиза, **P1** — следующий цикл, **P2** — после.

| # | Улучшение | P | S/M/L | Нулевое трение | Guardrail-проверка |
|---|-----------|---|-------|----------------|--------------------|
| 1 | **Степперы ±2.5 кг / ±1 повтор + ✓ на всю ширину**; убрать `confirm()` (undo-тост) | P0 | S | 🔴 | Без сервера/аккаунта ✅. Не добавляет шагов (та же карточка) ✅. Когнитивная нагрузка не растёт: поля те же, +2 кнопки ✅ |
| 2 | **Починить ввод дробей** («12,5» → 0) и единицы кг/lb | P0 | S | 🔴 | Локально ✅. Шагов не добавляет ✅. Не растёт ✅ |
| 3 | **Таймер отдыха: персистентность + кнопки ≥44px + «−15/стоп»** | P0 | S | 🔴 | Локально ✅. Не добавляет шагов ✅. Не растёт ✅ |
| 4 | **Сигнал окончания отдыха на iOS**: WebAudio-«динь» + флеш + Wake Lock, настройка каналов | P0 | S/M | 🔴 | Без разрешений/пушей ✅. Не добавляет обязательных шагов (настройка опциональна) ✅. Не растёт (один звук) ✅ |
| 5 | **PR-момент без модалки**: inline-бейдж + haptic + строка в итогах, отключаемо | P1 | S/M | 🟡 | Локально ✅. Не блокирует поток ✅. Нагрузка не растёт (только бейдж) ✅ |
| 6 | **Старт за 30 секунд**: пропуск Quiz, 2–3 локальных шаблона, «пустая тренировка» | P1 | M | 🔴 | Без аккаунта ✅. Убирает обязательные шаги ✅. Снижает нагрузку ✅ |
| 7 | **История в один тап**: лента по датам + фильтр по упражнению + «повторить» | P1 | S/M | 🟡 | Локально ✅. Не добавляет шагов к тренировке ✅. Не растёт (одна вкладка уже есть) ✅ |
| 8 | **Пустые состояния с одним CTA** (и «офлайн — всё сохранено» вместо спиннеров) | P1 | S | 🟡 | Полностью офлайн ✅. Один шаг ✅. Снижает нагрузку ✅ |
| 9 | **Установка PWA без навязывания**: Android — карточка после 2-й тренировки; iOS — инструкция со скриншотом | P1 | S | 🟡 | Без сервера ✅. Не блокирует ✅. Нагрузка не растёт (одна карточка, «позже» навсегда) ✅ |
| 10 | **Контраст/фокус/aria-live аудит** по чек-листу WCAG AA + VoiceOver-прогон | P1/P2 | M | 🟡 | Офлайн ✅. Не добавляет шагов ✅. Нагрузка не растёт (семантика, не UI) ✅ |

**Не вошло в топ-10, но держать в бэклоге:** sparkline e1RM (P2, S), карта мышц (P2, L, только с корректными данными), клавиатурные шорткаты (P2, S), авто-тёмная тема (P2, S).

### 8.1. Как измерять «нулевое трение»

* **Time-to-log**: от открытия приложения до первого ✓ подхода — **≤ 5 секунд** (замер вручную, 5 пользователей).
* **Taps per set** — **≤ 2** (изменить вес/повторы и ✓), для «как прошлый раз» — **1**.
* **Ни одного модального окна** в потоке тренировки (кроме bottom sheet по явному тапу).
* **Офлайн-тест**: airplane mode → полный сценарий тренировки → reload → данные и таймер на месте.
* **A11y-тест**: VoiceOver / TalkBack-сценарий без зрения; все кнопки ≥44px по аудиту Playwright.
* **Zero-account-тест**: удалить localStorage → пройти онбординг без регистрации за ≤ 60 секунд.

---

## 9. Чего НЕ копировать у конкурентов

### 9.1. Аккаунт/облако как условие входа (и соцфид вокруг тренировки)
Hevy/Strong строят удержание через аккаунт, друзей и ленту. Это даёт рост, но противоречит офлайн-first и приватности GymBook: локальные данные без аккаунта — это осознанная ценность, а не недоработка. Плюс соцфид повышает когнитивную нагрузку и риск «залипнуть» между подходами (см. тред про phone addiction: «my 90-second rest has turned into 4 minutes» — [r/workout](#src-10)). **Не добавлять:** обязательную регистрацию, синк, шаринг, комментарии, публичные профили. Максимум — экспорт JSON.

### 9.2. Геймификация-наг: стрики, пуш-уведомления, «мотивационные» попапы, достижения-модалки
«Mostly notifications, the „motivational“ prompts… The worst is needing connectivity» ([r/workout](#src-11)); «The nagging from the app is annoying and needs to be configurable» ([r/Fitbit](#src-14)); полноэкранная реклама в момент логирования ([r/MyFitnessPal](#src-29)). Пуши противоречат офлайн-first и нулевому трению (на iOS веб-пуш вообще требует установленной PWA и разрешения), а стрик-давление ломает главный сценарий «пришёл, потренировался, ушёл». **Максимум:** локальная строка «3 тренировки за неделю» в итогах, без уведомлений и без потери стрика.

### 9.3. Перегруженные дашборды, heatmap-как-хайп, AI-коуч
«Too many metrics, too many tabs» ([r/beginnerfitness](#src-12)); «60% of the screen is buttons» ([GitHub #205](#src-20)); «Yes, but is pretty useless» про heatmap ([r/Coros](#src-26)); конструктор «миллиона настроек» сам автор называет «nightmare to maintain and use» ([r/naturalbodybuilding](#src-30)). Исключение — карта мышц как точная награда в конце, но не как центральная фича и не как повод усложнить ввод.

**Бонус — не копировать:** блокирующие `confirm()`-диалоги и «мастера настройки» перед каждой тренировкой; принудительные туториалы-оверлеи; платные стены в момент ✓.

---

## 10. Guardrail-контроль (обязательно к каждому PR)

Перед мержем любой UX-фичи проверить:

1. **Нет сети** — фича работает в airplane mode; нет `fetch` в критическом пути.
2. **Нет аккаунта** — ни один экран не требует email/логина.
3. **Нет обязательных шагов** — пользователь может пропустить онбординг, обучение, установку PWA.
4. **Когнитивная нагрузка не растёт** — на экране тренировки не появляется новых постоянных элементов; всё новое — за одним тапом и закрывается.
5. **Нет потери данных** — новое состояние пишется атомарно, нечитаемое не перезаписывается пустым.
6. **Тап ≥44px** и **контраст AA** для всех новых элементов.
7. **Ноль новых разрешений** (уведомления, гео, камера, вибрация-специфичные API не требуют разрешения, но и не гарантированы — деградировать тихо).

---

## 11. Источники

### Первоисточники по UX/доступности
1. <a id="src-1"></a>[NN/g. Mobile User Experience: Limitations and Strengths (2015)](https://www.nngroup.com/articles/mobile-ux/) — короткие сессии (72 с), «design for interruptions», mobile content вдвое сложнее.
2. <a id="src-2"></a>[NN/g. Touch Targets on Touchscreens (2019)](https://www.nngroup.com/articles/touch-target-size/) — минимум 1×1 см; палец 1.6–2 см, большой палец ~2.5 см.
3. <a id="src-3"></a>[NN/g. Keyboard-Only Navigation for Improved Accessibility (2014)](https://www.nngroup.com/articles/keyboard-accessibility/) — видимый фокус, доступность всех интерактивных элементов.
4. <a id="src-4"></a>[W3C. Understanding SC 2.5.8 Target Size (Minimum), AA](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) — 24×24 CSS px; Enhanced (2.5.5) — 44×44.
5. <a id="src-5"></a>[MDN. Navigator.vibrate()](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate) — «Limited availability», не Baseline: на iOS не работает.
6. <a id="src-6"></a>[MDN. Screen Wake Lock API](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API) — Baseline 2025, только HTTPS, нужен активный документ.
7. <a id="src-7"></a>[web.dev. Learn PWA → Installation](https://web.dev/learn/pwa/installation) — на iOS нет промпта установки, только «Поделиться → На экран Домой»; инструкции надо локализовать.

### Reddit (голос пользователей)
8. <a id="src-8"></a>[r/workout. «what’s your go-to app for tracking workouts?» (2026)](https://www.reddit.com/r/workout/comments/1t11z4m/whats_your_goto_app_for_tracking_workouts_and_the/) — «The little ‘achievements’ are fun».
9. <a id="src-9"></a>[r/workout. «Does anyone else feel like workout logging still breaks your flow?» (2026) — поиск по названию](https://www.reddit.com/r/workout/search/?q=%22breaks+your+flow%22&restrict_sr=1&sort=relevance) — «too many taps», «tap once after each set».
10. <a id="src-10"></a>[r/workout. «Phone addiction in gym. Anyone struggle with it?» (2026) — поиск](https://www.reddit.com/r/workout/search/?q=phone+addiction+in+gym&restrict_sr=1&sort=relevance) — «my 90-second rest has turned into 4 minutes».
11. <a id="src-11"></a>[r/workout. «Be honest: What annoys you the most about fitness apps?» (2025) — поиск](https://www.reddit.com/r/workout/search/?q=%22What+annoys+you+the+most+about+fitness+apps%22&restrict_sr=1&sort=relevance) — «worst is needing connectivity… instant delete»; notifications/мотивационные промпты.
12. <a id="src-12"></a>[r/beginnerfitness. «Why do so many workout apps feel overwhelming for beginners?» (2026) — поиск](https://www.reddit.com/r/beginnerfitness/search/?q=%22workout+apps+feel+overwhelming%22&restrict_sr=1&sort=relevance) — «too many metrics, too many tabs… built for data nerds».
13. <a id="src-13"></a>[r/fitbod. «Lost Workout Data… Again» (2019)](https://www.reddit.com/r/fitbod/comments/aqa64n/lost_workout_data_again/) — «What’s the point of having a workout tracker app if it doesn’t maintain your logs!».
14. <a id="src-14"></a>[r/Fitbit. «How to stop these pop ups…» (2025) — поиск](https://www.reddit.com/r/Fitbit/search/?q=risk+of+under+training+pop+ups&restrict_sr=1&sort=relevance) — «The nagging from the app is annoying».
15. <a id="src-15"></a>[r/AppleWatch. «Apple needs to fix the Workout app» (2025) — поиск](https://www.reddit.com/r/AppleWatch/search/?q=%22Apple+needs+to+fix+the+Workout+app%22&restrict_sr=1&sort=relevance) — «Touch targets are way too small… should be large… even with winter gloves on».
16. <a id="src-16"></a>[r/AppleWatch. «Rest timer for workouts?» (2023) — поиск](https://www.reddit.com/r/AppleWatch/search/?q=%22Rest+timer+for+workouts%22&restrict_sr=1&sort=relevance) — Strong: «custom rest timers… start automatically».
17. <a id="src-17"></a>[r/AppleWatch. «All I want is to have a timer built into the fitness app» (2023) — поиск](https://www.reddit.com/r/AppleWatch/search/?q=%22timer+built+into+the+fitness+app%22&restrict_sr=1&sort=relevance) — «annoying but necessary process… need the vibration».
18. <a id="src-18"></a>[r/progressionapp. «5 to 6 years of data gone» (2021) — поиск](https://www.reddit.com/r/progressionapp/search/?q=%22years+of+data+gone%22&restrict_sr=1&sort=relevance) — «all of my data is gone».
19. <a id="src-19"></a>[GitHub. Focus mode: one set at a time with huge buttons (issue #275)](https://github.com/Hand6erg/workout-tracker/issues/275) — «big weight and reps steppers (±2,5 kg, ±1 rep) prefilled from last time, and one huge „✓ Udført“ button».
20. <a id="src-20"></a>[GitHub. «The session screen is mostly controls, and the log is what got squeezed out» (issue #205)](https://github.com/justinahn711/weight-training-app/issues/205) — «60% of the screen is buttons».
21. <a id="src-21"></a>[GitHub. «unreadable saved data is silently replaced with an empty state» (issue #616)](https://github.com/Hand6erg/workout-tracker/issues/616) — «store then immediately writes that empty state back to localStorage».
22. <a id="src-22"></a>[GitHub. «big floating „Finish workout“ button that is always ready» (issue #534)](https://github.com/TheBigOso/gym/issues/534) — паттерн всегда доступного завершения.
23. <a id="src-23"></a>[FitPros. Personal Records Tracking for Fitness Apps](https://fitpros.io/personal-records) — «no popup or modal that interrupts their flow. Just a clean badge».
24. <a id="src-24"></a>[GetHealthyCalculators. Best PR Tracker Apps (2026)](https://gethealthycalculators.com/blog/best-pr-tracking-apps) — «PR notifications can become noisy if you do not adjust them».
25. <a id="src-25"></a>[r/Hevy. «Muscle distribution heat map accurate?» (2024) — поиск](https://www.reddit.com/r/Hevy/search/?q=muscle+distribution+heat+map&restrict_sr=1&sort=relevance) — неточный маппинг, нельзя поправить.
26. <a id="src-26"></a>[r/Coros. «Does the Pace 3 have the muscle heat map option?» (2023) — поиск](https://www.reddit.com/r/Coros/search/?q=muscle+heat+map&restrict_sr=1&sort=relevance) — «Yes, but is pretty useless».
27. <a id="src-27"></a>[r/bodyweightfitness. «Is there an app that lets you create workouts and see which muscles are used?» (2024) — поиск](https://www.reddit.com/r/bodyweightfitness/search/?q=which+muscles+are+used&restrict_sr=1&sort=relevance) — «You’re severely overcomplicating doing pushups».
28. <a id="src-28"></a>[r/GarageGym. «I spent months creating my perfect home gym workout screen» (2026) — поиск](https://www.reddit.com/r/GarageGym/search/?q=perfect+home+gym+workout+screen&restrict_sr=1&sort=relevance) — «I ended up removing far more than I added».
29. <a id="src-29"></a>[r/MyFitnessPal. «New Popup Ads Are Extremely Annoying» (2022) — поиск](https://www.reddit.com/r/MyFitnessPal/search/?q=popup+ads&restrict_sr=1&sort=relevance) — реклама мешает логированию.
30. <a id="src-30"></a>[r/naturalbodybuilding. «What annoys you most about apps for tracking workouts?» (2025) — поиск](https://www.reddit.com/r/naturalbodybuilding/search/?q=annoys+tracking+workouts&restrict_sr=1&sort=relevance) — «app with a million settings… nightmare to maintain and use».

> Примечание: прямые ссылки на Reddit-треды без восстановленного ID даны как поиск по точному названию — Reddit блокирует автоматические fetch'и, ID теряется в редиректах поисковика. Тред однозначно находится по названию и дате.

---

## Приложение A. Цитаты-якоря (для дизайн-ревью)

> «takes just a bit too many taps… adjusting weight/reps interrupts the rhythm… you end up thinking about the app instead of lifting» — [r/workout, 2026](#src-9)

> «Too many metrics, too many tabs, too many „advanced“ options right away… simplicity + clarity > features» — [r/beginnerfitness, 2026](#src-12)

> «I thought the ideal workout screen would be packed with information… I ended up removing far more than I added» — [r/GarageGym, 2026](#src-28)

> «Touch targets are way too small… The play button should be large and easy to tap even with winter gloves on» — [r/AppleWatch, 2025](#src-15)

> «Each time I switch back to my times app and select the 45 second timer. It’s an annoying but necessary process… I feel the need to use the timer app so I have the vibration» — [r/AppleWatch, 2023](#src-17)

> «The worst is needing connectivity… you need connectivity to see the workout, instant delete» — [r/workout, 2025](#src-11)

> «What’s the point of having a workout tracker app if it doesn’t maintain your logs!» — [r/fitbod, 2019](#src-13)

> «A gold badge appears on the set immediately when a PR is detected… no popup or modal that interrupts their flow» — [FitPros](#src-23)

> «on seated row, it says upper back… I don’t think there’s a way to modify the muscle map» — [r/Hevy, 2024](#src-25)

> «I ended up just tracking my workouts in a plain sheet… Still holding out hope there’s an app out there that actually works» — [r/workout, 2026](#src-9)

---

## Приложение B. Чек-лист приёмки UX-релиза

- [ ] Один экран тренировки: нет новых обязательных экранов/модалок.
- [ ] Все тапы ≥44px (автотест по DOM: `getBoundingClientRect`).
- [ ] Ввод «12,5 кг» не превращается в 0; единицы переключаются в Settings.
- [ ] Таймер: автостарт, «+30/−15/стоп», переживает reload, сигналит без вибрации (iOS).
- [ ] `restdone` и «подход сохранён» — `role="status"`.
- [ ] Офлайн-прогон: airplane mode → тренировка → reload → данные на месте.
- [ ] Бэкап: экспорт JSON валиден, импорт мигрирует схему, нечитаемое не затирается.
- [ ] Пустые состояния: 1 заголовок, 1 пояснение, 1 CTA.
- [ ] Установка PWA: не блокирует, «позже» навсегда, iOS-инструкция локализована.
- [ ] Тёмная тема: авто по системе, контраст AA, нет чистого белого фона.
- [ ] VoiceOver-прогон одного подхода и таймера.

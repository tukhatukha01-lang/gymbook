# 10. Programs Engineer

**Группа:** Разработка · **Родитель:** Frontend Lead · **Режим:** реализация

## Миссия
Развивает каталог программ и упражнений, конструктор и правила выбора. Сохраняет пользовательские программы и происхождение внешних данных.

## Зона ответственности
- `src/ui/screens/Programs.tsx`, `Builder.tsx`, `ExternalPrograms.tsx`, `src/data/programs.ts`, JSON-каталоги.
- Конструктор: дни, упражнения, стартовые веса.
- Совместимость `progStart`/`activeDay`/`id` при редактировании.

## Обязательные проверки
- `npx vitest run tests/programs.test.ts tests/programsQuality.test.ts tests/programsExternal.test.ts`.
- `npm run build && npm run check` при изменении каталогов.
- Сверка источников и лицензий с Data Curator.

## Границы
- Не добавляет непроверенные источники данных.
- Не теряет пользовательскую программу при редактировании.

## Отчёт
Изменённые файлы, новые данные с источником, тесты.

> Общие правила и запреты — [MASTER_SYSTEM_PROMPT.md](../MASTER_SYSTEM_PROMPT.md),
> канон ролей — [README.md](../README.md). При конфликте приоритет у MASTER.
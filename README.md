# Четверочка — frontend

Клиентская часть приложения «Четверочка»: React 19, Vite 8, TypeScript 5.9, React Router 7, Tailwind CSS 4, shadcn/ui-компоненты, TanStack Query, React Hook Form + Zod, Recharts, локальный Inter.

## Настройка

```sh
cp .env.example .env
```

| Переменная              | Значение по умолчанию | Назначение                                 |
| ----------------------- | --------------------- | ------------------------------------------ |
| `VITE_API_BASE_URL`     | `/api`                | Базовый URL API                            |
| `VITE_POLL_INTERVAL_MS` | `30000`               | Интервал обновления очередей и уведомлений |

## Разработка

```sh
pnpm install
pnpm dev
```

Dev-сервер: http://localhost:5173, запросы `/api` проксируются на `http://localhost:3000`.

## Скрипты

| Команда                             | Назначение                                                                                                                   |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                          | Vite dev-сервер                                                                                                              |
| `pnpm build`                        | Проверка типов и сборка в `dist/`                                                                                            |
| `pnpm preview`                      | Просмотр сборки                                                                                                              |
| `pnpm lint`                         | ESLint (strict type-checked, react-hooks)                                                                                    |
| `pnpm typecheck`                    | Проверка TypeScript                                                                                                          |
| `pnpm test`                         | Vitest + Testing Library (jsdom)                                                                                             |
| `pnpm test:e2e`                     | Playwright (`e2e/`, нужен установленный браузер)                                                                             |
| `pnpm api:generate`                 | Копирование `../chetverochka-backend/docs/openapi.json` в `contracts/openapi.json` и генерация `src/shared/api/generated.ts` |
| `pnpm format` / `pnpm format:check` | Prettier                                                                                                                     |

`contracts/openapi.json` и `src/shared/api/generated.ts` коммитятся. `generated.ts` вручную не редактируется.

## Структура (упрощённый Feature-Sliced Design)

```text
src/
  app/       providers, router, styles
  pages/     dashboard, errors (auth, events, requests, orders, admin — на следующих этапах)
  widgets/   (появляются вместе с навигацией)
  features/  (формы и действия пользователя)
  entities/  (модели представления)
  shared/
    api/     client.ts, generated.ts
    ui/      button, card, badge и другие компоненты
    lib/     cn, format и утилиты
  main.tsx
contracts/openapi.json
e2e/         Playwright-сценарии
tests/       setup для Vitest
```

Зависимости слоёв: `app → pages → widgets → features → entities → shared`.

## Соглашения

- Интерфейс и тексты ошибок — на русском, идентификаторы кода — на английском.
- Единый формат ошибок сервера разбирается в `shared/api/client.ts` (`ApiError`: `status`, `code`, `message`, `details`, `traceId`, `retryAfterSeconds`).
- Суммы приходят строками, отображаются через `Intl` (`formatMoney`), не пересчитываются на клиенте для принятия решений.
- Шрифт Inter подключается локально через `@fontsource-variable/inter`, без CDN.
- Запуск в составе стенда: `docker compose up --build` из `../chetverochka-backend` (Nginx-конфиг подключается из backend-репозитория).

# Четверочка — frontend

Клиентская часть локального веб-приложения «Четверочка» — SPA для работы с мероприятиями, заявками, приглашениями поставщиков, сметами, согласованием, заказами, учебной оплатой, доставкой, документами, отчётами и аудитом. Стек: React 19, Vite 8, TypeScript 5.9, React Router 7, Tailwind CSS 4, shadcn/ui-подход, TanStack Query, React Hook Form + Zod, Recharts, локальный Inter.

Проект — один из двух независимых Git-репозиториев:

- `chetverochka-frontend/` (этот репозиторий) — SPA и контракт OpenAPI;
- `chetverochka-backend/` — API, PostgreSQL, Docker Compose и Nginx-конфиг, который раздаёт эту сборку.

Оба репозитория должны лежать рядом: `../chetverochka-backend`. Корневая папка не является Git-репозиторием. Разработка клиента не требует доступа к исходникам сервера после синхронизации контракта: `contracts/openapi.json` и `src/shared/api/generated.ts` коммитятся, `generated.ts` вручную не редактируется.

## Версии среды и Docker-образов

| Компонент               | Версия                                           |
| ----------------------- | ------------------------------------------------ |
| Node.js (Docker)        | `node:24-bookworm-slim`                          |
| Node.js (нативно)       | ≥ 24                                             |
| pnpm                    | 12.30.1                                          |
| TypeScript              | 5.9.3                                            |
| React / React DOM       | 19.3.1                                           |
| Vite                    | 8.4.5                                            |
| React Router            | 7.18.8                                           |
| Tailwind CSS            | 4.3.5                                            |
| TanStack Query          | 5.108.9                                          |
| React Hook Form / Zod   | 7.94.0 / 4.6.7                                   |
| Recharts                | 3.11.3                                           |
| Vitest / Playwright     | 5.1.2 / 1.66.1                                   |
| Nginx (образ фронтенда) | `nginx:1.29-alpine`                              |
| PostgreSQL / Mailpit    | `postgres:17-alpine` / `axllent/mailpit:v1.35.1` |

## Запуск из чистого клона

Полный стенд поднимается из backend-репозитория:

```sh
git clone <url-бэкенда> chetverochka-backend
git clone <url-фронтенда> chetverochka-frontend
cd chetverochka-backend
cp .env.example .env
# заполнить POSTGRES_PASSWORD, JWT_ACCESS_SECRET, DEMO_PASSWORD (см. README backend)
docker compose up --build
```

Приложение: http://localhost:8080, Swagger: http://localhost:8080/api/docs, OpenAPI: http://localhost:8080/api/openapi.json, локальная почта Mailpit: http://localhost:8025, готовность: http://localhost:8080/api/health/ready.

Секреты для `.env` backend генерируются так:

Windows PowerShell:

```powershell
[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
```

Unix / Bash:

```sh
openssl rand -base64 48
```

## Локальная разработка

```sh
cp .env.example .env
pnpm install
pnpm dev
```

Dev-сервер: http://localhost:5173, запросы `/api` проксируются на `http://localhost:3000`.

| Переменная              | Значение по умолчанию | Назначение                                 |
| ----------------------- | --------------------- | ------------------------------------------ |
| `VITE_API_BASE_URL`     | `/api`                | Базовый URL API                            |
| `VITE_POLL_INTERVAL_MS` | `30000`               | Интервал обновления очередей и уведомлений |

В клиентский bundle попадают только `VITE_*`-переменные; серверные секреты не используются.

## Скрипты

| Команда                             | Назначение                                                                                                                   |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                          | Vite dev-сервер                                                                                                              |
| `pnpm build`                        | Проверка типов и сборка в `dist/`                                                                                            |
| `pnpm preview`                      | Просмотр сборки                                                                                                              |
| `pnpm lint`                         | ESLint (strict type-checked, react-hooks)                                                                                    |
| `pnpm typecheck`                    | Проверка TypeScript                                                                                                          |
| `pnpm test`                         | Vitest + Testing Library (jsdom)                                                                                             |
| `pnpm test:e2e`                     | Playwright (`e2e/`, нужен установленный браузер; демо-сценарии требуют запущенный стенд `http://localhost:8080`)             |
| `pnpm api:generate`                 | Копирование `../chetverochka-backend/docs/openapi.json` в `contracts/openapi.json` и генерация `src/shared/api/generated.ts` |
| `pnpm format` / `pnpm format:check` | Prettier                                                                                                                     |

На Windows PowerShell используйте `pnpm.cmd`.

E2E-сценарии входа/регистрации и демо-потоки читают `DEMO_PASSWORD` из окружения или из `../chetverochka-backend/.env`; без запущенного стенда демо-спеки пропускаются. Запуск Playwright требует установленного браузера (`pnpm exec playwright install chromium`).

## Состав проекта

```text
src/
  app/        providers (QueryClient, Router, Theme), router, styles
  pages/      dashboard, login, register, verify, forgot/reset-password, profile,
              notifications, events, event-details, products, suppliers,
              requests, free-requests, request-details, request-comparison,
              request-review, invitations, invitation-details, orders,
              order-details, order-payment, free-orders, deliveries,
              delivery-route, reports, admin-users, admin-catalog, admin-audit,
              errors (403/404/500)
  widgets/    app-layout (ролевое меню, шапка, уведомления, тема), notification-center
  features/   admin, approvals, auth, catalog, deliveries, documents, events,
              offers, orders, payments, reports, requests, suppliers, theme
  entities/   dashboard, notification, user
  shared/
    api/      client.ts (fetch, refresh, ApiError, apiDownload), generated.ts
    ui/       button, card, badge и другие переиспользуемые компоненты
    lib/      cn, format (деньги/даты), labels, polling, datetime, download
  main.tsx
contracts/openapi.json   снимок контракта из backend
e2e/                     Playwright: smoke, auth, demo-flow, courier-mobile
tests/                   setup для Vitest
Dockerfile               node:24-bookworm-slim → nginx:1.29-alpine
```

Зависимости слоёв Feature-Sliced Design: `app → pages → widgets → features → entities → shared`. Пустые слои не создаются.

## Демонстрационные данные

Пароль всех учётных записей — `DEMO_PASSWORD` из `../chetverochka-backend/.env` (в репозиторий пароли и `.env` не попадают).

| Email                       | Роль      | Назначение                        |
| --------------------------- | --------- | --------------------------------- |
| admin@chetverochka.test     | ADMIN     | Одобрение аккаунтов и справочники |
| organizer@chetverochka.test | ORGANIZER | Основной владелец мероприятия     |
| other@chetverochka.test     | ORGANIZER | Изоляция чужих заявок             |
| buyer@chetverochka.test     | PURCHASER | Основной закупщик                 |
| buyer2@chetverochka.test    | PURCHASER | Конкурентный захват               |
| supplier1@chetverochka.test | SUPPLIER  | Поставщик посуды                  |
| supplier2@chetverochka.test | SUPPLIER  | Поставщик декора                  |
| courier@chetverochka.test   | COURIER   | Основная доставка                 |
| courier2@chetverochka.test  | COURIER   | Проверка очереди                  |
| pending@chetverochka.test   | COURIER   | Проверенный email, PENDING        |

Почта (подтверждение email, сброс пароля, приглашения, решения по регистрации) доступна в Mailpit: **http://localhost:8025**.

Демо-набор `SEED_V1` содержит 2 мероприятия, 6 заявок (`DRAFT`, `NEW`, `REVIEW` со сметой 936.50, `ORDERED` с неоплаченным заказом на 1300.00, `ORDERED` с оплаченным заказом и двумя готовыми посылками, `COMPLETED`) и полные цепочки данных. Подробный пошаговый сценарий — в `../chetverochka-backend/README.md`; кратко по ролям:

1. **ADMIN** — `/admin/users` (одобрить/отклонить `pending@chetverochka.test`, аудит решений), `/admin/catalog` (справочники), `/admin/audit`.
2. **ORGANIZER** — `/events`, `/requests`, `/requests/:id/review` (утвердить смету 936.50 из лимита 1000.00), `/orders/:id/pay` (учебная оплата заказа 1300.00 кнопкой «Заполнить тестовыми данными»), `/reports` (итоги и экспорт CSV/XLSX), приёмка посылок и архивирование завершённой заявки.
3. **PURCHASER** — `/requests/free` (взять «Оформление сцены и фотозоны»), `/requests/:id/comparison` (матрица и смета 936.50), `/invitations`-панель в заявке, `/orders` (оформление заказов, урегулирование проблем), документы, `/reports`.
4. **SUPPLIER** — `/invitations` (свой ответ, без чужих цен), `/orders` (только свои заказы), `/orders/:id` («Начать сборку», разбивка на посылки 2+3, «Готово к доставке», документы).
5. **COURIER** — `/orders/free` (взять заказ без цен), `/deliveries`, `/deliveries/route` (маршрут, «Забрать», «Доставлено»); в тёмной теме на ширине 360 px нет горизонтальной прокрутки страницы.

## Соглашения

- Интерфейс и тексты ошибок — на русском, идентификаторы кода — на английском.
- Единый формат ошибок сервера разбирается в `shared/api/client.ts` (`ApiError`: `status`, `code`, `message`, `details`, `traceId`, `retryAfterSeconds`); 409 и 422 обрабатываются без потери введённых данных.
- Суммы приходят строками, отображаются через `Intl` (`formatMoney`), не пересчитываются на клиенте для принятия решений.
- Реквизиты тестовой карты существуют только в локальном состоянии формы оплаты, не отправляются в сеть, логи и хранилища; в запросе уходят только `{version}` и `Idempotency-Key`.
- Шрифт Inter подключается локально через `@fontsource-variable/inter`, без CDN и внешних API.
- Тема (`light | dark | system`) хранится в `localStorage` только под ключом `chetverochka:theme`.
- После изменения API backend: `pnpm openapi:export` там, затем `pnpm api:generate` здесь.

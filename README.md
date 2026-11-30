# Медицинский центр «Bayan Ak»

Web-приложение медицинского центра: адаптивный сайт, онлайн-запись на приём,
REST API с документацией Swagger, личный кабинет пациента и панель администратора.

Дисциплина: «Промышленное Web-программирование», модульные задания 3 и 4.

| Модульное задание | Что реализовано |
|---|---|
| **3, задание 1** — CRUD | REST API записей на приём (`POST`, `GET`, `PUT`, `DELETE`), база SQLite, интерфейс на странице «Запись на приём», документация и тестирование в **Swagger** |
| **3, задание 2** — аутентификация | Регистрация, вход/выход через сессии, хеширование паролей (bcrypt), профиль, смена пароля, роли `user` / `admin`, маршруты администратора, дата последнего входа, блокировка после 5 неудачных попыток |
| **4, задание 1** — Git и CI/CD | Репозиторий, `.gitignore`, автотесты (`npm test`), GitHub Actions (`.github/workflows/ci.yml`) |
| **4, задание 2** — Docker | `Dockerfile`, `.dockerignore`, `docker-compose.yml`, маршруты `/api/status` и `/api/info` |

## Технологии

- **Node.js 20+**, **Express 5** — сервер
- **SQLite** (`better-sqlite3`) — база данных
- **bcryptjs**, **express-session** — пароли и сессии
- **swagger-ui-express** — документация API (OpenAPI 3.0)
- **node:test** + **supertest** — автоматические тесты
- HTML5, CSS3 (Flexbox, Grid, Media Queries), JavaScript (fetch) — интерфейс
- **GitHub Actions**, **Docker** — CI и контейнеризация

## Установка и запуск

```bash
npm install      # установка зависимостей
npm start        # запуск сервера
```

После запуска откройте:

- сайт — <http://localhost:3000>
- Swagger — <http://localhost:3000/api-docs>

Файл базы данных `bayan-ak.db` создаётся автоматически при первом запуске.

**Тестовый администратор:** `admin@bayanak.kz` / `Admin12345`
(можно задать свои через переменные окружения `ADMIN_EMAIL` и `ADMIN_PASSWORD`).

## Автоматические тесты

```bash
npm test
```

23 теста проверяют CRUD-операции, проверку данных, регистрацию, вход, роли и блокировку.
Тесты используют базу в памяти и не трогают реальный файл `bayan-ak.db`.

## REST API

### Записи на приём (CRUD)

| Метод | Адрес | Назначение | Ответ |
|---|---|---|---|
| `POST` | `/api/appointments` | Создать запись | 201 Created |
| `GET` | `/api/appointments` | Список записей (`?status=`, `?date=`, `?search=`) | 200 OK |
| `GET` | `/api/appointments/{id}` | Одна запись | 200 / 404 |
| `PUT` | `/api/appointments/{id}` | Изменить запись | 200 / 404 |
| `DELETE` | `/api/appointments/{id}` | Удалить запись | 200 / 404 |

Пример тела запроса:

```json
{
  "patient_name": "Музаффарова Акбота",
  "phone": "+7 701 123 45 67",
  "service_id": 2,
  "appointment_date": "2026-12-05",
  "appointment_time": "10:30",
  "comment": "Головная боль по утрам"
}
```

### Пользователи

| Метод | Адрес | Назначение |
|---|---|---|
| `POST` | `/api/register` | Регистрация |
| `POST` | `/api/login` | Вход (создаёт сессию) |
| `POST` | `/api/logout` | Выход |
| `GET` | `/api/session` | Выполнен ли вход |
| `GET` / `PUT` | `/api/me` | Просмотр / изменение профиля |
| `PUT` | `/api/me/password` | Смена пароля |
| `GET` | `/api/me/appointments` | Мои записи |
| `GET` | `/api/admin/users` | Все пользователи (только admin) |
| `PUT` | `/api/admin/users/{id}/role` | Изменить роль (только admin) |
| `DELETE` | `/api/admin/users/{id}` | Удалить пользователя (только admin) |
| `GET` | `/api/admin/stats` | Статистика (только admin) |

### Служебные

`GET /api/services`, `GET /api/status`, `GET /api/info`, `GET /api-docs.json`

## Docker

```bash
docker build --target production -t bayan-ak:1.0 .
docker run -d --name bayan-ak -p 3000:3000 bayan-ak:1.0
```

Или через Docker Compose (база сохраняется в volume между перезапусками):

```bash
docker compose up --build -d     # запустить сайт
docker compose run --rm tests    # запустить тесты в контейнере
docker compose down              # остановить
```

Порт можно изменить переменной окружения: `PORT=8080 docker compose up -d`.

## CI (GitHub Actions)

При каждом `push` и `pull request` GitHub Actions:

1. устанавливает зависимости (`npm ci`) и запускает тесты на Node.js 20 и 22;
2. если тесты прошли — собирает Docker-образ, запускает контейнер и проверяет `/api/status`.

## Структура проекта

```
bayan-ak/
├── server.js                 # запуск сервера
├── src/
│   ├── app.js                # сборка Express-приложения
│   ├── db.js                 # SQLite: таблицы и начальные данные
│   ├── middleware.js         # requireAuth, requireAdmin
│   ├── swagger.js            # описание API (OpenAPI 3.0)
│   └── routes/
│       ├── appointments.js   # CRUD записей на приём
│       ├── auth.js           # регистрация, вход, профиль
│       └── admin.js          # маршруты администратора
├── public/                   # сайт: HTML, CSS, JS, изображения
├── tests/api.test.js         # автотесты
├── .github/workflows/ci.yml  # GitHub Actions
├── Dockerfile
├── docker-compose.yml
├── .dockerignore
└── .gitignore
```

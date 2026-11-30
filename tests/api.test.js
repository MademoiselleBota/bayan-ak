// Автоматические тесты API «Bayan Ak»: запуск командой npm test
// Используется встроенный в Node.js модуль node:test и библиотека supertest.
// База данных создаётся в памяти (":memory:"), поэтому реальный файл bayan-ak.db не меняется.
const { test, describe, before } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const { createApp } = require("../src/app");

const validAppointment = {
    patient_name: "Тестовый Пациент",
    phone: "+7 701 000 00 00",
    service_id: 1,
    appointment_date: "2026-12-10",
    appointment_time: "09:30",
    comment: "Автотест"
};

describe("Система", () => {
    const app = createApp({ dbFile: ":memory:" });

    test("GET /api/status — сервер работает", async () => {
        const res = await request(app).get("/api/status");
        assert.equal(res.status, 200);
        assert.equal(res.body.status, "success");
    });

    test("GET /api/info — информация о приложении", async () => {
        const res = await request(app).get("/api/info");
        assert.equal(res.status, 200);
        assert.equal(res.body.version, "1.0.0");
    });

    test("GET /api-docs.json — спецификация Swagger доступна", async () => {
        const res = await request(app).get("/api-docs.json");
        assert.equal(res.status, 200);
        assert.equal(res.body.openapi, "3.0.3");
        assert.ok(res.body.paths["/api/appointments/{id}"].put);
    });

    test("GET /api/services — 8 услуг медцентра", async () => {
        const res = await request(app).get("/api/services");
        assert.equal(res.status, 200);
        assert.equal(res.body.length, 8);
    });
});

describe("CRUD записей на приём", () => {
    const app = createApp({ dbFile: ":memory:" });
    let id;

    test("POST — создание записи (201)", async () => {
        const res = await request(app).post("/api/appointments").send(validAppointment);
        assert.equal(res.status, 201);
        assert.equal(res.body.patient_name, "Тестовый Пациент");
        assert.equal(res.body.service_name, "Терапия");
        assert.equal(res.body.status, "new");
        id = res.body.id;
    });

    test("GET — список содержит созданную запись", async () => {
        const res = await request(app).get("/api/appointments");
        assert.equal(res.status, 200);
        assert.equal(res.body.length, 1);
    });

    test("GET /:id — получение записи по ID", async () => {
        const res = await request(app).get(`/api/appointments/${id}`);
        assert.equal(res.status, 200);
        assert.equal(res.body.id, id);
    });

    test("PUT — изменение записи", async () => {
        const res = await request(app)
            .put(`/api/appointments/${id}`)
            .send({ ...validAppointment, appointment_time: "14:00", status: "confirmed" });
        assert.equal(res.status, 200);
        assert.equal(res.body.appointment_time, "14:00");
        assert.equal(res.body.status, "confirmed");
    });

    test("GET ?status= — фильтр по статусу", async () => {
        const confirmed = await request(app).get("/api/appointments?status=confirmed");
        const cancelled = await request(app).get("/api/appointments?status=cancelled");
        assert.equal(confirmed.body.length, 1);
        assert.equal(cancelled.body.length, 0);
    });

    test("DELETE — удаление записи", async () => {
        const res = await request(app).delete(`/api/appointments/${id}`);
        assert.equal(res.status, 200);
        const after = await request(app).get(`/api/appointments/${id}`);
        assert.equal(after.status, 404);
    });

    test("400 — пустое имя пациента", async () => {
        const res = await request(app).post("/api/appointments").send({ ...validAppointment, patient_name: "" });
        assert.equal(res.status, 400);
    });

    test("400 — время вне режима работы (21:00)", async () => {
        const res = await request(app).post("/api/appointments").send({ ...validAppointment, appointment_time: "21:00" });
        assert.equal(res.status, 400);
    });

    test("400 — несуществующая услуга", async () => {
        const res = await request(app).post("/api/appointments").send({ ...validAppointment, service_id: 999 });
        assert.equal(res.status, 400);
    });

    test("404 — изменение несуществующей записи", async () => {
        const res = await request(app).put("/api/appointments/9999").send(validAppointment);
        assert.equal(res.status, 404);
    });

    test("400 — некорректный ID", async () => {
        const res = await request(app).delete("/api/appointments/abc");
        assert.equal(res.status, 400);
    });
});

describe("Аутентификация и роли", () => {
    const app = createApp({ dbFile: ":memory:" });
    const user = {
        first_name: "Алия", last_name: "Нурланова",
        email: "aliya@example.com", password: "Test12345", confirm_password: "Test12345"
    };

    test("Регистрация: пароль без цифр отклоняется", async () => {
        const res = await request(app).post("/api/register")
            .send({ ...user, password: "password", confirm_password: "password" });
        assert.equal(res.status, 400);
    });

    test("Регистрация: пароли не совпадают", async () => {
        const res = await request(app).post("/api/register").send({ ...user, confirm_password: "Other1234" });
        assert.equal(res.status, 400);
        assert.match(res.body.error, /не совпадают/);
    });

    test("Регистрация: успешно (201), повторно — 409", async () => {
        const first = await request(app).post("/api/register").send(user);
        assert.equal(first.status, 201);
        const second = await request(app).post("/api/register").send(user);
        assert.equal(second.status, 409);
    });

    test("GET /api/me без входа — 401", async () => {
        const res = await request(app).get("/api/me");
        assert.equal(res.status, 401);
    });

    test("Вход с неверным паролем — 401", async () => {
        const res = await request(app).post("/api/login").send({ email: user.email, password: "Wrong1234" });
        assert.equal(res.status, 401);
    });

    test("Вход, профиль, смена пароля, выход", async () => {
        const agent = request.agent(app);   // agent хранит cookie сессии между запросами

        const login = await agent.post("/api/login").send({ email: user.email, password: user.password });
        assert.equal(login.status, 200);

        const me = await agent.get("/api/me");
        assert.equal(me.status, 200);
        assert.equal(me.body.last_name, "Нурланова");
        assert.equal(me.body.password_hash, undefined, "хеш пароля не должен уходить клиенту");
        assert.ok(me.body.last_login, "должна сохраняться дата последнего входа");

        const wrongOld = await agent.put("/api/me/password")
            .send({ old_password: "Bad12345", new_password: "NewPass2026", confirm_password: "NewPass2026" });
        assert.equal(wrongOld.status, 400);

        const changed = await agent.put("/api/me/password")
            .send({ old_password: user.password, new_password: "NewPass2026", confirm_password: "NewPass2026" });
        assert.equal(changed.status, 200);

        const forbidden = await agent.get("/api/admin/users");
        assert.equal(forbidden.status, 403, "обычный пользователь не видит админ-маршруты");

        const logout = await agent.post("/api/logout");
        assert.equal(logout.status, 200);
        const afterLogout = await agent.get("/api/me");
        assert.equal(afterLogout.status, 401);
    });

    test("Администратор видит список пользователей", async () => {
        const admin = request.agent(app);
        await admin.post("/api/login").send({ email: "admin@bayanak.kz", password: "Admin12345" });
        const res = await admin.get("/api/admin/users");
        assert.equal(res.status, 200);
        assert.equal(res.body.length, 2);
    });

    test("Блокировка после 5 неудачных попыток — 429", async () => {
        await request(app).post("/api/register").send({ ...user, email: "lock@example.com" });
        let last;
        for (let i = 0; i < 5; i++) {
            last = await request(app).post("/api/login").send({ email: "lock@example.com", password: "Wrong1234" });
        }
        assert.equal(last.status, 429);
        // Даже правильный пароль не пускает, пока действует блокировка
        const blocked = await request(app).post("/api/login").send({ email: "lock@example.com", password: user.password });
        assert.equal(blocked.status, 429);
    });
});

describe("Сессия", () => {
    const app = createApp({ dbFile: ":memory:" });

    test("GET /api/session без входа - authenticated: false", async () => {
        const res = await request(app).get("/api/session");
        assert.equal(res.status, 200);
        assert.equal(res.body.authenticated, false);
    });
});
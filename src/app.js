// Сборка Express-приложения. Сервер запускается в server.js,
// а здесь только создаётся app — так его удобно тестировать.
const express = require("express");
const session = require("express-session");
const crypto = require("crypto");
const path = require("path");
const swaggerUi = require("swagger-ui-express");

const { createDatabase } = require("./db");
const { appointmentsRouter } = require("./routes/appointments");
const { authRouter } = require("./routes/auth");
const { adminRouter } = require("./routes/admin");
const openapi = require("./swagger");
const pkg = require("../package.json");

function createApp({ dbFile } = {}) {
    const db = createDatabase(dbFile || process.env.DB_FILE || "bayan-ak.db");
    const app = express();
    const startedAt = new Date();

    app.use(express.json({ limit: "10kb" }));
    app.use(express.static(path.join(__dirname, "..", "public")));

    // Сессии: после входа браузер получает cookie bayanak.sid
    app.use(session({
        name: "bayanak.sid",
        secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex"),
        resave: false,
        saveUninitialized: false,
        cookie: {
            httpOnly: true,
            sameSite: "lax",
            secure: false,              // локально работаем по HTTP
            maxAge: 30 * 60 * 1000      // 30 минут
        }
    }));

    // ---------- Swagger: документация и тестирование API ----------
    app.get("/api-docs.json", (req, res) => res.json(openapi));
    app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(openapi, {
        customSiteTitle: "Bayan Ak API",
        swaggerOptions: { withCredentials: true, persistAuthorization: true }
    }));

    // ---------- Услуги (только чтение) ----------
    app.get("/api/services", (req, res) => {
        res.json(db.prepare("SELECT * FROM services ORDER BY id").all());
    });
    app.get("/api/services/:id", (req, res) => {
        const row = db.prepare("SELECT * FROM services WHERE id = ?").get(Number(req.params.id));
        if (!row) return res.status(404).json({ error: "Услуга не найдена" });
        res.json(row);
    });

    // ---------- Основные модули API ----------
    app.use("/api/appointments", appointmentsRouter(db));
    app.use("/api", authRouter(db));
    app.use("/api/admin", adminRouter(db));

    // ---------- Служебные маршруты (модульное задание 4, Docker) ----------
    app.get("/api/status", (req, res) => {
        res.json({
            status: "success",
            message: "Сервер работает",
            containerized: process.env.CONTAINERIZED === "true"
        });
    });
    app.get("/api/info", (req, res) => {
        res.json({
            name: "Медицинский центр «Bayan Ak»",
            version: pkg.version,
            node: process.version,
            environment: process.env.NODE_ENV || "development",
            started_at: startedAt.toISOString(),
            uptime_seconds: Math.round(process.uptime()),
            endpoints: ["/api/services", "/api/appointments", "/api/register", "/api/login",
                        "/api/me", "/api/admin/users", "/api/status", "/api/info", "/api-docs"]
        });
    });

    // Неизвестный адрес API
    app.use("/api", (req, res) => {
        res.status(404).json({ error: "Маршрут не найден" });
    });

    // Обработка неожиданных ошибок (в том числе некорректного JSON)
    app.use((err, req, res, next) => {
        if (res.headersSent) return next(err);
        if (err.type === "entity.parse.failed") {
            return res.status(400).json({ error: "Некорректный JSON в теле запроса" });
        }
        console.error(err);
        res.status(500).json({ error: "Внутренняя ошибка сервера" });
    });

    app.locals.db = db;
    return app;
}

module.exports = { createApp };

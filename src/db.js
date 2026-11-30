// Подключение к SQLite и создание таблиц
const Database = require("better-sqlite3");
const bcrypt = require("bcryptjs");

function createDatabase(file = "bayan-ak.db") {
    const db = new Database(file);
    db.pragma("foreign_keys = ON");

    // ---------- Таблица услуг (направлений) медцентра ----------
    db.exec(`
        CREATE TABLE IF NOT EXISTS services (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            name        TEXT NOT NULL UNIQUE,
            icon        TEXT NOT NULL,
            description TEXT NOT NULL,
            price       INTEGER NOT NULL
        )
    `);

    // ---------- Таблица пользователей (задание 2) ----------
    db.exec(`
        CREATE TABLE IF NOT EXISTS users (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            first_name      TEXT NOT NULL,
            last_name       TEXT NOT NULL,
            email           TEXT NOT NULL UNIQUE,
            password_hash   TEXT NOT NULL,
            role            TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
            created_at      TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            last_login      TEXT,
            failed_attempts INTEGER NOT NULL DEFAULT 0,
            locked_until    TEXT
        )
    `);

    // ---------- Таблица записей на приём (задание 1, CRUD) ----------
    db.exec(`
        CREATE TABLE IF NOT EXISTS appointments (
            id               INTEGER PRIMARY KEY AUTOINCREMENT,
            patient_name     TEXT NOT NULL,
            phone            TEXT NOT NULL,
            service_id       INTEGER NOT NULL REFERENCES services(id),
            appointment_date TEXT NOT NULL,
            appointment_time TEXT NOT NULL,
            comment          TEXT NOT NULL DEFAULT '',
            status           TEXT NOT NULL DEFAULT 'new'
                             CHECK (status IN ('new', 'confirmed', 'done', 'cancelled')),
            user_id          INTEGER REFERENCES users(id) ON DELETE SET NULL,
            created_at       TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
    `);

    seed(db);
    return db;
}

// Начальные данные: список услуг и учётная запись администратора
function seed(db) {
    const count = db.prepare("SELECT COUNT(*) AS n FROM services").get().n;
    if (count === 0) {
        const insert = db.prepare(
            "INSERT INTO services (name, icon, description, price) VALUES (?, ?, ?, ?)"
        );
        const services = [
            ["Терапия", "🩺", "Первичный приём, диагностика и назначение лечения взрослым пациентам.", 8000],
            ["Кардиология", "❤️", "ЭКГ, УЗИ сердца, консультация кардиолога и контроль давления.", 12000],
            ["Педиатрия", "🧒", "Наблюдение детей с рождения, вакцинация и профилактические осмотры.", 9000],
            ["Стоматология", "🦷", "Лечение и профессиональная гигиена полости рта.", 10000],
            ["Лаборатория", "🔬", "Более 300 видов анализов, результаты онлайн в день сдачи.", 1500],
            ["УЗИ-диагностика", "📡", "Ультразвуковое исследование органов на экспертном аппарате.", 7000],
            ["Офтальмология", "👁️", "Проверка зрения, подбор очков и линз, осмотр глазного дна.", 9500],
            ["Неврология", "🧠", "Консультация невролога, лечение головной боли и болей в спине.", 11000]
        ];
        const insertAll = db.transaction(rows => rows.forEach(r => insert.run(...r)));
        insertAll(services);
    }

    const admin = db.prepare("SELECT id FROM users WHERE role = 'admin'").get();
    if (!admin) {
        const email = process.env.ADMIN_EMAIL || "admin@bayanak.kz";
        const password = process.env.ADMIN_PASSWORD || "Admin12345";
        db.prepare(`
            INSERT INTO users (first_name, last_name, email, password_hash, role)
            VALUES (?, ?, ?, ?, 'admin')
        `).run("Администратор", "Bayan Ak", email, bcrypt.hashSync(password, 10));
    }
}

module.exports = { createDatabase };

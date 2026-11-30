// Регистрация, вход, выход, профиль и смена пароля
const express = require("express");
const bcrypt = require("bcryptjs");
const { requireAuth } = require("../middleware");
const { SELECT_APPOINTMENT } = require("./appointments");

const MAX_FAILED_ATTEMPTS = 5;   // после 5 неудачных попыток...
const LOCK_MINUTES = 5;          // ...вход блокируется на 5 минут
const BCRYPT_ROUNDS = 12;

const NAME_RE = /^[A-Za-zА-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі\s-]{2,60}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Публичные данные пользователя (без хеша пароля!)
const PUBLIC_FIELDS = "id, first_name, last_name, email, role, created_at, last_login";

function checkName(value, label) {
    if (typeof value !== "string" || !NAME_RE.test(value.trim())) {
        return `${label}: от 2 до 60 букв (допускаются пробел и дефис)`;
    }
    return null;
}

function checkEmail(value) {
    if (typeof value !== "string" || value.length > 254 || !EMAIL_RE.test(value.trim())) {
        return "Введите корректный email";
    }
    return null;
}

// Индивидуальное задание 2: сложность пароля — буквы и цифры, 8–72 символа
function checkPassword(password, confirm) {
    if (typeof password !== "string" || password.length < 8 || password.length > 72) {
        return "Пароль должен содержать от 8 до 72 символов";
    }
    if (!/[A-Za-zА-Яа-яЁё]/.test(password) || !/\d/.test(password)) {
        return "Пароль должен содержать и буквы, и цифры";
    }
    // Индивидуальное задание 3: подтверждение пароля
    if (password !== confirm) {
        return "Пароли не совпадают";
    }
    return null;
}

function authRouter(db) {
    const router = express.Router();

    // ---------- Регистрация ----------
    router.post("/register", (req, res) => {
        const { first_name, last_name, email, password, confirm_password } = req.body || {};

        const error =
            checkName(first_name, "Имя") ||
            checkName(last_name, "Фамилия") ||
            checkEmail(email) ||
            checkPassword(password, confirm_password);
        if (error) return res.status(400).json({ error });

        const passwordHash = bcrypt.hashSync(password, BCRYPT_ROUNDS);
        try {
            const result = db.prepare(`
                INSERT INTO users (first_name, last_name, email, password_hash)
                VALUES (?, ?, ?, ?)
            `).run(first_name.trim(), last_name.trim(), email.trim().toLowerCase(), passwordHash);

            res.status(201).json({ message: "Регистрация прошла успешно", userId: result.lastInsertRowid });
        } catch (err) {
            if (err.code === "SQLITE_CONSTRAINT_UNIQUE") {
                return res.status(409).json({ error: "Пользователь с таким email уже существует" });
            }
            throw err;
        }
    });

    // ---------- Вход ----------
    router.post("/login", (req, res, next) => {
        const { email, password } = req.body || {};
        if (typeof email !== "string" || typeof password !== "string") {
            return res.status(400).json({ error: "Введите email и пароль" });
        }

        const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email.trim().toLowerCase());

        // Дополнительное задание: блокировка после нескольких неудачных попыток
        if (user && user.locked_until && new Date(user.locked_until) > new Date()) {
            const minutes = Math.ceil((new Date(user.locked_until) - new Date()) / 60000);
            return res.status(429).json({
                error: `Слишком много неудачных попыток. Попробуйте через ${minutes} мин.`
            });
        }

        if (!user || !bcrypt.compareSync(password, user.password_hash)) {
            if (user) {
                const attempts = user.failed_attempts + 1;
                if (attempts >= MAX_FAILED_ATTEMPTS) {
                    const lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60000).toISOString();
                    db.prepare("UPDATE users SET failed_attempts = 0, locked_until = ? WHERE id = ?")
                        .run(lockedUntil, user.id);
                    return res.status(429).json({
                        error: `Вход заблокирован на ${LOCK_MINUTES} минут из-за ${MAX_FAILED_ATTEMPTS} неудачных попыток`
                    });
                }
                db.prepare("UPDATE users SET failed_attempts = ? WHERE id = ?").run(attempts, user.id);
            }
            return res.status(401).json({ error: "Неверный email или пароль" });
        }

        // Индивидуальное задание 8: дата и время последнего входа
        const previousLogin = user.last_login;
        db.prepare(`
            UPDATE users SET failed_attempts = 0, locked_until = NULL, last_login = ? WHERE id = ?
        `).run(new Date().toISOString(), user.id);

        // Новая сессия после входа — защита от фиксации сессии
        req.session.regenerate(err => {
            if (err) return next(err);
            req.session.userId = user.id;
            req.session.save(saveErr => {
                if (saveErr) return next(saveErr);
                res.json({
                    message: "Вход выполнен успешно",
                    previous_login: previousLogin,
                    user: db.prepare(`SELECT ${PUBLIC_FIELDS} FROM users WHERE id = ?`).get(user.id)
                });
            });
        });
    });

    // ---------- Выход ----------
    router.post("/logout", requireAuth, (req, res, next) => {
        req.session.destroy(err => {
            if (err) return next(err);
            res.clearCookie("bayanak.sid");
            res.json({ message: "Вы вышли из системы" });
        });
    });

    // ---------- Проверка сессии без ошибки 401 (для шапки сайта) ----------
    router.get("/session", (req, res) => {
        const user = req.session.userId
            ? db.prepare(`SELECT ${PUBLIC_FIELDS} FROM users WHERE id = ?`).get(req.session.userId)
            : null;
        res.json({ authenticated: Boolean(user), user: user || null });
    });

    // ---------- Профиль: просмотр ----------
    router.get("/me", requireAuth, (req, res) => {
        const user = db.prepare(`SELECT ${PUBLIC_FIELDS} FROM users WHERE id = ?`).get(req.session.userId);
        if (!user) return res.status(401).json({ error: "Пользователь не найден" });
        res.json(user);
    });

    // ---------- Профиль: редактирование (инд. задание 4) ----------
    router.put("/me", requireAuth, (req, res) => {
        const { first_name, last_name, email } = req.body || {};
        const error = checkName(first_name, "Имя") || checkName(last_name, "Фамилия") || checkEmail(email);
        if (error) return res.status(400).json({ error });

        try {
            db.prepare("UPDATE users SET first_name = ?, last_name = ?, email = ? WHERE id = ?")
                .run(first_name.trim(), last_name.trim(), email.trim().toLowerCase(), req.session.userId);
        } catch (err) {
            if (err.code === "SQLITE_CONSTRAINT_UNIQUE") {
                return res.status(409).json({ error: "Этот email уже занят" });
            }
            throw err;
        }
        res.json(db.prepare(`SELECT ${PUBLIC_FIELDS} FROM users WHERE id = ?`).get(req.session.userId));
    });

    // ---------- Смена пароля с проверкой старого (инд. задание 5) ----------
    router.put("/me/password", requireAuth, (req, res) => {
        const { old_password, new_password, confirm_password } = req.body || {};
        const user = db.prepare("SELECT password_hash FROM users WHERE id = ?").get(req.session.userId);

        if (typeof old_password !== "string" || !bcrypt.compareSync(old_password, user.password_hash)) {
            return res.status(400).json({ error: "Старый пароль введён неверно" });
        }
        const error = checkPassword(new_password, confirm_password);
        if (error) return res.status(400).json({ error });
        if (old_password === new_password) {
            return res.status(400).json({ error: "Новый пароль должен отличаться от старого" });
        }

        db.prepare("UPDATE users SET password_hash = ? WHERE id = ?")
            .run(bcrypt.hashSync(new_password, BCRYPT_ROUNDS), req.session.userId);
        res.json({ message: "Пароль успешно изменён" });
    });

    // ---------- Мои записи на приём ----------
    router.get("/me/appointments", requireAuth, (req, res) => {
        const rows = db.prepare(
            `${SELECT_APPOINTMENT} WHERE a.user_id = ? ORDER BY a.appointment_date, a.appointment_time`
        ).all(req.session.userId);
        res.json(rows);
    });

    return router;
}

module.exports = { authRouter, PUBLIC_FIELDS };

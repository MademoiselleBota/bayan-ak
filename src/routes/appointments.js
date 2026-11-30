// CRUD API для записей на приём: /api/appointments
const express = require("express");

const STATUSES = ["new", "confirmed", "done", "cancelled"];

// SQL-запрос, который возвращает запись вместе с названием услуги
const SELECT_APPOINTMENT = `
    SELECT a.id, a.patient_name, a.phone, a.service_id,
           s.name AS service_name, s.price AS service_price,
           a.appointment_date, a.appointment_time, a.comment,
           a.status, a.user_id, a.created_at
    FROM appointments a
    JOIN services s ON s.id = a.service_id
`;

// Проверка ID из адреса (/api/appointments/:id)
function parseId(value) {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
}

// Проверка даты в формате ГГГГ-ММ-ДД
function isValidDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + "T00:00:00Z");
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

// Проверка всех полей записи. Возвращает { error } или { data }
function validateAppointment(body, db) {
    const {
        patient_name, phone, service_id,
        appointment_date, appointment_time,
        comment = "", status = "new"
    } = body || {};

    if (typeof patient_name !== "string" || patient_name.trim().length < 2 || patient_name.trim().length > 80) {
        return { error: "Ф.И.О. пациента должно содержать от 2 до 80 символов" };
    }
    if (typeof phone !== "string" || !/^\+?[0-9\s()-]{10,18}$/.test(phone.trim())) {
        return { error: "Введите корректный номер телефона, например +7 701 123 45 67" };
    }
    const serviceId = Number(service_id);
    if (!Number.isSafeInteger(serviceId) || !db.prepare("SELECT id FROM services WHERE id = ?").get(serviceId)) {
        return { error: "Выбранная услуга не найдена" };
    }
    if (!isValidDate(appointment_date)) {
        return { error: "Дата должна быть в формате ГГГГ-ММ-ДД" };
    }
    // Медцентр работает с 08:00 до 20:00
    if (typeof appointment_time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(appointment_time)
        || appointment_time < "08:00" || appointment_time > "19:30") {
        return { error: "Время приёма — с 08:00 до 19:30 в формате ЧЧ:ММ" };
    }
    if (typeof comment !== "string" || comment.length > 500) {
        return { error: "Комментарий должен быть строкой не длиннее 500 символов" };
    }
    if (!STATUSES.includes(status)) {
        return { error: `Статус должен быть одним из: ${STATUSES.join(", ")}` };
    }

    return {
        data: {
            patient_name: patient_name.trim(),
            phone: phone.trim(),
            service_id: serviceId,
            appointment_date,
            appointment_time,
            comment: comment.trim(),
            status
        }
    };
}

function appointmentsRouter(db) {
    const router = express.Router();

    // READ: список записей (с фильтрами ?status=, ?date=, ?search=)
    router.get("/", (req, res) => {
        const conditions = [];
        const params = [];
        const { status, date, search } = req.query;

        if (status) {
            if (!STATUSES.includes(status)) {
                return res.status(400).json({ error: "Некорректный статус" });
            }
            conditions.push("a.status = ?");
            params.push(status);
        }
        if (date) {
            conditions.push("a.appointment_date = ?");
            params.push(date);
        }
        if (search) {
            conditions.push("(a.patient_name LIKE ? OR a.phone LIKE ?)");
            params.push(`%${search}%`, `%${search}%`);
        }

        const where = conditions.length ? "WHERE " + conditions.join(" AND ") : "";
        const rows = db.prepare(
            `${SELECT_APPOINTMENT} ${where} ORDER BY a.appointment_date, a.appointment_time`
        ).all(...params);
        res.json(rows);
    });

    // READ: одна запись по ID
    router.get("/:id", (req, res) => {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ error: "Некорректный ID" });

        const row = db.prepare(`${SELECT_APPOINTMENT} WHERE a.id = ?`).get(id);
        if (!row) return res.status(404).json({ error: "Запись не найдена" });
        res.json(row);
    });

    // CREATE: новая запись на приём
    router.post("/", (req, res) => {
        const { error, data } = validateAppointment(req.body, db);
        if (error) return res.status(400).json({ error });

        // Если пациент вошёл в систему — привязываем запись к его аккаунту
        const userId = req.session && req.session.userId ? req.session.userId : null;

        const result = db.prepare(`
            INSERT INTO appointments
                (patient_name, phone, service_id, appointment_date, appointment_time, comment, status, user_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(data.patient_name, data.phone, data.service_id, data.appointment_date,
               data.appointment_time, data.comment, data.status, userId);

        const row = db.prepare(`${SELECT_APPOINTMENT} WHERE a.id = ?`).get(result.lastInsertRowid);
        res.status(201).json(row);
    });

    // UPDATE: изменение записи
    router.put("/:id", (req, res) => {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ error: "Некорректный ID" });

        const { error, data } = validateAppointment(req.body, db);
        if (error) return res.status(400).json({ error });

        const result = db.prepare(`
            UPDATE appointments
            SET patient_name = ?, phone = ?, service_id = ?, appointment_date = ?,
                appointment_time = ?, comment = ?, status = ?
            WHERE id = ?
        `).run(data.patient_name, data.phone, data.service_id, data.appointment_date,
               data.appointment_time, data.comment, data.status, id);

        if (result.changes === 0) return res.status(404).json({ error: "Запись не найдена" });

        const row = db.prepare(`${SELECT_APPOINTMENT} WHERE a.id = ?`).get(id);
        res.json(row);
    });

    // DELETE: удаление записи
    router.delete("/:id", (req, res) => {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ error: "Некорректный ID" });

        const result = db.prepare("DELETE FROM appointments WHERE id = ?").run(id);
        if (result.changes === 0) return res.status(404).json({ error: "Запись не найдена" });

        res.json({ message: "Запись успешно удалена" });
    });

    return router;
}

module.exports = { appointmentsRouter, SELECT_APPOINTMENT };

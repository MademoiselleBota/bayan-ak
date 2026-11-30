// Маршруты администратора (инд. задания 6 и 7): доступны только роли admin
const express = require("express");
const { requireAdmin } = require("../middleware");
const { PUBLIC_FIELDS } = require("./auth");

function adminRouter(db) {
    const router = express.Router();
    router.use(requireAdmin(db));   // защита сразу для всех маршрутов ниже

    // Список всех пользователей
    router.get("/users", (req, res) => {
        res.json(db.prepare(`SELECT ${PUBLIC_FIELDS} FROM users ORDER BY id`).all());
    });

    // Изменение роли пользователя
    router.put("/users/:id/role", (req, res) => {
        const id = Number(req.params.id);
        const { role } = req.body || {};
        if (!["user", "admin"].includes(role)) {
            return res.status(400).json({ error: "Роль должна быть user или admin" });
        }
        if (id === req.session.userId) {
            return res.status(400).json({ error: "Нельзя изменить собственную роль" });
        }
        const result = db.prepare("UPDATE users SET role = ? WHERE id = ?").run(role, id);
        if (result.changes === 0) return res.status(404).json({ error: "Пользователь не найден" });
        res.json(db.prepare(`SELECT ${PUBLIC_FIELDS} FROM users WHERE id = ?`).get(id));
    });

    // Удаление пользователя
    router.delete("/users/:id", (req, res) => {
        const id = Number(req.params.id);
        if (id === req.session.userId) {
            return res.status(400).json({ error: "Нельзя удалить собственную учётную запись" });
        }
        const result = db.prepare("DELETE FROM users WHERE id = ?").run(id);
        if (result.changes === 0) return res.status(404).json({ error: "Пользователь не найден" });
        res.json({ message: "Пользователь удалён" });
    });

    // Статистика для панели администратора
    router.get("/stats", (req, res) => {
        const byStatus = db.prepare(
            "SELECT status, COUNT(*) AS count FROM appointments GROUP BY status"
        ).all();
        const byService = db.prepare(`
            SELECT s.name AS service, COUNT(a.id) AS count
            FROM services s LEFT JOIN appointments a ON a.service_id = s.id
            GROUP BY s.id ORDER BY count DESC
        `).all();
        res.json({
            users: db.prepare("SELECT COUNT(*) AS n FROM users").get().n,
            appointments: db.prepare("SELECT COUNT(*) AS n FROM appointments").get().n,
            by_status: byStatus,
            by_service: byService
        });
    });

    return router;
}

module.exports = { adminRouter };

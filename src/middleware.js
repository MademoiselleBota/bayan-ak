// Проверка доступа: requireAuth — только для вошедших, requireAdmin — только для администратора

function requireAuth(req, res, next) {
    if (!req.session.userId) {
        return res.status(401).json({ error: "Необходимо войти в систему" });
    }
    next();
}

// Роль берём из базы данных, а не из сессии: так изменение роли действует сразу
function requireAdmin(db) {
    return (req, res, next) => {
        if (!req.session.userId) {
            return res.status(401).json({ error: "Необходимо войти в систему" });
        }
        const user = db.prepare("SELECT role FROM users WHERE id = ?").get(req.session.userId);
        if (!user || user.role !== "admin") {
            return res.status(403).json({ error: "Доступ только для администратора" });
        }
        next();
    };
}

module.exports = { requireAuth, requireAdmin };

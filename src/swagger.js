// Описание REST API в формате OpenAPI 3.0 — по нему Swagger UI строит страницу /api-docs

const errorResponse = (description) => ({
    description,
    content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } }
});

const json = (schemaRef, example) => ({
    required: true,
    content: { "application/json": { schema: { $ref: schemaRef }, ...(example ? { example } : {}) } }
});

const idParam = {
    name: "id", in: "path", required: true,
    description: "ID записи", schema: { type: "integer", minimum: 1, example: 1 }
};

module.exports = {
    openapi: "3.0.3",
    info: {
        title: "Bayan Ak API",
        version: "1.0.0",
        description:
            "REST API медицинского центра «Bayan Ak».\n\n" +
            "**Записи на приём** — полный CRUD (POST, GET, PUT, DELETE), данные хранятся в SQLite.\n\n" +
            "**Аутентификация** работает через сессию (cookie `bayanak.sid`): " +
            "выполните `POST /api/login` прямо здесь, и следующие запросы Swagger отправит уже от вашего имени.\n\n" +
            "Тестовый администратор: `admin@bayanak.kz` / `Admin12345`."
    },
    servers: [{ url: "/", description: "Текущий сервер" }],
    tags: [
        { name: "Записи на приём", description: "CRUD-операции с записями пациентов" },
        { name: "Услуги", description: "Направления медицинского центра" },
        { name: "Аутентификация", description: "Регистрация, вход и выход" },
        { name: "Профиль", description: "Данные текущего пользователя (нужен вход)" },
        { name: "Администратор", description: "Только для роли admin" },
        { name: "Система", description: "Проверка работы сервера" }
    ],
    paths: {
        // ===================== Записи на приём (CRUD) =====================
        "/api/appointments": {
            get: {
                tags: ["Записи на приём"],
                summary: "Получить список записей (Read)",
                parameters: [
                    { name: "status", in: "query", schema: { type: "string", enum: ["new", "confirmed", "done", "cancelled"] }, description: "Фильтр по статусу" },
                    { name: "date", in: "query", schema: { type: "string", format: "date", example: "2026-12-05" }, description: "Фильтр по дате приёма" },
                    { name: "search", in: "query", schema: { type: "string" }, description: "Поиск по Ф.И.О. или телефону" }
                ],
                responses: {
                    200: { description: "Список записей", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Appointment" } } } } },
                    400: errorResponse("Некорректный фильтр")
                }
            },
            post: {
                tags: ["Записи на приём"],
                summary: "Создать запись на приём (Create)",
                requestBody: json("#/components/schemas/AppointmentInput", {
                    patient_name: "Акбота Музаффарова",
                    phone: "+7 701 123 45 67",
                    service_id: 2,
                    appointment_date: "2026-12-05",
                    appointment_time: "10:30",
                    comment: "Повышенное давление по утрам"
                }),
                responses: {
                    201: { description: "Запись создана", content: { "application/json": { schema: { $ref: "#/components/schemas/Appointment" } } } },
                    400: errorResponse("Ошибка в данных")
                }
            }
        },
        "/api/appointments/{id}": {
            parameters: [idParam],
            get: {
                tags: ["Записи на приём"],
                summary: "Получить запись по ID (Read)",
                responses: {
                    200: { description: "Запись найдена", content: { "application/json": { schema: { $ref: "#/components/schemas/Appointment" } } } },
                    400: errorResponse("Некорректный ID"),
                    404: errorResponse("Запись не найдена")
                }
            },
            put: {
                tags: ["Записи на приём"],
                summary: "Изменить запись (Update)",
                requestBody: json("#/components/schemas/AppointmentInput", {
                    patient_name: "Музаффарова Акбота",
                    phone: "+7 701 123 45 67",
                    service_id: 2,
                    appointment_date: "2026-12-06",
                    appointment_time: "15:00",
                    comment: "Перенос по просьбе пациента",
                    status: "confirmed"
                }),
                responses: {
                    200: { description: "Запись обновлена", content: { "application/json": { schema: { $ref: "#/components/schemas/Appointment" } } } },
                    400: errorResponse("Ошибка в данных"),
                    404: errorResponse("Запись не найдена")
                }
            },
            delete: {
                tags: ["Записи на приём"],
                summary: "Удалить запись (Delete)",
                responses: {
                    200: { description: "Запись удалена", content: { "application/json": { schema: { $ref: "#/components/schemas/Message" } } } },
                    400: errorResponse("Некорректный ID"),
                    404: errorResponse("Запись не найдена")
                }
            }
        },

        // ===================== Услуги =====================
        "/api/services": {
            get: {
                tags: ["Услуги"],
                summary: "Список услуг медцентра",
                responses: { 200: { description: "Список услуг", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Service" } } } } } }
            }
        },
        "/api/services/{id}": {
            parameters: [{ ...idParam, description: "ID услуги" }],
            get: {
                tags: ["Услуги"],
                summary: "Услуга по ID",
                responses: {
                    200: { description: "Услуга", content: { "application/json": { schema: { $ref: "#/components/schemas/Service" } } } },
                    404: errorResponse("Услуга не найдена")
                }
            }
        },

        // ===================== Аутентификация =====================
        "/api/register": {
            post: {
                tags: ["Аутентификация"],
                summary: "Регистрация пациента",
                requestBody: json("#/components/schemas/RegisterInput", {
                    first_name: "Алия", last_name: "Нурланова",
                    email: "aliya@example.com", password: "Test12345", confirm_password: "Test12345"
                }),
                responses: {
                    201: { description: "Пользователь создан" },
                    400: errorResponse("Ошибка в данных (например, слабый пароль или пароли не совпадают)"),
                    409: errorResponse("Email уже зарегистрирован")
                }
            }
        },
        "/api/login": {
            post: {
                tags: ["Аутентификация"],
                summary: "Вход в систему (создаёт сессию)",
                requestBody: json("#/components/schemas/LoginInput", { email: "admin@bayanak.kz", password: "Admin12345" }),
                responses: {
                    200: { description: "Вход выполнен, браузер получил cookie сессии" },
                    401: errorResponse("Неверный email или пароль"),
                    429: errorResponse("Вход временно заблокирован после 5 неудачных попыток")
                }
            }
        },
        "/api/logout": {
            post: {
                tags: ["Аутентификация"],
                summary: "Выход из системы",
                responses: {
                    200: { description: "Сессия завершена", content: { "application/json": { schema: { $ref: "#/components/schemas/Message" } } } },
                    401: errorResponse("Пользователь не вошёл в систему")
                }
            }
        },

        "/api/session": {
            get: {
                tags: ["Аутентификация"],
                summary: "Проверить, выполнен ли вход (без ошибки 401)",
                responses: { 200: { description: "{ authenticated: true/false, user }" } }
            }
        },

        // ===================== Профиль =====================
        "/api/me": {
            get: {
                tags: ["Профиль"],
                summary: "Данные текущего пользователя",
                responses: {
                    200: { description: "Профиль", content: { "application/json": { schema: { $ref: "#/components/schemas/User" } } } },
                    401: errorResponse("Необходимо войти в систему")
                }
            },
            put: {
                tags: ["Профиль"],
                summary: "Редактировать свой профиль",
                requestBody: json("#/components/schemas/ProfileInput", { first_name: "Алия", last_name: "Серикова", email: "aliya@example.com" }),
                responses: {
                    200: { description: "Профиль обновлён", content: { "application/json": { schema: { $ref: "#/components/schemas/User" } } } },
                    400: errorResponse("Ошибка в данных"),
                    401: errorResponse("Необходимо войти в систему"),
                    409: errorResponse("Email уже занят")
                }
            }
        },
        "/api/me/password": {
            put: {
                tags: ["Профиль"],
                summary: "Сменить пароль (с проверкой старого)",
                requestBody: json("#/components/schemas/PasswordInput", { old_password: "Test12345", new_password: "NewPass2026", confirm_password: "NewPass2026" }),
                responses: {
                    200: { description: "Пароль изменён" },
                    400: errorResponse("Старый пароль неверный или новый не подходит"),
                    401: errorResponse("Необходимо войти в систему")
                }
            }
        },
        "/api/me/appointments": {
            get: {
                tags: ["Профиль"],
                summary: "Мои записи на приём",
                responses: {
                    200: { description: "Записи текущего пользователя", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Appointment" } } } } },
                    401: errorResponse("Необходимо войти в систему")
                }
            }
        },

        // ===================== Администратор =====================
        "/api/admin/users": {
            get: {
                tags: ["Администратор"],
                summary: "Список всех пользователей",
                responses: {
                    200: { description: "Пользователи", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/User" } } } } },
                    401: errorResponse("Не выполнен вход"),
                    403: errorResponse("Нет прав администратора")
                }
            }
        },
        "/api/admin/users/{id}/role": {
            parameters: [{ ...idParam, description: "ID пользователя" }],
            put: {
                tags: ["Администратор"],
                summary: "Изменить роль пользователя",
                requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["role"], properties: { role: { type: "string", enum: ["user", "admin"] } } }, example: { role: "admin" } } } },
                responses: {
                    200: { description: "Роль изменена" },
                    400: errorResponse("Некорректная роль"),
                    403: errorResponse("Нет прав администратора"),
                    404: errorResponse("Пользователь не найден")
                }
            }
        },
        "/api/admin/users/{id}": {
            parameters: [{ ...idParam, description: "ID пользователя" }],
            delete: {
                tags: ["Администратор"],
                summary: "Удалить пользователя",
                responses: {
                    200: { description: "Пользователь удалён" },
                    403: errorResponse("Нет прав администратора"),
                    404: errorResponse("Пользователь не найден")
                }
            }
        },
        "/api/admin/stats": {
            get: {
                tags: ["Администратор"],
                summary: "Статистика записей",
                responses: { 200: { description: "Статистика" }, 403: errorResponse("Нет прав администратора") }
            }
        },

        // ===================== Система =====================
        "/api/status": {
            get: { tags: ["Система"], summary: "Проверка, что сервер работает", responses: { 200: { description: "Сервер работает" } } }
        },
        "/api/info": {
            get: { tags: ["Система"], summary: "Информация о приложении", responses: { 200: { description: "Версия, окружение, время работы" } } }
        }
    },

    components: {
        schemas: {
            AppointmentInput: {
                type: "object",
                required: ["patient_name", "phone", "service_id", "appointment_date", "appointment_time"],
                properties: {
                    patient_name: { type: "string", minLength: 2, maxLength: 80, description: "Ф.И.О. пациента", example: "Музаффарова Акбота" },
                    phone: { type: "string", description: "Телефон", example: "+7 701 123 45 67" },
                    service_id: { type: "integer", description: "ID услуги (см. GET /api/services)", example: 2 },
                    appointment_date: { type: "string", format: "date", description: "Дата приёма ГГГГ-ММ-ДД", example: "2026-12-05" },
                    appointment_time: { type: "string", pattern: "^\\d{2}:\\d{2}$", description: "Время 08:00–19:30", example: "10:30" },
                    comment: { type: "string", maxLength: 500, description: "Жалобы или комментарий", example: "Повышенное давление по утрам" },
                    status: { type: "string", enum: ["new", "confirmed", "done", "cancelled"], default: "new" }
                }
            },
            Appointment: {
                allOf: [
                    { $ref: "#/components/schemas/AppointmentInput" },
                    {
                        type: "object",
                        properties: {
                            id: { type: "integer", example: 1 },
                            service_name: { type: "string", example: "Кардиология" },
                            service_price: { type: "integer", example: 12000 },
                            user_id: { type: "integer", nullable: true, example: null },
                            created_at: { type: "string", example: "2026-11-30 10:15:00" }
                        }
                    }
                ]
            },
            Service: {
                type: "object",
                properties: {
                    id: { type: "integer", example: 2 },
                    name: { type: "string", example: "Кардиология" },
                    icon: { type: "string", example: "❤️" },
                    description: { type: "string" },
                    price: { type: "integer", example: 12000 }
                }
            },
            RegisterInput: {
                type: "object",
                required: ["first_name", "last_name", "email", "password", "confirm_password"],
                properties: {
                    first_name: { type: "string" },
                    last_name: { type: "string" },
                    email: { type: "string", format: "email" },
                    password: { type: "string", description: "8–72 символа, буквы и цифры" },
                    confirm_password: { type: "string" }
                }
            },
            LoginInput: {
                type: "object",
                required: ["email", "password"],
                properties: { email: { type: "string", format: "email" }, password: { type: "string" } }
            },
            ProfileInput: {
                type: "object",
                required: ["first_name", "last_name", "email"],
                properties: { first_name: { type: "string" }, last_name: { type: "string" }, email: { type: "string", format: "email" } }
            },
            PasswordInput: {
                type: "object",
                required: ["old_password", "new_password", "confirm_password"],
                properties: { old_password: { type: "string" }, new_password: { type: "string" }, confirm_password: { type: "string" } }
            },
            User: {
                type: "object",
                properties: {
                    id: { type: "integer" },
                    first_name: { type: "string" },
                    last_name: { type: "string" },
                    email: { type: "string" },
                    role: { type: "string", enum: ["user", "admin"] },
                    created_at: { type: "string" },
                    last_login: { type: "string", nullable: true }
                }
            },
            Message: { type: "object", properties: { message: { type: "string" } } },
            Error: { type: "object", properties: { error: { type: "string", example: "Описание ошибки" } } }
        }
    }
};

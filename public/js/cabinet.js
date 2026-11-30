// Личный кабинет: регистрация, вход, профиль, смена пароля, панель администратора
const guestView = document.getElementById("guestView");
const userView = document.getElementById("userView");
const intro = document.getElementById("cabinetIntro");

// Показ ошибки внутри конкретной формы
function formError(form, text) {
    form.querySelector(".form__error").textContent = text || "";
    if (text) {
        form.classList.add("form--shake");
        setTimeout(() => form.classList.remove("form--shake"), 500);
    }
}

// ---------- Вкладки «Вход / Регистрация» ----------
document.querySelectorAll(".tabs__btn").forEach(btn => {
    btn.addEventListener("click", () => {
        document.querySelectorAll(".tabs__btn").forEach(b => b.classList.toggle("tabs__btn--active", b === btn));
        document.querySelectorAll(".tab-panel").forEach(p => { p.hidden = p.id !== btn.dataset.tab; });
    });
});

// ---------- Индикатор сложности пароля ----------
const regPassword = document.getElementById("regPassword");
const strengthBar = document.getElementById("strengthBar");
regPassword.addEventListener("input", () => {
    const p = regPassword.value;
    let score = 0;
    if (p.length >= 8) score++;
    if (/[A-Za-zА-Яа-яЁё]/.test(p) && /\d/.test(p)) score++;
    if (/[A-ZА-ЯЁ]/.test(p) && /[a-zа-яё]/.test(p)) score++;
    if (/[^A-Za-zА-Яа-яЁё0-9]/.test(p) || p.length >= 12) score++;
    strengthBar.style.width = `${score * 25}%`;
    strengthBar.dataset.level = score;
});

// ---------- Регистрация: POST /api/register ----------
document.getElementById("registerForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.target;
    formError(form);

    const password = document.getElementById("regPassword").value;
    const confirm = document.getElementById("regConfirm").value;
    if (password !== confirm) return formError(form, "Пароли не совпадают");

    try {
        await api("/api/register", {
            method: "POST",
            body: JSON.stringify({
                first_name: document.getElementById("regFirstName").value,
                last_name: document.getElementById("regLastName").value,
                email: document.getElementById("regEmail").value,
                password,
                confirm_password: confirm
            })
        });
        showToast("🎉 Регистрация прошла успешно! Теперь войдите.");
        document.getElementById("loginEmail").value = document.getElementById("regEmail").value;
        form.reset();
        strengthBar.style.width = "0";
        document.querySelector('[data-tab="loginForm"]').click();
        document.getElementById("loginPassword").focus();
    } catch (error) {
        formError(form, error.message);
    }
});

// ---------- Вход: POST /api/login ----------
document.getElementById("loginForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.target;
    formError(form);
    try {
        const result = await api("/api/login", {
            method: "POST",
            body: JSON.stringify({
                email: document.getElementById("loginEmail").value,
                password: document.getElementById("loginPassword").value
            })
        });
        form.reset();
        const previous = result.previous_login ? ` Предыдущий вход: ${formatDate(result.previous_login)}` : "";
        showToast(`👋 Добро пожаловать, ${result.user.first_name}!${previous}`);
        showUser(result.user);
        initHeaderUser();
    } catch (error) {
        formError(form, error.message);
    }
});

// ---------- Выход: POST /api/logout ----------
document.getElementById("logoutButton").addEventListener("click", async () => {
    try {
        const result = await api("/api/logout", { method: "POST", body: "{}" });
        showToast(result.message);
    } catch { /* сессия уже закончилась */ }
    showGuest();
    initHeaderUser();
});

// ---------- Редактирование профиля: PUT /api/me ----------
document.getElementById("profileForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.target;
    formError(form);
    try {
        const user = await api("/api/me", {
            method: "PUT",
            body: JSON.stringify({
                first_name: document.getElementById("pFirstName").value,
                last_name: document.getElementById("pLastName").value,
                email: document.getElementById("pEmail").value
            })
        });
        showUser(user);
        initHeaderUser();
        showToast("💾 Профиль обновлён");
    } catch (error) {
        formError(form, error.message);
    }
});

// ---------- Смена пароля: PUT /api/me/password ----------
document.getElementById("passwordForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.target;
    formError(form);
    try {
        const result = await api("/api/me/password", {
            method: "PUT",
            body: JSON.stringify({
                old_password: document.getElementById("oldPassword").value,
                new_password: document.getElementById("newPassword").value,
                confirm_password: document.getElementById("newConfirm").value
            })
        });
        form.reset();
        showToast("🔒 " + result.message);
    } catch (error) {
        formError(form, error.message);
    }
});

// ---------- Отображение ----------
function showGuest() {
    guestView.hidden = false;
    userView.hidden = true;
    intro.textContent = "Войдите или зарегистрируйтесь, чтобы видеть свои записи на приём.";
}

function showUser(user) {
    guestView.hidden = true;
    userView.hidden = false;
    intro.textContent = "Здесь можно изменить свои данные, пароль и посмотреть записи на приём.";
    userView.querySelectorAll(".reveal").forEach(el => el.classList.add("reveal--visible"));

    document.getElementById("avatar").textContent = (user.first_name[0] + user.last_name[0]).toUpperCase();
    document.getElementById("profileName").textContent = `${user.first_name} ${user.last_name}`;
    document.getElementById("profileEmail").textContent = user.email;
    const role = document.getElementById("profileRole");
    role.textContent = user.role === "admin" ? "Администратор" : "Пациент";
    role.className = `badge badge--${user.role === "admin" ? "confirmed" : "new"}`;
    document.getElementById("profileCreated").textContent = formatDate(user.created_at);
    document.getElementById("profileLastLogin").textContent = formatDate(user.last_login);

    document.getElementById("pFirstName").value = user.first_name;
    document.getElementById("pLastName").value = user.last_name;
    document.getElementById("pEmail").value = user.email;

    loadMyAppointments();
    const adminPanel = document.getElementById("adminPanel");
    adminPanel.hidden = user.role !== "admin";
    if (user.role === "admin") loadAdmin(user.id);
}

// ---------- Мои записи: GET /api/me/appointments ----------
async function loadMyAppointments() {
    const box = document.getElementById("myAppointments");
    const items = await api("/api/me/appointments");
    box.replaceChildren();
    if (items.length === 0) {
        box.innerHTML = '<p class="empty">У вас пока нет записей. <a href="appointments.html">Записаться на приём →</a></p>';
        return;
    }
    items.forEach(item => {
        const card = document.createElement("article");
        card.className = `appointment appointment--${item.status}`;
        card.innerHTML = `
            <div class="appointment__date"><b></b><span></span></div>
            <div class="appointment__body"><h3></h3><p class="appointment__meta"></p></div>
            <div class="appointment__side"><span class="badge badge--${item.status}"></span></div>`;
        card.querySelector("b").textContent = item.appointment_time;
        card.querySelector(".appointment__date span").textContent = formatDay(item.appointment_date);
        card.querySelector("h3").textContent = item.service_name;
        card.querySelector(".appointment__meta").textContent = `${item.patient_name} · ${formatPrice(item.service_price)}`;
        card.querySelector(".badge").textContent = STATUS_LABELS[item.status];
        box.appendChild(card);
    });
}

// ---------- Панель администратора: /api/admin/* ----------
async function loadAdmin(currentUserId) {
    try {
        const [stats, users] = await Promise.all([api("/api/admin/stats"), api("/api/admin/users")]);

        const statusCount = s => (stats.by_status.find(x => x.status === s) || { count: 0 }).count;
        document.getElementById("adminStats").innerHTML = `
            <div class="stats__item"><strong>${stats.users}</strong><span>пользователей</span></div>
            <div class="stats__item"><strong>${stats.appointments}</strong><span>всего записей</span></div>
            <div class="stats__item"><strong>${statusCount("new")}</strong><span>новых</span></div>
            <div class="stats__item"><strong>${statusCount("confirmed")}</strong><span>подтверждено</span></div>`;

        const tbody = document.getElementById("usersTable");
        tbody.replaceChildren();
        users.forEach(u => {
            const tr = document.createElement("tr");
            tr.innerHTML = `<td></td><td></td><td></td><td></td><td></td><td></td>`;
            const cells = tr.children;
            cells[0].textContent = u.id;
            cells[1].textContent = `${u.first_name} ${u.last_name}`;
            cells[2].textContent = u.email;
            cells[4].textContent = formatDate(u.last_login);

            if (u.id === currentUserId) {
                cells[3].textContent = "admin (вы)";
            } else {
                // Смена роли: PUT /api/admin/users/:id/role
                const select = document.createElement("select");
                select.className = "role-select";
                select.innerHTML = '<option value="user">user</option><option value="admin">admin</option>';
                select.value = u.role;
                select.addEventListener("change", async () => {
                    try {
                        await api(`/api/admin/users/${u.id}/role`, { method: "PUT", body: JSON.stringify({ role: select.value }) });
                        showToast(`Роль пользователя ${u.email}: ${select.value}`);
                    } catch (error) {
                        showToast(error.message, "error");
                    }
                });
                cells[3].appendChild(select);

                // Удаление: DELETE /api/admin/users/:id
                const del = document.createElement("button");
                del.type = "button";
                del.className = "icon-btn icon-btn--danger";
                del.textContent = "🗑";
                del.title = "Удалить пользователя";
                del.addEventListener("click", async () => {
                    if (!confirm(`Удалить пользователя ${u.email}?`)) return;
                    try {
                        await api(`/api/admin/users/${u.id}`, { method: "DELETE" });
                        showToast("Пользователь удалён");
                        loadAdmin(currentUserId);
                    } catch (error) {
                        showToast(error.message, "error");
                    }
                });
                cells[5].appendChild(del);
            }
            tbody.appendChild(tr);
        });
    } catch (error) {
        showToast(error.message, "error");
    }
}

// ---------- При открытии страницы: проверяем сессию (GET /api/me) ----------
document.addEventListener("DOMContentLoaded", async () => {
    try {
        const { user } = await api("/api/session");
        user ? showUser(user) : showGuest();
    } catch {
        showGuest();
    }
});

// Страница «Запись на приём»: все CRUD-операции через REST API
const form = document.getElementById("appointmentForm");
const formTitle = document.getElementById("formTitle");
const formError = document.getElementById("formError");
const submitButton = document.getElementById("submitButton");
const cancelButton = document.getElementById("cancelEdit");
const list = document.getElementById("appointmentsList");
const counter = document.getElementById("counter");
const searchInput = document.getElementById("search");
const statusFilter = document.getElementById("statusFilter");
const serviceSelect = document.getElementById("service_id");

let editingId = null;   // null — создаём новую запись, число — редактируем

// ---------- Список услуг для выпадающего меню ----------
async function loadServiceOptions() {
    const services = await api("/api/services");
    services.forEach(s => {
        const option = document.createElement("option");
        option.value = s.id;
        option.textContent = `${s.icon} ${s.name} — ${formatPrice(s.price)}`;
        serviceSelect.appendChild(option);
    });
    // Услуга из адреса: appointments.html?service=2
    const fromUrl = new URLSearchParams(location.search).get("service");
    if (fromUrl) serviceSelect.value = fromUrl;
}

// Дата по умолчанию — завтра
function setDefaultDate() {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const iso = tomorrow.toISOString().slice(0, 10);
    form.appointment_date.value = iso;
    form.appointment_date.min = new Date().toISOString().slice(0, 10);
    form.appointment_time.value = "10:00";
}

// ---------- READ: загрузка списка (GET /api/appointments) ----------
async function loadAppointments() {
    const params = new URLSearchParams();
    if (searchInput.value.trim()) params.set("search", searchInput.value.trim());
    if (statusFilter.value) params.set("status", statusFilter.value);

    try {
        const items = await api("/api/appointments?" + params.toString());
        counter.textContent = items.length;
        renderList(items);
    } catch (error) {
        list.innerHTML = '<p class="loading">Не удалось загрузить записи.</p>';
        showToast(error.message, "error");
    }
}

function renderList(items) {
    list.replaceChildren();
    if (items.length === 0) {
        const empty = document.createElement("p");
        empty.className = "empty";
        empty.textContent = "Записей пока нет. Заполните форму выше — и первая запись появится здесь.";
        list.appendChild(empty);
        return;
    }
    items.forEach((item, i) => list.appendChild(createItem(item, i)));
}

// Карточка одной записи (текст вставляем через textContent — защита от XSS)
function createItem(item, index = 0) {
    const card = document.createElement("article");
    card.className = `appointment appointment--${item.status}`;
    card.style.animationDelay = `${index * 50}ms`;

    const date = document.createElement("div");
    date.className = "appointment__date";
    date.innerHTML = `<b></b><span></span>`;
    date.querySelector("b").textContent = item.appointment_time;
    date.querySelector("span").textContent = formatDay(item.appointment_date);

    const body = document.createElement("div");
    body.className = "appointment__body";
    const name = document.createElement("h3");
    name.textContent = item.patient_name;
    const meta = document.createElement("p");
    meta.className = "appointment__meta";
    meta.textContent = `${item.service_name} · ${item.phone}`;
    body.append(name, meta);
    if (item.comment) {
        const comment = document.createElement("p");
        comment.className = "appointment__comment";
        comment.textContent = item.comment;
        body.appendChild(comment);
    }

    const side = document.createElement("div");
    side.className = "appointment__side";
    const badge = document.createElement("span");
    badge.className = `badge badge--${item.status}`;
    badge.textContent = STATUS_LABELS[item.status];
    side.appendChild(badge);

    if (list.dataset.readonly !== "true") {
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "icon-btn";
        edit.textContent = "✏️ Изменить";
        edit.addEventListener("click", () => startEdit(item));

        const del = document.createElement("button");
        del.type = "button";
        del.className = "icon-btn icon-btn--danger";
        del.textContent = "🗑 Удалить";
        del.addEventListener("click", () => removeAppointment(item, card));
        side.append(edit, del);
    }

    card.append(date, body, side);
    return card;
}

// ---------- CREATE / UPDATE: отправка формы ----------
form.addEventListener("submit", async event => {
    event.preventDefault();
    formError.textContent = "";

    const data = {
        patient_name: form.patient_name.value,
        phone: form.phone.value,
        service_id: Number(form.service_id.value),
        appointment_date: form.appointment_date.value,
        appointment_time: form.appointment_time.value,
        comment: form.comment.value,
        status: form.status.value
    };

    submitButton.disabled = true;
    try {
        if (editingId === null) {
            await api("/api/appointments", { method: "POST", body: JSON.stringify(data) });       // CREATE
            showToast("✅ Вы записаны на приём!");
        } else {
            await api(`/api/appointments/${editingId}`, { method: "PUT", body: JSON.stringify(data) }); // UPDATE
            showToast("💾 Изменения сохранены");
        }
        resetForm();
        await loadAppointments();
    } catch (error) {
        formError.textContent = error.message;
        form.classList.add("form--shake");
        setTimeout(() => form.classList.remove("form--shake"), 500);
    } finally {
        submitButton.disabled = false;
    }
});

function startEdit(item) {
    editingId = item.id;
    form.patient_name.value = item.patient_name;
    form.phone.value = item.phone;
    form.service_id.value = item.service_id;
    form.appointment_date.value = item.appointment_date;
    form.appointment_time.value = item.appointment_time;
    form.comment.value = item.comment;
    form.status.value = item.status;
    formTitle.textContent = `Редактирование записи № ${item.id}`;
    submitButton.textContent = "Сохранить изменения";
    cancelButton.hidden = false;
    form.classList.add("form--editing");
    form.scrollIntoView({ behavior: "smooth", block: "start" });
}

function resetForm() {
    form.reset();
    editingId = null;
    formTitle.textContent = "Новая запись";
    submitButton.textContent = "Записаться";
    cancelButton.hidden = true;
    form.classList.remove("form--editing");
    formError.textContent = "";
    setDefaultDate();
}
cancelButton.addEventListener("click", resetForm);

// ---------- DELETE ----------
async function removeAppointment(item, card) {
    if (!confirm(`Удалить запись пациента «${item.patient_name}»?`)) return;
    try {
        await api(`/api/appointments/${item.id}`, { method: "DELETE" });
        card.classList.add("appointment--removing");          // анимация исчезновения
        setTimeout(loadAppointments, 350);
        if (editingId === item.id) resetForm();
        showToast("🗑 Запись удалена");
    } catch (error) {
        showToast(error.message, "error");
    }
}

// ---------- Фильтры: поиск с задержкой 300 мс ----------
let searchTimer;
searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(loadAppointments, 300);
});
statusFilter.addEventListener("change", loadAppointments);

document.addEventListener("DOMContentLoaded", async () => {
    setDefaultDate();
    try {
        await loadServiceOptions();
    } catch {
        formError.textContent = "Сервер недоступен. Запустите его командой npm start.";
    }
    loadAppointments();
});

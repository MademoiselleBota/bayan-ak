// Общие функции для всех страниц сайта «Bayan Ak»

// ---------- Запрос к API: возвращает JSON или бросает ошибку с текстом от сервера ----------
async function api(url, options = {}) {
    const response = await fetch(url, {
        credentials: "same-origin",
        ...options,
        headers: { "Content-Type": "application/json", ...options.headers }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const error = new Error(data.error || "Ошибка запроса");
        error.status = response.status;
        throw error;
    }
    return data;
}

// ---------- Всплывающее уведомление ----------
let toastTimer;
function showToast(text, type = "success") {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = text;
    toast.className = `toast toast--${type} toast--visible`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("toast--visible"), 3200);
}

// ---------- Форматирование дат и сумм ----------
function formatDate(value) {
    if (!value) return "—";
    // SQLite хранит "2026-11-30 10:00:00" в UTC — добавляем "Z", чтобы показать местное время
    const iso = value.includes("T") ? value : value.replace(" ", "T") + "Z";
    return new Date(iso).toLocaleString("ru-RU", {
        day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit"
    });
}
function formatDay(value) {
    return new Date(value + "T00:00:00").toLocaleDateString("ru-RU", {
        weekday: "short", day: "numeric", month: "long"
    });
}
function formatPrice(value) {
    return "от " + Number(value).toLocaleString("ru-RU") + " ₸";
}

const STATUS_LABELS = {
    new: "Новая",
    confirmed: "Подтверждена",
    done: "Состоялась",
    cancelled: "Отменена"
};

// ---------- Бургер-меню на телефоне ----------
function initBurger() {
    const burger = document.getElementById("burger");
    const nav = document.getElementById("nav");
    if (!burger || !nav) return;
    burger.addEventListener("click", () => {
        const open = nav.classList.toggle("nav--open");
        burger.classList.toggle("burger--open", open);
        burger.setAttribute("aria-expanded", String(open));
    });
}

// ---------- Анимация появления блоков при прокрутке ----------
function initReveal() {
    const items = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
        items.forEach(el => el.classList.add("reveal--visible"));
        return;
    }
    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add("reveal--visible");
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.12 });
    items.forEach(el => observer.observe(el));
}

// ---------- Имя пользователя в шапке ----------
async function initHeaderUser() {
    const link = document.getElementById("headerUser");
    if (!link) return;
    try {
        const { user } = await api("/api/session");
        link.textContent = user ? "👤 " + user.first_name : "Войти";
        link.classList.toggle("header__user--in", Boolean(user));
    } catch {
        link.textContent = "Войти";
    }
}

document.addEventListener("DOMContentLoaded", () => {
    initBurger();
    initReveal();
    initHeaderUser();
});

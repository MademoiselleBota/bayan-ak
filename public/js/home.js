// Главная страница: слайдер, карточки услуг из API, счётчики

// ---------- Слайдер ----------
function initSlider() {
    const slider = document.getElementById("slider");
    if (!slider) return;

    const track = slider.querySelector(".slider__track");
    const slides = slider.querySelectorAll(".slide");
    const dotsBox = slider.querySelector(".slider__dots");
    let current = 0;
    let timer;

    // Точки-индикаторы создаём по количеству слайдов
    slides.forEach((_, i) => {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = "slider__dot";
        dot.setAttribute("aria-label", `Слайд ${i + 1}`);
        dot.addEventListener("click", () => { goTo(i); restart(); });
        dotsBox.appendChild(dot);
    });
    const dots = dotsBox.querySelectorAll(".slider__dot");

    function goTo(index) {
        current = (index + slides.length) % slides.length;
        track.style.transform = `translateX(-${current * 100}%)`;
        slides.forEach((s, i) => s.classList.toggle("slide--active", i === current));
        dots.forEach((d, i) => d.classList.toggle("slider__dot--active", i === current));
    }

    // Автоматическое перелистывание каждые 5 секунд
    function restart() {
        clearInterval(timer);
        timer = setInterval(() => goTo(current + 1), 5000);
    }

    slider.querySelector(".slider__arrow--prev").addEventListener("click", () => { goTo(current - 1); restart(); });
    slider.querySelector(".slider__arrow--next").addEventListener("click", () => { goTo(current + 1); restart(); });

    // Пауза при наведении мыши
    slider.addEventListener("mouseenter", () => clearInterval(timer));
    slider.addEventListener("mouseleave", restart);

    // Перелистывание свайпом на телефоне
    let startX = null;
    slider.addEventListener("touchstart", e => { startX = e.touches[0].clientX; }, { passive: true });
    slider.addEventListener("touchend", e => {
        if (startX === null) return;
        const diff = e.changedTouches[0].clientX - startX;
        if (Math.abs(diff) > 50) { goTo(current + (diff < 0 ? 1 : -1)); restart(); }
        startX = null;
    });

    goTo(0);
    restart();
}

// ---------- Карточки услуг: GET /api/services ----------
async function loadServices() {
    const box = document.getElementById("servicesCards");
    if (!box) return;
    try {
        const services = await api("/api/services");
        box.replaceChildren();
        services.forEach((service, i) => {
            const card = document.createElement("article");
            card.className = "card card--animated";
            card.style.animationDelay = `${i * 70}ms`;

            const icon = document.createElement("div");
            icon.className = "card__icon";
            icon.textContent = service.icon;

            const title = document.createElement("h3");
            title.textContent = service.name;

            const text = document.createElement("p");
            text.className = "card__text";
            text.textContent = service.description;

            const footer = document.createElement("div");
            footer.className = "card__footer";
            const price = document.createElement("span");
            price.className = "card__price";
            price.textContent = formatPrice(service.price);
            const link = document.createElement("a");
            link.className = "card__link";
            link.href = `appointments.html?service=${service.id}`;
            link.textContent = "Записаться →";
            footer.append(price, link);

            card.append(icon, title, text, footer);
            box.appendChild(card);
        });
    } catch (error) {
        box.innerHTML = '<p class="loading">Не удалось загрузить услуги. Запустите сервер командой <code>npm start</code>.</p>';
    }
}

// ---------- Счётчики: числа «набегают» от 0 ----------
function initCounters() {
    const counters = document.querySelectorAll("[data-count]");
    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            const el = entry.target;
            const target = Number(el.dataset.count);
            const start = performance.now();
            const duration = 1400;
            function step(now) {
                const progress = Math.min((now - start) / duration, 1);
                const eased = 1 - Math.pow(1 - progress, 3);
                el.textContent = Math.round(target * eased).toLocaleString("ru-RU") + (progress === 1 && target >= 10 ? "+" : "");
                if (progress < 1) requestAnimationFrame(step);
            }
            requestAnimationFrame(step);
            observer.unobserve(el);
        });
    }, { threshold: 0.5 });
    counters.forEach(c => observer.observe(c));
}

document.addEventListener("DOMContentLoaded", () => {
    initSlider();
    loadServices();
    initCounters();
});

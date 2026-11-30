# ---------- Dockerfile: Web-приложение «Bayan Ak» ----------
# Многоэтапная сборка: этап test — для запуска тестов, этап production — для работы сайта.

# Базовый этап: Node.js 22 (slim — Debian, нужен для модуля better-sqlite3)
FROM node:22-slim AS base
WORKDIR /app
COPY package*.json ./

# ---------- Этап для тестов (docker compose run tests) ----------
FROM base AS test
RUN npm ci
COPY . .
CMD ["npm", "test"]

# ---------- Рабочий образ ----------
FROM base AS production
ENV NODE_ENV=production
RUN npm ci --omit=dev && npm cache clean --force

COPY server.js ./
COPY src ./src
COPY public ./public

# База данных хранится в отдельной папке — её подключаем как volume
RUN mkdir -p /app/data && chown -R node:node /app/data
ENV DB_FILE=/app/data/bayan-ak.db
ENV PORT=3000
ENV CONTAINERIZED=true

# Безопасность: приложение работает не от root, а от пользователя node
USER node

EXPOSE 3000

# Docker сам проверяет, что сервер отвечает
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
    CMD node -e "fetch('http://localhost:' + (process.env.PORT || 3000) + '/api/status').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["npm", "start"]

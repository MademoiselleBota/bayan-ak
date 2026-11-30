// Точка входа: запуск сервера медицинского центра «Bayan Ak»
const { createApp } = require("./src/app");

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "0.0.0.0";

const app = createApp();

app.listen(PORT, HOST, () => {
    console.log(`Сервер запущен: http://localhost:${PORT}`);
    console.log(`Swagger (документация API): http://localhost:${PORT}/api-docs`);
});

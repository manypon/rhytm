# Changelog
## 0.1.1.3 — alpha
- Реальные скриншоты в README, обезличенный профиль.
- Календарь истории, ограничения дат на клиенте и сервере, исправление графика настроения.
- Рост и вес в профиле, десятичный ввод; сохранение истории здоровья.
- Конвертация валют по курсам ЦБ РФ без перезаписи исходных сумм.
- Финансовые итоги за период, пояснение ограничений экспорта Telegram.
- Опциональное фоновое уведомление о фокусе через Telegram; требуется настройка Vault и Vercel.
- Обновление Vite и регрессионные тесты.

## 0.1.1.2
- Replace browser confirmations with in-app dialogs for record deletion, currency changes and data reset.
- Queue writes and persist focus timers/completions locally with idempotent retry.
- Add authenticated export with file share and copy fallback; profile height; current-day habit logging; mood chart gaps; achievement notifications.
- Add regression browser and domain tests.


## 0.1.1.1 — alpha

### Added
- Приветствие Telegram-бота на /start и /help с кнопкой запуска Mini App.
- Проверка секретного заголовка webhook и тесты.

## 0.1.1.0 — alpha

### Added
- Серверная Telegram-авторизация через Vercel Secret и проверку HMAC подписанных данных.
- Supabase Edge Function проверяет ответ доверенного HTTPS endpoint; при ошибке доступ блокируется.
- Тесты сервера проверки подписи.

## 0.1.0.1 — alpha

### Fixed
- Скрыта десктопная кнопка добавления на мобильных экранах.
- Быстрое добавление заблокировано до завершения авторизации.
- Версия интерфейса читается из VERSION; добавлен браузерный smoke-тест.

## 0.1.0.0 — alpha

### Added
- Светлый интерфейс Ритм, сегодня, семь модулей, статистика, профиль, достижения и настройка акцента.
- Действия создания, изменения, завершения и удаления записей; локальная демонстрация.
- Схема Supabase с RLS и изоляцией по Telegram ID, Edge Function с проверкой HMAC.
- Сборка Vite, Vercel-конфигурация, тесты валидации.


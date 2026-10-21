Анализатор журналов событий

Запуск проекта

1. Откройте WSL и перейдите в папку проекта:

cd analizator-zhurnalov-js


2. Установите зависимости:

npm install


3. Запустите анализатор:

node src/cli.js --input logs_events_sample.log


Примеры команд

Сохранить результат в JSON:


node src/cli.js --input logs_events_sample.log --format json --output reports/summary.json


Сохранить результат в CSV:

node src/cli.js --input logs_events_sample.log --format csv --output reports/summary.csv


Найти ошибки определённого источника:

node src/cli.js --input logs_events_sample.log --level ERROR --source payment-worker --top 5


Тестирование

Запустить тесты:

npm test


Запустить тесты и сформировать HTML-отчёт о покрытии:

npm run check


HTML-отчёт находится в `reports/index.html`.

Основные функции

Программа читает журнал построчно, проверяет корректность записей, фильтрует события по дате, уровню и источнику, считает статистику и находит самые частые коды ошибок. Результат выводится в терминал и может сохраняться в JSON или CSV.

Для просмотра всех параметров используйте команду:

node src/cli.js --help

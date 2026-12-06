const test = require('node:test');
const assert = require('node:assert/strict');
const { analyzeContent } = require('../src/web-server');

test('веб-анализатор формирует статистику и не считает завершающий перенос отдельной строкой', () => {
  const input = [
    '2026-12-06T10:00:00Z | INFO | auth | LOGIN | Вход выполнен',
    '2026-12-06T10:01:00Z | ERROR | payments | PAY001 | Ошибка оплаты',
    'сломанная строка',
    ''
  ].join('\n');
  const result = analyzeContent(input, 'test.log');
  assert.deepEqual(result.summary, { totalLines: 3, validLines: 2, invalidLines: 1, filteredEvents: 2 });
  assert.equal(result.levels.INFO, 1);
  assert.equal(result.levels.ERROR, 1);
  assert.equal(result.topErrors[0].eventCode, 'PAY001');
  assert.equal(result.events.length, 2);
  assert.equal(result.invalid[0].line, 3);
});

test('веб-анализатор корректно обрабатывает пустой журнал', () => {
  const result = analyzeContent('', 'empty.log');
  assert.equal(result.summary.validLines, 0);
  assert.equal(result.events.length, 0);
});

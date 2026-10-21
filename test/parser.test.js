const test = require('node:test');
const assert = require('node:assert/strict');
const { parseLine, isValidUtcTimestamp } = require('../src/parser');

test('разбирает корректную запись', () => {
  const result = parseLine('2026-09-01T00:08:59Z | WARN | auth-api | AUTH_LOGIN_OK | User session created');
  assert.equal(result.ok, true);
  assert.equal(result.event.source, 'auth-api');
  assert.equal(result.event.level, 'WARN');
});

test('отклоняет пустую строку и неправильное число полей', () => {
  assert.equal(parseLine('').ok, false);
  assert.match(parseLine('a|b').reason, /ожидалось 5 полей/);
});

test('отклоняет пустые поля', () => {
  assert.match(parseLine('2026-09-01T00:08:59Z | INFO | | CODE | text').reason, /пустое поле/);
});

test('отклоняет неверную дату и дату с невалидным календарным днём', () => {
  assert.equal(isValidUtcTimestamp('yesterday'), false);
  assert.equal(isValidUtcTimestamp('2026-02-30T12:00:00Z'), false);
  assert.match(parseLine('2026-02-30T12:00:00Z | INFO | api | CODE | text').reason, /неверная дата/);
});

test('отклоняет неверный уровень и лишний разделитель', () => {
  assert.match(parseLine('2026-09-01T00:08:59Z | FATAL | api | CODE | text').reason, /неверный уровень/);
  assert.equal(parseLine('2026-09-01T00:08:59Z | INFO | api | CODE | text | extra').ok, false);
});

test('поддерживает миллисекунды UTC', () => {
  assert.equal(isValidUtcTimestamp('2026-09-01T00:08:59.123Z'), true);
});

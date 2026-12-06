const test = require('node:test');
const assert = require('node:assert/strict');
const { parseLine, isValidUtcTimestamp } = require('../src/parser');

test('разбирает корректную запись', () => {
  const result = parseLine('2026-09-01T00:08:59Z | WARN | auth-api | AUTH_LOGIN_OK | User session created');
  assert.equal(result.ok, true);
  assert.equal(result.event.source, 'auth-api');
  assert.equal(result.event.level, 'WARN');
});

test('отклоняет пустые строки и неправильную структуру', () => {
  assert.equal(parseLine('').ok, false);
  assert.match(parseLine('a|b').reason, /ожидалось 5 полей/);
  assert.match(parseLine('2026-01-01T00:00:00Z|INFO|api|CODE|').reason, /пустое поле/);
});

test('проверяет календарную дату и миллисекунды', () => {
  assert.equal(isValidUtcTimestamp('2026-02-30T12:00:00Z'), false);
  assert.equal(isValidUtcTimestamp('2026-09-01T00:08:59.123Z'), true);
});

test('сообщение может содержать вертикальную черту', () => {
  const result = parseLine('2026-09-01T00:08:59Z | INFO | api | CODE | value | extra');
  assert.equal(result.ok, true);
  assert.equal(result.event.message, 'value | extra');
});

test('отклоняет неверный уровень', () => {
  assert.match(parseLine('2026-09-01T00:08:59Z | FATAL | api | CODE | text').reason, /неверный уровень/);
});

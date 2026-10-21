const test = require('node:test');
const assert = require('node:assert/strict');
const { matchesFilters } = require('../src/filter');

const event = { time: Date.parse('2026-09-01T10:00:00Z'), level: 'ERROR', source: 'payment-api' };
const empty = { from: null, to: null, level: null, source: null };

test('без фильтров событие проходит', () => assert.equal(matchesFilters(event, empty), true));
test('начало включительно и конец исключительно', () => {
  assert.equal(matchesFilters(event, { ...empty, from: event.time }), true);
  assert.equal(matchesFilters(event, { ...empty, to: event.time }), false);
});
test('комбинирует уровень, источник и даты', () => {
  assert.equal(matchesFilters(event, { ...empty, level: 'ERROR', source: 'payment-api', from: event.time - 1, to: event.time + 1 }), true);
  assert.equal(matchesFilters(event, { ...empty, level: 'INFO', source: 'payment-api' }), false);
  assert.equal(matchesFilters(event, { ...empty, source: 'other' }), false);
  assert.equal(matchesFilters(event, { ...empty, from: event.time + 1 }), false);
});

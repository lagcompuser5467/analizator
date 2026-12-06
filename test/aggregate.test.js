const test = require('node:test');
const assert = require('node:assert/strict');
const { createStats, addEvent, finishStats } = require('../src/aggregate');

test('считает уровни, источники и частые ошибки', () => {
  const stats = createStats();
  addEvent(stats, { level: 'ERROR', source: 'api', eventCode: 'E1' });
  addEvent(stats, { level: 'INFO', source: 'web', eventCode: 'I1' });
  addEvent(stats, { level: 'ERROR', source: 'api', eventCode: 'E1' });
  finishStats(stats, undefined, 5);
  assert.equal(stats.filteredEvents, 3);
  assert.deepEqual(stats.topErrors, [{ eventCode: 'E1', count: 2 }]);
  assert.deepEqual(stats.levels, { ERROR: 2, INFO: 1 });
});

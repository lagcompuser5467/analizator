const test = require('node:test');
const assert = require('node:assert/strict');
const { createStats, addEvent, finishStats } = require('../src/aggregate');

test('агрегирует уровни, источники и сортирует top-N детерминированно', () => {
  const stats = createStats();
  stats.totalLines = 4; stats.validLines = 4;
  addEvent(stats, { level: 'ERROR', source: 'z-api' });
  addEvent(stats, { level: 'ERROR', source: 'a-api' });
  addEvent(stats, { level: 'INFO', source: 'a-api' });
  addEvent(stats, { level: 'ERROR', source: 'z-api' });
  const result = finishStats(stats, { Z_CODE: 2, A_CODE: 2, C_CODE: 1 }, 2);
  assert.deepEqual(result.topErrors, [{ eventCode: 'A_CODE', count: 2 }, { eventCode: 'Z_CODE', count: 2 }]);
  assert.deepEqual(result.levels, { ERROR: 3, INFO: 1 });
  assert.deepEqual(result.sources, { 'a-api': 2, 'z-api': 2 });
});
test('top-N равный нулю возвращает пустой список', () => {
  assert.deepEqual(finishStats(createStats(), { CODE: 1 }, 0).topErrors, []);
});

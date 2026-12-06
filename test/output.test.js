const test = require('node:test');
const assert = require('node:assert/strict');
const { toCsv, csvCell } = require('../src/output');

test('CSV экранирует специальные символы и формулы', () => {
  const csv = toCsv({ totalLines: 3, validLines: 2, invalidLines: 1, filteredEvents: 1,
    levels: { INFO: 1 }, sources: { api: 1 }, topErrors: [{ eventCode: 'E,1', count: 1 }] });
  assert.match(csv, /"E,1",1/);
  assert.equal(csvCell('a"b'), '"a""b"');
  assert.equal(csvCell('=1+1'), "'=1+1");
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { toCsv, csvCell, printReport } = require('../src/output');

test('CSV содержит сводку и экранирует специальные символы', () => {
  const csv = toCsv({ totalLines: 3, validLines: 2, invalidLines: 1, filteredEvents: 1,
    levels: { INFO: 1 }, sources: { api: 1 }, topErrors: [{ eventCode: 'E,1', count: 1 }] });
  assert.match(csv, /"E,1",1/);
  assert.match(csv, /summary,totalLines,3/);
  assert.equal(csvCell('a"b'), '"a""b"');
});
test('печатает сводку в переданный поток', () => {
  let output = '';
  printReport({ totalLines: 0, validLines: 0, invalidLines: 0, filteredEvents: 0, levels: {}, sources: {}, topErrors: [] },
    { write: (text) => { output += text; } });
  assert.match(output, /Всего строк: 0/);
  assert.match(output, /нет данных/);
});

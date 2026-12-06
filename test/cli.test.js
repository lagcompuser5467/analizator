const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { parseArgs, helpText, analyze } = require('../src/cli');

test('проверяет аргументы командной строки', () => {
  assert.throws(() => parseArgs([]), /Обязательный параметр/);
  assert.throws(() => parseArgs(['--input', 'x', '--level', 'FATAL']), /Недопустимый уровень/);
  assert.throws(() => parseArgs(['--input', 'x', '--from', 'bad']), /ISO 8601 UTC/);
  assert.throws(() => parseArgs(['--input', 'x', '--top', '-1']), /целым числом/);
  assert.throws(() => parseArgs(['--input', 'x', '--format', 'xml']), /json или csv/);
  assert.throws(() => parseArgs(['--input', 'x', '--top', '1', '--top', '2']), /повторно/);
  assert.match(helpText(), /Использование/);
  assert.equal(parseArgs(['--help']).help, true);
});

test('анализирует журнал, фильтрует события и сохраняет CSV', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'log-analyzer-'));
  const input = path.join(dir, 'input.log');
  const output = path.join(dir, 'nested', 'report.csv');
  await fs.writeFile(input, [
    '2026-09-01T00:00:00Z | ERROR | payment-api | PAY_TIMEOUT | timed out',
    '2026-09-01T00:00:01Z | INFO | auth-api | LOGIN | ok',
    'bad line',
    '2026-09-01T00:00:02Z | ERROR | payment-api | PAY_TIMEOUT | timed out'
  ].join('\n') + '\n');
  const options = parseArgs(['--input', input, '--level', 'ERROR', '--source', 'payment-api',
    '--top', '1', '--format', 'csv', '--output', output]);
  let stdout = ''; let stderr = '';
  const stats = await analyze(options, {
    stdout: { write: (s) => { stdout += s; } },
    stderr: { write: (s) => { stderr += s; } }
  });
  assert.equal(stats.totalLines, 4);
  assert.equal(stats.invalidLines, 1);
  assert.equal(stats.filteredEvents, 2);
  assert.deepEqual(stats.topErrors, [{ eventCode: 'PAY_TIMEOUT', count: 2 }]);
  assert.match(stderr, /Строка 3/);
  assert.match(stdout, /Событий после фильтрации: 2/);
  assert.match(await fs.readFile(output, 'utf8'), /summary,filteredEvents,2/);
  await fs.rm(dir, { recursive: true, force: true });
});

test('пустой файл и отсутствующий файл обрабатываются корректно', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'log-analyzer-empty-'));
  const empty = path.join(dir, 'empty.log');
  await fs.writeFile(empty, '');
  const options = parseArgs(['--input', empty]);
  const stats = await analyze(options, { stdout: { write() {} }, stderr: { write() {} } });
  assert.equal(stats.totalLines, 0);
  await assert.rejects(() => analyze({ ...options, input: path.join(dir, 'missing.log') }), /не найден/);
  await fs.rm(dir, { recursive: true, force: true });
});

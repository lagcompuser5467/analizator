const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { parseArgs, helpText, analyze } = require('../src/cli');

test('проверяет параметры командной строки', () => {
  assert.throws(() => parseArgs([]), /Обязательный параметр/);
  assert.throws(() => parseArgs(['--input', 'x', '--level', 'FATAL']), /Недопустимый уровень/);
  assert.throws(() => parseArgs(['--input', 'x', '--from', 'bad']), /ISO 8601 UTC/);
  assert.throws(() => parseArgs(['--input', 'x', '--from', '2026-09-02T00:00:00Z', '--to', '2026-09-01T00:00:00Z']), /меньше конца/);
  assert.throws(() => parseArgs(['--input', 'x', '--top', '-1']), /целым числом/);
  assert.throws(() => parseArgs(['--input', 'x', '--format', 'xml']), /json или csv/);
  assert.throws(() => parseArgs(['--input', 'x', '--wat', '1']), /Неизвестный параметр/);
  assert.match(helpText(), /Использование/);
  assert.equal(parseArgs(['--help']).help, true);
});

test('анализирует большой поток, пропускает повреждённые строки и пишет CSV', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'log-analyzer-'));
  const input = path.join(dir, 'input.log');
  const output = path.join(dir, 'report.csv');
  const lines = [
    '2026-09-01T00:00:00Z | ERROR | payment-api | PAY_TIMEOUT | timed out',
    '2026-09-01T00:00:01Z | INFO | auth-api | LOGIN | ok',
    'bad line',
    '2026-09-01T00:00:02Z | ERROR | payment-api | PAY_TIMEOUT | timed out',
    '2026-09-01T00:00:03Z | ERROR | gateway | HTTP_502 | bad gateway'
  ];
  for (let i = 0; i < 2000; i += 1) lines.push('2026-09-01T00:00:04Z | INFO | auth-api | LOGIN | ok');
  await fs.writeFile(input, lines.join('\n') + '\n');
  const options = parseArgs(['--input', input, '--from', '2026-09-01T00:00:00Z',
    '--to', '2026-09-01T00:00:03Z', '--level', 'ERROR', '--source', 'payment-api',
    '--top', '1', '--format', 'csv', '--output', output]);
  let stdout = ''; let stderr = '';
  const stats = await analyze(options, { stdout: { write: (s) => { stdout += s; } }, stderr: { write: (s) => { stderr += s; } } });
  assert.equal(stats.totalLines, 2005);
  assert.equal(stats.invalidLines, 1);
  assert.equal(stats.filteredEvents, 2);
  assert.deepEqual(stats.topErrors, [{ eventCode: 'PAY_TIMEOUT', count: 2 }]);
  assert.match(stderr, /Строка 3/);
  assert.match(stdout, /Событий после фильтрации: 2/);
  assert.match(await fs.readFile(output, 'utf8'), /summary,filteredEvents,2/);
  await fs.rm(dir, { recursive: true, force: true });
});

test('понятно сообщает об отсутствующем файле и обрабатывает пустой файл', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'log-analyzer-empty-'));
  const empty = path.join(dir, 'empty.log');
  await fs.writeFile(empty, '');
  const options = parseArgs(['--input', empty]);
  let stdout = ''; let stderr = '';
  const stats = await analyze(options, { stdout: { write: (s) => { stdout += s; } }, stderr: { write: (s) => { stderr += s; } } });
  assert.equal(stats.totalLines, 0);
  assert.match(stdout, /Всего строк: 0/);
  await assert.rejects(() => analyze({ ...options, input: path.join(dir, 'missing.log') }), /не найден/);
  await fs.rm(dir, { recursive: true, force: true });
});

test('обрабатывает файл, в котором только повреждённые строки', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'log-analyzer-bad-'));
  const input = path.join(dir, 'bad.log');
  await fs.writeFile(input, 'not a record\n2026-02-30T12:00:00Z | INFO | api | CODE | message\n');
  const options = parseArgs(['--input', input]);
  let stderr = '';
  const stats = await analyze(options, { stdout: { write() {} }, stderr: { write: (s) => { stderr += s; } } });
  assert.equal(stats.validLines, 0);
  assert.equal(stats.invalidLines, 2);
  assert.match(stderr, /Строка 1/);
  assert.match(stderr, /Строка 2/);
  await fs.rm(dir, { recursive: true, force: true });
});

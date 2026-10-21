#!/usr/bin/env node
const fs = require('node:fs');
const readline = require('node:readline');
const path = require('node:path');
const { parseLine, LEVELS, isValidUtcTimestamp } = require('./parser');
const { matchesFilters } = require('./filter');
const { createStats, addEvent, finishStats } = require('./aggregate');
const { writeReport, printReport } = require('./output');

function parseArgs(args) {
  const options = {
    input: null, from: null, to: null, level: null, source: null,
    top: 10, format: 'json', output: null, help: false
  };
  const aliases = { '--input': 'input', '--from': 'from', '--to': 'to', '--level': 'level',
    '--source': 'source', '--top': 'top', '--format': 'format', '--output': 'output' };
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--help' || arg === '-h') { options.help = true; continue; }
    const key = aliases[arg];
    if (!key) throw new Error(`Неизвестный параметр: ${arg}`);
    const value = args[i + 1];
    if (value === undefined || value.startsWith('--')) throw new Error(`Не указано значение для ${arg}`);
    if (options[key] !== null && !['top', 'format'].includes(key)) throw new Error(`Параметр ${arg} указан повторно`);
    options[key] = value;
    i += 1;
  }
  if (options.help) return options;
  if (!options.input) throw new Error('Обязательный параметр --input не указан');
  if (options.from !== null) {
    if (!isValidUtcTimestamp(options.from)) throw new Error('Параметр --from должен быть датой ISO 8601 UTC');
    options.from = Date.parse(options.from);
  }
  if (options.to !== null) {
    if (!isValidUtcTimestamp(options.to)) throw new Error('Параметр --to должен быть датой ISO 8601 UTC');
    options.to = Date.parse(options.to);
  }
  if (options.from !== null && options.to !== null && options.from >= options.to) {
    throw new Error('Начало интервала должно быть меньше конца интервала');
  }
  if (options.level !== null && !LEVELS.has(options.level)) {
    throw new Error(`Недопустимый уровень --level. Допустимые значения: ${[...LEVELS].join(', ')}`);
  }
  if (options.source !== null && !options.source.trim()) throw new Error('--source не может быть пустым');
  if (!/^\d+$/.test(String(options.top)) || Number(options.top) < 0) throw new Error('--top должен быть целым числом >= 0');
  options.top = Number(options.top);
  if (!['json', 'csv'].includes(options.format)) throw new Error('--format должен быть json или csv');
  if (options.output && path.resolve(options.output) === path.resolve(options.input)) {
    throw new Error('Файл отчёта не должен совпадать с входным файлом');
  }
  return options;
}

function helpText() {
  return `Анализатор журналов событий (Node.js)\n\nИспользование:\n  node src/cli.js --input <файл> [параметры]\n\nПараметры:\n  --input <путь>       Входной журнал (обязательно)\n  --from <timestamp>   Начало интервала включительно, ISO 8601 UTC\n  --to <timestamp>     Конец интервала исключительно, ISO 8601 UTC\n  --level <уровень>    TRACE, DEBUG, INFO, WARN или ERROR\n  --source <источник>  Точное имя источника\n  --top <N>            Количество кодов ошибок в рейтинге (по умолчанию 10)\n  --format <json|csv>  Формат файла отчёта (по умолчанию json)\n  --output <путь>      Путь сохранения отчёта; без него отчёт только в терминале\n  --help               Показать справку\n`;
}

async function analyze(options, { stdout = process.stdout, stderr = process.stderr } = {}) {
  let inputStat;
  try {
    inputStat = await fs.promises.stat(options.input);
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error(`Входной файл не найден: ${options.input}`);
    throw error;
  }
  if (!inputStat.isFile()) throw new Error(`Входной путь не является файлом: ${options.input}`);
  const stats = createStats();
  const errorCounts = {};
  const stream = fs.createReadStream(options.input, { encoding: 'utf8' });
  const lines = readline.createInterface({ input: stream, crlfDelay: Infinity });
  let lineNumber = 0;
  try {
    for await (const line of lines) {
      lineNumber += 1;
      stats.totalLines += 1;
      const parsed = parseLine(line);
      if (!parsed.ok) {
        stats.invalidLines += 1;
        stderr.write(`Строка ${lineNumber}: ${parsed.reason}\n`);
        continue;
      }
      stats.validLines += 1;
      if (!matchesFilters(parsed.event, options)) continue;
      addEvent(stats, parsed.event);
      if (parsed.event.level === 'ERROR') {
        errorCounts[parsed.event.eventCode] = (errorCounts[parsed.event.eventCode] || 0) + 1;
      }
    }
  } finally {
    lines.close();
  }
  finishStats(stats, errorCounts, options.top);
  printReport(stats, stdout);
  if (options.output) await writeReport(stats, options.format, options.output);
  return stats;
}

async function main(argv = process.argv.slice(2)) {
  try {
    const options = parseArgs(argv);
    if (options.help) { process.stdout.write(helpText()); return 0; }
    await analyze(options);
    return 0;
  } catch (error) {
    process.stderr.write(`Ошибка: ${error.message}\n`);
    return 1;
  }
}

if (require.main === module) {
  main().then((code) => { process.exitCode = code; });
}

module.exports = { parseArgs, helpText, analyze, main };

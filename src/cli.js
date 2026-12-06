#!/usr/bin/env node
const fs = require('node:fs');
const readline = require('node:readline');
const path = require('node:path');
const { parseLine, LEVELS, isValidUtcTimestamp } = require('./parser');
const { matchesFilters } = require('./filter');
const { createStats, createAccumulator, addEvent, finishStats } = require('./aggregate');
const { writeReport, printReport } = require('./output');

function parseArgs(args) {
  const options = {
    input: null, from: null, to: null, level: null, source: null,
    top: 10, format: 'json', output: null, help: false, quietInvalid: false
  };
  const aliases = {
    '--input': 'input', '--from': 'from', '--to': 'to', '--level': 'level',
    '--source': 'source', '--top': 'top', '--format': 'format', '--output': 'output'
  };
  const seen = new Set();

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--help' || arg === '-h') { options.help = true; continue; }
    if (arg === '--quiet-invalid') { options.quietInvalid = true; continue; }

    const key = aliases[arg];
    if (!key) throw new Error(`Неизвестный параметр: ${arg}`);
    if (seen.has(key)) throw new Error(`Параметр ${arg} указан повторно`);
    seen.add(key);

    const value = args[i + 1];
    if (value === undefined || value.startsWith('--')) throw new Error(`Не указано значение для ${arg}`);
    options[key] = value;
    i += 1;
  }

  if (options.help) return options;
  if (!options.input) throw new Error('Обязательный параметр --input не указан');

  for (const key of ['from', 'to']) {
    if (options[key] !== null) {
      if (!isValidUtcTimestamp(options[key])) {
        throw new Error(`Параметр --${key} должен быть датой ISO 8601 UTC`);
      }
      options[key] = Date.parse(options[key]);
    }
  }
  if (options.from !== null && options.to !== null && options.from >= options.to) {
    throw new Error('Начало интервала должно быть меньше конца интервала');
  }
  if (options.level !== null && !LEVELS.has(options.level)) {
    throw new Error(`Недопустимый уровень --level. Допустимые значения: ${[...LEVELS].join(', ')}`);
  }
  if (options.source !== null && !options.source.trim()) throw new Error('--source не может быть пустым');
  if (!/^\d+$/.test(String(options.top)) || !Number.isSafeInteger(Number(options.top))) {
    throw new Error('--top должен быть целым числом >= 0');
  }
  options.top = Number(options.top);
  if (!['json', 'csv'].includes(options.format)) throw new Error('--format должен быть json или csv');
  if (options.output && path.resolve(options.output) === path.resolve(options.input)) {
    throw new Error('Файл отчёта не должен совпадать с входным файлом');
  }
  return options;
}

function helpText() {
  return `Анализатор журналов событий (Node.js)

Использование:
  node src/cli.js --input <файл> [параметры]

Параметры:
  --input <путь>       Входной журнал (обязательно)
  --from <timestamp>   Начало интервала включительно, ISO 8601 UTC
  --to <timestamp>     Конец интервала исключительно, ISO 8601 UTC
  --level <уровень>    TRACE, DEBUG, INFO, WARN или ERROR
  --source <источник>  Точное имя источника
  --top <N>            Количество кодов ошибок в рейтинге (по умолчанию 10)
  --format <json|csv>  Формат файла отчёта (по умолчанию json)
  --output <путь>      Путь сохранения отчёта
  --quiet-invalid      Не выводить предупреждение для каждой некорректной строки
  --help               Показать справку
`;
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
  const accumulator = createAccumulator();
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
        if (!options.quietInvalid) stderr.write(`Строка ${lineNumber}: ${parsed.reason}\n`);
        continue;
      }

      stats.validLines += 1;
      if (matchesFilters(parsed.event, options)) {
        addEvent(stats, parsed.event, accumulator);
      }
    }
  } catch (error) {
    stream.destroy();
    throw new Error(`Не удалось прочитать журнал: ${error.message}`);
  } finally {
    lines.close();
  }

  stats.levels = Object.fromEntries(accumulator.levels);
  stats.sources = Object.fromEntries(accumulator.sources);
  finishStats(stats, accumulator.errorCounts, options.top);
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

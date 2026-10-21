const fs = require('node:fs/promises');

function toCsv(stats) {
  const rows = [['section', 'name', 'count']];
  rows.push(['summary', 'totalLines', stats.totalLines]);
  rows.push(['summary', 'validLines', stats.validLines]);
  rows.push(['summary', 'invalidLines', stats.invalidLines]);
  rows.push(['summary', 'filteredEvents', stats.filteredEvents]);
  for (const [name, count] of Object.entries(stats.levels)) rows.push(['level', name, count]);
  for (const [name, count] of Object.entries(stats.sources)) rows.push(['source', name, count]);
  for (const item of stats.topErrors) rows.push(['topError', item.eventCode, item.count]);
  return rows.map((row) => row.map(csvCell).join(',')).join('\n') + '\n';
}

function csvCell(value) {
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

async function writeReport(stats, format, outputPath) {
  const content = format === 'csv'
    ? toCsv(stats)
    : JSON.stringify(stats, null, 2) + '\n';
  await fs.writeFile(outputPath, content, 'utf8');
}

function printReport(stats, stream = process.stdout) {
  stream.write('=== Сводка анализатора журналов ===\n');
  stream.write(`Всего строк: ${stats.totalLines}\n`);
  stream.write(`Корректных строк: ${stats.validLines}\n`);
  stream.write(`Ошибочных строк: ${stats.invalidLines}\n`);
  stream.write(`Событий после фильтрации: ${stats.filteredEvents}\n`);
  stream.write('\nПо уровням:\n');
  const levels = Object.entries(stats.levels);
  stream.write(levels.length ? levels.map(([k, v]) => `  ${k}: ${v}`).join('\n') + '\n' : '  нет данных\n');
  stream.write('\nПо источникам:\n');
  const sources = Object.entries(stats.sources);
  stream.write(sources.length ? sources.map(([k, v]) => `  ${k}: ${v}`).join('\n') + '\n' : '  нет данных\n');
  stream.write('\nTop кодов ошибок:\n');
  stream.write(stats.topErrors.length
    ? stats.topErrors.map((item, i) => `  ${i + 1}. ${item.eventCode}: ${item.count}`).join('\n') + '\n'
    : '  нет данных\n');
}

module.exports = { toCsv, csvCell, writeReport, printReport };

const LEVELS = new Set(['TRACE', 'DEBUG', 'INFO', 'WARN', 'ERROR']);
const TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

function isValidUtcTimestamp(value) {
  if (typeof value !== 'string' || !TIMESTAMP_RE.test(value)) return false;

  const time = Date.parse(value);
  if (!Number.isFinite(time)) return false;

  // Date.parse нормализует некоторые неверные даты, поэтому проверяем календарную часть отдельно.
  const datePart = value.slice(0, 19);
  const date = new Date(`${datePart}Z`);
  return Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 19) === datePart;
}

function parseLine(line) {
  if (typeof line !== 'string' || line.trim() === '') {
    return { ok: false, reason: 'пустая строка' };
  }

  // Первые четыре разделителя задают структуру; сообщение может содержать символ "|".
  const fields = [];
  let start = 0;
  for (let i = 0; i < 4; i += 1) {
    const separator = line.indexOf('|', start);
    if (separator === -1) {
      return { ok: false, reason: `ожидалось 5 полей, получено ${fields.length + 1}` };
    }
    fields.push(line.slice(start, separator).trim());
    start = separator + 1;
  }
  fields.push(line.slice(start).trim());

  if (fields.some((field) => field.length === 0)) {
    return { ok: false, reason: 'обнаружено пустое поле' };
  }

  const [timestamp, level, source, eventCode, message] = fields;
  if (!isValidUtcTimestamp(timestamp)) {
    return { ok: false, reason: 'неверная дата; ожидается ISO 8601 UTC' };
  }
  if (!LEVELS.has(level)) {
    return { ok: false, reason: `неверный уровень: ${level}` };
  }

  return {
    ok: true,
    event: { timestamp, time: Date.parse(timestamp), level, source, eventCode, message }
  };
}

module.exports = { LEVELS, isValidUtcTimestamp, parseLine };

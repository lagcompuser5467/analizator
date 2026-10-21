const LEVELS = new Set(['TRACE', 'DEBUG', 'INFO', 'WARN', 'ERROR']);

function isValidUtcTimestamp(value) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) {
    return false;
  }
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return false;
  const normalized = value.replace(/\.\d{1,3}Z$/, 'Z');
  const datePart = normalized.slice(0, 19);
  const d = new Date(datePart + 'Z');
  return Number.isFinite(d.getTime()) &&
    d.toISOString().slice(0, 19) === datePart;
}

function parseLine(line) {
  if (typeof line !== 'string' || line.trim() === '') {
    return { ok: false, reason: 'пустая строка' };
  }
  const fields = line.split('|').map((part) => part.trim());
  if (fields.length !== 5) {
    return { ok: false, reason: `ожидалось 5 полей, получено ${fields.length}` };
  }
  const [timestamp, level, source, eventCode, message] = fields;
  if (fields.some((field) => field.length === 0)) {
    return { ok: false, reason: 'обнаружено пустое поле' };
  }
  if (!isValidUtcTimestamp(timestamp)) {
    return { ok: false, reason: 'неверная дата; ожидается ISO 8601 UTC' };
  }
  if (!LEVELS.has(level)) {
    return { ok: false, reason: `неверный уровень: ${level}` };
  }
  return { ok: true, event: { timestamp, time: Date.parse(timestamp), level, source, eventCode, message } };
}

module.exports = { LEVELS, isValidUtcTimestamp, parseLine };

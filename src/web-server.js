#!/usr/bin/env node
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { parseLine } = require('./parser');
const { toCsv } = require('./output');

const ROOT = path.join(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const MAX_BODY = 20 * 1024 * 1024;

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
  res.end(type.startsWith('application/json') ? JSON.stringify(body) : body);
}
function countBy(events, key) {
  const result = {};
  for (const event of events) result[event[key]] = (result[event[key]] || 0) + 1;
  return Object.fromEntries(Object.entries(result).sort((a, b) => b[1] - a[1]));
}
function analyzeContent(content, filename = 'uploaded.log') {
  if (typeof content !== 'string') throw new Error('Не передано содержимое файла');
  const lines = content.split(/\r?\n/);
  if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();
  const events = [];
  const invalid = [];
  lines.forEach((line, index) => {
    if (!line.trim()) return;
    const parsed = parseLine(line);
    if (parsed.ok) events.push({ ...parsed.event, line: index + 1 });
    else invalid.push({ line: index + 1, reason: parsed.reason, text: line.slice(0, 300) });
  });
  const levels = countBy(events, 'level');
  const sources = countBy(events, 'source');
  const errors = countBy(events.filter(e => e.level === 'ERROR'), 'eventCode');
  const hourly = {};
  for (const event of events) {
    const date = new Date(event.time);
    const key = `${date.toISOString().slice(0, 13)}:00Z`;
    hourly[key] = (hourly[key] || 0) + 1;
  }
  return {
    filename: path.basename(filename).slice(0, 120),
    summary: { totalLines: lines.length, validLines: events.length, invalidLines: invalid.length, filteredEvents: events.length },
    levels, sources,
    topErrors: Object.entries(errors).map(([eventCode, count]) => ({ eventCode, count })).slice(0, 10),
    hourly: Object.entries(hourly).sort((a, b) => a[0].localeCompare(b[0])).map(([time, count]) => ({ time, count })),
    events, invalid
  };
}
function createServer() {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (req.method === 'GET' && url.pathname === '/api/health') return send(res, 200, { ok: true });
      if (req.method === 'POST' && url.pathname === '/api/analyze') {
        let body = '';
        for await (const chunk of req) {
          body += chunk;
          if (Buffer.byteLength(body) > MAX_BODY) return send(res, 413, { error: 'Файл слишком большой. Максимум 20 МБ.' });
        }
        const payload = JSON.parse(body || '{}');
        return send(res, 200, analyzeContent(payload.content, payload.filename));
      }
      if (req.method === 'GET') {
        const requested = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
        const file = path.resolve(PUBLIC, requested);
        if (!file.startsWith(PUBLIC + path.sep)) return send(res, 403, { error: 'Доступ запрещён' });
        const data = await fs.readFile(file);
        const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.css') ? 'text/css; charset=utf-8' : file.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'application/octet-stream';
        return send(res, 200, data.toString('utf8'), type);
      }
      send(res, 404, { error: 'Не найдено' });
    } catch (error) {
      send(res, error instanceof SyntaxError ? 400 : 500, { error: error.message || 'Внутренняя ошибка сервера' });
    }
  });
}
if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  createServer().listen(port, '127.0.0.1', () => console.log(`Analyzator открыт: http://localhost:${port}`));
}
module.exports = { analyzeContent, createServer };

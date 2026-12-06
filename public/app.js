const $ = id => document.getElementById(id);
let report = null;
const palette = { ERROR: '#ef737d', WARN: '#edb75d', INFO: '#49c99a', DEBUG: '#8295bd', TRACE: '#a99ad9' };
async function loadText(content, filename) {
  $('status').textContent = `Анализируем ${filename}…`;
  const response = await fetch('/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content, filename }) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Не удалось обработать файл');
  report = data; render(); $('status').textContent = `Файл: ${data.filename} · анализ завершён`;
}
async function loadFile(file) {
  if (!file) return;
  if (!/\.(log|txt)$/i.test(file.name)) { $('status').textContent = 'Выбери файл с расширением .log или .txt'; return; }
  if (file.size > 20 * 1024 * 1024) { $('status').textContent = 'Файл больше 20 МБ'; return; }
  try { await loadText(await file.text(), file.name); } catch (e) { $('status').textContent = `Ошибка: ${e.message}`; }
}
function render() {
  const r = report, s = r.summary;
  $('total').textContent = s.totalLines.toLocaleString('ru-RU'); $('valid').textContent = s.validLines.toLocaleString('ru-RU');
  $('errors').textContent = (r.levels.ERROR || 0).toLocaleString('ru-RU'); $('invalid').textContent = s.invalidLines.toLocaleString('ru-RU');
  drawLevels(r.levels); drawActivity(r.hourly); drawRanks(r.topErrors); drawSources(r.sources);
  for (const id of ['jsonBtn','csvBtn','search','levelFilter','sourceFilter']) $(id).disabled = false;
  const source = $('sourceFilter'); source.innerHTML = '<option value="">Все источники</option>' + Object.keys(r.sources).map(v => `<option>${escapeHtml(v)}</option>`).join('');
  $('invalidPanel').hidden = !r.invalid.length;
  $('invalidRows').innerHTML = r.invalid.slice(0,100).map(x => `<div class="invalid-row"><b>Строка ${x.line}</b>${escapeHtml(x.reason)} <span style="color:#718098">${escapeHtml(x.text)}</span></div>`).join('') + (r.invalid.length > 100 ? `<p>Показаны первые 100 из ${r.invalid.length}</p>` : '');
  renderEvents();
}
function drawLevels(levels) {
  const el = $('levelChart'), entries = Object.entries(levels);
  if (!entries.length) { el.className='level-chart empty'; el.textContent='Нет распознанных событий'; return; }
  el.className='level-chart'; const max = Math.max(...entries.map(x=>x[1]));
  el.innerHTML = entries.map(([name,count])=>`<div class="level-row"><b>${name}</b><div class="track"><div class="fill" style="width:${count/max*100}%;background:${palette[name]||'#7898d5'}"></div></div><div class="level-count">${count}</div></div>`).join('');
}
function drawActivity(items) {
  const el=$('activityChart'); if(!items.length){el.className='activity-chart empty';el.textContent='Нет данных';return;}
  el.className='activity-chart'; const max=Math.max(...items.map(x=>x.count));
  el.innerHTML=items.map(x=>`<div class="bar-col" title="${x.time}: ${x.count}"><div class="bar" style="height:${Math.max(3,x.count/max*125)}px"></div><span class="bar-label">${x.time.slice(11,16)}</span></div>`).join('');
}
function drawRanks(items){const el=$('topErrors');if(!items.length){el.className='rank-list empty';el.textContent='Ошибок не обнаружено';return;}el.className='rank-list';const max=items[0].count;el.innerHTML=items.map((x,i)=>`<div class="rank-item"><span class="rank-num">${i+1}.</span><b class="rank-code">${escapeHtml(x.eventCode)}</b><div class="rank-track"><span style="width:${x.count/max*100}%"></span></div><span class="rank-count">${x.count}</span></div>`).join('');}
function drawSources(items){const el=$('sources'),entries=Object.entries(items);if(!entries.length){el.className='source-list empty';el.textContent='Нет данных';return;}el.className='source-list';el.innerHTML=entries.slice(0,8).map(([name,count])=>`<div class="source-item"><span class="source-name">${escapeHtml(name)}</span><span class="source-count">${count}</span></div>`).join('');}
function filtered(){if(!report)return[];const q=$('search').value.toLowerCase(),level=$('levelFilter').value,source=$('sourceFilter').value;return report.events.filter(e=>(!level||e.level===level)&&(!source||e.source===source)&&(!q||[e.message,e.eventCode,e.source,e.level].some(v=>v.toLowerCase().includes(q))));}
function renderEvents(){const all=filtered(),shown=all.slice(0,300);$('eventCount').textContent=`Показано ${shown.length} из ${all.length} событий`;$('tableFooter').textContent=all.length>300?'Показаны первые 300 записей. Уточни поиск или фильтр, чтобы найти остальные.':`Всего записей: ${all.length}`;$('eventRows').innerHTML=shown.length?shown.map(e=>`<tr><td>${e.timestamp.replace('T',' ').replace('Z','')}</td><td><span class="level-pill ${e.level}">${e.level}</span></td><td>${escapeHtml(e.source)}</td><td>${escapeHtml(e.eventCode)}</td><td>${escapeHtml(e.message)}</td></tr>`).join(''):'<tr><td colspan="5" class="empty-cell">По заданным условиям ничего не найдено</td></tr>';}
function escapeHtml(v){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function download(name,type,content){const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);}
$('fileInput').addEventListener('change',e=>loadFile(e.target.files[0]));
$('sampleBtn').addEventListener('click',async()=>{try{const r=await fetch('/sample.log');if(!r.ok)throw new Error('Пример не найден');await loadText(await r.text(),'logs_events_sample.log');}catch(e){$('status').textContent=`Ошибка: ${e.message}`;}});
const dz=$('dropzone');['dragenter','dragover'].forEach(ev=>dz.addEventListener(ev,e=>{e.preventDefault();dz.classList.add('drag');}));['dragleave','drop'].forEach(ev=>dz.addEventListener(ev,e=>{e.preventDefault();dz.classList.remove('drag');}));dz.addEventListener('drop',e=>loadFile(e.dataTransfer.files[0]));
['search','levelFilter','sourceFilter'].forEach(id=>$(id).addEventListener('input',renderEvents));
$('jsonBtn').addEventListener('click',()=>download('analizator-report.json','application/json;charset=utf-8',JSON.stringify(report,null,2)));
$('csvBtn').addEventListener('click',()=>{const rows=[['timestamp','level','source','eventCode','message'],...report.events.map(e=>[e.timestamp,e.level,e.source,e.eventCode,e.message])];const csv=rows.map(row=>row.map(v=>{let s=String(v??'');if(/^[=+\-@]/.test(s))s="'"+s;return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;}).join(',')).join('\r\n');download('analizator-events.csv','text/csv;charset=utf-8','\ufeff'+csv);});

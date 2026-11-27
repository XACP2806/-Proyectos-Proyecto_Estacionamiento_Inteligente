const $ = id => document.getElementById(id);
const versions = {
  'basic-unsafe': {title:'Básico', subtitle:'Sin sincronización', resource:'Contador de espacios', note:'Un contador compartido sin protección. Varios hilos pueden validar el mismo espacio antes de actualizarlo.', safe:false, complex:false},
  'basic-safe': {title:'Básico', subtitle:'Con mutex', resource:'Contador de espacios', note:'Un mutex protege la validación y actualización del contador de espacios disponibles.', safe:true, complex:false},
  'complex-unsafe': {title:'Complejo', subtitle:'Sin sincronización', resource:'Diccionario de puestos', note:'Cada puesto tiene un vehículo asignado. Sin protección, varios hilos pueden recibir el mismo puesto.', safe:false, complex:true},
  'complex-safe': {title:'Complejo', subtitle:'Con mutex', resource:'Diccionario de puestos', note:'Un mutex protege la búsqueda, asignación y liberación de cada puesto del estacionamiento.', safe:true, complex:true}
};
let trace = [], cursor = 0, timer = null, running = false, completed = false, history = [], lastEvent = null;
const car = (color='#628ac5') => `<svg class="car-svg" viewBox="0 0 48 76" aria-hidden="true"><rect x="2" y="15" width="6" height="15" rx="2" fill="#29394d"/><rect x="40" y="15" width="6" height="15" rx="2" fill="#29394d"/><rect x="2" y="49" width="6" height="15" rx="2" fill="#29394d"/><rect x="40" y="49" width="6" height="15" rx="2" fill="#29394d"/><rect x="6" y="3" width="36" height="69" rx="11" fill="${color}"/><path d="M12 20 Q24 14 36 20 L33 30 H15Z" fill="#d8e7ef"/><rect x="14" y="34" width="20" height="20" rx="4" fill="#ffffff22"/><path d="M15 57 H33 L35 64 H13Z" fill="#c2d5e4"/><rect x="10" y="7" width="7" height="4" rx="2" fill="#fff6c9"/><rect x="31" y="7" width="7" height="4" rx="2" fill="#fff6c9"/><rect x="10" y="66" width="6" height="3" rx="1" fill="#ec9d94"/><rect x="32" y="66" width="6" height="3" rx="1" fill="#ec9d94"/></svg>`;
function boundedValue(id,max,fallback) { const value=Number($(id).value);return Number.isInteger(value)&&value>=1&&value<=max?value:fallback; }
function config() { return {...versions[$('version').value], capacity:boundedValue('capacity',12,4), count:boundedValue('vehicles',30,8), key:$('version').value}; }
function validate() { for (const id of ['capacity','vehicles']) if (!$ (id).checkValidity()) { $(id).reportValidity(); return false; } return true; }
function initialState() { const c=config(); return {free:c.capacity, accepted:0,rejected:0,conflicts:0,slots:Array(c.capacity).fill(null),vehicles:Array(c.count).fill('waiting'),assignments:Array(c.count).fill(null)}; }

const playbackDelays = [1500, 800, 400, 180];

function playbackDelay() {
  return playbackDelays[Number($('speed').value) - 1];
}

function describeMovement(event, previous, config) {
  const vehicle = 'V' + (event.id + 1);
  const spot = 'P' + (event.slot + 1);
  const status = event.vehicles[event.id];
  if (status === 'queued') return vehicle + ' espera afuera hasta que se libere un puesto.';
  if (event.result === 'Sobrecupo detectado') {
    return vehicle + ' entró sin cupo. El mapa lo muestra sobre un puesto ocupado. Disponibilidad: ' + event.free + '.';
  }
  if (event.result.startsWith('Doble asignación')) {
    const priorOwner = previous.slots[event.slot];
    return vehicle + ' recibió ' + spot + ' y sobrescribió la asignación de V' + (priorOwner + 1) + '.';
  }
  if (event.accepted > previous.accepted) {
    const origin = previous.vehicles[event.id] === 'queued' ? ' avanza desde la fila' : ' entra por el carril';
    return vehicle + origin + ' y se estaciona en ' + (config.complex ? spot : 'un espacio disponible') + '.';
  }
  if (event.result === 'Salida registrada') {
    const next = event.vehicles.indexOf('queued');
    const released = config.complex ? 'sale y libera ' + spot : 'sale del parqueadero';
    return vehicle + ' ' + released + '.' + (next >= 0 ? ' Sigue V' + (next + 1) + ' en la fila.' : '');
  }
  return vehicle + ' · ' + event.result;
}

function render(state=lastEvent || initialState()) {
  const c=config();
  parkingScene.render(state, {...c, started:cursor > 0, highlight:$('highlight').checked,
    duration: running ? playbackDelay() * 0.8 : 360, car});
  const queuedCount = state.vehicles.filter(status => status === 'queued').length;
  const statusLabels = {waiting:'Preparado', queued:'En espera', reading:'Consultando', admitted:'Admitido', rejected:'Rechazado', done:'Finalizado'};
  $('vehicle-queue').innerHTML = state.vehicles.map((status, i) => {
    const color = status === 'admitted' ? '#3e9d83' : status === 'queued' ? '#aa8137' : status === 'rejected' ? '#c68e76' : '#98a7bb';
    return `<span class="vehicle-chip ${status}" title="V${i+1} · ${statusLabels[status]}">${car(color)}V${i+1}${status === 'queued' ? ' · En espera' : ''}</span>`;
  }).join('');
  const preparedCount = state.vehicles.filter(status => status === 'waiting').length;
  $('queue-count').textContent = `${c.count} vehículos · ${preparedCount} preparados` + (c.safe ? ` · ${queuedCount} en espera` : '');
  $('map-summary').textContent = `${state.free} disponibles · ${queuedCount} en espera`;
  $('stat-free').textContent=state.free; $('stat-capacity').textContent=`/ ${c.capacity} puestos`;
  $('stat-accepted').textContent=state.accepted; $('stat-rejected').textContent=state.rejected; $('stat-conflicts').textContent=state.conflicts;
  $('stat-conflicts').classList.toggle('has-conflicts',state.conflicts>0); $('conflict-message').textContent=state.conflicts?'Incidencias registradas':'Sin incidencias';
  $('resource-type').textContent=c.resource + (!c.complex?' · mapa ilustrativo':'');
  $('lock-state').textContent=c.safe?'○ Mutex '+(lastEvent?'liberado':'libre'):'○ Sin exclusión mutua';
  $('version-note').textContent=c.note;
  $('version-cards').innerHTML=Object.entries(versions).map(([key,v])=>`<button class="version-card ${key===c.key?'selected':''}" data-version="${key}" aria-pressed="${key===c.key}"><strong>${v.title}</strong><span>${v.subtitle}</span><p>${v.complex?'Puestos individuales y vehículo asignado.':'Disponibilidad mediante un contador entero.'}</p><b>${v.safe?'EXCLUSIÓN MUTUA':'POSIBLE CONDICIÓN DE CARRERA'}</b></button>`).join('');
  $('log').innerHTML=cursor?trace.slice(0,cursor).map((e,i)=>`<tr><td>${String(i+1).padStart(2,'0')}</td><td>V${e.id+1}</td><td>${e.operation}</td><td>${e.before}</td><td><span class="result ${e.bad?'bad':e.operation.startsWith('Consultar')?'neutral':''}">${e.result}</span></td><td>${e.after}</td></tr>`).join(''):'<tr><td class="empty-log" colspan="6">Los movimientos de los hilos aparecerán aquí al iniciar la simulación.</td></tr>';
  $('log-count').textContent=`${cursor} operaciones registradas`;
  $('final-resource').textContent=(completed?'Estado final · ':cursor?'Estado actual · ':'Estado inicial · ')+(lastEvent?lastEvent.after:'Todos los puestos libres');
  $('event-caption').textContent = lastEvent
    ? `Paso ${cursor}/${trace.length} · ${describeMovement(lastEvent, trace[cursor - 2] || initialState(), c)}`
    : 'Inicia la simulación para ver cómo entran los vehículos.';
  $('event-caption').classList.toggle('map-conflict', Boolean(lastEvent?.bad));
  $('status').textContent=completed?'Simulación finalizada':running?'En ejecución':cursor?'En pausa':'Listo para iniciar';
  $('status').className='status'+(running?' running':completed&&state.conflicts?' conflict':'');
  $('start').innerHTML=running?'Ⅱ <span>Pausar simulación</span>':completed?'▶ <span>Ejecutar de nuevo</span>':cursor?'▶ <span>Continuar simulación</span>':'▶ <span>Iniciar simulación</span>';
  $('step').disabled=running||completed; $('export').disabled=!cursor;
  for(const id of ['capacity','vehicles','version']) $(id).disabled=cursor>0||running;
  document.querySelectorAll('[data-version]').forEach(b=>b.disabled=running);
}
function prepare() { if(!trace.length) { const c=config(); trace=buildTrace(c.capacity,c.count,c.safe,c.complex); } }
function stop() { clearTimeout(timer);timer=null;running=false; }
function reset() { stop();trace=[];cursor=0;completed=false;lastEvent=null;render(); }
function advance() {
  prepare(); if(cursor>=trace.length)return;
  lastEvent=trace[cursor++];
  if(cursor===trace.length) { stop();completed=true;const c=config();history.unshift({version:c.title+' · '+c.subtitle,capacity:c.capacity,count:c.count,accepted:lastEvent.accepted,rejected:lastEvent.rejected,conflicts:lastEvent.conflicts});renderHistory(); }
  render();
}
function schedule() { if(!running)return;timer=setTimeout(()=>{advance();schedule();},playbackDelay()); }
function renderHistory() { $('history-empty').hidden=history.length>0;$('history').innerHTML=history.map(h=>`<div class="history-row"><strong>${h.version}</strong><span>${h.capacity} puestos / ${h.count} vehículos</span><span>${h.accepted} admitidos · ${h.rejected} rechazados</span><span>${h.conflicts} incidencias</span></div>`).join(''); }
$('start').addEventListener('click',()=>{if(running){stop();render();return;}if(completed)reset();if(!validate())return;prepare();running=true;render();schedule();});
$('step').addEventListener('click',()=>{if(validate())advance();});
$('reset').addEventListener('click',reset);
$('quick-demo').addEventListener('click', () => {
  $('capacity').value = '1';
  $('vehicles').value = '2';
  reset();
});
$('version').addEventListener('change',reset);
for(const id of ['capacity','vehicles']) $(id).addEventListener('change',()=>{if(validate())reset();});
$('speed').addEventListener('input',()=>{ $('speed-value').textContent=['0.5×','1×','2×','4×'][Number($('speed').value)-1];if(running){clearTimeout(timer);schedule();} });
$('highlight').addEventListener('change',()=>render());
$('version-cards').addEventListener('click',e=>{const button=e.target.closest('[data-version]');if(!button||running)return;$('version').value=button.dataset.version;reset();$('simulador').scrollIntoView({behavior:'smooth'});});
$('export').addEventListener('click',()=>{if(!cursor)return;const c=config();const rows=[['Versión',c.title+' '+c.subtitle,'Capacidad',c.capacity,'Vehículos',c.count],['Paso','Hilo','Operación','Estado anterior','Resultado','Estado posterior'],...trace.slice(0,cursor).map((e,i)=>[i+1,`V${e.id+1}`,e.operation,e.before,e.result,e.after])];const csv='\uFEFF'+rows.map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(';')).join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'}));const a=document.createElement('a');a.href=url;a.download='parklab-registro.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
render();

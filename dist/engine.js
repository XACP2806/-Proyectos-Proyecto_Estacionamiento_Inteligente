/* Modelo didáctico de una intercalación posible, no un ejecutor Python. */
function buildTrace(capacity, count, safe, complex) {
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 12 || !Number.isInteger(count) || count < 1 || count > 30) throw new RangeError('Configuración fuera de rango');
  let free = capacity, accepted = 0, rejected = 0, conflicts = 0;
  const slots = Array(capacity).fill(null), vehicles = Array(count).fill('waiting'), assignments = Array(count).fill(null), reads = Array(count).fill(false), events = [];
  const queue = [];
  let nextInQueue = 0;
  function describe() { return complex ? slots.map((v, i) => `P${i + 1}: ${v === null ? 'libre' : 'V' + (v + 1)}`).join(' · ') : `${free} espacios disponibles`; }
  function emit(id, operation, before, result, bad = false, critical = false, slot = null) {
    events.push({id, operation, before, result, after: describe(), bad, critical, slot, free, accepted, rejected, conflicts, slots: [...slots], vehicles: [...vehicles], assignments: [...assignments]});
  }
  function read(id) { const before = describe(); reads[id] = complex ? slots[0] === null : free > 0; vehicles[id] = 'reading'; emit(id, 'Consultar disponibilidad', before, reads[id] ? 'Observa disponibilidad' : 'Sin disponibilidad'); }
  function enter(id) {
    const before = describe();
    const available = safe ? (complex ? slots.some(v => v === null) : free > 0) : reads[id];
    if (!available) {
      if (safe) {
        queue.push(id);
        vehicles[id] = 'queued';
        emit(id, 'Validar disponibilidad · mutex', before, 'En espera de un puesto', false, true);
      } else {
        rejected++;
        vehicles[id] = 'rejected';
        emit(id, 'Ingresar', before, 'Ingreso rechazado');
      }
      return;
    }
    const target = complex ? (safe ? slots.indexOf(null) : 0) : (slots.indexOf(null) >= 0 ? slots.indexOf(null) : id % capacity);
    const collision = complex ? slots[target] !== null : free <= 0;
    if (collision) conflicts++;
    assignments[id] = target; slots[target] = id; accepted++; vehicles[id] = 'admitted';
    free = complex ? slots.filter(v => v === null).length : free - 1;
    emit(id, safe ? 'Validar y asignar · mutex' : 'Registrar ingreso', before, collision ? (complex ? 'Doble asignación en P' + (target + 1) : 'Sobrecupo detectado') : (complex ? 'Puesto P' + (target + 1) + ' asignado' : 'Ingreso aceptado'), collision, true, target);
  }
  if (safe) { for (let id = 0; id < count; id++) enter(id); }
  else { for (let id = 0; id < count; id++) read(id); for (let id = 0; id < count; id++) enter(id); }
  for (let id = 0; id < count; id++) {
    if (assignments[id] === null) continue;
    const before = describe(), target = assignments[id];
    if (complex && slots[target] !== id) { conflicts++; vehicles[id] = 'done'; emit(id, 'Validar salida', before, 'Error: puesto a nombre de otro hilo', true, true, target); continue; }
    if (slots[target] === id) slots[target] = null;
    free = complex ? slots.filter(v => v === null).length : free + 1;
    vehicles[id] = 'done'; emit(id, safe ? 'Liberar puesto · mutex' : 'Registrar salida', before, 'Salida registrada', false, true, target);
    if (safe && nextInQueue < queue.length) {
      enter(queue[nextInQueue]);
      nextInQueue++;
    }
  }
  return events;
}
if (typeof module !== 'undefined') module.exports = { buildTrace };

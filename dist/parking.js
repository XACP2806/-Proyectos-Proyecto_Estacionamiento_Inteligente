const parkingScene = (() => {
  const positions = new Map();
  const cars = new Map();
  const colors = {parked: '#40aa83', queued: '#e8ac33', prepared: '#9db3c8', overflow: '#f68b42', replaced: '#99adbd', collision: '#f68b42'};
  const laneY = 46;
  let layoutKey = '';
  let lastState = null;
  let gateTimer;

  function bayPoint(index, capacity) {
    const columns = Math.min(capacity, 6);
    return { x: 33 + (index % 6 + 0.5) * 58 / columns, y: index < 6 ? 22 : 66, angle: index < 6 ? 0 : 180 };
  }

  function exteriorPoint(index, kind) {
    if (index === 0) return { x: 21, y: laneY, angle: 90, kind };
    if (index === 1) return { x: 9, y: laneY, angle: 90, kind };
    const offset = index - 2;
    const row = Math.floor(offset / 10);
    const col = offset % 10;
    return { x: 8 + 9.2 * (row % 2 ? 9 - col : col), y: 80 + row * 7, angle: row % 2 ? 90 : -90, kind };
  }

  function mapState(state, config) {
    const targets = new Map();
    const bays = Array.from({ length: config.capacity }, (_, i) => ({
      ...bayPoint(i, config.capacity), occupants: [], conflict: false, critical: false
    }));
    let exterior = 0;
    state.vehicles.forEach((status, id) => {
      if (status === 'waiting' || status === 'queued' || status === 'reading') {
        targets.set(id, exteriorPoint(exterior++, status === 'queued' ? 'queued' : 'prepared'));
      } else if (status === 'admitted') {
        bays[state.assignments[id]].occupants.push(id);
      }
    });

    bays.forEach((bay, slot) => {
      const count = bay.occupants.length;
      const hasOverflow = !config.safe && !config.complex && bay.occupants.some(id => id >= config.capacity);
      bay.conflict = count > 1 || hasOverflow;
      bay.critical = state.critical && state.slot === slot && config.highlight;
      bay.occupants.forEach((id, index) => {
        const overflow = hasOverflow && id >= config.capacity;
        const duplicate = config.complex && count > 1;
        const kind = overflow ? 'overflow'
          : !duplicate ? 'parked'
            : state.slots[slot] === id ? 'collision' : 'replaced';
        const spread = count > 1 ? 2 * index / (count - 1) - 1 : 0;
        targets.set(id, {
          x: bay.x, y: bay.y, angle: bay.angle, kind,
          stackX: spread * 25, stackY: spread * 28,
          covered: index > 0 && index < count - 1
        });
      });
    });
    return { targets, bays };
  }

  function frame(point) {
    return {
      left: point.x + '%',
      top: point.y + '%',
      transform: `translate(calc(-50% + ${point.stackX ?? 0}%), calc(-50% + ${point.stackY ?? 0}%))`
    };
  }

  function place(carNode, target) {
    Object.assign(carNode.style, frame(target));
    carNode.style.setProperty('--heading', target.angle + 'deg');
  }

  function animateCar(node, from, path, duration) {
    node.getAnimations?.().forEach(animation => animation.cancel());
    if (!from || duration === 0 || !node.animate) return null;
    const route = [from, ...path];
    const animation = node.animate(route.map(frame), { duration, easing: 'linear' });
    const body = node.querySelector('.car-svg');
    body?.getAnimations?.().forEach(active => active.cancel());
    body?.animate(route.map(point => ({ transform: 'rotate(' + point.angle + 'deg)' })), { duration, easing: 'linear' });
    return animation;
  }

  function arrival(from, to) {
    if (to.kind === 'replaced') return [to];
    const inLot = from.kind !== 'prepared' && from.kind !== 'queued';
    if (inLot) return [to];
    const approach = from.y > laneY && to.y <= laneY ? [{ x: 9, y: laneY, angle: 90 }] : [];
    if (to.kind === 'prepared' || to.kind === 'queued') return [...approach, to];
    const gate = { x: 27, y: laneY, angle: 90 };
    return [...approach, gate, { x: to.x, y: laneY, angle: 90 }, to];
  }

  function render(state, config) {
    const { targets, bays } = mapState(state, config);
    const key = [config.key, config.capacity, config.count].join(':');
    const reset = layoutKey !== key || !config.started;
    const changed = state !== lastState;
    const duration = reset || !changed || matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : config.duration;
    const entering = !reset && state.accepted > (lastState?.accepted ?? 0);
    const layer = document.getElementById('scene-cars');
    if (reset) {
      layer.replaceChildren();
      positions.clear();
      cars.clear();
    }
    layoutKey = key;
    lastState = state;
    const width = 58 / Math.min(config.capacity, 6);
    document.getElementById('scene-bays').innerHTML = bays.map((bay, i) => {
      const count = bay.occupants.length;
      const classes = ['scene-bay', count && 'filled', bay.conflict && 'collision', bay.critical && 'critical'].filter(Boolean).join(' ');
      const badge = count > 2 ? `<small class="scene-stack-count">${count}×</small>` : '';
      return `<div class="${classes}" style="left:${bay.x}%;top:${bay.y}%;width:${width}%"><span>P${i + 1}</span>${badge}</div>`;
    }).join('');
    if (reset || changed) {
      clearTimeout(gateTimer);
      const gate = document.getElementById('scene-gate');
      const full = config.safe && state.free === 0;
      if (full && entering && duration > 0) {
        gate.classList.remove('closed');
        gateTimer = setTimeout(() => gate.classList.add('closed'), duration * 0.8);
      } else {
        gate.classList.toggle('closed', full);
      }
    }

    targets.forEach((to, id) => {
      let node = cars.get(id);
      const from = positions.get(id);
      if (!node) {
        node = document.createElement('div');
        layer.append(node);
        cars.set(id, node);
      }
      node.className = 'scene-car ' + to.kind + (to.covered ? ' covered' : '');
      if (!from || from.kind !== to.kind) node.innerHTML = config.car(colors[to.kind]) + '<b>V' + (id + 1) + '</b>';
      place(node, to);
      if (from && (from.x !== to.x || from.y !== to.y || from.angle !== to.angle ||
        (from.stackX ?? 0) !== (to.stackX ?? 0) || (from.stackY ?? 0) !== (to.stackY ?? 0))) {
        animateCar(node, from, arrival(from, to), duration);
      }
      positions.set(id, to);
    });

    for (const [id, from] of positions) {
      if (targets.has(id)) continue;
      const node = cars.get(id);
      const exit = { x: 106, y: laneY, angle: 90 };
      const leaving = state.vehicles[id] === 'done' && ['parked', 'collision', 'overflow'].includes(from.kind);
      const animation = leaving ? animateCar(node, from, [{ x: from.x, y: laneY, angle: 90 }, exit], duration) : null;
      place(node, exit);
      if (animation) animation.addEventListener('finish', () => node.remove(), { once: true });
      else node.remove();
      positions.delete(id);
      cars.delete(id);
    }
  }

  return { render, mapState };
})();

// Plan coordinates use the closed lid's CAD axes, in millimetres.
function mountPlacementEditor() {
  const byName = new Map(PARTS.map(part => [part.name, part]));
  const modules = [
    ['Pico', 'ElectronicsPicoPCB'],
    ['Charger board', 'ElectronicsChargerPCB'],
    ['Motor driver', 'ElectronicsMotorDriver'],
    ['E-paper display', 'DisplayEPaper29', ...PARTS.filter(p => p.name.startsWith('Display') && p.name !== 'DisplayEPaper29').map(p => p.name)],
    ['Battery', 'BatteryLiPo', ...PARTS.filter(p => p.name.startsWith('BatteryMountPad')).map(p => p.name), 'BatteryPlugReserve'],
    ['Hall sensor assembly', 'ElectronicsHallFlex', 'PositionSensor1', 'PositionSensor2']
  ].map(([label, ...names]) => {
    const parts = names.map(name => byName.get(name));
    return {label, parts, bounds: parts[0].bounds, key: 'slider15-InvertedPerf29-xy-v1-' + (CONFIG.tracks?'tracks-':'') + names[0]};
  });
  const [left, bottom,, right, top] = byName.get('LidShellFit').bounds;
  const width = right-left, height = top-bottom;
  const round = value => Math.round(value*100)/100;
  function place(item, xy) {
    // Keep the primary footprint reachable inside the lid outline.
    const b = item.bounds;
    item.xy = [Math.max(left-b[0], Math.min(right-b[3], xy[0])),
               Math.max(bottom-b[1], Math.min(top-b[4], xy[1]))].map(round);
    for (const part of item.parts) part.layoutOffset = item.xy;
  }
  let storageOK = true;
  for (const item of modules) {
    let xy;
    try { xy = JSON.parse(localStorage.getItem(item.key)); } catch { storageOK = false; }
    place(item, Array.isArray(xy) && xy.length === 2 && xy.every(Number.isFinite) ? xy : [0, 0]);
  }
  const make = (tag, text) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const toggle = make('button', 'Edit positions');
  toggle.id = 'editPlacement';
  toggle.setAttribute('aria-expanded', 'false');
  const viewport = $('partViewer').parentElement;
  const panel = make('section');
  panel.id = 'placementEditor';
  panel.setAttribute('aria-label', 'Electronics placement editor');
  panel.hidden = true;
  toggle.setAttribute('aria-controls', panel.id);
  viewport.append(toggle, panel);
  const controls = make('div');
  controls.className = 'placement-controls';
  const picker = make('select');
  picker.setAttribute('aria-label', 'Move component');
  for (const item of modules) picker.add(new Option(item.label, item.parts[0].name));
  controls.append(picker);
  function offsetInput(axis) {
    const label = make('label', 'Δ' + axis + ' (mm) ');
    const input = make('input');
    input.type = 'number'; input.step = '0.01';
    label.append(input); controls.append(label);
    return input;
  }
  const x = offsetInput('X'), y = offsetInput('Y');
  const reset = make('button', 'Reset this part');
  controls.append(reset);
  const stage = make('div'); stage.className = 'placement-stage';
  const plane = make('div'); plane.className = 'placement-plane';
  plane.style.setProperty('--ratio', width/height);
  stage.append(plane);
  const status = make('small'); status.setAttribute('role', 'status');
  panel.append(controls, stage, status);
  function footprint(el, b, dx = 0, dy = 0) {
    el.style.left = (b[0]+dx-left)/width*100 + '%';
    el.style.top = (top-b[4]-dy)/height*100 + '%';
    el.style.width = (b[3]-b[0])/width*100 + '%';
    el.style.height = (b[4]-b[1])/height*100 + '%';
  }
  const board = make('div'); board.className = 'placement-board'; plane.append(board);
  footprint(board, byName.get('ElectronicsPerfboard').bounds);
  let current = modules[0], drag = null, frame = 0;
  function sync() {
    picker.value = current.parts[0].name;
    [x.value, y.value] = current.xy;
    for (const item of modules) {
      const b = item.footprint;
      footprint(item.node, b, ...item.xy);
      item.node.setAttribute('aria-pressed', String(item === current));
    }
  }
  function preview(xy) {
    place(current, xy); sync();
    if (!frame) frame = requestAnimationFrame(() => {frame = 0; productView.draw();});
  }
  function savePosition() {
    try {
      localStorage.setItem(current.key, JSON.stringify(current.xy));
      status.textContent = current.label + 'Position saved in this browser. ';
    } catch { status.textContent = 'Preview only; browser storage unavailable. '; }
  }
  for (const item of modules) {
    const b = item.bounds.slice();
    if (item.parts[0].name === 'ElectronicsHallFlex') {
      for (const part of item.parts) {
        b[0] = Math.min(b[0], part.bounds[0]); b[3] = Math.max(b[3], part.bounds[3]);
      }
    }
    item.footprint = b;
    const node = make('button'); node.append(make('span',item.label)); item.node = node;
    node.className = 'placement-item'; node.title = item.label;
    if (b[3]-b[0] < 5) node.classList.add('placement-narrow');
    plane.append(node);
    node.onclick = () => {current = item; sync();};
    node.onpointerdown = e => {
      if (e.button !== 0 || drag) return;
      current = item; sync();
      drag = {id:e.pointerId, x:e.clientX, y:e.clientY, xy:item.xy.slice(), rect:plane.getBoundingClientRect()};
      node.setPointerCapture(e.pointerId);
    };
    node.onpointermove = e => {
      if (!drag || drag.id !== e.pointerId || current !== item) return;
      preview([drag.xy[0]+(e.clientX-drag.x)*width/drag.rect.width,
               drag.xy[1]-(e.clientY-drag.y)*height/drag.rect.height]);
    };
    node.onpointerup = e => {
      if (!drag || drag.id !== e.pointerId) return;
      const changed = current.xy.some((n,i) => n !== drag.xy[i]);
      drag = null; if (changed) savePosition();
    };
    node.onlostpointercapture = () => {if (drag && item === current) {preview(drag.xy); drag = null;}};
  }
  const windowOutline = make('div');
  windowOutline.className = 'placement-window'; plane.append(windowOutline);
  footprint(windowOutline, (byName.get('ClearWindow') || byName.get('DisplayActive')).bounds);
  picker.onchange = () => {current = modules[picker.selectedIndex]; sync();};
  for (const input of [x, y]) input.onchange = () => {
    const xy = [x.valueAsNumber, y.valueAsNumber];
    if (xy.every(Number.isFinite)) {preview(xy); savePosition();} else sync();
  };
  reset.onclick = () => {preview([0,0]); savePosition();};
  window.closePlacementEditor = () => {
    if (panel.hidden) return;
    panel.hidden = true; toggle.classList.remove('active'); toggle.setAttribute('aria-expanded','false');
    toggle.textContent = 'Edit positions';
  };
  toggle.onclick = () => {
    if (!panel.hidden) {view('board'); return;}
    const matching = modules.find(item => item.parts.includes(selected));
    if (matching) current = matching;
    view('board'); panel.hidden = false; toggle.classList.add('active'); toggle.setAttribute('aria-expanded','true');
    toggle.textContent = 'Finish editing'; $('detailTitle').textContent = 'Component position · Lid top view';
    status.textContent = storageOK ? 'Drag a component or enter an offset from its original position. Dashed line indicates the original viewing area. ' : 'Could not load the local draft. ';
    sync();
  };
  draw();
}

// Inspect the same fixed contact surface in the spring, print sample and full shell.
function createSpringTipInspection(housing, make) {
  const dialog = make('dialog');
  dialog.className = 'spring-inspection';
  dialog.setAttribute('aria-labelledby', 'spring-inspection-title');
  const bar = make('div'), title = make('h2', 'Fixed spring tip'), close = make('button', 'Close');
  bar.className = 'spring-inspection-bar';
  title.id = 'spring-inspection-title';
  close.onclick = () => dialog.close();
  bar.append(title, close);
  const tools = make('div'), reset = make('button', 'Reset view');
  tools.className = 'spring-inspection-tools';
  tools.setAttribute('role', 'group');
  tools.setAttribute('aria-label', 'Spring inspection views');
  const stage = make('div'), canvas = make('canvas'), tag = make('span');
  stage.className = 'spring-inspection-stage';
  canvas.id = 'spring-inspection-canvas';
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Fixed spring tip in 3D. Drag or use arrow keys to rotate. Scroll to zoom.');
  tag.id = 'spring-inspection-tag';
  tag.hidden = true;
  const ns = 'http://www.w3.org/2000/svg';
  const pointer = document.createElementNS(ns, 'svg');
  pointer.setAttribute('class', 'spring-inspection-pointer');
  pointer.setAttribute('aria-hidden', 'true');
  const leader = document.createElementNS(ns, 'line'), ring = document.createElementNS(ns, 'circle');
  ring.setAttribute('r', '5');
  pointer.append(leader, ring);
  const label = make('span', 'Fixed spring tip');
  label.className = 'spring-inspection-label';
  stage.append(canvas, tag, pointer, label);
  const caption = make('p');
  caption.setAttribute('aria-live', 'polite');
  dialog.append(bar, tools, stage, caption);
  document.body.append(dialog);

  const nose = [1, .53, .10], leaf = [.27, .61, .67], body = [.55, .60, .60];
  const data = picoLatchTip;
  function springMesh(name, mesh) {
    return {...mesh, name, colors:mesh.faces.map((_, i) =>
      i >= mesh.tipFaceStart ? nose : i >= mesh.leafFaceStart ? leaf : body)};
  }
  const shellColors = housing.faces.map(() => body);
  for (const i of data.housingLeafFaces) shellColors[i] = leaf;
  for (const i of data.housingTipFaces) shellColors[i] = nose;
  const views = [
    {name:'Spring close-up', mesh:springMesh('Fixed spring', data), eye:[.85,-.65,-.32],
      text:'The blade ends in a flat face. The small amber bump projects 1.2 mm from the side of that end. Its rounded face rides over the slider ramp.'},
    {name:'Mini carrier', mesh:springMesh('Mini carrier', data.carrier), eye:[.48,-.88,-.49],
      text:'Find the narrow prong with the roof pad at its root. The amber bump faces inward toward the thicker guide.'},
    {name:'Full housing', mesh:{...housing, colors:shellColors}, eye:[.55,-.07,-1],
      text:'Look inside the fixed shell at the USB cable end. The teal blade hangs from the roof. The pointer marks the amber contact on its free end.'}
  ];
  let current = views[0], camera, returnView;
  // When the user turns the part over, keep the leader anchored but distinguish
  // a hidden nose from a visible bump on the near face.
  let lastMesh, lastYaw, lastTilt, obscured;
  function isTipObscured(view, [x,y,z]) {
    if (lastMesh === current.mesh && lastYaw === view.yaw && lastTilt === view.tilt) return obscured;
    lastMesh = current.mesh;
    lastYaw = view.yaw;
    lastTilt = view.tilt;
    const points = current.mesh.vertices.map(v => view.project(v));
    obscured = current.mesh.faces.some(([i,j,k]) => {
      const a = points[i], b = points[j], c = points[k];
      if (Math.max(a[2],b[2],c[2]) <= z+.02 ||
          x < Math.min(a[0],b[0],c[0]) || x > Math.max(a[0],b[0],c[0]) ||
          y < Math.min(a[1],b[1],c[1]) || y > Math.max(a[1],b[1],c[1])) return false;
      const bx = b[0]-a[0], by = b[1]-a[1], cx = c[0]-a[0], cy = c[1]-a[1];
      const det = bx*cy-by*cx;
      if (Math.abs(det) < 1e-10) return false;
      const u = ((x-a[0])*cy-(y-a[1])*cx)/det, v = (bx*(y-a[1])-by*(x-a[0]))/det;
      return u >= 0 && v >= 0 && u+v <= 1 && a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]) > z+.02;
    });
    return obscured;
  }
  function updatePointer(view) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const tip = view.project(data.anchor), [u,v] = tip;
    const s = view.baseScale * view.zoom;
    const x = w/2 + (u-view.center[0])*s, y = h/2 - (v-view.center[1])*s;
    const inside = x >= 0 && x <= w && y >= 0 && y <= h;
    pointer.style.visibility = label.style.visibility = inside ? 'visible' : 'hidden';
    if (!inside) return;
    const hidden = isTipObscured(view, tip);
    label.textContent = hidden ? 'Tip behind surface' : 'Fixed spring tip';
    pointer.classList.toggle('obscured', hidden);
    const width = label.offsetWidth, height = label.offsetHeight;
    const left = Math.max(6, Math.min(w-width-6, x > w/2 ? x-width-42 : x+42));
    const top = Math.max(6, Math.min(h-height-6, y > h*.5 ? y-45 : y+35));
    label.style.left = left+'px';
    label.style.top = top+'px';
    ring.setAttribute('cx', x);
    ring.setAttribute('cy', y);
    leader.setAttribute('x1', x);
    leader.setAttribute('y1', y);
    leader.setAttribute('x2', left > x ? left : left+width);
    leader.setAttribute('y2', top+height/2);
  }
  class SpringView extends KitModelView {
    visible() { return [current.mesh]; }
    point(vertex) { return vertex; }
    draw() {
      if (!dialog.open) return;
      super.draw();
      updatePointer(this);
    }
  }
  function show(view) {
    current = view;
    for (const item of views) item.button.setAttribute('aria-pressed', String(item === current));
    caption.textContent = current.text;
    setCadView(camera, current.eye);
  }
  for (const item of views) {
    item.button = make('button', item.name);
    item.button.onclick = () => show(item);
    tools.append(item.button);
  }
  reset.onclick = () => show(current);
  tools.append(reset);
  canvas.onkeydown = event => {
    const delta = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
    if (!delta) return;
    event.preventDefault();
    orbitCadView(camera, ...delta, Math.PI/12);
    camera.fit(false);
  };
  dialog.addEventListener('close', () => {
    const url = new URL(location.href);
    if (url.searchParams.get('view') === 'spring-tip') {
      if (returnView) url.searchParams.set('view', returnView);
      else url.searchParams.delete('view');
      history.replaceState(history.state, '', url);
    }
  });
  return () => {
    const url = new URL(location.href);
    returnView = url.searchParams.get('view');
    if (returnView === 'spring-tip') returnView = null;
    url.searchParams.set('view', 'spring-tip');
    history.replaceState(history.state, '', url);
    dialog.showModal();
    if (!camera) camera = new SpringView(canvas.id, 'isolated', tag.id);
    show(views[0]);
  };
}

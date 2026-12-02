(() => {
  const scene = PRODUCT_DATA.scene;
  const closure = scene.closure || (scene.lidGroup && {
    type: 'lift', group: scene.lidGroup, direction: [0,0,1], travel: scene.liftTravel
  });
  const lockbox = !!closure;
  const sliding = closure?.type === 'slide';
  const caseBody = closure?.caseBody;
  function assemblyMembers(rootId) {
    const members = new Set(rootId ? [rootId] : []);
    for (const id of members) {
      for (const item of scene.objects) if (item.parent === id) members.add(item.id);
    }
    return members;
  }
  const fixedPcbParts = assemblyMembers(scene.fixedPcbMount);
  const hierarchyKey = 'phone-lock.' + (scene.layoutStorageVersion || PRODUCT_DATA.config.version) + '.hierarchy.v2';
  const storageKey = scene.layoutRevision ? hierarchyKey + '.' + scene.layoutRevision : hierarchyKey;
  function read(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  }
  const templateKey = scene.layoutTemplateVersion && 'phone-lock.' + scene.layoutTemplateVersion + '.hierarchy.v2';
  const revisionDraft = read(storageKey) ?? (templateKey && read(templateKey + '.' + scene.layoutRevision));
  let previous, previousDraft;
  if (!revisionDraft) {
    for (const layout of scene.previousLayouts || []) {
      const draft = read(hierarchyKey + '.' + layout.revision) ?? (templateKey && read(templateKey + '.' + layout.revision));
      if (Array.isArray(draft)) {
        previous = layout;
        previousDraft = draft;
        break;
      }
    }
  }
  const saved = revisionDraft ?? previousDraft ?? (scene.layoutRevision ? read(hierarchyKey) ?? (templateKey && read(templateKey)) : null),
    legacy = lockbox ? {} : read('phone-lock.empty.object-positions.v1') || {};
  const nodes = new Map();
  const isPosition = (value) =>
    Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
  const round = (value) => Math.round(value * 100) / 100;
  // Signed local axes along world X, Y and Z. Quarter turns stay exact.
  const identity = [1, 2, 3];
  function orient(vector, axes) {
    return axes.map(axis => Math.sign(axis) * vector[Math.abs(axis) - 1]);
  }
  function validOrientation(axes) {
    if (!isPosition(axes) || !axes.every(a => Number.isInteger(a) && Math.abs(a) >= 1 && Math.abs(a) <= 3))
      return false;
    const [a, b, c] = axes.map(Math.abs);
    return new Set([a, b, c]).size === 3 &&
      Math.sign((b - a) * (c - a) * (c - b) * axes[0] * axes[1] * axes[2]) === 1;
  }
  function worldPoint(node, point) {
    const local = point.map((v, i) => v - node.base[i]);
    return orient(local, node.orientation).map((v, i) => v + node.position[i]);
  }
  function addNode(id, name, base, partIds = []) {
    const node = { id, name, base, position: [...base], orientation: identity, parent: null, partIds };
    nodes.set(id, node);
    return node;
  }
  for (const item of scene.objects) {
    const node = addNode(item.id, item.name, item.position, item.partIds);
    node.shortLabel = item.shortLabel;
    if (isPosition(legacy[item.id])) node.position = [...legacy[item.id]];
    else if (['breadboard', 'pico'].includes(item.id) && isPosition(legacy['breadboard-pico'])) {
      const board = scene.objects.find((item) => item.id === 'breadboard').position;
      node.position = node.base.map((n, i) => round(n + legacy['breadboard-pico'][i] - board[i]));
    }
  }
  function branch(node) {
    const members = [node];
    for (const member of members)
      for (const child of nodes.values()) if (child.parent === member.id) members.push(child);
    return members;
  }
  if (Array.isArray(saved)) {
    for (const row of saved) {
      if (!row || typeof row.id !== 'string' || typeof row.name !== 'string' || !row.name.trim())
        continue;
      let node = nodes.get(row.id);
      if (!node && row.id.startsWith('group-')) node = addNode(row.id, row.name, [0, 0, 0]);
      if (!node) continue;
      if (row.name !== previous?.factoryNames?.[node.id] &&
          (node.id !== 'empty-object' || row.name !== 'Empty Object')) node.name = row.name;
      if ((revisionDraft || previousDraft) && isPosition(row.position)) {
        node.position = [...row.position];
        const oldMount = previous?.mountXYZ?.[node.id] ?? (previous?.mountXY ?? scene.previousMountXY)?.[node.id];
        if (previousDraft && oldMount) {
          const delta = node.base.map((n, i) => oldMount[i] === undefined ? 0 : n-oldMount[i]);
          const shift = orient(delta, validOrientation(row.orientation) ? row.orientation : identity);
          node.position = node.position.map((v, i) => round(v + shift[i]));
        }
        if (previousDraft && previous.mountZ && Object.hasOwn(previous.mountZ, node.id)) {
          node.position[2] += node.base[2] - previous.mountZ[node.id];
        }
      }
      if ((revisionDraft || previousDraft) && validOrientation(row.orientation)) node.orientation = row.orientation;
      // Restore sibling order as well as the names and positions.
      nodes.delete(node.id);
      nodes.set(node.id, node);
    }
    for (const row of saved) {
      const node = nodes.get(row?.id);
      let parent = nodes.get(row?.parent);
      if (node && !parent && row.parent && scene.previousLayouts) {
        // Keep children of a discontinued part in its former assembly.
        parent = nodes.get(saved.find(item => item?.id === row.parent)?.parent);
      }
      if (node && parent && !branch(node).includes(parent)) node.parent = parent.id;
    }
  }
  // Apply defaults only to new objects, including components added to an older scene.
  const restored = new Set(Array.isArray(saved) ? saved.map((row) => row?.id) : []);
  for (const item of scene.objects) {
    if (!item.parent || restored.has(item.id)) continue;
    const node = nodes.get(item.id);
    if (branch(node).includes(nodes.get(item.parent))) continue;
    node.parent = item.parent;
    const anchor = nodes.get(item.mountReference || item.parent);
    if (!isPosition(legacy[item.id]) && !['pico', 'breadboard'].includes(item.id)) {
      node.position = worldPoint(anchor, node.base).map(round);
      node.orientation = anchor.orientation;
    }
  }
  // Relocate the parts whose physical mounting points changed on this revision.
  // Keep the user's hierarchy and carry the pose of each real mounting surface.
  if (!revisionDraft && Array.isArray(saved)) {
    for (const [id, mount] of Object.entries(previous?.relocatedMounts ?? scene.relocatedMounts ?? {})) {
      const node = nodes.get(id), anchor = nodes.get(mount);
      node.position = worldPoint(anchor, node.base).map(round);
      node.orientation = anchor.orientation;
    }
  }
  const layoutRoot = nodes.get('empty-object');
  let movingParts = new Set(), openingDistance = 0, servoAngle = 0;
  if (sliding) {
    // The drawer rails define the physical motion even if the user regroups parts.
    const drawer = assemblyMembers(closure.group);
    movingParts = new Set(scene.objects.filter(item => drawer.has(item.id)).flatMap(item => item.partIds));
  }
  // The kit mounts on orthogonal axes. Rotate the horn and its screw in the
  // plane perpendicular to the installed shaft, before applying user placement.
  const shaft = scene.hornMotion ?? (lockbox && {pivot: [...scene.hornPivot, 0], axis: [0,0,-1]});
  const shaftAxis = lockbox ? shaft.axis.findIndex(component => component !== 0) : 2;
  const armU = (shaftAxis+1)%3, armV = (shaftAxis+2)%3;
  const initialMode = new URLSearchParams(location.search).get('view');
  let armCos = 1, armSin = 0, seeThrough = !!caseBody && initialMode === 'transparent';
  function inkColor(key) { return surface.rgb(surface.dialColor(key)); }
  let dialParts = [], dialBands = [], badgePaint = [], capPaint = [], refreshSurface;
  let drawSurfaceHandles;
  function dashedWhiteArc(start,sweep,dash,gap) {
    const end=start+sweep, period=dash+gap;
    // Reserve a closing gap on a full ring so its last dash cannot merge with the first.
    const lastInk=sweep===360?end-gap:end;
    const spans=[];
    for(let a=start;a<lastInk;a+=period) {
      const b=Math.min(a+dash,lastInk);
      spans.push([a,b,'open']);
      const next=a+period<lastInk?a+period:end;
      if(next>b) spans.push([b,next,'gap']);
    }
    return spans;
  }
  function dialArc(x, y, radii, start, end, name, color, height=.06) {
    const vertices = [], faces = [];
    const z = lockboxWindow.z[1]+height;
    // Sample all rings and the needle cap on the same angular grid. At shared
    // bearings their polygon edges are parallel even when the marker rotates.
    const bearings=[start];
    for(let degree=(Math.floor(start/3)+1)*3;degree<end;degree+=3) bearings.push(degree);
    bearings.push(end);
    for (const degree of bearings) {
      const a = degree*Math.PI/180;
      for (const r of radii) vertices.push([x+r*Math.sin(a), y+r*Math.cos(a), z]);
      if (vertices.length>2) {
        const j = vertices.length-4;
        faces.push([j,j+2,j+1], [j+1,j+2,j+3]);
      }
    }
    const outer = radii[1];
    return {id:'LiftOffLid', name, vertices, faces, colors:Array(faces.length).fill(color),
      emissiveFaceRange:[0,faces.length], bounds:[x-outer,y-outer,z,x+outer,y+outer,z]};
  }
  function lidStroke(name, start, end, width, color, height = .025) {
    const dx = end[0]-start[0], dy = end[1]-start[1];
    const scale = width/(2*Math.hypot(dx,dy));
    const z = lockboxWindow.z[1]+height;
    const vertices = [[start,-1],[end,-1],[end,1],[start,1]].map(([p,side]) =>
      [p[0]-dy*scale*side, p[1]+dx*scale*side, z]);
    return {id:'LiftOffLid', name, vertices, faces:[[0,1,2],[0,2,3]], colors:[color,color],
      bounds:[Math.min(start[0],end[0])-width,Math.min(start[1],end[1])-width,z,
              Math.max(start[0],end[0])+width,Math.max(start[1],end[1])+width,z]};
  }
  function dialStroke(name, degrees, inner, outer, width, color, height, headLength = 0) {
    const angle = degrees*Math.PI/180;
    const [x,y] = scene.hornPivot;
    const at = r => [x+r*Math.sin(angle), y+r*Math.cos(angle)];
    const end = at(outer-headLength);
    const stroke = lidStroke(name, at(inner), end, width, color, height);
    if (headLength) {
      const z = stroke.vertices[0][2], tip = at(outer);
      const dx = width*1.4*Math.cos(angle), dy = -width*1.4*Math.sin(angle);
      stroke.vertices.push([end[0]-dx,end[1]-dy,z], [...tip,z], [end[0]+dx,end[1]+dy,z]);
      stroke.faces.push([4,6,5]);
      stroke.colors.push(color);
      const xs = stroke.vertices.map(v => v[0]), ys = stroke.vertices.map(v => v[1]);
      stroke.bounds = [Math.min(...xs),Math.min(...ys),z,Math.max(...xs),Math.max(...ys),z];
    }
    stroke.emissiveFaceRange = [0,stroke.faces.length];
    return stroke;
  }
  function dialCenter(x, y, radius) {
    const z = lockboxWindow.z[1]+.08;
    const vertices = [[x,y,z]], faces = [];
    const sides = 24;
    for (let i = 0; i < sides; i++) {
      const a = i*2*Math.PI/sides;
      vertices.push([x+radius*Math.cos(a), y+radius*Math.sin(a), z]);
      faces.push([0,i+1,(i+1)%sides+1]);
    }
    return {id:'LiftOffLid', name:'Dial center', vertices, faces, colors:Array(sides).fill(inkColor('lock')),
      emissiveFaceRange:[0,sides], bounds:[x-radius,y-radius,z,x+radius,y+radius,z]};
  }
  function save() {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify(
          [...nodes.values()].map(({ id, name, position, orientation, parent }) => ({
            id,
            name,
            position,
            orientation,
            parent,
          })),
        ),
      );
    } catch {
      status.textContent = 'Browser storage is unavailable. Changes last for this session.';
    }
  }
  const transforms = new Map();
  function updateTransform(node) {
    const axes = node.orientation;
    const origin = orient(node.base, axes);
    const transform = {
      indices: axes.map(a => Math.abs(a) - 1),
      signs: axes.map(Math.sign),
      offset: node.position.map((v, i) => v - origin[i]),
    };
    for (const id of node.partIds) transforms.set(id, transform);
  }
  for (const node of nodes.values()) updateTransform(node);
  const make = (tag, text) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (tag === 'button') el.type = 'button';
    return el;
  };
  const surface = lockbox ? createPicoSurfaceDesign(PARTS, lockboxWindow, make, PRODUCT_DATA.config.version) : null;
  const panel = $('workspace-model'),
    card = $('viewer').closest('.viewerPanel'),
    shortcut = $('isolate');
  shortcut.textContent = scene.name;
  shortcut.setAttribute('aria-controls', 'parts workspace-model');
  panel.setAttribute('aria-labelledby', shortcut.id);
  card.querySelector('h2').textContent = 'Assembly';
  card.setAttribute('aria-label', 'Assembly');
  card.querySelector('.toolbar').replaceChildren($('reset'));
  $('viewer').setAttribute('aria-label', 'Assembly · drag to rotate and scroll to zoom');
  const detailTools = make('div');
  detailTools.className = 'toolbar';
  $('detailTitle').after(detailTools);
  detailTools.append($('partReset'));
  $('partViewer').setAttribute('aria-label', 'Selected object · drag to rotate and scroll to zoom');
  let current = lockbox ? nodes.get('lockbox') : layoutRoot,
    selection = [],
    editing = false, designing = false;
  class SceneView extends KitModelView {
    constructor(id, kind, tag) {
      super(id, kind, tag);
      // The full WebGL view already draws CAD selection edges for every selected part.
      if (lockbox && (kind !== 'full' || !this.gl)) {
        const ns = 'http://www.w3.org/2000/svg';
        this.outline = document.createElementNS(ns, 'svg');
        this.outline.setAttribute('class', 'pico-shell-outline');
        this.outline.setAttribute('aria-hidden', 'true');
        this.outlineBack = document.createElementNS(ns, 'path');
        this.outlineFront = document.createElementNS(ns, 'path');
        this.outline.append(this.outlineBack, this.outlineFront);
        this.canvas.after(this.outline);
      }
      this.marker = make('span');
      this.marker.className = 'empty-origin';
      this.marker.hidden = true;
      this.canvas.parentElement.append(this.marker);
    }
    visible() {
      let parts = this.kind === 'full' ? PARTS : selection;
      if (capPaint.length && parts.some(p=>p.id==='Cap4')) parts=parts.concat(capPaint);
      if (!lockbox || !parts.some(p => p.id === 'LiftOffLid')) return parts;
      return parts.concat(dialParts, badgePaint);
    }
    partOpacity(part) {
      if (seeThrough && (this.kind === 'full' || current.id === 'lockbox') && this.exteriorSkin(part)) return .15;
      return part.opacity ?? 1;
    }
    exteriorSkin(part) {
      // The nested tray stays visible inside the transparent stationary case.
      if (caseBody && part.id === 'ReceiverBase') return null;
      return part.outerSkin;
    }
    reset() {
      if (caseBody && this.kind === 'full') {
        setCadView(this, [1.05, .85, .95]); // Look into the drawer mouth from above.
        return;
      }
      super.reset();
    }
    fit(resetZoom = true) {
      if (this.visible().length) return super.fit(resetZoom);
      this.center = this.project(current.position);
      this.baseScale = 1;
      if (resetZoom) this.zoom = 1;
      this.draw();
    }
    point(vertex, part) {
      const {indices, signs, offset} = transforms.get(part.id);
      if (lockbox && servoAngle && part.id === 'sg90-arm') {
        const du = vertex[armU] - shaft.pivot[armU], dv = vertex[armV] - shaft.pivot[armV];
        vertex = vertex.slice();
        vertex[armU] = shaft.pivot[armU] + du*armCos - dv*armSin;
        vertex[armV] = shaft.pivot[armV] + du*armSin + dv*armCos;
      }
      const point = [
        signs[0] * vertex[indices[0]] + offset[0],
        signs[1] * vertex[indices[1]] + offset[1],
        signs[2] * vertex[indices[2]] + offset[2],
      ];
      if (openingDistance && (sliding || this.kind === 'full') && movingParts.has(part.id)) {
        for (let i=0; i<3; i++) point[i] += closure.direction[i] * openingDistance;
      }
      return point;
    }
    draw() {
      super.draw();
      if (this.kind==='full' && drawSurfaceHandles) drawSurfaceHandles();
      if (this.outline) this.drawShellOutline();
      if (!this.marker || this.marker.hidden) return;
      const scale = this.zoom * this.baseScale,
        [x, y] = this.project(current.position);
      this.marker.textContent = current.name + ' (' + current.position.join(', ') + ')';
      this.marker.style.left = this.canvas.clientWidth / 2 + (x - this.center[0]) * scale + 'px';
      this.marker.style.top = this.canvas.clientHeight / 2 - (y - this.center[1]) * scale + 'px';
    }
    drawShellOutline() {
      const show = seeThrough && current.id === 'lockbox';
      this.outline.style.display = show ? 'block' : 'none';
      if (!show) return;
      const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
      const scale = this.zoom * this.baseScale;
      const front = [], back = [];
      for (const part of this.visible()) {
        const skin = this.exteriorSkin(part);
        if (!skin) continue;
        const points = skin.vertices.map(v => this.project(this.point(v, part)));
        const facing = skin.faces.map(([i,j,k]) => {
          const [a,b,c] = [points[i],points[j],points[k]];
          return (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]);
        });
        const xy = points.map(([x,y]) =>
          ((x-this.center[0])*scale+w/2).toFixed(2) + ' ' + (h/2-(y-this.center[1])*scale).toFixed(2));
        for (const edge of highlightGeometry(skin).edges) {
          const near = edge.faces.some(i => facing[i] > 1e-8);
          const silhouette = near && edge.faces.some(i => facing[i] <= 1e-8);
          if (edge.sharp || silhouette) (near ? front : back).push('M'+xy[edge.a]+'L'+xy[edge.b]);
        }
      }
      this.outlineBack.setAttribute('d', back.join(''));
      this.outlineFront.setAttribute('d', front.join(''));
    }
  }
  const view = new SceneView('viewer', 'full', 'viewtag'),
    detail = new SceneView('partViewer', 'detail', 'partViewtag');
  view.closedFraming = true;
  if (lockbox) {
    const reveal = make('button', 'Transparent shell');
    reveal.setAttribute('aria-pressed', String(seeThrough));
    reveal.classList.toggle('active', seeThrough);
    reveal.onclick = () => {
      seeThrough = !seeThrough;
      reveal.setAttribute('aria-pressed', String(seeThrough));
      reveal.classList.toggle('active', seeThrough);
      updateSelectionHighlight();
      view.draw();
      if (!editing) detail.draw();
    };
    card.querySelector('.toolbar').append(reveal);
    const simulator = make('section');
    simulator.className = 'controls box-simulator';
    simulator.setAttribute('aria-label', 'Lock box simulator');
    const state = make('output');
    const lock = make('button', 'Lock'), unlock = make('button', 'Unlock');
    const servoControl = labelControl(simulator, 'Servo angle (°)', make('input'));
    servoControl.type = 'range';
    servoControl.min = 0;
    servoControl.max = scene.servoAngles.scale;
    servoControl.step = 1;
    const travel = labelControl(simulator, sliding ? 'Drawer travel (mm)' : 'Lid lift (mm)', make('input'));
    travel.type = 'range';
    travel.min = 0;
    travel.max = closure.travel;
    travel.step = 1;
    const close = make('button', sliding ? 'Slide closed' : 'Seat lid');
    const open = make('button', sliding ? 'Slide open' : 'Lift lid');
    if (caseBody) {
      open.title = 'Pull the unlocked drawer towards the front of the cabinet.';
      close.title = 'Slide the drawer along its rails until it reaches the stops.';
      lock.title = 'Turn the servo horn down behind the keeper on the closed drawer.';
      unlock.title = 'Turn the horn inward to clear the drawer keeper.';
    }
    simulator.prepend(make('strong', 'Simulator'), lock, unlock);
    simulator.append(close, open, state);
    const [pivotX,pivotY] = scene.hornPivot;
    const needleStart = lockboxWindow.pivotRadius+.2;
    const legend = make('span');
    legend.className = 'servo-angle-key';
    legend.title='Painted dial angles';
    for (const key of ['open','lock']) {
      const entry = make('span');
      entry.dataset.ink = key;
      legend.append(entry);
    }
    simulator.append(legend);
    panel.append(simulator);
    function pose(opening, requestedAngle) {
      const servo = Math.min(requestedAngle, scene.servoAngles.maximum);
      openingDistance = opening;
      servoAngle = servo;
      const radians = Math.PI / 180;
      armCos = Math.cos(servo * radians);
      armSin = shaft.axis[shaftAxis] * Math.sin(servo * radians);
      servoControl.value = requestedAngle;
      servoControl.disabled = opening > 0;
      travel.value = opening;
      const locked = servo >= scene.servoAngles.lock;
      const beyondTravel = requestedAngle > servo;
      const dashCount = surface.values.dashes, dashGap = .4;
      const dashLength = (surface.values.reach-needleStart-(dashCount-1)*dashGap)/dashCount;
      const whiteAngle=(requestedAngle+surface.values.whiteNeedleOffset)%360;
      const needle = Array.from({length:surface.values.showWhiteNeedle ? dashCount : 0}, (_, i) => {
        const start = needleStart+i*(dashLength+dashGap);
        return dialStroke('Angle pointer',whiteAngle,start,start+dashLength,.55,inkColor('open'),.16);
      });
      dialParts = [...dialBands, ...needle];
      travel.disabled = servo !== 0;
      open.disabled = travel.disabled || (sliding && opening === closure.travel);
      close.disabled = opening === 0;
      lock.disabled = opening > 0 || (locked && !beyondTravel);
      unlock.disabled = servo === 0;
      const latchState = locked ? 'Locked' : servo === 0 ? 'Unlocked' : 'Partial travel';
      const closureState = sliding
        ? (opening ? 'Drawer open ' + opening + ' mm' : 'Drawer closed')
        : (opening ? 'Lid raised ' + opening + ' mm' : 'Lid seated');
      state.textContent = (beyondTravel ? 'Dial preview ' + requestedAngle + '° · ' : '') +
        latchState + ' · Installed horn ' + servo + '° · ' + closureState;
      view.fit(false);
      if (!editing && !designing) detail.fit(false);
    }
    function setOpening(distance) {
      pose(servoAngle === 0 ? distance : openingDistance, servoControl.valueAsNumber);
    }
    function setServo(angle) {
      pose(openingDistance, openingDistance === 0 ? angle : 0);
    }
    lock.onclick = () => setServo(scene.servoAngles.lock);
    unlock.onclick = () => setServo(0);
    open.onclick = () => setOpening(closure.travel);
    close.onclick = () => setOpening(0);
    travel.oninput = () => setOpening(travel.valueAsNumber);
    servoControl.oninput = () => setServo(servoControl.valueAsNumber);
    refreshSurface = () => {
      const {whiteArc,whiteStart,dialSweep}=surface.values;
      // Only a closed ring can carry the white sector across the zero mark.
      const start=whiteStart%360, end=start+whiteArc;
      let spans;
      if(whiteArc===0 || whiteArc===dialSweep) {
        spans=[[0,dialSweep,whiteArc===0?'lock':'open']];
      } else if(end>dialSweep) {
        spans=[[0,end-dialSweep,'open'],[end-dialSweep,start,'lock'],[start,dialSweep,'open']];
      } else {
        spans=[[0,start,'lock'],[start,end,'open'],[end,dialSweep,'lock']];
      }
      const bands=spans.filter(([a,b])=>b>a);
      let paint=bands;
      if(surface.values.whiteArcStyle==='Dashed' && whiteArc>0) {
        // Build dashes in one sweep so a sector crossing zero keeps its spacing.
        paint=bands.filter(b=>b[2]==='lock').concat(dashedWhiteArc(start,whiteArc,surface.values.arcDash,surface.values.arcGap));
      }
      dialBands = [
        ...lockboxWindow.dialRadii.flatMap(radii => paint.map(([a,b,ink])=>{
          if(ink==='gap') {
            // Cover the factory engraving with the same shaded finish as the lid.
            const gap=dialArc(pivotX,pivotY,radii,a,b,'White arc gap',surface.rgb(surface.values.shell));
            delete gap.emissiveFaceRange;
            return gap;
          }
          return dialArc(pivotX,pivotY,radii,a,b,ink==='open'?'White angle band':'Blue angle band',inkColor(ink));
        })),
        ...surface.dialLockIcon(scene.hornPivot),
        dialCenter(pivotX,pivotY,lockboxWindow.pivotRadius)
      ];
      if(surface.values.showBlueNeedle) {
        const {marker,reach,tip}=surface.values, ink=inkColor('lock');
        const arcCap=tip==='Arc cap';
        dialBands.push(dialStroke('Lock reference',marker,needleStart,arcCap?reach-.35:reach,
          .85,ink,.12,tip==='Arrow'?1.55:0));
        if(arcCap) dialBands.push(dialArc(pivotX,pivotY,[reach-.7,reach],marker-30,marker+30,
          'Lock reference arc cap',ink,.13));
      }
      badgePaint = surface.lettering();
      capPaint = surface.buttonIcon();
      for (const entry of legend.children) {
        const ranges=bands.filter(b=>b[2]===entry.dataset.ink);
        entry.hidden=ranges.length===0;
        entry.textContent=ranges.map(([a,b])=>a+'–'+b+'°').join(', ');
        entry.style.setProperty('--angle-color','rgb('+inkColor(entry.dataset.ink).map(v=>Math.round(v*255)).join(',')+')');
      }
      pose(travel.valueAsNumber,servoControl.valueAsNumber);
    };
    const opening = Number(new URLSearchParams(location.search).get('opening'));
    travel.value = sliding && Number.isFinite(opening) ? Math.min(closure.travel, Math.max(0, opening)) : 0;
    servoControl.value = 0;
    refreshSurface();
  }
  $('reset').onclick = () => view.reset();
  $('partReset').onclick = () => detail.reset();

  const tree = $('parts'),
    dialog = make('dialog'),
    form = make('div');
  dialog.className = 'scene-object-dialog';
  dialog.setAttribute('aria-label', 'Object properties');
  form.className = 'scene-hierarchy-form';
  dialog.append(form);
  document.body.append(dialog);
  function labelControl(box, title, el) {
    const label = make('label', title + ' ');
    el.setAttribute('aria-label', title);
    label.append(el);
    box.append(label);
    return el;
  }
  const nameInput = labelControl(form, 'Name', make('input'));
  const parentPicker = labelControl(form, 'Parent', make('select'));
  const actions = make('div');
  form.append(actions);
  const add = make('button', 'New group'),
    remove = make('button', 'Remove group');
  const up = make('button', 'Move up'),
    down = make('button', 'Move down');
  const doneWithObject = make('button', 'Done');
  doneWithObject.onclick = () => dialog.close();
  actions.append(add, remove, up, down, doneWithObject);
  const collapsed = new Set();
  function openProperties(node) {
    select(node);
    dialog.showModal();
    nameInput.focus();
    nameInput.select();
  }
  dialog.onclose = () => {
    const active = tree.querySelector('[aria-pressed="true"]');
    (active || $('search')).focus();
  };
  const children = (id) => [...nodes.values()].filter((node) => node.parent === id);
  function refreshForm() {
    nameInput.value = current.name;
    parentPicker.replaceChildren(new Option('Scene root', ''));
    const excluded = new Set(branch(current));
    for (const node of nodes.values())
      if (!excluded.has(node)) parentPicker.add(new Option(node.name, node.id));
    parentPicker.value = current.parent || '';
    remove.disabled = !current.id.startsWith('group-');
    const siblings = children(current.parent);
    up.disabled = siblings[0] === current;
    down.disabled = siblings.at(-1) === current;
  }
  function renderTree() {
    tree.replaceChildren();
    const query = $('search').value.trim().toLowerCase();
    function append(parent, container) {
      for (const node of children(parent)) {
        if (query && !branch(node).some((n) => n.name.toLowerCase().includes(query))) continue;
        const row = make('div');
        row.className = 'tree-row scene-tree-row';
        row.classList.toggle('active', node === current);
        const nested = children(node.id);
        if (nested.length) {
          const expander = make('button', collapsed.has(node.id) && !query ? '▸' : '▾');
          expander.className = 'tree-toggle';
          expander.setAttribute('aria-label', 'Toggle ' + node.name);
          expander.setAttribute('aria-expanded', String(!!query || !collapsed.has(node.id)));
          expander.onclick = () => {
            if (collapsed.has(node.id)) collapsed.delete(node.id);
            else collapsed.add(node.id);
            renderTree();
          };
          row.append(expander);
        } else {
          const spacer = make('span');
          spacer.className = 'tree-spacer';
          row.append(spacer);
        }
        const button = make('button', node.name);
        button.dataset.objectId = node.id;
        button.className = 'tree-label';
        button.setAttribute('aria-pressed', String(node === current));
        button.onclick = () => {
          select(node);
          tree.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
        };
        button.draggable = true;
        button.title = 'Drag to move · Right-click or press F2 for object properties';
        button.oncontextmenu = (e) => {
          e.preventDefault();
          openProperties(node);
        };
        button.onkeydown = (e) => {
          if (e.key === 'F2' || e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
            e.preventDefault();
            openProperties(node);
          }
        };
        row.append(button);
        container.append(row);
        if (nested.length && (query || !collapsed.has(node.id))) {
          const body = make('div');
          body.className = 'tree-children';
          container.append(body);
          append(node.id, body);
        }
      }
    }
    append(null, tree);
    tree.append(rootDrop);
    refreshForm();
    $('count').textContent = nodes.size + (lockbox ? ' objects' : ' objects');
  }
  function moveInTree(node, parent, anchor = null, after = false) {
    if (anchor === node || branch(node).some((n) => n.id === parent)) return;
    const ordered = [...nodes.values()].filter((n) => n !== node);
    const index = anchor ? ordered.indexOf(anchor) + Number(after) : ordered.length;
    ordered.splice(index, 0, node);
    nodes.clear();
    for (const entry of ordered) nodes.set(entry.id, entry);
    node.parent = parent;
    collapsed.delete(parent);
    select(node);
    save();
  }
  parentPicker.onchange = () => moveInTree(current, parentPicker.value || null);
  const rootDrop = make('div', 'Drop at scene root');
  rootDrop.className = 'scene-root-drop';
  rootDrop.hidden = true;
  let draggedNode = null,
    indicator = null;
  function clearIndicator() {
    if (indicator) delete indicator.dataset.drop;
    indicator = null;
  }
  function endTreeDrag() {
    clearIndicator();
    draggedNode = null;
    rootDrop.hidden = true;
  }
  tree.ondragstart = (e) => {
    draggedNode = nodes.get(e.target.closest('[data-object-id]')?.dataset.objectId);
    if (!draggedNode) return;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', draggedNode.name);
    rootDrop.hidden = false;
  };
  function dropTarget(e) {
    if (!draggedNode) return null;
    const row = e.target.closest('.scene-tree-row');
    if (!row) return { el: rootDrop, zone: 'root', parent: null };
    const target = nodes.get(row.querySelector('[data-object-id]').dataset.objectId);
    const rect = row.getBoundingClientRect(),
      fraction = (e.clientY - rect.top) / rect.height;
    const zone = fraction < 0.25 ? 'before' : fraction > 0.75 ? 'after' : 'inside';
    const parent = zone === 'inside' ? target.id : target.parent;
    if (target === draggedNode || branch(draggedNode).some((n) => n.id === parent)) return null;
    return { el: row, zone, parent, anchor: zone === 'inside' ? null : target };
  }
  tree.ondragover = (e) => {
    const target = dropTarget(e);
    clearIndicator();
    if (!target) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    indicator = target.el;
    indicator.dataset.drop = target.zone;
  };
  tree.ondragleave = (e) => {
    if (!tree.contains(e.relatedTarget)) clearIndicator();
  };
  tree.ondragend = endTreeDrag;
  tree.ondrop = (e) => {
    const target = dropTarget(e),
      source = draggedNode;
    endTreeDrag();
    if (!target) return;
    e.preventDefault();
    moveInTree(source, target.parent, target.anchor, target.zone === 'after');
  };
  nameInput.onchange = () => {
    current.name = nameInput.value.trim() || current.name;
    select(current);
    save();
  };
  nameInput.onkeydown = (e) => {
    if (e.key === 'Enter') nameInput.blur();
  };
  add.onclick = () => {
    const group = addNode('group-' + crypto.randomUUID(), 'New group', [0, 0, 0]);
    group.parent = current.partIds.length ? current.parent : current.id;
    collapsed.delete(group.parent);
    $('search').value = '';
    select(group);
    save();
    nameInput.focus();
    nameInput.select();
  };
  remove.onclick = () => {
    if (!current.id.startsWith('group-')) return;
    const parent = current.parent;
    for (const child of children(current.id)) child.parent = parent;
    nodes.delete(current.id);
    select(nodes.get(parent) || (lockbox ? nodes.get('lockbox') : nodes.get('breadboard')));
    save();
  };
  function reorder(step) {
    const siblings = children(current.parent),
      other = siblings[siblings.indexOf(current) + step];
    if (!other) return;
    moveInTree(current, current.parent, other, step > 0);
  }
  up.onclick = () => reorder(-1);
  down.onclick = () => reorder(1);
  $('search').oninput = renderTree;
  shortcut.onclick = () => {
    const toggle = $('directoryToggle');
    if (toggle.offsetWidth && toggle.getAttribute('aria-expanded') === 'false') toggle.click();
    (tree.querySelector('[aria-pressed="true"]') || $('search')).focus();
  };

  const modes = make('div');
  modes.className = 'toolbar scene-modes';
  modes.setAttribute('role', 'group');
  modes.setAttribute('aria-label', 'Viewer mode');
  const modelMode = make('button', 'Model Viewer'),
    editMode = make('button', 'Assembly Layout');
  const printMode = make('button', '3D Print List');
  const surfaceMode = make('button', 'Surface Design'), surfacePanel = make('section');
  let modelCamera;
  const printList = make('section');
  modes.append(modelMode, editMode);
  panel.prepend(modes);
  const viewport = $('partViewer').parentElement,
    editor = make('section');
  editor.id = 'placementEditor';
  editor.hidden = true;
  editor.setAttribute('aria-label', 'Assembly Layout · top view');
  viewport.append(editor);
  const controls = make('div');
  controls.className = 'placement-controls';
  const picker = make('select');
  picker.setAttribute('aria-label', 'Object to move');
  controls.append(picker);
  const fields = ['X', 'Y', 'Z'].map((axis, i) => {
    const input = labelControl(controls, 'Δ' + axis + ' (mm)', make('input'));
    input.type = 'number';
    input.step = '0.01';
    input.onchange = () => {
      if (layoutItem && Number.isFinite(input.valueAsNumber)) {
        const target = [...layoutItem.position];
        target[i] = layoutItem.base[i] + input.valueAsNumber;
        move(target);
        framePlan();
        syncPlan();
        save();
      } else syncPlan();
    };
    input.onkeydown = (e) => {
      if (e.key === 'Enter') input.blur();
    };
    return input;
  });
  const reset = make('button', 'Reset position');
  controls.append(reset);
  const header = make('div');
  header.className = 'scene-layout-tools';
  const rotation = make('fieldset');
  rotation.className = 'scene-rotation';
  const rotationLegend = make('legend');
  rotation.append(rotationLegend);
  const cube = make('div');
  cube.className = 'scene-rotation-cube';
  const axisNames = ['X', 'Y', 'Z'];
  let rotationAxis = 2;
  const faces = axisNames.map((axis, i) => {
    const face = make('button');
    face.className = 'axis-' + axis.toLowerCase();
    face.onclick = () => {
      rotationAxis = i;
      syncPlan();
    };
    cube.append(face);
    return face;
  });
  const turns = make('div');
  turns.className = 'scene-rotation-actions';
  const rotateButtons = [-1, 1].map(sign => {
    const button = make('button', sign < 0 ? '−90°' : '+90°');
    button.onclick = () => {
      const axes = [...identity];
      const a = (rotationAxis + 1) % 3, b = (rotationAxis + 2) % 3;
      axes[a] = -sign * identity[b];
      axes[b] = sign * identity[a];
      rotate(axes);
    };
    turns.append(button);
    return button;
  });
  const resetRotation = make('button', 'Reset rotation');
  resetRotation.onclick = () => {
    if (!layoutItem) return;
    const inverse = [];
    layoutItem.orientation.forEach((axis, i) => {
      inverse[Math.abs(axis) - 1] = Math.sign(axis) * (i + 1);
    });
    rotate(inverse);
  };
  turns.append(resetRotation);
  rotation.append(cube, turns);
  header.append(controls, rotation);
  const stage = make('div');
  stage.className = 'placement-stage';
  const plane = make('div');
  plane.className = 'placement-plane scene-plane';
  stage.append(plane);
  const foot = make('div');
  foot.className = 'scene-plan-footer';
  const status = make('small', 'Drag a part or enter its offset in millimetres.');
  const done = make('button', 'Done editing');
  done.className = 'primary';
  foot.append(status, done);
  editor.append(header, stage, foot);
  let bounds,
    drag = null,
    frame = 0,
    layoutItem = null;
  const meshes = new Map(PARTS.map((p) => [p.id, p]));
  let refreshButtonWindow = () => {};
  let showPrintPreviews;
  if (lockbox) {
    const lidNode = nodes.get('LiftOffLid'), lid = meshes.get('LiftOffLid');
    const frameMesh = {vertices: lid.vertices, faces: lid.faces};
    const frameColors = lid.colors;
    function lidDownload(label) {
      if (scene.fixedPcbMount) {
        const link = make('a', label);
        const item = lockboxPrintList.find(part => part.id === 'LiftOffLid');
        link.download = item.file;
        link.href = PRODUCT_DATA.config.cadDirectory + 'print/' + item.file;
        return link;
      }
      const button = make('button', label);
      button.onclick = () => downloadLiftOffLid(lid);
      return button;
    }
    const download = lidDownload(caseBody ? 'Download electronics roof STL' :
      sliding ? 'Download rail housing STL' : 'Download lift-off lid STL');
    modelMode.after(printMode);
    printMode.after(surfaceMode);
    surfacePanel.id = 'pico-surface-editor';
    surfacePanel.hidden = true;
    surfacePanel.setAttribute('aria-label','Surface design controls');
    surfaceMode.setAttribute('aria-controls',surfacePanel.id);
    viewport.after(surfacePanel);
    surface.mount(surfacePanel,refreshSurface);
    drawSurfaceHandles = mountSurfaceHandles(view, lid, surface, () => designing);
    printList.id = 'lockbox-print-list';
    printList.className = 'print-list';
    printList.hidden = true;
    printMode.setAttribute('aria-controls', printList.id);
    modes.after(printList);
    const grid = make('div');
    grid.className = 'print-grid';
    const bundle = make('a', 'Download all STLs (ZIP) · reference layout');
    bundle.download = 'Pico-Lock-Box-Print-Files.zip';
    bundle.href = PRODUCT_DATA.config.cadDirectory + bundle.download;
    const heading = make('div');
    heading.className = 'print-list-heading';
    heading.append(make('h2', nodes.get('lockbox').name + ' · ' + lockboxPrintList.length + ' printed parts'), bundle);
    if (scene.fixedPcbMount) {
      const template = make('a', 'PCB mounting template (1:1 SVG)');
      template.download = 'Pico-Carrier-Mounting-Template.svg';
      template.href = PRODUCT_DATA.config.cadDirectory + template.download;
      const pcb = make('a', 'Editable PCB layout (KiCad)');
      pcb.download = 'Pico-Carrier.kicad_pcb';
      pcb.href = PRODUCT_DATA.config.cadDirectory + pcb.download;
      heading.append(template, pcb);
    }
    printList.append(heading);
    if (scene.fixedPcbMount) {
      if (scene.hornMotion) {
        if (caseBody) printList.append(make('p', 'Test the empty drawer in the cabinet first. Remove the roof to install the electronics.'));
        printList.append(make('p', 'Tap the two Ø1.6 mm servo pilots to M2 × 0.4. Raise the bare SG90 through the open underside a few millimetres toward the drawer opening, then slide the mounting ears toward the USB port until they meet the pillars. Fit an M2 × 6 mm socket-head screw through each ear and tighten with a short 1.5 mm hex key. Set the servo to 0° and fit the horn pointing toward the phone.'));
        printList.append(make('p', 'Fit the LCD before the PCB. Start 5 mm toward the button row and 12 mm toward the USB end from its final position. Lift the LCD past the rails, shift it toward the side wall, then slide it under the window and seat the bezel on the tape pads.'));
      }
      const mounting = 'Tap the four Ø2.5 mm PCB mounting holes in the housing to M3 × 0.5. Seat the PCB with its components facing the roof, then insert four M3 × 6 mm screws from the solder side.';
      if (caseBody) printList.append(make('p', 'Plug the LCD harness into J1 and the servo lead into J2 before seating the populated carrier. Face the Pico USB connector toward its opening. Route the servo lead along the roof, clear of the horn and drawer rails.'));
      printList.append(make('p', mounting));
      if (caseBody) {
        printList.append(make('p', 'Tap the four Ø2.5 mm case screw pilots in the roof to M3 × 0.5. Seat the roof on the cabinet and use a 2.5 mm hex key to fit four M3 × 8 mm socket-head screws. Two enter from the USB end. With the drawer removed, the other two enter upwards through the front brackets.'));
        printList.append(make('p', 'Fit two 12 × 8 mm adhesive glides under the drawer front, 3 mm thick including adhesive. Set them 0.5 mm back from the drawer face and align them with the cabinet floor notches. They support the tray on the tabletop when open.'));
      }
      if (sliding) printList.append(make('p', 'With the horn at 0°, slide the empty drawer in from the end opposite USB until it seats. Turn to 90° and gently pull to check the catch. Return to 0° and check that the drawer travels freely.'));
    }
    printList.append(grid);
    const printLid = lidDownload('Download STL');
    const previews = [];
    for (const item of lockboxPrintList) {
      const card = make('article'), canvas = make('canvas'), body = make('div'), actions = make('div');
      card.className = 'purchase-tile';
      body.className = 'purchase-body';
      actions.className = 'purchase-actions';
      canvas.id = 'print-preview-' + item.id;
      canvas.tabIndex = 0;
      canvas.setAttribute('aria-label', item.label + ' 3D preview. Drag or use arrow keys to rotate.');
      previews.push({canvas, part: meshes.get(item.id)});
      const action = item.id === 'LiftOffLid' ? printLid : make('a', 'Download STL');
      if (action !== printLid) {
        action.href = PRODUCT_DATA.config.cadDirectory + 'print/' + item.file;
        action.download = item.file;
      }
      action.setAttribute('aria-label', 'Download STL for ' + item.label);
      actions.append(make('span', 'Qty 1'), action);
      body.append(make('h3', item.label));
      if (sliding && item.id === 'ReceiverBase') {
        body.append(make('p', caseBody ? 'Print floor down. Insert through the front with the finger grip facing out.' :
          'Print floor down, with the runners facing up. Use the housing from the same ZIP.'));
      }
      if (item.id === caseBody) body.append(make('p', 'Print floor down. The open end faces the drawer front.'));
      if (sliding && item.id === 'LiftOffLid') {
        body.append(make('p', caseBody ? 'Print roof down. Fit the electronics to its underside before joining the roof to the case.' :
          'Print roof down, with the rail channels facing up. The STL is already oriented. Test the drawer in the empty housing before installing the electronics.'));
      }
      body.append(actions);
      card.append(canvas, body);
      grid.append(card);
    }
    showPrintPreviews = () => {
      for (const preview of previews) {
        if (!preview.view) {
          const view = new KitModelView(preview.canvas.id, 'print', null);
          if (preview.part.id === 'LiftOffLid') view.tilt = -.85;
          if (caseBody && [caseBody, 'ReceiverBase'].includes(preview.part.id)) view.yaw = -2.25;
          preview.canvas.onkeydown = event => {
            const delta = {ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,-1], ArrowDown: [0,1]}[event.key];
            if (!delta) return;
            event.preventDefault();
            orbitCadView(view, ...delta, .16);
            view.fit(false);
          };
          preview.view = view;
        }
        preview.view.studyParts = preview.part.id === 'LiftOffLid'
          ? [preview.part, ...dialParts, ...badgePaint]
          : preview.part.id==='Cap4' ? [preview.part,...capPaint] : [preview.part];
        preview.view.fit(false);
      }
    };
    const warning = make('output');
    warning.setAttribute('aria-live', 'polite');
    modes.append(warning);
    controls.append(download);
    const hats = make('a', 'Download four button posts (STL)');
    hats.href = PRODUCT_DATA.config.cadDirectory + 'Pico-Button-Hats.zip';
    hats.download = 'Pico-Button-Hats.zip';
    controls.append(hats);
    function rebuildLid(centers) {
      Object.assign(lid, lidWithButtonHoles(frameMesh, lockboxWindow, centers));
      lid.colors = frameColors.concat(Array(lid.faces.length-frameColors.length).fill(lid.baseColor || frameColors[0]));
      highlightCache.delete(lid);
    }
    const referenceCenters = [1,2,3,4].map(i => nodes.get('button-' + i).base.slice(0,2));
    rebuildLid(referenceCenters);
    let lastPattern;
    refreshButtonWindow = () => {
      if (scene.fixedPcbMount) return;
      const centers = [];
      let facingError = '';
      for (let i = 1; i <= 4; i++) {
        const button = nodes.get('button-' + i), cap = nodes.get('Cap' + i);
        // Express the switch centre in the one-piece lid's coordinate system.
        const local = [...lidNode.base];
        for (let axis = 0; axis < 3; axis++) {
          const signed = lidNode.orientation[axis];
          local[Math.abs(signed)-1] += Math.sign(signed)*(button.position[axis]-lidNode.position[axis]);
        }
        centers.push(local.slice(0,2).map(round));
        const vertical = lidNode.orientation.findIndex(a => Math.abs(a) === 3);
        if (button.orientation[vertical] !== lidNode.orientation[vertical]) {
          facingError = 'B' + i + ' must face the roof.';
        }
        updateTransform({...cap, position:worldPoint(button, cap.base), orientation:button.orientation});
      }
      const pattern = JSON.stringify([centers,facingError]);
      if (pattern === lastPattern) return;
      lastPattern = pattern;
      try {
        if (facingError) throw Error(facingError);
        rebuildLid(centers);
        warning.textContent = '';
        printLid.disabled = download.disabled = false;
      } catch (error) {
        warning.textContent = 'Lid preview shows the last valid layout. ' + error.message;
        printLid.disabled = download.disabled = true;
      }
    };
    refreshButtonWindow();
  }
  function footprint(node) {
    const mesh = meshes.get(node.partIds[0]),
      [x, y] = node.position;
    if (!mesh) return { x: x - 3, y: y + 3, w: 6, h: 6 };
    // A quarter turn permutes the bounds axes, so opposite corners suffice.
    const low = worldPoint(node, mesh.bounds.slice(0, 3));
    const high = worldPoint(node, mesh.bounds.slice(3));
    return { x: Math.min(low[0], high[0]), y: Math.max(low[1], high[1]),
      w: Math.abs(high[0] - low[0]), h: Math.abs(high[1] - low[1]) };
  }
  function framePlan() {
    const shapes = [...footprints.keys()].map(footprint);
    if (!shapes.length) return;
    const left = Math.min(...shapes.map((p) => p.x)) - 12,
      top = Math.max(...shapes.map((p) => p.y)) + 12;
    bounds = {
      left,
      top,
      w: Math.max(...shapes.map((p) => p.x + p.w)) - left + 12,
      h: top - Math.min(...shapes.map((p) => p.y - p.h)) + 12,
    };
    plane.style.setProperty('--ratio', bounds.w / bounds.h);
  }
  const footprints = new Map();
  function fixedFootprint(node) {
    return fixedPcbParts.size > 0 && node && branch(node).some(part => fixedPcbParts.has(part.id));
  }
  function syncPlan() {
    const fixed = fixedFootprint(layoutItem);
    fields.forEach((field, i) => {
      field.disabled = !layoutItem || fixed;
      field.value = layoutItem ? round(layoutItem.position[i] - layoutItem.base[i]) : '';
    });
    picker.disabled = !layoutItem;
    reset.disabled = !layoutItem || fixed;
    picker.value = layoutItem?.id ?? '';
    rotation.disabled = !layoutItem || fixed;
    status.textContent = fixed ? 'This position is fixed by the PCB mounting holes and component footprints.'
      : layoutItem ? 'Drag a part or enter its offset in millimetres.'
      : 'Drag an object under ' + layoutRoot.name + ' in the hierarchy to edit its position.';
    rotationLegend.textContent = 'Rotate object · ' + axisNames[rotationAxis] + ' axis';
    const orientation = layoutItem?.orientation ?? identity;
    faces.forEach((face, i) => {
      const local = orientation[i];
      face.textContent = (local < 0 ? '−' : '+') + axisNames[Math.abs(local) - 1];
      face.setAttribute('aria-pressed', String(i === rotationAxis));
      face.title = 'Select assembly ' + axisNames[i] + ' axis (object ' + face.textContent + ')';
      face.setAttribute('aria-label', face.title);
    });
    rotateButtons.forEach((button, i) => {
      button.title = 'Rotate ' + (layoutItem?.name ?? 'object') + ' by ' +
        (i ? '+90' : '−90') + '° around assembly ' + axisNames[rotationAxis];
    });
    resetRotation.disabled = orientation.every((axis, i) => axis === identity[i]);
    for (const [node, el] of footprints) {
      const { x, y, w, h } = footprint(node);
      // Mark the local +Y edge so a half turn is visible even on a square part.
      const [axisX, axisY] = node.orientation;
      el.dataset.forward = ({2: 'right', '-2': 'left'})[axisX] ||
        ({2: 'top', '-2': 'bottom'})[axisY] || '';
      Object.assign(el.style, {
        left: ((x - bounds.left) / bounds.w) * 100 + '%',
        top: ((bounds.top - y) / bounds.h) * 100 + '%',
        width: (w / bounds.w) * 100 + '%',
        height: (h / bounds.h) * 100 + '%',
      });
      el.setAttribute('aria-pressed', String(node === layoutItem));
    }
  }
  function move(position) {
    if (!editing || !footprints.has(layoutItem)) return;
    const delta = position.map((v, i) => v - layoutItem.position[i]);
    for (const node of branch(layoutItem)) {
      node.position = node.position.map((v, i) => round(v + delta[i]));
      updateTransform(node);
    }
    refreshButtonWindow();
    syncPlan();
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        view.draw();
        if (!editing) detail.fit(false);
      });
  }
  function rotate(axes) {
    if (!editing || !footprints.has(layoutItem)) return;
    const pivot = [...layoutItem.position];
    for (const node of branch(layoutItem)) {
      if (node !== layoutItem) {
        const relative = node.position.map((v, i) => v - pivot[i]);
        node.position = orient(relative, axes).map((v, i) => round(v + pivot[i]));
      }
      node.orientation = orient(node.orientation, axes);
      updateTransform(node);
    }
    refreshButtonWindow();
    framePlan();
    syncPlan();
    view.draw();
    save();
  }
  function rebuildPlan() {
    plane.replaceChildren();
    picker.replaceChildren();
    footprints.clear();
    const descendants = branch(layoutRoot).slice(1);
    if (!descendants.includes(layoutItem)) layoutItem = descendants[0] ?? null;
    stage.hidden = !descendants.length;
    for (const node of descendants) {
      picker.add(new Option(node.name, node.id));
      const el = make('button');
      el.className = 'placement-item scene-footprint';
      el.dataset.objectId = node.id;
      el.title = node.name;
      el.setAttribute('aria-label', node.name);
      if (!node.partIds.length) el.classList.add('scene-anchor');
      el.append(make('span', node.shortLabel || (node.partIds.length ? node.name : '+')));
      // Stacked parts stay individually reachable from the picker and from the drawing.
      el.style.zIndex = node.id === (scene.fixedPcbMount || 'breadboard') ? 0 : node.partIds.length ? 2 : 3;
      plane.append(el);
      footprints.set(node, el);
      el.onclick = () => selectLayoutItem(node);
      el.onpointerdown = (e) => {
        if (e.button !== 0 || drag) return;
        selectLayoutItem(node);
        if (fixedFootprint(node)) return;
        drag = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          start: [...node.position],
          rect: plane.getBoundingClientRect(),
        };
        el.setPointerCapture(e.pointerId);
      };
      el.onpointermove = (e) => {
        if (!drag || e.pointerId !== drag.id || layoutItem !== node) return;
        const dx = ((e.clientX - drag.x) * bounds.w) / drag.rect.width,
          dy = ((drag.y - e.clientY) * bounds.h) / drag.rect.height;
        move([drag.start[0] + dx, drag.start[1] + dy, drag.start[2]]);
      };
      el.onpointerup = (e) => {
        if (drag?.id !== e.pointerId) return;
        drag = null;
        framePlan();
        syncPlan();
        save();
      };
      el.onlostpointercapture = () => {
        if (drag && layoutItem === node) {
          const start = drag.start;
          drag = null;
          move(start);
        }
      };
    }
    framePlan();
    syncPlan();
  }
  function selectLayoutItem(node) {
    if (!footprints.has(node)) return;
    layoutItem = node;
    syncPlan();
  }
  picker.onchange = () => selectLayoutItem(nodes.get(picker.value));
  reset.onclick = () => {
    if (layoutItem) {
      move(layoutItem.base);
      framePlan();
      syncPlan();
      save();
    }
  };
  function updateSelectionHighlight() {
    const plainAssembly = lockbox && !editing &&
      (current === layoutRoot || (current.id === 'lockbox' && !seeThrough));
    selected = { title: current.name,
      parts: plainAssembly ? [] : selection.filter(part => part.id !== 'lcd1602') };
  }
  function select(node, mode = editing && node === layoutRoot ? 'layout' : 'model') {
    current = node;
    if (lockbox && !sliding) movingParts = new Set(branch(nodes.get(closure.group)).flatMap(n => n.partIds));
    editMode.hidden = node !== layoutRoot;
    editing = mode === 'layout' && !editMode.hidden;
    const printing = lockbox && mode === 'print', wasDesigning = designing;
    if (lockbox) {
      designing = mode === 'surface';
      surfacePanel.hidden = !designing;
      viewport.hidden = designing;
      if (designing && !wasDesigning) {
        modelCamera = {yaw:view.yaw, tilt:view.tilt, zoom:view.zoom, seeThrough};
        view.yaw = Math.PI/2;
        view.tilt = Math.PI/2;
        seeThrough = false;
      } else if (!designing && wasDesigning) {
        view.yaw = modelCamera.yaw;
        view.tilt = modelCamera.tilt;
        view.zoom = modelCamera.zoom;
        seeThrough = modelCamera.seeThrough;
      }
      card.querySelector('button[aria-pressed]').hidden = designing;
      printList.hidden = !printing;
      card.closest('.viewports').hidden = printing;
      panel.querySelector('.box-simulator').hidden = printing;
    }
    editor.hidden = !editing;
    detailTools.hidden = editing || designing;
    for (const button of modes.querySelectorAll('button')) {
      const active = button === (printing ? printMode : designing ? surfaceMode : editing ? editMode : modelMode);
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    for (const sibling of viewport.children) if (sibling !== editor) sibling.inert = editing;
    const ids = new Set(branch(node).flatMap((n) => n.partIds));
    selection = PARTS.filter((p) => ids.has(p.id));
    updateSelectionHighlight();
    view.marker.hidden = detail.marker.hidden = selection.length > 0;
    $('detailTitle').textContent = designing ? 'Surface Design' : editing ? layoutRoot.name + ' · top view' : node.name;
    renderTree();
    if (printing) {
      showPrintPreviews();
      return;
    }
    if (editing) rebuildPlan();
    if (designing) view.fit();
    else if (wasDesigning) view.fit(false);
    else view.draw();
    if (!editing && !designing) detail.fit();
  }
  editMode.onclick = () => select(current, 'layout');
  printMode.onclick = () => select(current, 'print');
  surfaceMode.onclick = () => select(nodes.get('lockbox'), 'surface');
  modelMode.onclick = done.onclick = () => select(current, 'model');
  view.reset();
  if (lockbox) setCadView(detail, CAD_VIEWS.top.direction);
  select(current, lockbox && initialMode === 'surface-design' ? 'surface' :
    lockbox && initialMode === 'print-list' ? 'print' : 'model');
})();

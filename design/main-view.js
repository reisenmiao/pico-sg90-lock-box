(() => {
  const scene = PRODUCT_DATA.scene;
  const closure = scene.closure || (scene.lidGroup && {
    type: 'lift', group: scene.lidGroup, direction: [0,0,1], travel: scene.liftTravel
  });
  const lockbox = !!closure;
  const sliding = closure?.type === 'slide';
  const caseBody = closure?.caseBody;
  const openBottom = closure?.openBottom;
  const fixedShell = Boolean(caseBody || openBottom);
  const opensRight = sliding && closure.direction[1] === -1;
  // Frame the controls with B1 on the left and the drawer opening on the right.
  const assemblyViewDirection = opensRight ? [-1.15, -.45, 1.65] : [1.05, .85, .95];
  function assemblyMembers(rootId) {
    const members = new Set(rootId ? [rootId] : []);
    for (const id of members) {
      for (const item of scene.objects) if (item.parent === id) members.add(item.id);
    }
    return members;
  }
  const boardIds = scene.fixedPcbMounts || [];
  const fixedPcbParts = new Set(boardIds.flatMap(id => [...assemblyMembers(id)]));
  const headerIds = new Set(boardIds.includes('carrier') ? lockboxPCBSpec.boards[0].connectors.map(c => c.id) : []);
  // Physical attachments keep their CAD pose relative to the installed assembly,
  // even when a user organizes the parts tree differently.
  const mountOwner = new Map();
  for (const board of boardIds) {
    for (const part of assemblyMembers(board)) if (part !== board) mountOwner.set(part, board);
  }
  for (const id of headerIds) mountOwner.set(id+'-lead', id);
  if (boardIds.includes('carrier')) {
    for (const {id} of scene.objects) {
      if (/^(Cap|PcbScrew)[1-4]$/.test(id) || ['UsbCable','UsbMicroPlug','UsbMicroNose'].includes(id))
        mountOwner.set(id, 'carrier');
      else if (/^LcdScrew[1-4]$/.test(id)) mountOwner.set(id, 'lcd1602');
    }
  }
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
  function unorient(vector, axes) {
    const result = [];
    axes.forEach((axis,i) => { result[Math.abs(axis)-1] = Math.sign(axis)*vector[i]; });
    return result;
  }
  const headerRotations = [identity, [-2,1,3], [-1,-2,3], [2,-1,3]];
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
    const node = { id, name, cadName:name, base, position: [...base], orientation: identity, parent: null, partIds };
    nodes.set(id, node);
    return node;
  }
  for (const item of scene.objects) {
    const node = addNode(item.id, item.name, item.position, item.partIds);
    if (headerIds.has(item.id)) {
      node.headerOffset = [0,0];
      node.headerTurn = 0;
    }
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
  function alignMountedParts() {
    for (const [partId, ownerId] of mountOwner) {
      const part = nodes.get(partId), owner = nodes.get(ownerId);
      const local = [...part.base];
      if (part.headerOffset) {
        local[0] += part.headerOffset[0];
        local[1] += part.headerOffset[1];
      }
      part.position = worldPoint(owner, local);
      part.orientation = part.headerOffset ? orient(headerRotations[part.headerTurn],owner.orientation) : owner.orientation;
    }
  }
  if (Array.isArray(saved)) {
    for (const row of saved) {
      if (!row || typeof row.id !== 'string' || typeof row.name !== 'string' || !row.name.trim())
        continue;
      let node = nodes.get(row.id);
      if (!node && row.id.startsWith('group-')) node = addNode(row.id, row.name, [0, 0, 0]);
      if (!node) continue;
      if (node.headerOffset && Array.isArray(row.headerOffset) && row.headerOffset.length === 2 && row.headerOffset.every(Number.isFinite)
          && Number.isInteger(row.headerTurn) && row.headerTurn >= 0 && row.headerTurn < 4) {
        node.headerOffset = [...row.headerOffset];
        node.headerTurn = row.headerTurn;
      }
      const savedFactoryName = row.cadName ?? previous?.factoryNames?.[node.id] ?? scene.previousFactoryNames?.[node.id];
      if (row.name !== savedFactoryName &&
          (node.id !== 'empty-object' || row.name !== 'Empty Object')) node.name = row.name;
      if ((revisionDraft || previousDraft) && validOrientation(row.orientation)) node.orientation = row.orientation;
      if ((revisionDraft || previousDraft) && isPosition(row.position)) {
        node.position = [...row.position];
        const adopted = previous?.adoptedPlacements?.[node.id];
        const oldMount = isPosition(row.cadPosition) ? row.cadPosition : previousDraft &&
          (adopted?.pivot ?? previous?.mountXYZ?.[node.id] ?? (previous?.mountXY ?? scene.previousMountXY)?.[node.id]);
        if (adopted) {
          const edited = row.position.some((n,i) => Math.abs(n-oldMount[i]) > .005) ||
            node.orientation.some((axis,i) => axis !== identity[i]);
          if (edited) {
            // An edited layout specifies a physical pose. Preserve it relative
            // to the last factory pivot, including drafts with still older CAD datums.
            const shift = orient(adopted.pivot.map((n,i) => n-oldMount[i]), node.orientation);
            node.position = row.position.map((n,i) => round(n+shift[i]));
            node.orientation = orient(adopted.previousAxes, node.orientation);
          } else node.position = [...node.base];
        } else if (oldMount && oldMount.some((n,i)=>n !== node.base[i])) {
          const delta = node.base.map((n, i) => oldMount[i] === undefined ? 0 : n-oldMount[i]);
          const shift = orient(delta, validOrientation(row.orientation) ? row.orientation : identity);
          node.position = node.position.map((v, i) => round(v + shift[i]));
        }
        if (previousDraft && !isPosition(row.cadPosition) && previous.mountZ && Object.hasOwn(previous.mountZ, node.id)) {
          node.position[2] += node.base[2] - previous.mountZ[node.id];
        }
      }
      // Restore sibling order as well as the names and positions.
      nodes.delete(node.id);
      nodes.set(node.id, node);
    }
    for (const row of saved) {
      const node = nodes.get(row?.id);
      let parent = nodes.get(row?.parent);
      if (boardIds.length && parent?.id === 'lid-group' && /^ServoScrew[12]$/.test(row.id) &&
          (row.cadName ?? row.name).includes('SG90 clamp screw')) parent = nodes.get('sg90');
      if (!revisionDraft && boardIds.length) {
        if (scene.mergedPartIds?.[row?.parent]) parent = nodes.get(scene.mergedPartIds[row.parent]);
        if (row?.parent === 'UsbCJack' && ['UsbMicroPlug','UsbMicroNose'].includes(row.id)) parent = nodes.get('UsbCable');
      }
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
    // Independent placements of the former boards must now follow one rigid PCB.
    if (scene.mergedPartIds && !previous?.adoptedPlacements) {
      const shell = nodes.get('LiftOffLid');
      for (const id of [...fixedPcbParts,'Cap1','Cap2','Cap3','Cap4']) {
        const node = nodes.get(id);
        node.position = worldPoint(shell,node.base);
        node.orientation = shell.orientation;
      }
    }
  }
  alignMountedParts();
  const layoutRoot = nodes.get('empty-object');
  let movingParts = new Set(), openingDistance = 0, servoAngle = 0;
  let pressedKey = 0;
  const controlKeys = new Map([1,2,3,4].flatMap(key => [['Cap'+key,key], ['button-'+key,key]]));
  if (sliding) {
    // The drawer rails define the physical motion even if the user regroups parts.
    const drawer = assemblyMembers(closure.group);
    movingParts = new Set(scene.objects.filter(item => drawer.has(item.id)).flatMap(item => item.partIds));
  }
  // The kit mounts on orthogonal axes. Rotate the horn in the
  // plane perpendicular to the installed shaft, before applying user placement.
  const shaft = scene.hornMotion ?? (lockbox && {pivot: [...scene.hornPivot, 0], axis: [0,0,-1]});
  const shaftAxis = lockbox ? shaft.axis.findIndex(component => component !== 0) : 2;
  const armU = (shaftAxis+1)%3, armV = (shaftAxis+2)%3;
  const initialQuery = new URLSearchParams(location.search);
  const initialMode = initialQuery.get('view');
  let armCos = 1, armSin = 0, seeThrough = fixedShell && ['transparent', 'layout'].includes(initialMode);
  function inkColor(key) { return surface.rgb(surface.dialColor(key)); }
  let dialParts = [], dialBands = [], badgePaint = [], capPaint = [], refreshSurface;
  let drawSurfaceHandles, buttonGuide;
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
          [...nodes.values()].map(({ id, name, cadName, base, position, orientation, parent, headerOffset, headerTurn }) => ({
            id,
            name,
            position,
            orientation,
            parent,
            cadName,
            cadPosition:base,
            headerOffset,
            headerTurn,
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
  const hatControl = make('label'), showHat = make('input');
  if (boardIds.length) {
    hatControl.hidden = true;
    showHat.type = 'checkbox';
    showHat.checked = true;
    hatControl.append(showHat, ' Show fitted hat');
    detailTools.append(hatControl);
    showHat.onchange = () => detail.fit();
  }
  const showMaterial = lockbox && mountPartMaterials(() => nodes.values(), node => node.name);
  $('partViewer').setAttribute('aria-label', 'Selected object · drag to rotate and scroll to zoom');
  let current = lockbox ? nodes.get('lockbox') : layoutRoot,
    selection = [],
    editing = false, designing = false;
  let layoutTransparency = true;
  const shellTransparent = () => editing ? layoutTransparency : seeThrough;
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
      if (this.kind === 'detail' && showHat.checked && !hatControl.hidden) {
        const hat = meshes.get('Cap' + controlKeys.get(current.id));
        if (hat && !parts.includes(hat)) parts = parts.concat(hat);
      }
      if (capPaint.length && parts.some(p=>p.id==='Cap4')) parts=parts.concat(capPaint);
      if (!lockbox || !parts.some(p => p.id === 'LiftOffLid')) return parts;
      return parts.concat(dialParts, badgePaint);
    }
    partOpacity(part) {
      if (shellTransparent() && (this.kind === 'full' || current.id === 'lockbox') && this.exteriorSkin(part)) return .15;
      return part.opacity ?? 1;
    }
    exteriorSkin(part) {
      // The nested tray stays visible inside the transparent stationary case.
      if (fixedShell && part.id === 'ReceiverBase') return null;
      return part.outerSkin || (part.id === 'UsbCableGate' ? part : null);
    }
    reset() {
      if (fixedShell && this.kind === 'full') {
        setCadView(this, assemblyViewDirection);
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
      if (pressedKey && controlKeys.get(part.id) === pressedKey &&
          (!part.plungerVertices || part.plungerVertices.has(vertex))) {
        vertex = [vertex[0], vertex[1], vertex[2] - scene.buttonTravel];
      }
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
  let openSpringTip;
  function springTipButton() {
    const button = make('button', 'Show spring tip in 3D');
    button.setAttribute('aria-haspopup', 'dialog');
    button.onclick = () => {
      if (!openSpringTip) openSpringTip = createSpringTipInspection(meshes.get('LiftOffLid'), make);
      openSpringTip();
    };
    return button;
  }
  if (lockbox) {
    const reveal = make('button', 'Transparent shell');
    reveal.setAttribute('aria-pressed', String(seeThrough));
    reveal.classList.toggle('active', seeThrough);
    reveal.onclick = () => {
      if (editing) layoutTransparency = !layoutTransparency;
      else seeThrough = !seeThrough;
      reveal.setAttribute('aria-pressed', String(shellTransparent()));
      reveal.classList.toggle('active', shellTransparent());
      updateSelectionHighlight();
      view.draw();
      if (!editing) detail.draw();
    };
    buttonGuide = make('span', 'Click a button · Drag to rotate');
    buttonGuide.className = 'model-button-guide';
    card.querySelector('.toolbar').append(reveal, buttonGuide);
    if (PRODUCT_DATA.config.version === 'pico-lockbox-pcb') card.querySelector('.toolbar').append(springTipButton());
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
    if (fixedShell) {
      open.title = opensRight ? 'With B1 through B4 from left to right, pull the unlocked phone drawer out to the right.' :
        'Pull the unlocked drawer towards the front of the cabinet.';
      close.title = openBottom ? 'Push past the click until the drawer reaches its stop.' :
        'Slide the drawer along its rails until it reaches the stops.';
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
    const timerStatus = make('span');
    timerStatus.className = 'pico-timer-status';
    timerStatus.title = 'Click the four roof buttons, or focus the model and press 1–4 for Unit, Increase, Decrease and Start.';
    simulator.append(timerStatus);
    panel.append(simulator);
    const lcd = PARTS.find(part => part.id === 'lcd1602');
    const unitNames = ['minutes', 'hours', 'days'], unitSteps = [1, 60, 1440];
    const maxMinutes = 365 * 24 * 60;
    let minutes = 1, unit = 0, confirmAt = 0, unlockAt = 0, tick = 0, lastDisplay = '';
    function updateTimerDisplay(now) {
      const manual = !unlockAt && servoAngle > 0;
      const locked = servoAngle >= scene.servoAngles.lock;
      const seconds = unlockAt ? Math.max(0, Math.ceil((unlockAt-now)/1000)) : minutes*60;
      const clock = [Math.floor(seconds/3600)%24, Math.floor(seconds/60)%60, seconds%60]
        .map(n => String(n).padStart(2,'0')).join(':');
      const remaining = String(Math.floor(seconds/86400)).padStart(3) + 'd ' + clock;
      const row = confirmAt ? 'Locks in '+Math.max(0,Math.ceil((confirmAt-now)/1000))+' s' :
        manual ? '    --:--:--' : remaining;
      const hint = confirmAt ? row+' · Press any key to cancel' : manual ? 'Manual servo control' :
        row.trim()+' · Adjust '+unitNames[unit]+(openingDistance ? (sliding ? ' · Close drawer to start' : ' · Seat lid to start') : '');
      timerStatus.textContent = hint;
      const statusLine = (locked ? 'Locked   ' : 'Unlocked ')+'≡ + - 🔒';
      const cursor = confirmAt || manual ? -1 : [9,6,2][unit];
      const signature = statusLine+row+cursor;
      if (signature === lastDisplay) return false;
      lastDisplay = signature;
      lcd.writeDisplay?.([statusLine,row],cursor);
      return true;
    }
    function drawControls() {
      if (!document.hidden && view.canvas.offsetWidth) view.draw();
      if (!document.hidden && !editing && !designing && detail.canvas.offsetWidth) detail.draw();
    }
    function cancelTimer() {
      clearTimeout(tick);
      confirmAt = unlockAt = 0;
    }
    function advanceTimer(redraw = false) {
      clearTimeout(tick);
      const now = performance.now();
      let angle;
      if (confirmAt && now >= confirmAt) {
        unlockAt = confirmAt + minutes*60000;
        confirmAt = 0;
        unit = 0;
        angle = scene.servoAngles.lock;
      }
      if (unlockAt && now >= unlockAt) {
        unlockAt = 0;
        angle = 0;
      }
      if (angle !== undefined) pose(openingDistance,angle);
      else if (updateTimerDisplay(now) || redraw) drawControls();
      const deadline = confirmAt || unlockAt;
      if (deadline) {
        const remaining = deadline-now;
        tick = setTimeout(advanceTimer, remaining-(Math.ceil(remaining/1000)-1)*1000);
      }
    }
    function activateKey(key) {
      const now = performance.now();
      if (confirmAt) {
        cancelTimer();
      } else if (unlockAt || servoAngle === 0) {
        if (key === 1) unit = (unit+1)%3;
        if (key === 2 && unlockAt) unlockAt = Math.min(now + maxMinutes*60000, unlockAt + unitSteps[unit]*60000);
        if (key === 2 && !unlockAt) minutes = Math.min(maxMinutes, minutes+unitSteps[unit]);
        if (key === 3 && !unlockAt) minutes = Math.max(1, minutes-unitSteps[unit]);
        if (key === 4 && !unlockAt && !openingDistance) confirmAt = now+5000;
      }
      advanceTimer(true);
    }
    let capFinish;
    const buttons = {
      idFor(part, faceIndex) {
        if (editing || designing) return;
        if (part.plungerFaces && faceIndex !== undefined &&
            (faceIndex < part.plungerFaces[0] || faceIndex >= part.plungerFaces[1])) return;
        return controlKeys.get(part.id);
      },
      press(key) {
        if (pressedKey) buttons.release(pressedKey,false);
        pressedKey = key;
        const cap = PARTS.find(part => part.id === 'Cap'+key);
        capFinish = cap.colors;
        cap.colors = capFinish.map(rgb => rgb.map(value => .28 + .72*value));
        drawControls();
      },
      release(key, activate) {
        if (pressedKey !== key) return;
        PARTS.find(part => part.id === 'Cap'+key).colors = capFinish;
        pressedKey = 0;
        if (activate && !editing && !designing) activateKey(key);
        else drawControls();
      }
    };
    for (const model of [view, detail]) {
      model.buttonControls = buttons;
      const canvas = model.canvas;
      canvas.tabIndex = 0;
      canvas.setAttribute('aria-label', canvas.getAttribute('aria-label') + '. Click a roof button or press 1–4 for Unit, Increase, Decrease or Start.');
      canvas.title = timerStatus.title;
      let keyboardKey = 0;
      canvas.addEventListener('keydown', event => {
        const key = Number(event.key);
        if (event.ctrlKey || event.altKey || event.metaKey || event.repeat || key < 1 || key > 4 ||
            !model.visible().some(part => buttons.idFor(part) === key)) return;
        event.preventDefault();
        keyboardKey = key;
        buttons.press(key);
      });
      canvas.addEventListener('keyup', event => {
        if (!keyboardKey || Number(event.key) !== keyboardKey) return;
        buttons.release(keyboardKey,true);
        keyboardKey = 0;
      });
      canvas.addEventListener('blur', () => {
        if (keyboardKey) buttons.release(keyboardKey,false);
        keyboardKey = 0;
      });
    }
    function pose(opening, requestedAngle) {
      if (opening > 0) requestedAngle = 0;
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
      lock.disabled = servoControl.disabled || (locked && !beyondTravel);
      unlock.disabled = servo === 0;
      const latchState = locked ? 'Locked' : servo === 0 ? 'Unlocked' : 'Partial travel';
      const closureState = sliding
        ? (opening ? 'Drawer open ' + opening + ' mm' : 'Drawer seated · Spring catch engaged')
        : (opening ? 'Lid raised ' + opening + ' mm' : 'Lid seated');
      state.textContent = (beyondTravel ? 'Dial preview ' + requestedAngle + '° · ' : '') +
        latchState + ' · Installed horn ' + servo + '° · ' + closureState;
      updateTimerDisplay(performance.now());
      view.fit(false);
      if (!editing && !designing) detail.fit(false);
    }
    function setOpening(distance) {
      if (distance !== openingDistance && confirmAt) cancelTimer();
      pose(servoAngle === 0 ? distance : openingDistance, servoControl.valueAsNumber);
    }
    function setServo(angle) {
      cancelTimer();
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
          if (inspectorMode.classList.contains('active')) setViewLink('parts-inspector', node.id);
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
    $('partsInspectorMode').click();
    (tree.querySelector('[aria-pressed="true"]') || $('search')).focus();
  };

  const modes = make('div');
  modes.className = 'toolbar scene-modes';
  modes.setAttribute('role', 'group');
  modes.setAttribute('aria-label', 'Viewer mode');
  const modelMode = $('modelViewMode'), inspectorMode = $('partsInspectorMode');
  const mainMode = make('button', 'Main View');
  const editMode = make('button', 'Assembly Layout');
  const printMode = make('button', '3D Print List');
  const surfaceMode = make('button', 'Surface Design'), surfacePanel = make('section');
  let modelCamera;
  const printList = make('section');
  modes.append(editMode);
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
  const partPicker = labelControl(controls, 'Part', picker).parentElement;
  partPicker.className = 'scene-part-picker';
  picker.setAttribute('aria-label', 'Object to move');
  const fields = ['X', 'Y', 'Z'].map((axis, i) => {
    const input = labelControl(controls, 'Δ' + axis + ' (mm)', make('input'));
    input.type = 'number';
    input.step = '0.01';
    input.onchange = () => {
      if (layoutItem && Number.isFinite(input.valueAsNumber)) {
        if (layoutItem.headerOffset) {
          const offset = [...layoutItem.headerOffset];
          offset[i] = input.valueAsNumber;
          placeHeader(offset,layoutItem.headerTurn);
        } else {
          const target = [...layoutItem.position];
          target[i] = layoutItem.base[i] + input.valueAsNumber;
          move(target);
        }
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
      if (layoutItem?.headerOffset) {
        placeHeader(layoutItem.headerOffset,(layoutItem.headerTurn + sign + 4) % 4);
        framePlan(); syncPlan(); save();
        return;
      }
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
    if (layoutItem.headerOffset) {
      placeHeader(layoutItem.headerOffset,0);
      framePlan(); syncPlan(); save();
      return;
    }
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
  function drawHeaderPads() {
    const board = meshes.get('carrier');
    const drawn = board.drawConnectors((id,point) => {
      const node = nodes.get(id);
      if (!node?.headerOffset) return point;
      const [x,y] = orient([point[0]-node.base[0],point[1]-node.base[1],0], headerRotations[node.headerTurn]);
      return [node.base[0]+x+node.headerOffset[0],node.base[1]+y+node.headerOffset[1]];
    });
    if (drawn) highlightCache.delete(board);
    return drawn;
  }
  if ([...headerIds].some(id => {
    const node = nodes.get(id);
    return node.headerTurn || node.headerOffset.some(Boolean);
  }) && !drawHeaderPads()) {
    // An older draft can put pads outside a revised board outline.
    for (const id of headerIds) {
      const n = nodes.get(id);
      n.headerOffset = [0,0]; n.headerTurn = 0;
    }
    alignMountedParts();
    for (const node of nodes.values()) updateTransform(node);
  }
  let refreshButtonWindow = () => {};
  let showPrintPreviews;
  if (lockbox) {
    const lidNode = nodes.get('LiftOffLid'), lid = meshes.get('LiftOffLid');
    const frameMesh = {vertices: lid.vertices, faces: lid.faces};
    const frameColors = lid.colors;
    function lidDownload(label) {
      const {file} = lockboxPrintList.find(part => part.id === 'LiftOffLid');
      if (boardIds.length) {
        const link = make('a', label);
        link.download = file;
        link.href = PRODUCT_DATA.config.cadDirectory + 'print/' + file;
        return link;
      }
      const button = make('button', label);
      button.onclick = () => downloadLiftOffLid(lid, file);
      return button;
    }
    const download = lidDownload(openBottom ? 'Download reference upper shell STL' : caseBody ? 'Download electronics roof STL' :
      sliding ? 'Download rail housing STL' : 'Download lift-off lid STL');
    editMode.before(mainMode, printMode);
    printMode.after(surfaceMode);
    if (PRODUCT_DATA.config.phoneLimit) {
      const size = PRODUCT_DATA.config.phoneLimit.join(' × ');
      modes.append(make('small', `Maximum phone size ${size} mm (L × W × T), including case, buttons and camera bump.`));
    }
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
    const fitChecks = PRODUCT_DATA.config.fitChecks || [];
    const cadDirectory = PRODUCT_DATA.config.cadDirectory;
    const printProfiles = PRODUCT_DATA.config.version === 'pico-lockbox-pcb'
      ? {PLA: picoPlaPrintTimes, PETG: picoPrintTimes} : null;
    const timeCards = new Map();
    let refreshPrintMaterial;
    function printDuration(seconds) {
      if (seconds < 60) return seconds + ' s';
      if (seconds < 120 && seconds % 60) return '1 min ' + (seconds % 60) + ' s';
      const minutes = Math.round(seconds / 60);
      if (minutes < 60) return minutes + ' min';
      const hours = Math.floor(minutes / 60) + ' h';
      return minutes % 60 ? hours + ' ' + (minutes % 60) + ' min' : hours;
    }
    if (printProfiles) {
      const materialKey = 'phone-lock.pico-drawer.indx-8t.filament';
      let material = read(materialKey) === 'PETG' ? 'PETG' : 'PLA';
      const materials = make('fieldset');
      materials.className = 'latch-choices print-material';
      materials.append(make('legend', 'Prusa CORE One+ (Gen. 2) INDX 8T · Filament'));
      for (const name of Object.keys(printProfiles)) {
        const label = make('label'), radio = make('input');
        radio.type = 'radio';
        radio.name = 'pico-print-material';
        radio.value = name;
        radio.checked = name === material;
        radio.onchange = () => {
          material = name;
          try { localStorage.setItem(materialKey, JSON.stringify(name)); } catch {}
          refreshPrintMaterial();
        };
        label.append(radio, name);
        materials.append(label);
      }
      printList.append(materials);
      const sample = make('section'), sampleBody = make('div');
      const sampleTitle = make('h2', 'Print first · Drawer latch test');
      sampleTitle.id = 'latch-sample-title';
      sample.className = 'latch-sample';
      sample.setAttribute('aria-labelledby', sampleTitle.id);
      const sampleImage = make('img');
      const tests = [
        {
          name: 'Mini', project: 'Latch-Feel-Test',
          mesh: 'Latch-Sample', housingLabel: 'Spring carrier STL',
          image: 'pico-latch-feel-test.png', alt: 'The slider fits over a short guide beside the exposed spring. The ribbed thumb tab stays outside.',
          description: 'Try the click and pull-out feel with just a spring carrier and a thumb slider.',
          handling: 'Hold the flat pad. Feed the open groove onto the guide with the ramp facing the spring and the ribbed tab toward you.'
        },
        {
          name: 'Guided', project: 'Latch-Guided-Test',
          mesh: 'Latch-Guided', housingLabel: 'Guide housing STL',
          image: 'pico-latch-guided-test.png', alt: 'The larger guide housing and its matching slider with a perforated pull tab.',
          description: 'Try the same catch in a larger housing to feel how the drawer slides on the guides.',
          handling: 'Hold the housing. Start the raised ramp end between the guide rails with the perforated pull tab toward you.'
        }
      ];
      const choices = make('fieldset');
      choices.className = 'latch-choices';
      choices.append(make('legend', 'Choose a test print'));
      const description = make('p'), handling = make('li'), estimate = make('p');
      estimate.className = 'latch-estimate';
      estimate.setAttribute('aria-live', 'polite');
      const sampleSteps = make('ol'), sampleLinks = make('div');
      sampleSteps.append(handling, make('li', 'Push to the stop and feel for the click. Pull the tab straight back to test the release.'));
      sampleLinks.className = 'latch-sample-links';
      let activeTest = tests[0];
      function selectTest(test) {
        activeTest = test;
        const plate = printProfiles[material].plates[test.project];
        sampleImage.src = 'assets/products/' + test.image;
        sampleImage.alt = test.alt;
        description.textContent = test.description;
        estimate.textContent = 'Both pieces · ' + printDuration(plate.seconds) + ' · ' + plate.grams.toFixed(2) + ' g ' + material;
        handling.textContent = test.handling;
        sampleLinks.replaceChildren();
        for (const [label, file] of [
          ['Download ' + material + ' ' + test.name.toLowerCase() + ' test (3MF)', test.project + '-INDX-8T-' + material + '.3mf'],
          [test.housingLabel, test.mesh + '-Housing.stl'],
          ['Slider STL', test.mesh + '-Slider.stl']
        ]) {
          const link = make('a', label);
          link.href = cadDirectory + 'fit-check/' + file;
          link.download = file;
          sampleLinks.append(link);
        }
      }
      const testLabels = new Map();
      for (const test of tests) {
        const label = make('label'), radio = make('input');
        radio.type = 'radio';
        radio.name = 'pico-latch-test';
        radio.value = test.name.toLowerCase();
        radio.checked = test === tests[0];
        radio.onchange = () => selectTest(test);
        const text = make('span');
        testLabels.set(test, text);
        label.append(radio, text);
        choices.append(label);
      }
      const mechanism = make('section'), diagram = make('details'), drawing = make('img');
      mechanism.className = 'latch-mechanism';
      drawing.src = 'assets/products/pico-latch-click.svg';
      drawing.alt = 'Three stages of closing: the ramp approaches the rounded spring tip, pushes it sideways at the crest, then clears the tip at the stop.';
      const cutaway = make('a', 'Open the full drawer cutaway');
      cutaway.href = '../output/render/pico-drawer-snap-latch.png';
      const printDetail = make('a', 'See the marked tip on the mini carrier');
      printDetail.href = 'assets/products/pico-fixed-spring-tip.png';
      diagram.append(make('summary', 'See the three latch positions'), drawing, cutaway);
      mechanism.append(make('h3', 'Why it clicks'), springTipButton(),
        make('p', 'In the last 4 mm of travel, the slider’s ramp pushes the rounded tip of the fixed spring about 0.6 mm sideways. As the crest passes, the spring snaps back behind it. That’s the click you feel. Pulling the tab makes the tip ride back over the slope and releases the slider.'),
        make('p', 'On the full drawer, the tapered fin enters a matching socket to align the drawer. The two marks meet at the seam when the drawer is fully seated.'), printDetail, diagram);
      sampleBody.append(sampleTitle, choices, description, estimate, sampleLinks,
        make('p', 'Print both pieces together at 100% in the supplied orientation.'), sampleSteps);
      sample.append(sampleImage, sampleBody, mechanism);
      printList.append(sample);
      const section = make('section'), heading = make('div');
      const title = make('h2', 'INDX 8T print projects');
      const link = make('a');
      section.className = 'core-one-print';
      title.id = 'core-one-print-title';
      section.setAttribute('aria-labelledby', title.id);
      heading.className = 'print-list-heading';
      heading.append(title, link);
      section.append(heading,
        make('p', 'Open a 3MF from the ZIP as a project in PrusaSlicer. The projects use the stock 0.4 mm high-flow tools, the 0.20 mm Balanced profile and 100% scale. Fit-Checks.3mf prints the four electronics gauges together. The housing and USB jig projects keep supports out of the cable-tie slot.'),
        make('p', 'For multicolor parts, load tool 1 with dark filament, tool 2 with blue and tool 3 with white, all in the selected material. The project selects the tools for each color.'));
      const table = make('table');
      table.className = 'print-time-table';
      const caption = make('caption');
      table.append(caption);
      const columns = table.createTHead().insertRow();
      for (const label of ['3MF project', 'Parts printed individually', 'Whole plate']) {
        const header = make('th', label);
        header.scope = 'col';
        columns.append(header);
      }
      const rows = table.createTBody();
      const labels = new Map([...lockboxPrintList, ...fitChecks].map(item => [
        (item.file || item.id).replace(/\.stl$/i, ''), item.label
      ]));
      refreshPrintMaterial = () => {
        const times = printProfiles[material];
        for (const [test, label] of testLabels) {
          label.textContent = test.name + ' · ' + printDuration(times.plates[test.project].seconds);
        }
        selectTest(activeTest);
        caption.textContent = material + ' · Estimated print times';
        link.textContent = 'Download ' + material + ' projects (3MF ZIP)';
        link.download = 'Pico-Drawer-INDX-8T-' + material + '.zip';
        link.href = cadDirectory + link.download;
        rows.replaceChildren();
        for (const [project, plate] of Object.entries(times.plates)) {
          const row = rows.insertRow();
          const projectName = make('th', project + '.3mf');
          projectName.scope = 'row';
          row.append(projectName);
          const individual = row.insertCell();
          for (const part of plate.parts) {
            const label = labels.get(part) || part.replaceAll('-', ' ');
            individual.append(make('div', label + ' · ' + printDuration(times.parts[part])));
          }
          row.insertCell().textContent = printDuration(plate.seconds);
        }
        for (const [part, time] of timeCards) {
          time.textContent = material + ' · ' + printDuration(times.parts[part]) + ' printed alone';
        }
      };
      section.append(table, make('p', 'Estimates use the INDX 8T projects in PrusaSlicer’s normal mode.'));
      printList.append(section);
    }
    const fitGrid = make('div');
    if (fitChecks.length) {
      const section = make('section'), title = make('h2', 'Electronics fit checks');
      title.id = 'fit-check-title';
      section.className = 'electronics-fit-checks';
      section.setAttribute('aria-labelledby', title.id);
      const bar = make('div'), zip = make('a', 'Download fit-check kit (ZIP)');
      bar.className = 'print-list-heading';
      zip.download = 'Pico-Electronics-Fit-Checks.zip';
      zip.href = cadDirectory + zip.download;
      bar.append(title, zip);
      fitGrid.className = 'print-grid';
      section.append(bar, make('p', 'Print at 100% in the supplied orientation. For the switch and USB tests, also print one B1 hat and one cable outlet clip. Their STLs are in the fit-check ZIP. On the CORE One, use the button-hat and cable-clip projects.'), fitGrid);
      printList.append(section);
    }
    const grid = make('div');
    grid.className = 'print-grid';
    const bundle = make('a', fitChecks.length ? 'Download drawer parts (ZIP)' : 'Download all STLs (ZIP) · reference layout');
    bundle.download = 'Pico-Lock-Box-Print-Files.zip';
    bundle.href = PRODUCT_DATA.config.cadDirectory + bundle.download;
    const heading = make('div');
    heading.className = 'print-list-heading';
    heading.append(make('h2', nodes.get('lockbox').name + ' · ' + lockboxPrintList.length + ' printed parts'), bundle);
    if (boardIds.length) {
      const files = [
        ['Rectangular mainboard (KiCad)', 'Pico-Drawer-Mainboard.kicad_pcb'],
        ['Mainboard mounting template (1:1 SVG)', 'Pico-Drawer-PCB-Template.svg'],
        ['Mainboard pinout', 'Pico-Drawer-PCB-Pinout.txt']
      ];
      for (const [label,name] of files) {
        const link = make('a',label);
        link.download = name;
        link.href = PRODUCT_DATA.config.cadDirectory + name;
        heading.append(link);
      }
    }
    printList.append(heading);
    if (boardIds.length) {
      const switchNote = make('p', 'B1–B4 use the ');
      const switchSource = make('a', 'Adafruit #1009 switch model');
      switchSource.href = 'https://www.thingiverse.com/thing:493721';
      const license = make('a', 'CC BY-SA 3.0');
      license.href = 'https://creativecommons.org/licenses/by-sa/3.0/';
      switchNote.append(switchSource, ' by Sergey Chernyshev (', license, '). Print one hat first, with its socket opening on the bed and its icon facing up. The two retaining lips in the 4.1 mm square socket should clip under the stem head.');
      printList.append(switchNote);
      const steps = make('ol');
      const rearCableRun = Math.round((lid.bounds[4]-meshes.get('UsbCable').bounds[1])*10)/10;
      const {width:boardWidth,length:boardLength} = lockboxPCBSpec.boards[0];
      for (const instruction of [
        `Print the upper shell roof down after checking your hardware. It accepts the ${boardLength} × ${boardWidth} mm rectangular mainboard and four LCD corner screws. Print the drawer floor down and the outlet insert with its flat exterior face on the bed. The shell sits on ${closure.bearingWidths.join(' mm and ')} mm wide supports around a ${closure.undersideOpening} mm underside opening. Test the drawer on its rails, then slide it out.`,
        'Turn the shell upside down. Tap the four mainboard pilots, four LCD pilots and two servo pilots M2.5 × 0.45 from inside. Use ten matching M2.5 × 6 mm low-profile button-head socket screws.',
        'On the bench, power the SG90 and command it to 0°. Press the horn onto the spline so it will point horizontally toward the centre of the shell when installed. Start 5 mm toward the fixed end from the seated position. Hold the horn against the shaft as you lift the servo through the underside notch, then slide it toward the drawer opening until both mounting ears meet their printed seats. The fixed rib keeps the horn on the spline.',
        'Use the empty display bay to feed one M2.5 × 6 mm screw through each original SG90 mounting hole into its printed pilot. For the ear near the side wall, lift the screw into the bay 4 mm inboard of the hole, then move it sideways into line. Angle a 1.5 mm ball-ended hex key about 17° toward the open underside. Tighten each screw just until its head sits flat against the plastic ear.',
        'Plug the four jumper leads onto the LCD backpack. Lift the LCD through the underside opening, align the glass with the window and line up the four corner holes with the roof bosses. Fit one M2.5 × 6 mm screw through each hole, then tighten from underneath with a straight 1.5 mm hex key before installing the mainboard.',
        'Solder the Pico and all four switches to the mainboard. The Pico sits on two straight 20-pin strips with its USB socket facing the rear wall. Fit B1–B4 with their stems facing the roof. Copper traces connect each button directly to the Pico. Solder both right-angle headers with their pins pointing out toward the display-side long edge. Dry-fit the SG90 lead and shorten and recrimp it to leave a small service bend between the LCD and servo.',
        'With its components facing the roof, bring the mainboard through the underside. Align its four holes with the bosses and hold it 10 mm short of its seat. From the display side, slide the four LCD leads onto J1 and the three-wire servo plug onto J2. Match pin 1 to ground. Raise the board the last 10 mm, folding the service bend into the gap between the LCD and servo, clear of the horn and tray. Install four M2.5 × 6 mm screws from the solder side, inside the shell.',
        `With the drawer and outlet insert removed, pass the Micro-B plug (up to 9 × 4 mm) inward through the exposed rectangular opening in the rear wall. Raise the 3 mm jacket into the upper half of the outlet and seat the plug fully in the Pico. About ${rearCableRun} mm of jacket lies between the molded plug and the rear face.`,
        'Bring the printed insert up through the underside with its fork tilted about 18° away from the roof. Tuck the panel end into the rear wall first, then pivot the fork up behind the tapered shoulder of the seated plug. The two prongs capture the molded body and transfer an outward pull to the fixed rear wall. The insert closes the Ø3.6 mm outlet around the jacket.',
        'Loop one 2.5 mm nylon tie around the printed saddle, jacket and insert tongue to hold the fork in place. For service, remove the tray and release the tie. Tilt the fork clear of the plug, withdraw the insert inward, then unplug the cable by its molded body.',
        'Starting at the USB end, fit the Unit, Increase, Decrease and Start hats in that order. Press each hat through the roof onto its square switch stem and check that each button springs back.',
        'Test with the drawer empty and the servo horn at 0°. Push past the click to the stop, then pull straight out using the finger recess. The catch should release in one smooth pull. Repeat several times before loading a phone.',
        'Seat the drawer again and turn the horn to 90°. A gentle pull should meet a firm stop at the keeper. Return the horn to 0° before pulling the drawer out.'
      ]) steps.append(make('li',instruction));
      printList.append(steps);
    }
    printList.append(grid);
    const printLid = lidDownload('Download STL');
    const previews = [];
    function printCard(item, directory) {
      const gauge = directory === 'fit-check/';
      const card = make('article'), canvas = make('canvas'), body = make('div'), actions = make('div');
      card.className = 'purchase-tile';
      body.className = 'purchase-body';
      actions.className = 'purchase-actions';
      canvas.id = 'print-preview-' + item.id;
      canvas.tabIndex = 0;
      canvas.setAttribute('aria-label', item.label + ' 3D preview. Drag or use arrow keys to rotate.');
      previews.push({canvas, id:item.id, part:meshes.get(item.id), gauge});
      const action = item.id === 'LiftOffLid' ? printLid : make('a', 'Download STL');
      if (action !== printLid) {
        action.download = item.file || item.id + '.stl';
        action.href = cadDirectory + directory + action.download;
      }
      action.setAttribute('aria-label', 'Download STL for ' + item.label);
      actions.append(make('span', 'Qty 1'), action);
      body.append(make('h3', item.label));
      if (printProfiles) {
        const part = (item.file || item.id).replace(/\.stl$/i, '');
        const time = make('p');
        timeCards.set(part, time);
        time.className = 'part-print-time';
        body.append(time);
      }
      if (gauge) {
        body.append(make('small', 'Print orientation · ' + item.orientation), make('p', item.check));
        if (item.companion) {
          const companion = lockboxPrintList.find(part => part.id === item.companion);
          const companionLink = make('a', item.companion === 'Cap1' ? 'B1 hat STL' : 'USB outlet clip STL');
          companionLink.download = companion.file;
          companionLink.href = cadDirectory + 'print/' + companion.file;
          body.append(companionLink);
        }
      }
      const suggestion = !gauge && suggestPartMaterial(item.id);
      if (!printProfiles && suggestion) body.append(make('p', 'Suggested material · ' + suggestion.material));
      if (sliding && item.id === 'ReceiverBase') {
        body.append(make('p', 'Print floor down. The small ramp at the inner end engages the spring in the matching shell. Insert the drawer from the right with the finger recess facing out.'));
      }
      if (sliding && item.id === 'LiftOffLid') {
        const heights = new Set(lockboxPCBSpec.boards.map(b=>Number((lockboxWindow.z[0]-b.topZ).toFixed(2))));
        body.append(make('p', `Print roof down. The board mounting bosses extend ${[...heights].join(' and ')} mm below the inner roof. The rails, cable saddle and spring catch print with the shell. Clear any strings around the spring before inserting the drawer.`));
      }
      if (item.id === 'UsbCableGate') {
        body.append(make('p', 'Print the flat exterior face on the bed using the same filament as the shell. The integral fork fits behind the molded Micro-B plug. Its retaining shoulders seat inside the rear wall.'));
      }
      body.append(actions);
      card.append(canvas, body);
      return card;
    }
    for (const item of fitChecks) fitGrid.append(printCard(item, 'fit-check/'));
    for (const item of lockboxPrintList) grid.append(printCard(item, 'print/'));
    refreshPrintMaterial?.();
    let loadingFitMeshes = false;
    const fitMeshUrl = 'versions/pico-lockbox-pcb-fit-checks.js' + new URL(document.currentScript.src).search;
    const previewError = make('p', 'Fit-check previews could not load. The STL downloads are available below.');
    showPrintPreviews = () => {
      if (fitChecks.length && !loadingFitMeshes && typeof lockboxFitMeshes === 'undefined') {
        loadingFitMeshes = true;
        const script = document.createElement('script');
        script.src = fitMeshUrl;
        script.onload = () => {
          previewError.remove();
          if (!printList.hidden) showPrintPreviews();
        };
        script.onerror = () => {
          loadingFitMeshes = false;
          fitGrid.before(previewError);
          script.remove();
        };
        document.head.append(script);
      }
      for (const preview of previews) {
        if (preview.gauge && !preview.part) {
          if (typeof lockboxFitMeshes === 'undefined') continue;
          const mesh = lockboxFitMeshes[preview.id];
          preview.part = {...mesh, id:preview.id, name:preview.id, colors:Array(mesh.faces.length).fill([.31,.53,.44])};
        }
        if (!preview.view) {
          const view = new KitModelView(preview.canvas.id, 'print', null);
          if (preview.part.id === 'LiftOffLid') view.tilt = -.85;
          if (fixedShell && [caseBody, 'ReceiverBase'].includes(preview.part.id)) view.yaw = -2.25;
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
    const downloads = make('div');
    downloads.className = 'scene-plan-downloads';
    const hats = make('a', boardIds.length ? 'Download four icon hats (STL)' : 'Download four button posts (STL)');
    hats.href = PRODUCT_DATA.config.cadDirectory + 'Pico-Button-Hats.zip';
    hats.download = 'Pico-Button-Hats.zip';
    downloads.append(download, hats);
    header.append(downloads);
    function rebuildLid(centers) {
      Object.assign(lid, lidWithButtonHoles(frameMesh, lockboxWindow, centers));
      lid.colors = frameColors.concat(Array(lid.faces.length-frameColors.length).fill(lid.baseColor || frameColors[0]));
      highlightCache.delete(lid);
    }
    const referenceCenters = [1,2,3,4].map(i => nodes.get('button-' + i).base.slice(0,2));
    rebuildLid(referenceCenters);
    let lastPattern;
    refreshButtonWindow = () => {
      if (boardIds.length) return;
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
  // Use the drawer's reading direction: USB at left, LCD above the switches.
  // The projection affects the drawing only. Offsets and saved poses use CAD axes.
  function planPoint([x, y]) {
    return opensRight ? [-y, x] : [x, y];
  }
  function footprint(node) {
    const mesh = meshes.get(node.partIds[0]),
      [x, y] = planPoint(node.position);
    if (!mesh) return { x: x - 3, y: y + 3, w: 6, h: 6 };
    // A quarter turn permutes the bounds axes, so opposite corners suffice.
    const low = planPoint(worldPoint(node, mesh.bounds.slice(0, 3)));
    const high = planPoint(worldPoint(node, mesh.bounds.slice(3)));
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
  const planHarnesses = new Map((boardIds.length ? lockboxPCBSpec.harnesses : []).map(h => [h.id, h]));
  const cablePoses = new Map();
  const usbJacket = boardIds.length && meshes.get('UsbCable');
  const usbJacketVertices = usbJacket && usbJacket.vertices;
  // The CAD jacket has a curved internal run followed by one straight extrusion
  // through the strain relief and rear wall. Keep that straight section seated.
  const usbFlexEnd = usbJacket && Math.max(...usbJacketVertices.map(p => p[1])
    .filter(y => y < usbJacket.bounds[4] - .001));
  const usbFlexStart = usbJacket && usbJacket.bounds[1];
  function refreshHarnesses() {
    if (!boardIds.length) return;
    function moved(id, owners) {
      const key = owners.map(n => [n.position,n.orientation].join(',')).join('|');
      if (cablePoses.get(id) === key) return false;
      const first = !cablePoses.has(id);
      cablePoses.set(id,key);
      return !first || owners.some(n => n.position.some((v,i) => v !== n.base[i])
        || n.orientation.some((v,i) => v !== identity[i]));
    }
    // Both the SVG and 3D renderer apply the cable object's transform. Express
    // each attached endpoint in that object's coordinates so it is placed once.
    function attachment(owner, cable) {
      return vertex => {
        const world = worldPoint(owner, vertex), local = [];
        cable.orientation.forEach((axis, i) => {
          const j = Math.abs(axis) - 1;
          local[j] = cable.base[j] + Math.sign(axis)*(world[i] - cable.position[i]);
        });
        return local;
      };
    }
    function updateBounds(mesh) {
      const b = [Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
      for (const p of mesh.vertices) for (let i=0; i<3; i++) {
        b[i] = Math.min(b[i],p[i]); b[i+3] = Math.max(b[i+3],p[i]);
      }
      mesh.bounds = b;
      delete mesh.fitCorners;
      highlightCache.delete(mesh);
    }
    for (const h of lockboxPCBSpec.harnesses) {
      const lead = nodes.get(h.id), header = nodes.get(h.id.split('-')[0]);
      const device = nodes.get(h.id === 'j1-lead' ? 'lcd1602' : 'sg90');
      if (!moved(h.id,[lead,header,device])) continue;
      const posed = poseDrawerHarness(h, attachment(header,lead), attachment(device,lead));
      const mesh = meshes.get(h.id);
      mesh.drawHarness(posed);
      updateBounds(mesh);
      planHarnesses.set(h.id,posed);
    }
    if (usbJacket) {
      const cable = nodes.get('UsbCable'), plug = nodes.get('UsbMicroPlug'), clip = nodes.get('UsbCableTie');
      if (!moved(cable.id,[cable,plug,clip])) return;
      const atPlug = attachment(plug,cable), atClip = attachment(clip,cable);
      usbJacket.vertices = usbJacketVertices.map(p => {
        const t = Math.max(0, Math.min(1, (p[1]-usbFlexStart)/(usbFlexEnd-usbFlexStart)));
        if (t === 1) return atClip(p);
        const start = atPlug(p), end = atClip(p), blend = t*t*(3-2*t);
        return start.map((v,i) => v+(end[i]-v)*blend);
      });
      updateBounds(usbJacket);
    }
  }
  refreshHarnesses();
  const planLabels = {pico:'Pico', lcd1602:'LCD1602', sg90:'SG90', j1:'J1', j2:'J2', breadboard:'Breadboard'};
  // Draw only the actual leads and sockets. Their rectangular envelope would
  // cover adjacent components and intercept clicks in the space between wires.
  function drawPlanHarness(el, node, harness, x, y, w, h) {
    const orientation = node.orientation.join(',');
    if (el.dataset.orientation === orientation && el.planHarness === harness) return;
    el.dataset.orientation = orientation;
    el.planHarness = harness;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', [0, 0, w, h].join(' '));
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    function point(vertex) {
      const [u,v] = planPoint(worldPoint(node, vertex));
      return [u-x, y-v];
    }
    for (const {path, radius, color} of harness.wires) {
      const wire = document.createElementNS(svg.namespaceURI, 'polyline');
      wire.setAttribute('points', path.map(vertex => point(vertex).join(',')).join(' '));
      wire.setAttribute('stroke', color);
      wire.setAttribute('stroke-width', 2 * radius);
      svg.append(wire);
    }
    for (const [px,py,pz,dx,dy,dz] of harness.socketBoxes) {
      const [u,v] = point([px,py,pz]), [u2,v2] = point([px+dx,py+dy,pz+dz]);
      const socket = document.createElementNS(svg.namespaceURI, 'rect');
      socket.setAttribute('x', Math.min(u,u2));
      socket.setAttribute('y', Math.min(v,v2));
      socket.setAttribute('width', Math.abs(u-u2));
      socket.setAttribute('height', Math.abs(v-v2));
      svg.append(socket);
    }
    el.replaceChildren(svg);
  }
  function footprintOwner(node) {
    return node?.headerOffset ? null : nodes.get(mountOwner.get(node?.id));
  }
  let headerNotice = '';
  function syncPlan() {
    const owner = footprintOwner(layoutItem);
    const fixed = Boolean(owner);
    header.dataset.fixed = String(fixed);
    fields.forEach((field, i) => {
      field.disabled = !layoutItem || fixed || Boolean(layoutItem.headerOffset && i === 2);
      field.value = layoutItem?.headerOffset ? (layoutItem.headerOffset[i] || 0)
        : layoutItem ? round(layoutItem.position[i] - layoutItem.base[i]) : '';
    });
    picker.disabled = !layoutItem;
    reset.disabled = !layoutItem || fixed;
    picker.value = layoutItem?.id ?? '';
    rotation.disabled = !layoutItem || fixed;
    status.textContent = layoutItem?.headerOffset ? headerNotice || 'Drag the connector or enter X and Y offsets along the PCB.'
      : owner ? 'Select ' + owner.name + ' to move this mounted part.'
      : layoutItem ? 'Drag a part or enter its offset in millimetres.'
      : 'Drag an object under ' + layoutRoot.name + ' in the hierarchy to edit its position.';
    rotationLegend.textContent = layoutItem?.headerOffset ? 'Rotate connector · PCB Z axis'
      : 'Rotate object · ' + axisNames[rotationAxis] + ' axis';
    cube.hidden = Boolean(layoutItem?.headerOffset);
    const orientation = layoutItem?.orientation ?? identity;
    faces.forEach((face, i) => {
      const local = orientation[i];
      face.textContent = (local < 0 ? '−' : '+') + axisNames[Math.abs(local) - 1];
      face.setAttribute('aria-pressed', String(i === rotationAxis));
      face.title = 'Select assembly ' + axisNames[i] + ' axis (object ' + face.textContent + ')';
      face.setAttribute('aria-label', face.title);
    });
    rotateButtons.forEach((button, i) => {
      button.title = 'Rotate ' + (layoutItem?.name ?? 'object') + ' by ' + (i ? '+90' : '−90') +
        (layoutItem?.headerOffset ? '° around PCB Z' : '° around assembly ' + axisNames[rotationAxis]);
    });
    resetRotation.disabled = layoutItem?.headerOffset ? layoutItem.headerTurn === 0 : orientation.every((axis, i) => axis === identity[i]);
    for (const [node, el] of footprints) {
      const { x, y, w, h } = footprint(node);
      // Mark the local +Y edge so a half turn is visible even on a square part.
      const [axisX, axisY] = planPoint(node.orientation);
      el.dataset.forward = ({2: 'right', '-2': 'left'})[axisX] ||
        ({2: 'top', '-2': 'bottom'})[axisY] || '';
      Object.assign(el.style, {
        left: ((x - bounds.left) / bounds.w) * 100 + '%',
        top: ((bounds.top - y) / bounds.h) * 100 + '%',
        width: (w / bounds.w) * 100 + '%',
        height: (h / bounds.h) * 100 + '%',
      });
      if (planHarnesses.has(node.id)) drawPlanHarness(el, node, planHarnesses.get(node.id), x, y, w, h);
      const outline = meshes.get(node.partIds[0])?.footprintOutline;
      if (outline && Math.abs(node.orientation[2]) === 3) {
        const points = outline.map(([xx,yy]) => {
          const [px,py] = planPoint(worldPoint(node,[xx,yy,node.base[2]]));
          return ((px-x)/w*100)+'% '+((y-py)/h*100)+'%';
        });
        el.style.borderRadius = '0';
        el.style.clipPath = 'polygon('+points.join(',')+')';
      } else el.style.clipPath = '';
      el.setAttribute('aria-pressed', String(node === layoutItem));
    }
  }
  function updatePlacement(change) {
    // Components on other mounts can be present in a custom hierarchy group.
    // Only the owning assembly may change their installed positions.
    for (const node of branch(layoutItem)) {
      if (!mountOwner.has(node.id)) change(node);
    }
    refreshPlacement();
  }
  function refreshPlacement() {
    alignMountedParts();
    for (const node of nodes.values()) updateTransform(node);
    refreshHarnesses();
    refreshButtonWindow();
  }
  function placeHeader(offset, turn) {
    const node = layoutItem, previous = node.headerOffset, previousTurn = node.headerTurn;
    node.headerOffset = offset.map(round);
    node.headerTurn = turn;
    if (!drawHeaderPads()) {
      node.headerOffset = previous;
      node.headerTurn = previousTurn;
      headerNotice = 'Keep each connector pad inside the PCB and clear of other holes.';
    } else {
      headerNotice = '';
      refreshPlacement();
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; view.draw(); });
    }
    syncPlan();
  }
  function move(position) {
    if (!editing || !footprints.has(layoutItem) || footprintOwner(layoutItem)) return;
    if (layoutItem.headerOffset) {
      const board = nodes.get(mountOwner.get(layoutItem.id));
      const relative = unorient(position.map((v,i) => v-board.position[i]), board.orientation);
      placeHeader([0,1].map(i => relative[i]+board.base[i]-layoutItem.base[i]),layoutItem.headerTurn);
      return;
    }
    const target = layoutItem.base.map((v, i) => v + round(position[i] - v));
    const delta = target.map((v, i) => v - layoutItem.position[i]);
    updatePlacement(node => {
      node.position = node === layoutItem ? target : node.position.map((v, i) => round(v + delta[i]));
    });
    syncPlan();
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        view.draw();
        if (!editing) detail.fit(false);
      });
  }
  function rotate(axes) {
    if (!editing || !footprints.has(layoutItem) || footprintOwner(layoutItem)) return;
    const pivot = [...layoutItem.position];
    updatePlacement(node => {
      if (node !== layoutItem) {
        const relative = node.position.map((v, i) => v - pivot[i]);
        node.position = orient(relative, axes).map((v, i) => round(v + pivot[i]));
      }
      node.orientation = orient(node.orientation, axes);
    });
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
    if (!descendants.includes(layoutItem)) {
      layoutItem = descendants.find(node => boardIds.includes(node.id)) ?? descendants[0] ?? null;
    }
    stage.hidden = !descendants.length;
    for (const node of descendants) {
      picker.add(new Option(node.name, node.id));
      const el = make('button');
      el.className = 'placement-item scene-footprint';
      el.dataset.objectId = node.id;
      el.title = node.name;
      el.setAttribute('aria-label', node.name);
      if (!node.partIds.length) el.classList.add('scene-anchor');
      const label = node.shortLabel || planLabels[node.id] || (!node.partIds.length ? '+' : '');
      if (label || !opensRight) {
        el.append(make('span', node.name !== node.cadName ? node.name : label || node.name));
      }
      if (planHarnesses.has(node.id)) el.classList.add('scene-harness');
      const owner = footprintOwner(node);
      const dragTarget = owner || node;
      if (owner) el.title = node.name + ' · Drag to move ' + owner.name;
      // Stacked parts stay individually reachable from the picker and from the drawing.
      el.style.zIndex = (boardIds.includes(node.id) || node.id === 'breadboard') ? 0
        : node.id === 'pico-headers' ? 1 : node.headerOffset ? 4 : node.partIds.length ? 2 : 3;
      plane.append(el);
      footprints.set(node, el);
      let dragged = false;
      el.onclick = () => {
        if (!dragged) selectLayoutItem(node);
        dragged = false;
      };
      el.onpointerdown = (e) => {
        if (e.button !== 0 || drag) return;
        selectLayoutItem(node);
        if (!footprints.has(dragTarget)) return;
        dragged = false;
        drag = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          start: [...dragTarget.position],
          rect: plane.getBoundingClientRect(),
        };
        el.setPointerCapture(e.pointerId);
      };
      el.onpointermove = (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        if (!dragged && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 3) return;
        dragged = true;
        selectLayoutItem(dragTarget);
        const dx = ((e.clientX - drag.x) * bounds.w) / drag.rect.width,
          dy = ((drag.y - e.clientY) * bounds.h) / drag.rect.height;
        const [worldX, worldY] = opensRight ? [dy, -dx] : [dx, dy];
        move([drag.start[0] + worldX, drag.start[1] + worldY, drag.start[2]]);
      };
      el.onpointerup = (e) => {
        if (drag?.id !== e.pointerId) return;
        drag = null;
        framePlan();
        syncPlan();
        save();
      };
      el.onlostpointercapture = (e) => {
        if (drag?.id === e.pointerId) {
          const start = drag.start;
          drag = null;
          if (dragged) move(start);
          dragged = false;
        }
      };
    }
    framePlan();
    syncPlan();
    updateSelectionHighlight();
  }
  function selectLayoutItem(node) {
    if (!footprints.has(node) || layoutItem === node) return;
    headerNotice = '';
    layoutItem = node;
    syncPlan();
    updateSelectionHighlight();
    view.draw();
  }
  picker.onchange = () => selectLayoutItem(nodes.get(picker.value));
  reset.onclick = () => {
    if (layoutItem) {
      if (layoutItem.headerOffset) placeHeader([0,0],layoutItem.headerTurn);
      else move(layoutItem.base);
      framePlan();
      syncPlan();
      save();
    }
  };
  function updateSelectionHighlight() {
    if (editing) {
      const ids = layoutItem?.partIds.length ? layoutItem.partIds
        : layoutItem ? branch(layoutItem).flatMap(node => node.partIds) : [];
      selected = {title: layoutItem?.name || current.name,
        parts: ids.map(id => meshes.get(id)).filter(Boolean)};
      return;
    }
    const plainAssembly = $('model-parts-sidebar').hidden || lockbox &&
      (current === layoutRoot || (current.id === 'lockbox' && !seeThrough));
    selected = { title: current.name,
      parts: plainAssembly ? [] : selection.filter(part => part.id !== 'lcd1602') };
  }
  let inspectedNode = null;
  function select(node, mode = editing && node === layoutRoot ? 'layout' : 'model') {
    current = node;
    if (lockbox && !sliding) movingParts = new Set(branch(nodes.get(closure.group)).flatMap(n => n.partIds));
    editMode.hidden = !lockbox && node !== layoutRoot;
    editing = mode === 'layout' && node === layoutRoot;
    const printing = lockbox && mode === 'print', wasDesigning = designing;
    if (lockbox) {
      designing = mode === 'surface';
      buttonGuide.hidden = designing || editing || printing;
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
      const reveal = card.querySelector('button[aria-pressed]');
      reveal.hidden = designing;
      reveal.setAttribute('aria-pressed', String(shellTransparent()));
      reveal.classList.toggle('active', shellTransparent());
      printList.hidden = !printing;
      card.closest('.viewports').hidden = printing;
      panel.querySelector('.box-simulator').hidden = printing;
    }
    editor.hidden = !editing;
    detailTools.hidden = editing || designing;
    hatControl.hidden = !boardIds.length || !/^button-[1-4]$/.test(node.id);
    const inspecting = !$('model-parts-sidebar').hidden;
    if (mode === 'model' && inspecting) inspectedNode = node;
    const activeMode = printing ? printMode : designing ? surfaceMode : editing ? editMode :
      inspecting ? inspectorMode : modelMode;
    for (const button of [modelMode, inspectorMode, ...modes.querySelectorAll('button')]) {
      const active = button === activeMode || (button === mainMode && activeMode === modelMode);
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    for (const sibling of viewport.children) if (sibling !== editor) sibling.inert = editing;
    const ids = new Set(branch(node).flatMap((n) => n.partIds));
    selection = PARTS.filter((p) => ids.has(p.id));
    updateSelectionHighlight();
    detail.marker.hidden = selection.length > 0;
    view.marker.hidden = !inspecting || detail.marker.hidden;
    $('detailTitle').textContent = designing ? 'Surface Design' : editing ? layoutRoot.name + ' · top view' : node.name;
    if (showMaterial) showMaterial(node, !editing && !designing && !printing);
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
  function setViewLink(viewName, partId) {
    if (!lockbox) return;
    const url = new URL(location.href);
    if (viewName) url.searchParams.set('view', viewName);
    else url.searchParams.delete('view');
    if (partId) url.searchParams.set('part', partId);
    else url.searchParams.delete('part');
    history.replaceState(null, '', url);
  }
  editMode.onclick = () => {
    if (branch(layoutRoot).slice(1).includes(current)) layoutItem = current;
    select(layoutRoot, 'layout');
    setViewLink('layout');
  };
  mainMode.onclick = () => modelMode.click();
  printMode.onclick = () => { select(current, 'print'); setViewLink('print-list'); };
  surfaceMode.onclick = () => { select(nodes.get('lockbox'), 'surface'); setViewLink('surface-design'); };
  modelMode.addEventListener('click', () => {
    if (!modelMode.classList.contains('active')) select(current, 'model');
    setViewLink(null);
  });
  inspectorMode.addEventListener('click', () => {
    if (!inspectorMode.classList.contains('active')) {
      const target = nodes.get(inspectedNode?.id) || (current.id === 'lockbox' ? layoutRoot : current);
      select(target, 'model');
    }
    setViewLink('parts-inspector', current.id);
  });
  done.onclick = () => {
    select(current, 'model');
    if (inspectorMode.classList.contains('active')) setViewLink('parts-inspector', current.id);
    else setViewLink(null);
  };
  view.reset();
  const requestedPart = initialQuery.get('part');
  const replacement = scene.mergedPartIds?.[requestedPart];
  if (replacement && nodes.has(replacement)) {
    const url = new URL(location.href);
    url.searchParams.set('part',replacement);
    history.replaceState(null,'',url);
  }
  const linkedPart = lockbox && (!initialMode || ['transparent','parts-inspector'].includes(initialMode)) && nodes.get(replacement || requestedPart);
  if (lockbox) setCadView(detail, linkedPart ? assemblyViewDirection : CAD_VIEWS.top.direction);
  const initialNode = linkedPart || (['layout','parts-inspector'].includes(initialMode) ? layoutRoot : current);
  select(initialNode,
    initialMode === 'layout' ? 'layout' : lockbox && initialMode === 'surface-design' ? 'surface' :
    lockbox && initialMode === 'print-list' ? 'print' : 'model');
  if (PRODUCT_DATA.config.version === 'pico-lockbox-pcb' && initialMode === 'spring-tip') {
    card.querySelector('button[aria-haspopup="dialog"]').click();
  }
})();

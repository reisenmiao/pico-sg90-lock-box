// Interpolate the flexible part by distance along its original CAD route.
// The crimp housings stay rigid on the header or device at their respective ends.
function poseDrawerHarness(harness, atHeader, atDevice) {
  const wires = harness.wires.map(wire => {
    let length = 0;
    const distances = wire.path.map((point, i, path) => {
      if (i) length += Math.hypot(...point.map((v, k) => v - path[i - 1][k]));
      return length;
    });
    const path = wire.path.map((point, i) => {
      if (i === 0) return atHeader(point);
      if (i === wire.path.length - 1) return atDevice(point);
      const t = distances[i] / length;
      const blend = t*t*(3 - 2*t);
      const start = atHeader(point), end = atDevice(point);
      return start.map((v, k) => v + (end[k] - v)*blend);
    });
    return {...wire, path};
  });
  const socketBoxes = harness.socketBoxes.map(([x,y,z,dx,dy,dz], i) => {
    // The J1 export alternates board and backpack sockets for each conductor.
    const place = harness.id === 'j1-lead' && i % 2 ? atDevice : atHeader;
    const a = place([x,y,z]), b = place([x+dx,y+dy,z+dz]);
    return [...a.map((v,k) => Math.min(v,b[k])), ...a.map((v,k) => Math.abs(v-b[k]))];
  });
  return {...harness, wires, socketBoxes};
}

// Build the populated mainboard from its KiCad perimeter, drills, tracks and header datums.
function addLockboxPCB(parts, objects, spec) {
  const {part, box} = kitGeometry(parts);
  const silk = [.94,.94,.85], metal = '#babdc1', housing = '#282d31', pitch = 2.54;
  const labels = {
    j1:'J1 · LCD1602 · GND / 5V / SDA / SCL', j2:'J2 · SG90 · GND / 5V / signal'
  };
  const headerMounts = new Map();
  function component(id, title, position, parent) {
    objects.push({id, name:title, position, parent, partIds:[id]});
    const mesh = part(id, title, parent);
    mesh.id = id;
    return mesh;
  }
  renderBoard(spec.boards[0]);
  wireHarnesses();

  function renderBoard(spec) {
    const {id, center:[cx,cy], width, length, thickness, topZ:top} = spec;
    const bottom = top - thickness;
    const dimensions = [width,length,thickness].map(n=>Number(n.toFixed(2))).join(' × ');
    const board = component(id, 'Rectangular Pico and four-button mainboard · ' + dimensions + ' mm',
      [cx,cy,top-thickness/2], 'empty-object');
    board.footprintOutline = spec.outline;
    const holes = spec.holeCenters.map(([x,y]) => ({x, y, drill:spec.holeDiameter/2}));
    function pin(x,y) {
      holes.push({x,y,drill:.5,pad:.85});
    }
    const [x,y,z] = lockboxMounts.pico[0];
    const headers = component('pico-headers','Pico · two soldered 20-pin strips',[x,y,(top+z)/2],id);
    for (const xx of [x-8.89,x+8.89]) {
      box(headers,xx-1.22,y-25.4,top,2.44,50.8,z-top,housing);
      for (let i=0;i<20;i++) {
        const yy = y+(i-9.5)*pitch;
        pin(xx,yy);
        box(headers,xx-.32,yy-.32,bottom-1.15,.64,.64,z+1.25-(bottom-1.15),metal);
      }
    }
    for (const [x,y,drillDiameter,padDiameter] of spec.switchHoles) {
      holes.push({x,y,drill:drillDiameter/2,pad:padDiameter/2});
    }
    for (const connector of spec.connectors) {
      const {id:ref,center:[x,y],headerBoxes,pinBoxes} = connector;
      const header = component(ref, labels[ref], [x,y,top], id);
      for (const dims of headerBoxes) box(header,...dims,housing);
      for (const dims of pinBoxes) box(header,...dims,metal);
      headerMounts.set(ref,[x,y,top+pitch]);
    }
    const maskedCopper = [.22,.59,.42];
    for (const [, [x, y], diameter, drill] of spec.vias) {
      holes.push({x, y, drill: drill / 2, pad: diameter / 2, landColor:maskedCopper});
    }
    // Through-holes belong to the connector footprint. Redraw the laminate and
    // pad-connected track ends when the layout editor moves a header on the board.
    const padRadius = .85;
    const footprintKey = ([x,y]) => x.toFixed(3) + ',' + y.toFixed(3);
    // Register the released Gerber legend to the mounted lower-left datum. A
    // header's ref and pin-one mark follow its footprint when editing a layout.
    const legends = spec.silk.map(([label, point]) => {
      const owner = spec.connectors.find(c => label.toLowerCase() === c.id ||
        (label === '1' && Math.hypot(point[0]-c.pins[0][0],point[1]-c.pins[0][1]) < 3));
      return {point, owner:owner?.id};
    });
    const legendLines = lockboxLegendStrokes.map(line => {
      const [a,b] = line.map(([x,y]) => [cx-width/2+x, cy-length/2+y]);
      const distance = ({point}) => Math.hypot((a[0]+b[0])/2-point[0], (a[1]+b[1])/2-point[1]);
      const label = legends.reduce((best,next) => distance(next) < distance(best) ? next : best);
      return {owner:label.owner, a, b};
    });
    const drawnCaps = new Set();
    board.drawConnectors = (place = (_id,point) => point) => {
      const placed = new Map();
      const installedHoles = holes.slice();
      for (const {id,pins} of spec.connectors) {
        for (const point of pins) {
          const [x,y] = place(id,point);
          if (Math.abs(x-cx)+padRadius > width/2 || Math.abs(y-cy)+padRadius > length/2 ||
              installedHoles.some(h => Math.hypot(h.x-x,h.y-y) < (h.pad || h.drill)+padRadius)) return false;
          installedHoles.push({x,y,drill:.5,pad:padRadius});
          placed.set(footprintKey(point), [x,y]);
        }
      }
      board.vertices = []; board.faces = []; board.colors = [];
      drawnCaps.clear();
      for (const {owner,a,b} of legendLines)
        stroke(place(owner,a), place(owner,b), top+.025, .15, silk);
      drawTraces(installedHoles,placed);
      pcbLaminate(board,spec.outline,bottom,top,installedHoles);
      return true;
    };
    board.drawConnectors();
    function drawTraces(holes, placed) {
      // The trace is visible through the solder mask, ending at each plated pad.
      const pads = new Map(holes.filter(hole => hole.pad).map(hole => [footprintKey([hole.x,hole.y]), hole.pad]));
      for (const [, layer, a, b, width] of spec.tracks) {
        const from = placed.get(footprintKey(a)) || a, to = placed.get(footprintKey(b)) || b;
        const front = layer === 'F.Cu';
        stroke(from, to, front ? top+.012 : bottom-.012, front ? width : -width, maskedCopper,
          pads.get(footprintKey(from)), pads.get(footprintKey(to)));
      }
    }
    // Gerber lines use circular apertures. Round the joins once and stop at
    // plated lands so that neither traces nor artwork fill drilled holes.
    function stroke([x,y], [u,v], z, width, color, startPad = 0, endPad = 0) {
      const distance = Math.hypot(u-x,v-y);
      if (distance <= startPad+endPad) return;
      const dx = (u-x)/distance, dy = (v-y)/distance;
      const nx = -dy*width/2, ny = dx*width/2;
      const ax = x+dx*startPad, ay = y+dy*startPad, bx = u-dx*endPad, by = v-dy*endPad;
      pcbQuad(board,[ax+nx,ay+ny,z],[ax-nx,ay-ny,z],[bx-nx,by-ny,z],[bx+nx,by+ny,z],color);
      if (!startPad) cap(x,y,z,width,color);
      if (!endPad) cap(u,v,z,width,color);
    }
    function cap(x,y,z,width,color) {
      const key = [x,y,z,width].join(',');
      if (drawnCaps.has(key)) return;
      drawnCaps.add(key);
      const center = board.vertices.length, radius = Math.abs(width)/2, sides = 12;
      board.vertices.push([x,y,z]);
      for (let i=0; i<sides; i++) {
        const angle = Math.sign(width)*i*2*Math.PI/sides;
        board.vertices.push([x+radius*Math.cos(angle),y+radius*Math.sin(angle),z]);
        board.faces.push([center, center+1+i, center+1+(i+1)%sides]);
        board.colors.push(color);
      }
    }
  }

  function wireHarnesses() {
    const titles = {'j1-lead':'LCD · four jumper leads', 'j2-lead':'SG90 · three-wire lead'};
    for (const harness of spec.harnesses) {
      const {id} = harness;
      const header = id.split('-')[0];
      const lead = component(id,titles[id],headerMounts.get(header),header);
      lead.drawHarness = ({socketBoxes,wires}) => {
        lead.vertices = []; lead.faces = []; lead.colors = [];
        for (const dims of socketBoxes) box(lead,...dims,housing);
        for (const {path,radius,color} of wires)
          appendBoardWire(lead,path,radius,[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255));
      };
      lead.drawHarness(harness);
    }
  }
}

// Round each polyline corner without overshooting its enclosure clearance.
function appendBoardWire(mesh, path, radius, color, maxBend = 2.3) {
  const mix = (a,b,t) => a.map((v,k) => v + (b[k] - v) * t);
  const delta = (a,b) => a.map((v,i) => v-b[i]);
  const unit = a => a.map(v => v/Math.hypot(...a));
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  path = path.filter((p, i) => !i || Math.hypot(...delta(p,path[i-1])) > 1e-6);
  if (path.length < 2) return;
  const centers = [path[0]];
  for (let i = 1; i < path.length - 1; i++) {
    const before = path[i-1], p = path[i], after = path[i+1];
    if (!maxBend) { centers.push(p); continue; }
    const bend = Math.min(maxBend, .35 * Math.hypot(...delta(before,p)), .35 * Math.hypot(...delta(after,p)));
    const a = mix(p, before, bend / Math.hypot(...delta(before,p)));
    const b = mix(p, after, bend / Math.hypot(...delta(after,p)));
    for (let j = 0; j <= 4; j++) centers.push(mix(mix(a,p,j/4), mix(p,b,j/4), j/4));
  }
  centers.push(path.at(-1));
  const first = unit(delta(centers[1],centers[0]));
  let up = Math.abs(first[0]) < .9 ? [1,0,0] : [0,1,0];
  const sides = 8;
  centers.forEach((point, i) => {
    let tangent = delta(centers[Math.min(i+1,centers.length-1)], centers[Math.max(0,i-1)]);
    if (Math.hypot(...tangent) < 1e-8) tangent = delta(point, centers[i-1] || point);
    const direction = Math.hypot(...tangent) > 1e-8 ? unit(tangent) : first;
    if (Math.hypot(...cross(direction,up)) < 1e-6)
      up = Math.abs(direction[0]) < .9 ? [1,0,0] : [0,1,0];
    const side = unit(cross(direction,up));
    up = unit(cross(side,direction));
    const start = mesh.vertices.length;
    for (let j = 0; j < sides; j++) {
      const a = j * 2 * Math.PI / sides;
      mesh.vertices.push(point.map((v,k) => v + radius * (up[k]*Math.cos(a) + side[k]*Math.sin(a))));
    }
    if (i) for (let j = 0; j < sides; j++) {
      const a = start + j, b = start + (j + 1) % sides;
      mesh.faces.push([a-sides,b-sides,b], [a-sides,b,a]);
      mesh.colors.push(color,color);
    }
  });
}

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
    for (const [, [x, y], diameter, drill] of spec.vias || []) {
      holes.push({x, y, drill: drill / 2, pad: diameter / 2});
    }
    // Through-holes belong to the connector footprint. Redraw the laminate and
    // pad-connected track ends when the layout editor moves a header on the board.
    const padRadius = .85;
    const footprintKey = ([x,y]) => x.toFixed(3) + ',' + y.toFixed(3);
    const pinOneLabels = new Map((spec.silk || []).filter(([s]) => s === '1').map(([,point]) => {
      const owner = spec.connectors.find(c => Math.hypot(point[0]-c.pins[0][0],point[1]-c.pins[0][1]) < 3);
      return [footprintKey(point),owner?.id];
    }));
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
      for (const [label, point] of spec.silk || []) {
        const owner = label === '1' ? pinOneLabels.get(footprintKey(point)) : label.toLowerCase();
        lettering(label, ...place(owner,point));
      }
      drawTraces(installedHoles,placed);
      pcbLaminate(board,spec.outline,bottom,top,installedHoles);
      return true;
    };
    board.drawConnectors();
    function drawTraces(holes, placed) {
      // The trace is visible through the solder mask, ending at each plated pad.
      const traceColor = [.11, .38, .28];
      const pads = new Map(holes.filter(hole => hole.pad).map(hole => [footprintKey([hole.x,hole.y]), hole.pad]));
      for (const [, layer, a, b, width] of spec.tracks || []) {
        const [x0,y0] = placed.get(footprintKey(a)) || a, [x1,y1] = placed.get(footprintKey(b)) || b;
        const length = Math.hypot(x1-x0, y1-y0);
        const start = pads.get(footprintKey([x0,y0])) || 0, end = pads.get(footprintKey([x1,y1])) || 0;
        if (length <= start + end) continue;
        const dx = (x1-x0)/length, dy = (y1-y0)/length;
        const halfWidth = layer === 'F.Cu' ? width/2 : -width/2;
        const nx = -dy*halfWidth, ny = dx*halfWidth;
        const ax = x0+dx*start, ay = y0+dy*start, bx = x1-dx*end, by = y1-dy*end;
        const z = layer === 'F.Cu' ? top + .01 : bottom - .01;
        pcbQuad(board, [ax+nx,ay+ny,z], [ax-nx,ay-ny,z], [bx-nx,by-ny,z], [bx+nx,by+ny,z], traceColor);
      }
    }
    function lettering(text, x, y) {
      const glyphs = {
        '0':'111101101101111','1':'010110010010111','2':'110001010100111','3':'110001010001110',
        '4':'101101111001001','5':'111100110001110','9':'111101111001110',A:'010101111101101',B:'110101110101110',
        C:'011100100100011',D:'110101101101110',G:'011100101101011',
        I:'111010010010111',J:'011001001101010',L:'100100100100111',O:'010101101101010',
        P:'110101110100100',S:'011100010001110',U:'101101101101111',V:'101101101101010'
      };
      const size = .24;
      x -= (4 * text.length - 1) * size / 2;
      y += 1.5 * size;
      const z = top + .025;
      for (const ch of text) {
        for (const [i, bit] of [...(glyphs[ch] || '')].entries()) if (bit === '1') {
          const xx = x + (i % 3) * size, yy = y - Math.floor(i / 3) * size;
          pcbQuad(board, [xx,yy,z], [xx+size,yy,z], [xx+size,yy+size,z], [xx,yy+size,z], silk);
        }
        x += 4 * size;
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
          cable(lead,path,radius,[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255));
      };
      lead.drawHarness(harness);
    }
  }

  // Round each polyline corner without overshooting its enclosure clearance.
  function cable(mesh, path, radius, color) {
    const mix = (a,b,t) => a.map((v,k) => v + (b[k] - v) * t);
    const delta = (a,b) => a.map((v,i) => v-b[i]);
    const unit = a => a.map(v => v/Math.hypot(...a));
    const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    path = path.filter((p, i) => !i || Math.hypot(...delta(p,path[i-1])) > 1e-6);
    if (path.length < 2) return;
    const centers = [path[0]];
    for (let i = 1; i < path.length - 1; i++) {
      const before = path[i-1], p = path[i], after = path[i+1];
      const bend = Math.min(2.3, .35 * Math.hypot(...delta(before,p)), .35 * Math.hypot(...delta(after,p)));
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
}

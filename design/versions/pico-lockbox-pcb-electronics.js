// Fitted Project 15 timer carrier. All coordinates use the closed enclosure's mm frame.
function addLockboxPCB(parts, objects, spec) {
  const {part, box} = kitGeometry(parts);
  const mask = [.075, .32, .235], laminate = [.62, .52, .31], gold = [.80, .66, .39];
  const silk = [.94, .94, .85], metal = '#babdc1', housing = '#282d31';
  const top = spec.topZ, bottom = top - spec.thickness;
  const [cx, cy] = spec.center;
  const left = cx - spec.width / 2, right = cx + spec.width / 2;
  const near = cy - spec.length / 2, far = cy + spec.length / 2;

  function component(id, title, position, parent) {
    objects.push({id, name: title, position, parent, partIds: [id]});
    const mesh = part(id, title, 'Timer carrier PCB');
    mesh.id = id;
    return mesh;
  }
  const board = component('carrier', 'Timer carrier PCB · 48 × 164 × 1.6 mm',
    [cx, cy, (bottom + top) / 2], 'empty-object');
  const holes = spec.holeCenters.map(([x, y]) => ({x, y, drill: spec.holeDiameter / 2}));
  function padHole(x, y, pad = .85) { holes.push({x, y, drill: .5, pad}); }

  // The actual switch and USB footprints determine the roof interfaces.
  const [picoX, picoY, picoSeat] = lockboxMounts.pico[0];
  const headers = component('pico-headers', 'Pico · two soldered 20-pin strips',
    [picoX, picoY, (top + picoSeat) / 2], 'carrier');
  const pitch = 2.54;
  for (const x of [picoX - 8.89, picoX + 8.89]) {
    box(headers, x - 1.22, picoY - 25.4, top, 2.44, 50.8, picoSeat - top, housing);
    for (let i = 0; i < 20; i++) {
      const y = picoY + (i - 9.5) * pitch;
      padHole(x, y);
      box(headers, x - .32, y - .32, bottom - 1.15, .64, .64, picoSeat + 1.25 - (bottom - 1.15), metal);
    }
  }
  for (let i = 1; i <= 4; i++) {
    const [x, y] = lockboxMounts['button-' + i][0];
    for (const dx of [-6.35, 6.35]) for (const dy of [-2.54, 2.54]) padHole(x + dx, y + dy, 1);
    lettering('B' + i, x - 14, y);
  }

  function connector(id, label, yCenter, count) {
    const x = 7, crimpBottom = top + pitch, crimpTop = crimpBottom + 8.5;
    const header = component(id, label, [x, yCenter, top], 'carrier');
    const lead = component(id + '-lead', id === 'j1' ? 'LCD · four jumper leads' : 'SG90 · three-wire lead',
      [x, yCenter, crimpBottom], id);
    box(header, x - 1.24, yCenter - count * pitch / 2, top, 2.48, count * pitch, pitch, housing);
    // The servo has a keyed three-position plug. The LCD uses four individual female crimps.
    if (id === 'j2') box(lead, x - 1.22, yCenter - 1.5 * pitch, crimpBottom, 2.44, 3 * pitch, 8.5, '#434143');
    for (let i = 0; i < count; i++) {
      const y = yCenter + (i - (count - 1) / 2) * pitch;
      padHole(x, y);
      const label = (id === 'j1' ? ['G','5V','SDA','SCL'] : ['G','5V','SIG'])[i];
      lettering(label, x + (label.length === 3 ? 3.5 : 3), y);
      box(header, x - .32, y - .32, bottom - 1.3, .64, .64, top + 8.5 - (bottom - 1.3), metal);
      if (id === 'j1') {
        box(lead, x - 1.18, y - 1.18, crimpBottom, 2.36, 2.36, 8.5, housing);
        const [lcdX, lcdY, lcdZ] = lockboxMounts.lcd1602[0];
        const tipX = lcdX + 2.225 + pitch * i, tipY = lcdY + 48.5, tipZ = lcdZ + 2.775;
        box(lead, tipX - 1.18, tipY - 8.5, tipZ - 1.18, 2.36, 8.5, 2.36, housing);
        // Run beside the LCD, then behind it to the four horizontal backpack pins.
        const runX = 1 + i * 1.6, runY = 89.2 - i * .78;
        cable(lead, [[x,y,crimpTop], [x,y,29.3], [runX,67,30.2], [runX,80,30.2],
          [13,runY,28.5], [tipX,runY,tipZ], [tipX,tipY,tipZ]],
          [[.22,.22,.24],[.79,.24,.21],[.91,.68,.14],[.19,.47,.77]][i]);
      } else {
        const [mount, axes] = lockboxMounts.sg90;
        // Approach the cable outlet normal to the servo case, in its installed orientation.
        function outletPoint(distance, towardShaft = 0) {
          const local = [-7.2 - i * 1.15, 6 + distance, 4.5 + towardShaft];
          return axes.map((axis, j) => mount[j] + Math.sign(axis) * local[Math.abs(axis) - 1]);
        }
        cable(lead, [[x,y,crimpTop], [x,y,28.7], [15,y,29.2],
          outletPoint(4.5, 6 - i * 1.4), outletPoint(4.5), outletPoint(0)],
          [[.36,.21,.15],[.78,.23,.22],[.91,.48,.12]][i]);
      }
    }
  }
  connector('j1', 'J1 · LCD1602 · GND / 5V / SDA / SCL', 58, 4);
  connector('j2', 'J2 · SG90 · GND / 5V / SIG', -49.5, 3);
  lettering('J1', 7, 66);
  lettering('J2', 7, -41.5);
  lettering('PICO SG90', -8, -20);
  lettering('U1', -8, -32);
  lettering('USB', -8, -84);
  lettering('1', 2.9, -86.05);

  // Tessellate a cell around each drill. The annular pads and board faces share
  // edges, and the bores remain open from either side, including the M3 holes.
  const columns = new Map();
  for (const hole of holes) {
    if (!columns.has(hole.x)) columns.set(hole.x, []);
    columns.get(hole.x).push(hole);
  }
  const xs = [...columns.keys()].sort((a, b) => a - b);
  for (const [i, x] of xs.entries()) {
    const x0 = i ? (xs[i-1] + x) / 2 : left;
    const x1 = i + 1 < xs.length ? (x + xs[i+1]) / 2 : right;
    const column = columns.get(x).sort((a, b) => a.y - b.y);
    for (const [j, hole] of column.entries()) {
      const y0 = j ? (column[j-1].y + hole.y) / 2 : near;
      const y1 = j + 1 < column.length ? (hole.y + column[j+1].y) / 2 : far;
      drillCell(hole, outline(x0, x1, y0, y1));
    }
  }
  const perimeter = outline(left, right, near, far);
  perimeter.forEach(([x, y], i) => {
    const [u, v] = perimeter[(i + 1) % perimeter.length];
    quad(board, [x,y,bottom], [u,v,bottom], [u,v,top], [x,y,top], laminate);
  });

  function outline(x0, x1, y0, y1) {
    const points = [];
    for (const [x,y,angle] of [[x0,y0,180], [x1,y0,270], [x1,y1,0], [x0,y1,90]]) {
      if ((x === left || x === right) && (y === near || y === far)) {
        const xx = x + (x === left ? 2 : -2), yy = y + (y === near ? 2 : -2);
        for (let j = 0; j <= 6; j++) {
          const a = (angle + 15 * j) * Math.PI / 180;
          points.push([xx + 2 * Math.cos(a), yy + 2 * Math.sin(a)]);
        }
      } else {
        points.push([x,y]);
      }
    }
    return points;
  }
  function drillCell({x, y, drill, pad}, boundary) {
    const tau = 2 * Math.PI;
    const n = pad ? 12 : 32;
    // Include all four corner bearings so the outer loop covers its rectangular cell.
    const angles = Array.from({length: n}, (_, i) => i * tau / n);
    for (const [xx, yy] of boundary) angles.push((Math.atan2(yy-y, xx-x) + tau) % tau);
    angles.sort((a,b) => a - b);
    const start = board.vertices.length, stride = pad ? 6 : 4;
    const distinct = angles.filter((a, i) => !i || a - angles[i-1] > 1e-8);
    for (const a of distinct) {
      const dx = Math.cos(a), dy = Math.sin(a);
      let edge = Infinity;
      for (const [i, [ax,ay]] of boundary.entries()) {
        const [bx,by] = boundary[(i + 1) % boundary.length];
        const ex = bx-ax, ey = by-ay, det = dx*ey-dy*ex;
        if (Math.abs(det) < 1e-10) continue;
        const u = ((ax-x)*dy - (ay-y)*dx) / det;
        const t = ((ax-x)*ey - (ay-y)*ex) / det;
        if (u >= -1e-8 && u <= 1+1e-8 && t > 0) edge = Math.min(edge, t);
      }
      const ring = pad ? [[edge,top],[pad,top],[drill,top],[drill,bottom],[pad,bottom],[edge,bottom]]
        : [[edge,top],[drill,top],[drill,bottom],[edge,bottom]];
      for (const [r,z] of ring) board.vertices.push([x+r*dx,y+r*dy,z]);
    }
    for (let i = 0; i < distinct.length; i++) {
      const a = start + i * stride, b = start + (i + 1) % distinct.length * stride;
      for (let k = 0; k < stride - 1; k++) {
        const color = k === 0 || k === stride - 2 ? mask : pad ? gold : laminate;
        board.faces.push([a+k,b+k,b+k+1], [a+k,b+k+1,a+k+1]);
        board.colors.push(color,color);
      }
    }
  }

  function quad(mesh, a, b, c, d, color) {
    const k = mesh.vertices.length;
    mesh.vertices.push(a,b,c,d);
    mesh.faces.push([k,k+1,k+2], [k,k+2,k+3]);
    mesh.colors.push(color,color);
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
        quad(board, [xx,yy,z], [xx+size,yy,z], [xx+size,yy+size,z], [xx,yy+size,z], silk);
      }
      x += 4 * size;
    }
  }

  // Round each polyline corner without overshooting its enclosure clearance.
  function cable(mesh, path, color) {
    const mix = (a,b,t) => a.map((v,k) => v + (b[k] - v) * t);
    const delta = (a,b) => a.map((v,i) => v-b[i]);
    const unit = a => a.map(v => v/Math.hypot(...a));
    const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    const centers = [path[0]];
    for (let i = 1; i < path.length - 1; i++) {
      const before = path[i-1], p = path[i], after = path[i+1];
      const bend = Math.min(2.3, .35 * Math.hypot(...delta(before,p)), .35 * Math.hypot(...delta(after,p)));
      const a = mix(p, before, bend / Math.hypot(...delta(before,p)));
      const b = mix(p, after, bend / Math.hypot(...delta(after,p)));
      for (let j = 0; j <= 4; j++) centers.push(mix(mix(a,p,j/4), mix(p,b,j/4), j/4));
    }
    centers.push(path.at(-1));
    let up = [1,0,0];
    const sides = 8;
    centers.forEach((point, i) => {
      const direction = unit(delta(centers[Math.min(i+1,centers.length-1)], centers[Math.max(0,i-1)]));
      const side = unit(cross(direction,up));
      up = unit(cross(side,direction));
      const start = mesh.vertices.length;
      for (let j = 0; j < sides; j++) {
        const a = j * 2 * Math.PI / sides;
        mesh.vertices.push(point.map((v,k) => v + .46 * (up[k]*Math.cos(a) + side[k]*Math.sin(a))));
      }
      if (i) for (let j = 0; j < sides; j++) {
        const a = start + j, b = start + (j + 1) % sides;
        mesh.faces.push([a-sides,b-sides,b], [a-sides,b,a]);
        mesh.colors.push(color,color);
      }
    });
  }
}

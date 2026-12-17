// Install the editable starter-kit devices in closed-box coordinates (mm).
window.PRODUCT_DATA = (() => {
  const kit = window.PRODUCT_DATA;
  const pcb = version === 'pico-lockbox-pcb';
  const slide = pcb ? lockboxSlide : null;
  const drawerHorn = pcb ? lockboxHornMotion : null;
  const opensRight = slide?.direction[1] === -1;
  const openBottom = Boolean(slide);
  const root = 'lockbox';
  const objects = [];
  const parts = [];
  function group(id, name, parent) {
    objects.push({id, name, parent, position: [0, 0, 0], partIds: []});
  }
  group(root, pcb ? 'Pico SG90 PCB Drawer' : 'Pico lock box', null);
  group('base-group', slide ? 'Sliding drawer and phone' : 'Lower shell and phone', root);
  group('lid-group', 'Upper shell and controls', root);
  group('empty-object', 'Electronics Assembly', 'lid-group');

  function addMesh(mesh) {
    const bounds = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const vertex of mesh.vertices) {
      for (let axis = 0; axis < 3; axis++) {
        bounds[axis] = Math.min(bounds[axis], vertex[axis]);
        bounds[axis + 3] = Math.max(bounds[axis + 3], vertex[axis]);
      }
    }
    mesh.bounds = bounds;
    parts.push(mesh);
    return bounds;
  }
  const rgbFromHex = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  for (const {id, title, parent, color, vertices, faces, faceColors, outerFaces, gripFaces} of lockboxMechanics) {
    const rgb = rgbFromHex(color);
    const colors = faces.map(() => rgb);
    for (const [hex, indices] of Object.entries(faceColors || {})) {
      const accent = rgbFromHex(hex);
      for (const i of indices) colors[i] = accent;
    }
    const mesh = {id, name: id, title, group: parent, vertices, faces, colors, baseColor: rgb};
    if (gripFaces) mesh.gripFaces = gripFaces;
    if (pcb && id.includes('Screw')) mesh.screwFinish = rgb;
    if (outerFaces) {
      const indices = [...new Set(outerFaces.flatMap(i => faces[i]))];
      const local = new Map(indices.map((index, i) => [index, i]));
      mesh.outerSkin = {name: id, vertices: indices.map(i => vertices[i]),
                        faces: outerFaces.map(i => faces[i].map(j => local.get(j)))};
    }
    const bounds = addMesh(mesh);
    const center = id === 'BoardCarrier' ? lockboxCarrierOrigin :
      [0, 1, 2].map(i => (bounds[i] + bounds[i + 3]) / 2);
    // Saved shell transforms use the pivots from before the enclosure was resized.
    if (id === 'ReceiverBase' || id === 'LiftOffLid') {
      center[0] = 26.15;
      center[1] = 0;
      // Extend the shell down from the existing roof without moving its editing pivot.
      if (openBottom && id === 'LiftOffLid') center[2] = 23.75;
    }
    // Extending the panel downward must not move the fork in saved layouts.
    if (pcb && id === 'UsbCableGate') center[2] = 11.29;
    if (pcb && /^Cap[1-4]$/.test(id)) {
      // Keep the pivot from the original flat-bottom post for saved layouts.
      const switchZ = lockboxMounts['button-' + id.slice(3)][0][2];
      center[2] = (switchZ + 5.35 + bounds[5]) / 2;
    }
    const object = {id, name: title, parent, position: center, partIds: [id]};
    if (pcb) {
      if (id === 'UsbCable') object.parent = 'empty-object';
      if (id === 'UsbMicroPlug' || id === 'UsbMicroNose') object.parent = 'UsbCable';
      if (id.startsWith('LcdScrew')) object.parent = 'lcd1602';
      if (id.startsWith('ServoScrew')) object.parent = 'sg90';
      if (id === 'UsbCableGate') object.parent = 'LiftOffLid';
      if (id.startsWith('PcbScrew')) object.mountReference = 'LiftOffLid';
    }
    objects.push(object);
  }

  function installDrawerSwitch(item, position, axes) {
    const place = local => axes.map((axis, i) => position[i] + Math.sign(axis)*local[Math.abs(axis)-1]);
    const {faces, vertices, finishes, plungerStart} = lockboxSwitch.body;
    const colors = new Array(faces.length);
    finishes.forEach(([start, hex], i) => colors.fill(rgbFromHex(hex), start, finishes[i+1]?.[0] ?? faces.length));
    const body = {id:item.id, name:item.id, title:item.name, group:'carrier',
      vertices:vertices.map(place), faces, colors};
    const [vertex, face] = plungerStart;
    body.plungerVertices = new Set(body.vertices.slice(vertex));
    body.plungerFaces = [face, body.faces.length];
    addMesh(body);
  }
  if (pcb) {
    const boardParts = [];
    addLockboxPCB(boardParts, objects, lockboxPCBSpec);
    boardParts.forEach(addMesh);
  }
  for (const item of kit.scene.objects.filter(item => Object.hasOwn(lockboxMounts, item.id))) {
    const [position, axes] = lockboxMounts[item.id];
    let parent = 'empty-object';
    if (pcb && (item.id === 'pico' || item.id.startsWith('button-'))) parent = 'carrier';
    const object = {...item, position, parent, mountReference: undefined};
    objects.push(object);
    if (pcb && item.id.startsWith('button-')) {
      installDrawerSwitch(item, position, axes);
      continue;
    }
    for (const id of item.partIds) {
      const mesh = {...kit.parts.find(p => p.id === id)};
      if (pcb && mesh.screwFinish) {
        const blue = rgbFromHex('#3394ff');
        mesh.colors = mesh.colors.map(color => color === mesh.screwFinish ? blue : color);
        mesh.screwFinish = blue;
      }
      const localVertices = mesh.vertices.map(vertex => vertex.map((v, i) => v - item.position[i]));
      // The kit preview uses a 2.5 mm Pico substrate. Its mounted PCB reference is 1 mm.
      if (pcb && item.id === 'pico') {
        for (const point of localVertices) point[2] = Math.max(0, point[2] - 1.5);
      }
      mesh.vertices = localVertices.map(local =>
        axes.map((axis, i) => position[i] + Math.sign(axis) * local[Math.abs(axis) - 1]));
      if (pcb && item.id === 'lcd1602') {
        // The native rear shapes are already in the installed coordinates.
        // Appending them preserves the face indices of the live LCD pixels.
        mesh.faces = mesh.faces.slice();
        mesh.colors = mesh.colors.slice();
        for (const detail of lockboxLcdRear) {
          const offset = mesh.vertices.length, color = rgbFromHex(detail.color);
          mesh.vertices.push(...detail.vertices);
          for (const face of detail.faces) {
            mesh.faces.push(face.map(index => index + offset));
            mesh.colors.push(color);
          }
        }
      }
      if (mesh.plungerVertexRange) mesh.plungerVertices = new Set(mesh.vertices.slice(...mesh.plungerVertexRange));
      addMesh(mesh);
    }
  }
  const cadDirectory = '../output/cad/' + (pcb ? 'pico-lockbox-pcb/' : 'pico-lockbox/');
  const controlMounts = {lcd1602: 'LiftOffLid', LcdTape1: 'LiftOffLid', LcdTape2: 'LiftOffLid',
    'button-1': 'breadboard', 'button-2': 'breadboard', 'button-3': 'breadboard', 'button-4': 'breadboard',
    Cap1: 'button-1', Cap2: 'button-2', Cap3: 'button-3', Cap4: 'button-4'};
  // Layouts saved before CAD datums were included with each placement.
  const buttonPivots = z => Object.fromEntries([62.58,44.80,27.02,9.24].flatMap((y,i) => [
    ['button-'+(i+1),[-8,y,15.02]], ['Cap'+(i+1),[-7.99965,y,z]]
  ]));
  const splitPivots = {
    ...buttonPivots(28.185), ReceiverBase:[26.15,0,.86], LiftOffLid:[26.15,0,23.75],
    PhoneGauge:[-3.9,0,-3.86], UsbMicroPlug:[-8,-70.35,20.56], UsbMicroNose:[-8,-64.65,20.56],
    UsbCable:[-18.8,13.6519,20.56], UsbCableTie:[-28.8,79,21.435],
    LcdScrew1:[11,-1.59,25.2], LcdScrew2:[11,73.41,25.2], LcdScrew3:[42,-1.59,25.2],
    carrier:[-6,-38,14.22], keypad:[-8,35.5,14.22], pico:[-8,-38,17.56], 'pico-headers':[-8,-38,16.29],
    sg90:[30.5,-34.55,21], ServoScrew1:[16.7,-53.45,21], ServoScrew2:[44.3,-53.45,21],
    lcd1602:[26.5,35.91,17], j4:[-8,18.13,15.02],
    ...Object.fromEntries([-39,-55,-22].flatMap((y,i) => [
      ['j'+(i+1),[7.5,y,15.02]], ['j'+(i+1)+'-lead',[7.5,y,17.56]]
    ])),
    ...Object.fromEntries([[-20.8,-66.8],[8.5,-66.8],[-20.8,-9.2],[8.5,-9.2],
      [-16.4,-1.5],[.4,-1.5],[-16.4,72.5],[.4,72.5]].map(([x,y],i) => ['PcbScrew'+(i+1),[x,y,15.22]]))
  };
  const oldCarrierPivots = {
    ...buttonPivots(29.935), ReceiverBase:[26.15,0,1.86], LiftOffLid:[26.15,0,23.75], PhoneGauge:[-3.9,-2,-3.81],
    carrier:[-8,-6,14.22], pico:[-8,-36.88,17.56], 'pico-headers':[-8,-36.88,16.29],
    j1:[7,58,15.02], 'j1-lead':[7,58,17.56], j2:[7,-49.5,15.02], 'j2-lead':[7,-49.5,17.56],
    lcd1602:[37.75,35.91,20.5], sg90:[34.5,-34.55,21], UsbMicroPlug:[-8,-69.23,20.56],
    UsbMicroNose:[-8,-63.53,20.56], ServoScrew1:[20.7,-53.45,21], ServoScrew2:[48.3,-53.45,21],
    PcbScrew1:[-28,72,15.22], PcbScrew2:[12,72,15.22], PcbScrew3:[-28,-84,15.22], PcbScrew4:[12,-84,15.22]
  };
  const oldCarrierNames = {
    ReceiverBase:'Inset phone drawer · upper hooks, lower guides and keeper',
    LiftOffLid:'Open-bottom upper shell · upper and lower rails, rubber feet',
    carrier:'Timer carrier PCB · 48 × 164 × 1.6 mm',
    UsbMicroPlug:'Low-profile Micro-B plug · insulated body', UsbMicroNose:'Micro-B plug · exposed shell',
    j2:'J2 · SG90 · GND / 5V / SIG'
  };
  const oldCabinet = {...oldCarrierPivots, PhoneGauge:[-3.9,0,-3.81]};
  const preUsbC = {...oldCabinet, pico:[-8,-61.88,17.56], 'pico-headers':[-8,-61.88,16.29]};
  const railHousing = {...preUsbC, ReceiverBase:[26.15,0,1.86], LiftOffLid:[26.15,0,12.25]};
  const earlyServo = {...railHousing, sg90:[39.25,-61,35]};
  // The earlier slim enclosures shared the display and servo positions.
  const slimMounts = {
    lcd1602:[21.5,-7,3.45], LcdScrew1:[6,-44.5,11.65], LcdScrew2:[6,30.5,11.65], LcdScrew3:[37,-44.5,11.65],
    ServoScrew1:[10.9,-71.85,9.5], ServoScrew2:[38.5,-71.85,9.5]
  };
  const slimNames = {
    PhoneGauge:'iPhone 17 Pro · fit reference',
    LiftOffLid:'Fixed shell · 64.8 mm service slot, integral bearing lands and cable guides',
    ...Object.fromEntries([1,2,3,4].map(i=>['PcbScrew'+i,'M3 × 6 PCB screw '+i])),
    ...Object.fromEntries([1,2].map(i=>['ServoScrew'+i,'M2 × 6 servo mounting screw '+i]))
  };
  const layout = pcb ? {
      layoutRevision: 'adjusted-mainboard-lcd',
      layoutStorageVersion: version,
      fixedPcbMounts: ['carrier'],
      previousFactoryNames:slimNames,
      mergedPartIds: {LcdWasher4:'LcdScrew4',ServoWasher1:'ServoScrew1',ServoWasher2:'ServoScrew2',
        keypad:'carrier',j3:'carrier',j4:'carrier','j3-lead':'carrier',KeypadReference:'carrier',PcbReference:'carrier',
        PcbScrew5:'carrier',PcbScrew6:'carrier',PcbScrew7:'carrier',PcbScrew8:'carrier'},
      relocatedMounts: Object.fromEntries(objects.filter(item=>item.id.startsWith('PcbScrew')).map(item=>[item.id,'LiftOffLid'])),
      previousLayouts: [{
        revision:'rectangular-mainboard',
        // These two user-editable assemblies were baked into the new CAD.
        // Map the new mesh coordinates back to their previous signed CAD axes.
        adoptedPlacements:{
          carrier: {pivot:[-12.7,14.25,6.6], previousAxes:[1,2,3]},
          lcd1602: {pivot:[15.5,14,3.45], previousAxes:[-1,-2,3]}
        }
      }, {
        revision:'retained-plug-m25',
        mountXYZ:{carrier:[-6.3,-3.75,6.6]},
        factoryNames:{carrier:'Pico and four-button mainboard · 34.6 × 146.5 × 1.6 mm'}
      }, {
        revision:'jacket-exit-mainboard',
        mountXYZ:{...slimMounts, UsbCableGate:[-7.4,86.725,11.29], UsbCableTie:[-6.6,84.5,13.79]},
        factoryNames:{carrier:'Pico and four-button mainboard · 36 × 147 × 1.6 mm',
          UsbCableGate:'Flush cable outlet insert · 3.6 mm jacket bore'}
      }, {
        revision:'slim-mainboard',
        mountXYZ:{...slimMounts,j1:[-19.5,39,7.4],j2:[-19.5,55,7.4],
          'j1-lead':[-19.5,39,9.94],'j2-lead':[-19.5,55,9.94]},
        factoryNames:{carrier:'Pico and four-button mainboard · 36 × 147 × 1.6 mm'}
      }, {
        revision:'slim-split-pcb', mountXYZ:{...slimMounts,carrier:[-6,38,6.6]},
        factoryNames:{carrier:'Pico controller PCB · 36 × 64 × 1.6 mm'}
      }, {
        revision:'handset-split-pcb', mountXYZ:{
          ...splitPivots, sg90:[24.7,-52.95,21], PhoneGauge:[6,0,-3.86], lcd1602:[21.5,35.91,17],
          PcbScrew2:[2.5,-66.8,15.22], ServoScrew1:[10.9,-71.85,21], ServoScrew2:[38.5,-71.85,21],
          LcdScrew1:[6,-1.59,25.2], LcdScrew2:[6,73.41,25.2], LcdScrew3:[37,-1.59,25.2],
          UsbCableTie:[-28.8,79,26.875], UsbCable:[-18.8,13.6519,23.28025]
        }, factoryNames:{carrier:'Pico controller PCB · 36 × 64 × 1.6 mm'}
      }, {
        revision:'compact-split-pcb', mountXYZ:splitPivots,
        factoryNames:{LiftOffLid:'Fixed shell · 77 mm service slot, integral bearing lands and cable guides',
          carrier:'Pico controller PCB · 36 × 64 × 1.6 mm'}
      }, ...[
        ['pcb-drawer-lower-guides',oldCarrierPivots,oldCarrierNames.LiftOffLid],
        ['pcb-drawer-open-bottom',oldCarrierPivots,'Open-bottom upper shell · sides, back and captured rails'],
        ['pcb-drawer-right',oldCarrierPivots,'Electronics roof · captured slide rails'],
        ['pcb-cabinet-usbc',oldCabinet,'Electronics roof · captured slide rails'],
        ['pcb-cabinet-v1',preUsbC,'Electronics roof · captured slide rails'],
        ['pcb-side-latch-v1',railHousing,'Fixed housing · captured slide rails'],
        ['pcb-slide-v1',earlyServo,'Fixed housing · captured slide rails'],
        ['pcb-carrier-v1',{...earlyServo, ReceiverBase:[26.15,0,-.5], LiftOffLid:[26.15,0,20.75]},
          'Lift-off lid · keyed locating skirt']
      ].map(([revision,mountXYZ,shellName])=>({
        revision, mountXYZ, factoryNames:{...oldCarrierNames,LiftOffLid:shellName}
      }))]
    } : {
      layoutRevision: 'left-controls-row25',
      layoutStorageVersion: 'pico-lockbox-16x9',
      layoutTemplateVersion: 'pico-lockbox',
      relocatedMounts: {PhoneGauge: 'ReceiverBase', sg90: 'LiftOffLid', ...controlMounts},
      previousMountXY: {sg90: [60, -64], BoardCarrier: [-8, -6], breadboard: [-8, -6], pico: [-8, -66.96]},
      previousLayouts: [{
        revision: 'left-controls', mountXY: {}, mountZ: {}, relocatedMounts: controlMounts
      }, {
        revision: 'compact-controls', mountXY: {}, mountZ: {}, relocatedMounts: controlMounts
      }, {
        revision: 'inboard-latch', mountXY: {}, mountZ: {}
      }, {
        revision: 'balanced-carrier', mountXY: {sg90: [60, -64]}, mountZ: {}
      }, {
        revision: 'arm-latch', mountZ: {}
      }, {
        revision: 'cable-clearance', mountZ: {LiftOffLid: 16.6375}
      }, {
        revision: 'lift-off',
        mountZ: {LiftOffLid: 20.75, BoardCarrier: 18.8, breadboard: 21, pico: 27.02,
          'button-1': 27.02, 'button-2': 27.02, 'button-3': 27.02, 'button-4': 27.02,
          Cap1: 34.585, Cap2: 34.585, Cap3: 34.585, Cap4: 34.585}
      }, {
        revision: 'equal-halves', mountZ: {PhoneGauge: 4.46, breadboard: 21, pico: 27.02,
          'button-1': 27.02, 'button-2': 27.02, 'button-3': 27.02, 'button-4': 27.02,
          Cap1: 34.585, Cap2: 34.585, Cap3: 34.585, Cap4: 34.585}
      }, {
        revision: 'portrait-slim',
        mountZ: {PhoneGauge: 4.46, breadboard: 17, pico: 23.02,
          lcd1602: 14, sg90: 28.5, 'button-1': 23.02, 'button-2': 23.02,
          'button-3': 23.02, 'button-4': 23.02,
          Cap1: 30.585, Cap2: 30.585, Cap3: 30.585, Cap4: 30.585}
      }, {
        revision: 'portrait',
        mountZ: {PhoneGauge: 4.46, breadboard: 29, pico: 35.02,
          lcd1602: 26, sg90: 40.5, 'button-1': 35.02, 'button-2': 35.02,
          'button-3': 35.02, 'button-4': 35.02,
          Cap1: 42.585, Cap2: 42.585, Cap3: 42.585, Cap4: 42.585}
      }]};
  const dimension = n => Number(n.toFixed(2));
  const lengthWidthThickness = bounds => [1,0,2].map(axis=>dimension(bounds[axis+3]-bounds[axis]));
  const shellBounds = parts.find(p=>p.id==='LiftOffLid').bounds;
  const shellSize = lengthWidthThickness(shellBounds);
  const phoneLimit = pcb ? lengthWidthThickness(parts.find(p=>p.id==='PhoneGauge').bounds) : null;
  const overCaps = pcb && dimension(Math.max(...parts.filter(part=>/^Cap[1-4]$/.test(part.id))
    .map(part=>part.bounds[5])) - shellBounds[2]);
  const fitChecks = pcb ? [
    {id:'Mainboard-Fit-Check', label:'Plastic PCB fit template', orientation:'Flat on the bed at 100% scale',
      description:'Full-size gauge for the four mainboard mounts and the two-layer PCB component spacing.',
      materialProject:true, boardFile:'Pico-Drawer-Mainboard.kicad_pcb',
      check:'Check the 146.5 × 30 × 1.6 mm board against the four M2.5 mounts. Place the Pico headers in the two 20-pin rows and fit B1–B4 in their lead and locating holes. The J1 and J2 holes follow the two-layer PCB. Use the component guide on the matching R2 card for prototype header positions.'},
    {id:'LCD-Fit-Frame', label:'LCD1602 mounting frame', orientation:'Roof face down',
      check:'Seat the bezel in the window and align all four M2.5 mounts. Connect the leads. Lay a rigid, flat, nonconductive sheet across all four height posts. The backpack and plug should clear the sheet.'},
    {id:'SG90-Fit-Cradle', label:'SG90 mounting cradle', orientation:'Roof face down',
      check:'Check that an M2.5 screw passes through each original ear hole. Tap both printed pilots M2.5 × 0.45, seat the servo, and fit both M2.5 × 6 mm screws. Each head should sit flat on its ear and hold the servo steady.'},
    {id:'Pico-USB-Fit-Jig', label:'Pico and USB cable jig', orientation:'Roof face down', companion:'UsbCableGate',
      check:'First pass a 2.5 mm nylon tie through the printed saddle. Seat your Pico, feed the Micro-B plug through the 16 × 9 mm window and plug it in. Fit the wide outlet clip behind the molded plug. Secure the clip and cable with the tie. A gentle pull on the cable should leave the plug fully seated.'},
    {id:'Switch-Fit-Jig', label:'Switch mounting jig', orientation:'Closed side on the bed, C opening upright', companion:'Cap1',
      check:'Slide the bare switch in from the side. Seat all four leads and both pegs, then fit the B1 Reference-grip hat from above. It should spring back freely through the 15 mm opening. Tap the pilot M2.5 × 0.45 and check one M2.5 × 6 mm screw.'}
  ] : [];
  return {config: {version, title: versions[version], viewerOnly: true, cadDirectory, fitChecks, phoneLimit,
    cadFrontY: slide ? slide.direction[1] : -1,
    cadRightY: opensRight ? -1 : undefined,
    nativePath: cadDirectory + 'Pico-Lockbox-Mechanics.FCStd',
    description: pcb ? shellSize.join(' × ')+' mm shell · '+overCaps+' mm over buttons · right-opening phone drawer' :
      'Lift-off lid · USB-powered Pico · SG90 arm latch'},
    scene: {name: 'Object hierarchy', objects,
      closure: slide ? {type: 'slide', openBottom, ...slide} : {type: 'lift', group: 'lid-group', direction: [0,0,1], travel: 65},
      hornPivot: lockboxHornPivot, hornMotion: drawerHorn, buttonTravel: pcb ? lockboxSwitch.travel : .45,
      servoAngles: lockboxServoAngles, ...layout},
    parts, missing: []};
})();

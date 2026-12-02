// Install the editable starter-kit devices in closed-box coordinates (mm).
window.PRODUCT_DATA = (() => {
  const kit = window.PRODUCT_DATA;
  const pcb = version === 'pico-lockbox-pcb';
  // An older cached PCB mesh describes the lift-off enclosure.
  const slide = pcb && typeof lockboxSlide !== 'undefined' ? lockboxSlide : null;
  const drawerHorn = slide && typeof lockboxHornMotion !== 'undefined' ? lockboxHornMotion : null;
  const caseBody = slide && lockboxMechanics.find(part => part.id === 'CabinetBody');
  const root = 'lockbox';
  const objects = [];
  const parts = [];
  function group(id, name, parent) {
    objects.push({id, name, parent, position: [0, 0, 0], partIds: []});
  }
  group(root, pcb ? 'Pico SG90 PCB Drawer' : 'Pico lock box', null);
  group('base-group', slide ? 'Sliding drawer and phone' : 'Lower shell and phone', root);
  group('lid-group', caseBody ? 'Fixed case and controls' : slide ? 'Rail housing and controls' : 'Upper shell and controls', root);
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
  for (const {id, title, parent, color, vertices, faces, faceColors, outerFaces} of lockboxMechanics) {
    const rgb = rgbFromHex(color);
    const colors = faces.map(() => rgb);
    for (const [hex, indices] of Object.entries(faceColors || {})) {
      const accent = rgbFromHex(hex);
      for (const i of indices) colors[i] = accent;
    }
    const mesh = {id, name: id, title, group: parent, vertices, faces, colors, baseColor: rgb};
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
    }
    const object = {id, name: title, parent, position: center, partIds: [id]};
    // Install new hardware on its mating part when loading an existing layout.
    if (caseBody) {
      if (id.startsWith('DrawerGlide')) object.mountReference = 'ReceiverBase';
      if (id === caseBody.id || id.startsWith('CaseScrew')) object.mountReference = 'LiftOffLid';
    }
    objects.push(object);
  }

  if (pcb) {
    const boardParts = [];
    addLockboxPCB(boardParts, objects, lockboxPCBSpec);
    boardParts.forEach(addMesh);
  }
  for (const item of kit.scene.objects.filter(item => Object.hasOwn(lockboxMounts, item.id))) {
    const [position, axes] = lockboxMounts[item.id];
    const mountedOnBoard = pcb && (item.id === 'pico' || item.id.startsWith('button-'));
    const object = {...item, position, parent: mountedOnBoard ? 'carrier' : 'empty-object', mountReference: undefined};
    objects.push(object);
    for (const id of item.partIds) {
      const mesh = {...kit.parts.find(p => p.id === id)};
      const localVertices = mesh.vertices.map(vertex => vertex.map((v, i) => v - item.position[i]));
      // The kit preview uses a 2.5 mm Pico substrate. Its mounted PCB reference is 1 mm.
      if (pcb && item.id === 'pico') {
        for (const point of localVertices) point[2] = Math.max(0, point[2] - 1.5);
      }
      mesh.vertices = localVertices.map(local =>
        axes.map((axis, i) => position[i] + Math.sign(axis) * local[Math.abs(axis) - 1]));
      addMesh(mesh);
    }
  }
  const cadDirectory = '../output/cad/' + (pcb ? 'pico-lockbox-pcb/' : 'pico-lockbox/');
  const controlMounts = {lcd1602: 'LiftOffLid', LcdTape1: 'LiftOffLid', LcdTape2: 'LiftOffLid',
    'button-1': 'breadboard', 'button-2': 'breadboard', 'button-3': 'breadboard', 'button-4': 'breadboard',
    Cap1: 'button-1', Cap2: 'button-2', Cap3: 'button-3', Cap4: 'button-4'};
  const previousServoMount = drawerHorn ? {sg90: [39.25, -61, 35]} : {};
  const railHousingNames = {
    'lid-group': 'Rail housing and controls',
    ReceiverBase: 'Phone drawer · hook runners and keeper',
    LiftOffLid: 'Fixed housing · captured slide rails'
  };
  // Keep each user's translation and quarter-turn about the previous CAD pivot.
  const railHousingPivots = {ReceiverBase: [26.15, 0, 1.86], LiftOffLid: [26.15, 0, 12.25],
    PhoneGauge: [-3.9, 0, -3.81]};
  const layout = pcb ? {
      layoutRevision: caseBody ? 'pcb-cabinet-v1' : drawerHorn ? 'pcb-side-latch-v1' : slide ? 'pcb-slide-v1' : 'pcb-carrier-v1',
      layoutStorageVersion: version, fixedPcbMount: 'carrier',
      previousLayouts: [...(caseBody ? [{revision: 'pcb-side-latch-v1', mountXYZ: railHousingPivots, factoryNames: railHousingNames}] : []),
        ...(drawerHorn ? [{revision: 'pcb-slide-v1', mountXYZ: {...(caseBody ? railHousingPivots : {}), ...previousServoMount},
          factoryNames: caseBody ? railHousingNames : undefined}] : []), {
        revision: 'pcb-carrier-v1', mountXYZ: previousServoMount, mountZ: {ReceiverBase: -.5, LiftOffLid: 20.75},
        factoryNames: {
          'base-group': 'Lower shell and phone', 'lid-group': 'Upper shell and controls',
          ReceiverBase: 'Base · open phone bay and latch keeper', LiftOffLid: 'Lift-off lid · keyed locating skirt'
        }
      }]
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
  return {config: {version, title: versions[version], viewerOnly: true, cadDirectory,
    cadFrontY: caseBody ? 1 : -1,
    nativePath: cadDirectory + 'Pico-Lockbox-Mechanics.FCStd',
    description: caseBody ? 'Front-opening phone drawer · fixed electronics roof with a Pico carrier PCB · SG90 latch' :
      slide ? 'Sliding phone drawer · screw-mounted carrier PCB · SG90 latch' :
      pcb ? 'Screw-mounted timer carrier PCB · USB-powered Pico · SG90 arm latch' :
      'Lift-off lid · USB-powered Pico · SG90 arm latch'},
    scene: {name: 'Object hierarchy', objects,
      closure: slide ? {type: 'slide', caseBody: caseBody?.id, ...slide} : {type: 'lift', group: 'lid-group', direction: [0,0,1], travel: 65},
      hornPivot: lockboxHornPivot, hornMotion: drawerHorn,
      servoAngles: lockboxServoAngles, ...layout},
    parts, missing: []};
})();

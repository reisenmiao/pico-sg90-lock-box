// Inline and enlarged views share the same CAD meshes and camera controls.
function createPrintCatalogPreview(make, setViewLink, revision) {
  const cards = new Map(), scripts = new Map();
  const blue = [.11,.43,.84], white = [.96,.96,.93], dark = [.15,.17,.18];
  const defaultEye = [.55,-1,.85];
  function load(name, read) {
    if (!scripts.has(name)) {
      scripts.set(name, new Promise((resolve, reject) => {
        const script = make('script');
        script.src = 'versions/' + name + '.js' + revision;
        script.onload = () => resolve(read());
        script.onerror = () => {
          scripts.delete(name);
          script.remove();
          reject(new Error('Could not load ' + name));
        };
        document.head.append(script);
      }));
    }
    return scripts.get(name);
  }
  const extras = () => load('pico-print-catalog-meshes', () => picoPrintCatalogMeshes);
  function colored(mesh, id, name, color) {
    return {...mesh, id, name, colors:typeof color === 'function' ? mesh.faces.map(color) : Array(mesh.faces.length).fill(color)};
  }
  function highlightHatPeg(part) {
    // On the installed hat the socket opens toward -Z. Only the pilot lies
    // within 1 mm of the axis on this side of the hat's midplane.
    const [cx, cy, cz] = [0,1,2].map(i => (part.bounds[i] + part.bounds[i+3]) / 2);
    const onPeg = part.vertices.map(([x,y,z]) => (x-cx)**2 + (y-cy)**2 < 1 && z < cz);
    const amber = [1,.60,.14];
    return {...part, colors:part.faces.map((face, i) => face.every(v => onPeg[v]) ? amber : part.colors[i])};
  }
  function cameraFor(canvas, tag) {
    const view = new KitModelView(canvas.id, 'print', tag?.id, {webgl:!!tag});
    view.retainOpaqueGeometry = !!tag;
    canvas.onkeydown = event => {
      const step = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
      if (!step) return;
      event.preventDefault();
      orbitCadView(view, ...step, Math.PI/12);
      view.queueCameraFrame();
    };
    return view;
  }
  function canvasFor(id, name) {
    const canvas = make('canvas');
    canvas.id = id;
    canvas.tabIndex = 0;
    canvas.style.touchAction = 'none';
    canvas.setAttribute('aria-label', name + ' 3D preview. Drag or use arrow keys to rotate. Scroll to zoom.');
    return canvas;
  }
  function makeCopperView() {
    const viewport = make('div'), sheet = make('div'), image = make('img');
    viewport.className = 'catalog-copper-viewport';
    viewport.tabIndex = 0;
    viewport.setAttribute('role','region');
    sheet.className = 'catalog-copper-sheet';
    image.draggable = false;
    sheet.append(image);
    viewport.append(sheet);

    let scale = 1, side = 'top', drag = null;
    function pointAt(x, y) {
      const box = image.getBoundingClientRect();
      return box.width ? [(x-box.left)/box.width,(y-box.top)/box.height] : [.5,.5];
    }
    function fitScale(length, width) {
      return Math.min((viewport.clientWidth-24)/length, (viewport.clientHeight-24)/width);
    }
    // Keep the same point under the cursor when changing scale. The surface
    // uses native scrolling so a zoomed drawing can also be swiped on touch.
    function showAt(nextScale, point = [.5,.5], anchor) {
      if (!viewport.clientWidth || !viewport.clientHeight) return;
      scale = Math.max(1,Math.min(16,nextScale));
      const board = lockboxPCBSpec.boards[0], fit = fitScale(board.length,board.width);
      image.style.width = (board.length*fit*scale) + 'px';
      image.style.height = (board.width*fit*scale) + 'px';
      const target = anchor || [viewport.clientWidth/2,viewport.clientHeight/2];
      viewport.scrollLeft = image.offsetLeft + point[0]*image.offsetWidth - target[0];
      viewport.scrollTop = image.offsetTop + point[1]*image.offsetHeight - target[1];
    }
    function zoom(factor, event) {
      const box = viewport.getBoundingClientRect();
      const x = event ? event.clientX : box.left+viewport.clientWidth/2;
      const y = event ? event.clientY : box.top+viewport.clientHeight/2;
      showAt(scale*factor,pointAt(x,y),[x-box.left,y-box.top]);
    }
    function locate(detail) {
      if (!detail) { showAt(1); return; }
      const board = lockboxPCBSpec.boards[0];
      let [x1,y1,,x2,y2] = detail.bounds;
      const header = board.connectors.find(item => item.id === detail.id);
      if (header) {
        const xs = header.pins.map(([x]) => x), ys = header.pins.map(([,y]) => y);
        x1 = Math.min(...xs); x2 = Math.max(...xs);
        y1 = Math.min(...ys); y2 = Math.max(...ys);
      }
      // Include the outer pads and silk on every screen aspect ratio. A
      // header's copper footprint ends at the pins under its bent body.
      const margin = 3;
      const fit = fitScale(y2-y1+2*margin,x2-x1+2*margin);
      const u = .5 - ((y1+y2)/2-board.center[1])/board.length;
      const v = .5 - ((x1+x2)/2-board.center[0])/board.width;
      showAt(fit/fitScale(board.length,board.width),[u,side === 'top' ? v : 1-v]);
    }
    viewport.addEventListener('wheel',event => {
      event.preventDefault();
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1);
      zoom(Math.exp(-delta*.002),event);
    }, {passive:false});
    viewport.onpointerdown = event => {
      if (event.pointerType === 'touch' || event.button !== 0) return;
      drag = [event.pointerId,event.clientX,event.clientY,viewport.scrollLeft,viewport.scrollTop];
      viewport.setPointerCapture(event.pointerId);
      viewport.classList.add('is-panning');
    };
    viewport.onpointermove = event => {
      if (drag?.[0] !== event.pointerId) return;
      viewport.scrollLeft = drag[3] + drag[1] - event.clientX;
      viewport.scrollTop = drag[4] + drag[2] - event.clientY;
    };
    viewport.onlostpointercapture = () => { drag = null; viewport.classList.remove('is-panning'); };
    viewport.onkeydown = event => {
      const delta = {ArrowLeft:[-48,0],ArrowRight:[48,0],ArrowUp:[0,-48],ArrowDown:[0,48]}[event.key];
      if (delta) viewport.scrollBy(...delta);
      else if (['+','='].includes(event.key)) zoom(1.3);
      else if (event.key === '-') zoom(1/1.3);
      else return;
      event.preventDefault();
    };
    new ResizeObserver(() => {
      if (viewport.clientWidth && !viewport.hidden && scale === 1) showAt(1);
    }).observe(viewport);
    return {viewport, image, zoom, locate, change(nextSide, keepPosition, detail) {
      const box = viewport.getBoundingClientRect();
      const point = pointAt(box.left+viewport.clientWidth/2,box.top+viewport.clientHeight/2);
      if (side !== nextSide) point[1] = 1-point[1];
      side = nextSide;
      image.alt = (side === 'top' ? 'Component' : 'Solder') + ' side of the Pico mainboard, USB end on the left';
      viewport.setAttribute('aria-label',image.alt + '. Arrow keys pan, plus and minus zoom, Home fits the board.');
      image.src = 'assets/products/pico-mainboard-' + side + '.svg' + revision;
      if (keepPosition) showAt(scale,point); else locate(detail);
    }};
  }
  let modal;
  function makeModal() {
    const dialog = make('dialog'), title = make('h2'), header = make('div'), close = make('button', 'Close');
    dialog.className = 'spring-inspection catalog-preview-dialog';
    title.id = 'catalog-preview-title';
    dialog.setAttribute('aria-labelledby', title.id);
    header.className = 'spring-inspection-bar';
    header.append(title, close);
    close.onclick = () => dialog.close();
    const tools = make('div'), label = make('label'), picker = make('select');
    const boardViews = make('div'), copper = makeCopperView(), focus = make('select'), focusLabel = make('label','Focus on ');
    focusLabel.append(focus);
    for (const [ref, name, mesh] of [['','Whole board',''],['U1','U1 · Pico','pico'],['J1','J1 · LCD','j1'],['J2','J2 · SG90','j2'],
      ['B1','B1 · Unit','button-1'],['B2','B2 · Increase','button-2'],['B3','B3 · Decrease','button-3'],['B4','B4 · Start','button-4']]) {
      const option = make('option',name);
      option.value = ref;
      option.dataset.mesh = mesh;
      focus.append(option);
    }
    boardViews.className = 'catalog-board-views';
    boardViews.setAttribute('role','group');
    boardViews.setAttribute('aria-label','Mainboard view');
    for (const [mode, name] of [['assembled','Assembled 3D'],['bare','Bare board 3D'],['top','Top copper'],['bottom','Bottom copper']]) {
      const button = make('button',name);
      button.dataset.mode = mode;
      button.onclick = () => chooseView(mode);
      boardViews.append(button);
    }
    const reset = make('button', 'Reset view'), smaller = make('button', 'Zoom out'), larger = make('button', 'Zoom in');
    tools.className = 'spring-inspection-tools';
    tools.append(label, focusLabel, smaller, larger, reset);
    const stage = make('div'), regularCanvas = canvasFor('catalog-preview-canvas', 'Enlarged model');
    const boardCanvas = canvasFor('catalog-mainboard-canvas','Mainboard');
    stage.className = 'spring-inspection-stage';
    const tag = make('span');
    tag.id = 'catalog-preview-camera-tag';
    tag.hidden = true;
    stage.append(regularCanvas,boardCanvas,copper.viewport,tag);
    const note = make('p'), status = make('p');
    status.setAttribute('role','status');
    dialog.append(header, boardViews, tools, stage, note, status);
    document.body.append(dialog);
    let active, opener, camera, parts, mode, regularCamera, boardCamera;
    const isCopper = () => mode === 'top' || mode === 'bottom';
    const focusedMesh = () => active.board?.assembled.find(part => part.id === focus.selectedOptions[0].dataset.mesh);
    copper.image.onerror = () => {
      if (isCopper()) status.textContent = 'Could not load the copper artwork. Select the layer again to retry.';
    };
    function frame() {
      if (isCopper()) { copper.locate(focusedMesh()); return; }
      if (active.board) {
        camera.studyParts = active.board[mode];
        const detail = focusedMesh();
        camera.framingParts = detail ? [detail] : null;
      } else camera.studyParts = !active.inspectPieces || picker.value === 'all' ? parts : [parts[Number(picker.value)]];
      setCadView(camera, active.eye || defaultEye);
    }
    function chooseView(nextMode) {
      const keepPosition = isCopper();
      const keepCamera = ['assembled','bare'].includes(mode) && ['assembled','bare'].includes(nextMode);
      mode = nextMode;
      for (const button of boardViews.children) button.setAttribute('aria-pressed',String(button.dataset.mode === mode));
      regularCanvas.hidden = !!active.board;
      boardCanvas.hidden = !active.board || isCopper();
      copper.viewport.hidden = !isCopper();
      focusLabel.hidden = !active.board;
      const descriptions = {
        assembled:'U1 carries the Pico. B1–B4 are the switches. J1 connects the LCD and J2 connects the SG90 servo.',
        bare:'The through-holes, mounting holes and copper routes are visible on the unpopulated mainboard.',
        top:'Component side · USB end on the left. Teal lines show copper traces, gold marks exposed pads and ivory marks silkscreen.',
        bottom:'Solder side · USB end on the left. Teal lines show copper traces and gold marks exposed pads.'
      };
      note.textContent = descriptions[mode] || active.note || '';
      note.hidden = !note.textContent;
      if (isCopper()) {
        copper.change(mode,keepPosition,focusedMesh());
        status.textContent = 'Scroll to zoom. Drag, swipe or use the arrow keys to pan.';
      } else {
        if (keepCamera) {
          camera.studyParts = active.board[mode];
          camera.draw();
        } else frame();
        status.textContent = 'Drag to rotate. Scroll to zoom.';
      }
    }
    picker.onchange = focus.onchange = frame;
    reset.onclick = () => { focus.value = ''; frame(); };
    copper.viewport.addEventListener('keydown',event => {
      if (event.key === 'Home') { event.preventDefault(); reset.click(); }
    });
    for (const [button, factor] of [[smaller,1/1.3],[larger,1.3]]) {
      button.onclick = () => {
        if (isCopper()) { copper.zoom(factor); return; }
        camera.zoom = Math.max(.3, Math.min(6, camera.zoom * factor));
        camera.queueCameraFrame(false);
      };
    }
    dialog.onclose = () => {
      if (active.grip || active.board) setViewLink('print-list');
      opener.focus({preventScroll:true});
      active = null;
    };
    return async function show(card, trigger = card.button) {
      active = card;
      opener = trigger;
      mode = null;
      dialog.classList.toggle('catalog-board-dialog',!!card.board);
      if (card.grip) setViewLink('button-grip');
      if (card.board) setViewLink('mainboard');
      title.textContent = card.title;
      note.hidden = boardViews.hidden = stage.hidden = tools.hidden = true;
      regularCanvas.hidden = !!card.board;
      boardCanvas.hidden = !card.board;
      focus.value = '';
      copper.viewport.hidden = focusLabel.hidden = true;
      status.textContent = 'Loading 3D preview…';
      dialog.showModal();
      let loaded;
      try { loaded = await readParts(card); }
      catch {
        if (dialog.open && active === card) status.textContent = 'Could not load the model. Close and reopen the preview to retry.';
        return;
      }
      if (!dialog.open || active !== card) return;
      parts = loaded;
      label.hidden = !card.inspectPieces;
      if (card.inspectPieces) {
        label.replaceChildren(card.grip ? 'Sample ' : 'Part ', picker);
        picker.replaceChildren();
        const option = (value, text) => {
          const item = make('option', text);
          item.value = value;
          picker.append(item);
        };
        if (!card.grip) option('all', 'Both pieces');
        parts.forEach((part, i) => option(i, part.name));
        if (card.grip) option('all', 'All four samples');
      }
      const canvas = card.board ? boardCanvas : regularCanvas;
      canvas.setAttribute('aria-label', card.title + ' in 3D. Drag or use arrow keys to rotate. Scroll to zoom.');
      tools.hidden = stage.hidden = false;
      boardViews.hidden = !card.board;
      if (card.board) camera = boardCamera ||= cameraFor(boardCanvas,tag);
      else camera = regularCamera ||= cameraFor(regularCanvas);
      chooseView(card.board ? 'assembled' : null);
    };
  }
  function readParts(card) {
    // Thumbnails and enlarged views of released prints share immutable geometry.
    // The editable assembly still supplies its current parts on each refresh.
    if (card.live) return card.read();
    if (!card.partsPromise) card.partsPromise = card.read().catch(error => {
      card.partsPromise = null;
      throw error;
    });
    return card.partsPromise;
  }
  async function render(card) {
    if (card.loading || (card.view && !card.live) || !card.canvas.clientWidth) return;
    card.loading = true;
    try {
      const parts = await readParts(card);
      if (!card.canvas.clientWidth) return;
      if (!card.view) {
        if (card.board) {
          const tag = make('span');
          tag.id = card.canvas.id + '-camera-tag';
          tag.hidden = true;
          card.holder.append(tag);
          card.view = cameraFor(card.canvas,tag);
        } else card.view = cameraFor(card.canvas);
        card.view.studyParts = parts;
        setCadView(card.view, card.eye || defaultEye);
      } else {
        card.view.studyParts = parts;
        card.view.fit(false);
      }
      card.status.hidden = true;
    } catch {
      card.status.textContent = 'Preview unavailable. Open the enlarged view to retry.';
      card.status.hidden = false;
    } finally { card.loading = false; }
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const card = cards.get(entry.target.id);
      card.visible = entry.isIntersecting;
      if (card.visible && !card.view) render(card);
    }
  }, {rootMargin:'180px'});
  function media(spec) {
    const id = 'print-preview-' + spec.id;
    if (cards.has(id)) return cards.get(id).holder;
    const holder = make('div'), canvas = canvasFor(id, spec.title), button = make('button','Enlarge 3D preview');
    holder.className = 'catalog-media';
    button.className = 'catalog-enlarge';
    button.setAttribute('aria-haspopup','dialog');
    button.setAttribute('aria-label', 'Enlarge 3D preview for ' + spec.title);
    const status = make('p');
    status.className = 'catalog-preview-status';
    status.hidden = true;
    const card = {...spec, canvas, button, status, holder};
    button.onclick = () => {
      if (!modal) modal = makeModal();
      modal(card);
    };
    holder.append(canvas, button, status);
    cards.set(id, card);
    observer.observe(canvas);
    return holder;
  }
  return {
    part(id, title, read, eye) { return media({id, title, read, eye, live:true}); },
    mainboard(board) {
      return media({id:'copper-mainboard', title:'Pico drawer mainboard PCB', eye:[-.85,-.16,1.3],
        board, read:async () => board.assembled});
    },
    printable(item) {
      const {id, label:title, file} = item;
      const hat = /^Cap[1-4]$/.test(id);
      const eye = hat ? [.55,1,-.85] : ['LiftOffLid','ReceiverBase'].includes(id) ? [1,.75,.9] : defaultEye;
      const note = hat ? 'The tapered center peg enters the round hole in the switch stem. The two side lips catch under the square head.' : '';
      return media({id, title, eye, note, read:async () => {
        const data = await load('pico-print-production-meshes', () => picoPrintProductionMeshes);
        const mesh = data[file.replace(/\.stl$/i,'')];
        const lastHat = id === 'Cap4';
        const color = hat ? face => {
          // The raised icon and rim sit on the bed for a socket-up print.
          const raised = face.some(i => mesh.vertices[i][2] < .39);
          return raised ? (lastHat ? white : blue) : (lastHat ? blue : dark);
        } : dark;
        return [colored(mesh, id, title, color)];
      }});
    },
    gauge(id, title) {
      const eye = id === 'Mainboard-Fit-Check' ? [.14,-.65,1.05] : defaultEye;
      return media({id, title, eye, read:async () => {
        const data = await load('pico-lockbox-pcb-fit-checks', () => lockboxFitMeshes);
        return [colored(data[id], id, title, [.31,.53,.44])];
      }});
    },
    latch(id) {
      const mini = id === 'Latch-Sample';
      return media({id, title:(mini ? 'Mini' : 'Guided') + ' drawer latch test', eye:[-.60,-1,.40], inspectPieces:true, read:async () => {
        const data = await extras(), housing = id+'-Housing', slider = id+'-Slider';
        return [colored(data[housing], housing, mini ? 'Spring carrier' : 'Guide housing', [.37,.59,.66]),
          colored(data[slider], slider, 'Slider', [.96,.64,.37])];
      }});
    },
    grips() {
      return media({id:'Button-Grip-Test', title:'Button grip test', grip:true, inspectPieces:true, eye:[.55,-1,1.15],
        note:'The center peg enters the round hole and the shoulder rests on top of the stem. The four amber faces grip the sides of the square head.',
        read:async () => {
          const data = await load('pico-button-grip-preview', () => lockboxGripMeshes);
          return data.map(mesh => {
            const faces = new Set(mesh.gripFaces);
            const name = mesh.notches + (mesh.notches === 1 ? ' notch' : ' notches') + ' · ' + mesh.gap.toFixed(2) + ' mm gap';
            return colored(mesh, mesh.id, name, (_, i) => faces.has(i) ? [1,.60,.14] : [.31,.57,.53]);
          });
        }});
    },
    badge(id, title) {
      return media({id, title, eye:[.12,-.55,1], read:async () => {
        const data = await extras(), mesh = data[id];
        const ink = face => {
          const top = Math.max(...face.map(i => mesh.vertices[i][2]));
          if (id === 'Badge-Blank') return dark;
          if (id === 'Badge-Dial') return top > 1.21 ? white : top > .81 ? blue : dark;
          if (id === 'Badge-LOCK') return top > .61 ? blue : white;
          return top > .61 ? white : blue;
        };
        return [colored(mesh, id, title, ink)];
      }});
    },
    openGripFrom(button) {
      if (!modal) modal = makeModal();
      modal(cards.get('print-preview-Button-Grip-Test'), button);
    },
    openHatSocketFrom(part, button) {
      if (!modal) modal = makeModal();
      modal({title:part.title + ' · center peg', eye:[.12,.28,-1], live:true,
        note:'The amber peg enters the round stem hole and leaves 0.50 mm of clearance at the bottom. The two side lips catch under the square head.',
        read:() => [highlightHatPeg(part)]}, button);
    },
    refresh() {
      for (const card of cards.values()) if (card.visible) render(card);
    },
  };
}

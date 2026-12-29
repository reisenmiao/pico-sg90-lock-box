'use strict';

// Preview the same binary STL the user downloads, in its exported orientation.
async function readPrototypeSTL(url, id, name, color, size) {
  const response = await fetch(url);
  if (!response.ok) throw Error(response.statusText);
  const bytes = new DataView(await response.arrayBuffer());
  const count = bytes.getUint32(80, true);
  if (!count || bytes.byteLength !== 84 + 50 * count) throw Error('Invalid binary STL');
  const vertices = [], faces = [], indices = new Map();
  const bounds = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  function vertex(offset) {
    const point = [0, 4, 8].map(n => bytes.getFloat32(offset + n, true));
    const key = point.join(',');
    if (!indices.has(key)) {
      indices.set(key, vertices.length);
      vertices.push(point);
      point.forEach((v, i) => {
        bounds[i] = Math.min(bounds[i], v);
        bounds[i+3] = Math.max(bounds[i+3], v);
      });
    }
    return indices.get(key);
  }
  for (let offset = 96; offset < bytes.byteLength; offset += 50) {
    faces.push([vertex(offset), vertex(offset+12), vertex(offset+24)]);
  }
  size.textContent = [0,1,2].map(i => Number((bounds[i+3]-bounds[i]).toFixed(2))).join(' × ') + ' mm';
  return [{id, name, bounds, vertices, faces, colors:Array(count).fill(color)}];
}

function mountPrototypePrint(toolbar, anchor) {
  const root = '../output/cad/prototype/';
  function make(tag, label, cls) {
    const element = document.createElement(tag);
    if (cls) element.className = cls;
    if (label) element.textContent = label;
    return element;
  }
  function download(file, text, cls) {
    const a = make('a', text, cls);
    a.download = file.split('/').pop();
    a.href = root + file;
    return a;
  }
  const launch = make('button', 'Print List');
  toolbar.insertBefore(launch, anchor);
  const workspace = document.getElementById('workspace-model');
  const list = make('section', '', 'print-list print-catalog');
  list.id = 'lockbox-print-list';
  list.hidden = true;
  list.setAttribute('aria-label', 'Prototype print list');
  launch.setAttribute('aria-controls', list.id);
  workspace.append(list);

  const shell = make('div', '', 'catalog-shell');
  const header = make('div', '', 'catalog-header');
  const intro = make('div');
  intro.append(make('h2','Print List'), make('p','Prototype · SlideLock 15  /  Print one of each build part at 100% in mm.'));
  const kits = make('div', '', 'catalog-settings');
  kits.append(download('Prototype-STLs.zip','11 build parts · ZIP','catalog-kit-download'),
    download('hinge-test.zip','Hinge tests + pins · ZIP','catalog-kit-download'));
  header.append(intro, kits);
  const bar = make('div', '', 'catalog-browsebar');
  const nav = make('div', '', 'catalog-nav');
  nav.setAttribute('role','group');
  nav.setAttribute('aria-label','Filter print list');
  const progress = make('output', '', 'catalog-count');
  const back = make('button','Back to model');
  const grid = make('div', '', 'catalog-grid print-grid');
  bar.append(back, nav, progress, makeCatalogFullscreenToggle(make, list));
  const hardware = make('details', '', 'catalog-resources');
  hardware.append(make('summary','Hinge hardware and fit checks'),
    make('p','Use ten M2.5 × 5 mm PH1 screws from inside. Fit Ø3 mm steel pins with 48 mm and 26 mm shafts. Both heads face the cylindrical stopper. Test fit before printing the full case.'));
  shell.append(header, bar, grid, hardware);
  list.append(shell);

  const groups = {...window.prototypePrintParts,
    'Fit tests': {
      'Short hinge test':'hinge-test/Short-plate',
      'Long hinge test':'hinge-test/Long-plate',
      'Pins and stopper test':'hinge-test/Stopper-plate',
      'Long trial pin':'hinge-test/Long-pin',
      'Short trial pin':'hinge-test/Short-pin',
      'Nut track sample':'test-lid/M25-track-sample'
    }
  };
  const hints = {
    'SlideLock15-base':'Fit the hinge leaves before installing electronics. Drive the screws from inside.',
    'SlideLock15-test-lid':'Pair with the recessed display tray. Keep the five nut tracks clear.',
    LowerHingeBracket:'Long base leaf. Keep the bore upright and check the five-knuckle joint.',
    UpperHingeBracket:'Short base leaf. Match with the short lid leaf.',
    LidHingeBracket1:'Tap both pilots M2.5 × 0.45. Install from inside with two M2.5 × 5 mm screws.',
    LidHingeBracket2:'Check the two stacked screw seats before fitting the short hinge.',
    HingePinGuard:'Support the raised mounting foot. Fit between the pin heads with two M2.5 × 5 mm screws.',
    DisplayTray:'Check the Waveshare 2.9″ module and ribbon clearance before fastening.',
    MotorCradle:'Check the motor fit and cable exit with the battery disconnected.',
    SliderGuide1:'Lower guide at Y −64 mm. Check that the bolt slides freely.',
    SliderGuide2:'Upper guide at Y −46 mm. Check the steel guide plate alignment.',
    'Short-plate':'Five pieces including the short trial pin. Start here for a small fit check.',
    'Long-plate':'Five pieces including the long trial pin. Check the joint with four M2.5 × 5 mm screws.',
    'Stopper-plate':'Nine pieces including both pins. Check the stopper and open the test flat to 180°.',
    'Long-pin':'Ø3 × 48 mm shaft. Print head down for testing. Use steel for service.',
    'Short-pin':'Ø3 × 26 mm shaft. Print head down for testing. Use steel for service.',
    'M25-track-sample':'Check that a loose M2.5 nut slides freely before printing the lid.'
  };
  const colors = {'Case':[.29,.38,.43], Hinges:[.09,.45,.51],
    'Display and drive':[.84,.36,.1], 'Fit tests':[.21,.46,.39]};
  const previews = createPrintCatalogPreview(make, () => {}, '');
  const key = 'prototype.print.v1';
  const boxes = [];
  let done = [];
  try { done = JSON.parse(localStorage.getItem(key) || '[]'); } catch {}
  function update() {
    const checked = boxes.filter(b => b.checked).map(b => b.value);
    progress.textContent = checked.length+' of '+boxes.length+' printed';
    try { localStorage.setItem(key,JSON.stringify(checked)); } catch {}
  }
  let number = 0;
  for (const [group, entries] of Object.entries(groups)) {
    for (const [title, path] of Object.entries(entries)) {
      const file = path + '.stl', name = path.split('/').pop();
      const id = 'prototype-' + name;
      const card = make('article', '', 'purchase-tile');
      card.dataset.category = group;
      const body = make('div', '', 'purchase-body');
      const actions = make('div', '', 'purchase-actions');
      const size = make('small');
      const link = () => {
        const a = download(file, 'Download STL');
        a.setAttribute('aria-label','Download STL for '+title);
        return a;
      };
      if (group === 'Fit tests') actions.append(make('span','Optional · 1 ×'));
      else {
        const label = make('label'), box = make('input');
        box.type = 'checkbox';
        box.value = path;
        box.checked = Array.isArray(done) && done.includes(path);
        box.setAttribute('aria-label',title+' printed');
        box.onchange = update;
        boxes.push(box);
        label.append(box,' Printed · 1 ×');
        actions.append(label);
      }
      actions.append(link());
      body.append(make('small',String(++number).padStart(2,'0')+' · '+group,'catalog-category'),
        make('h3',title), size, make('p',hints[name]), actions);
      const eye = group === 'Hinges' || name.endsWith('-pin') ? [.6,-1,.3] : [1,-.38,1.3];
      const media = previews.printFile(id, title, () => readPrototypeSTL(root+file,id,title,colors[group],size),
        eye, () => [link()]);
      card.append(media, body);
      grid.append(card);
    }
  }
  update();
  for (const group of ['All', ...Object.keys(groups)]) {
    const button = make('button',group);
    button.setAttribute('aria-pressed',String(group==='All'));
    button.onclick = () => {
      for (const b of nav.children) b.setAttribute('aria-pressed',String(b===button));
      for (const card of grid.children) card.hidden = group!=='All' && card.dataset.category!==group;
      list.scrollTop = 0;
    };
    nav.append(button);
  }
  function show(open) {
    list.hidden = !open;
    workspace.classList.toggle('show-prototype-prints', open);
    const url = new URL(location.href);
    if (open) url.searchParams.set('printList','1');
    else url.searchParams.delete('printList');
    history.replaceState(null,'',url);
    if (open) back.focus({preventScroll:true});
  }
  launch.onclick = () => show(true);
  back.onclick = () => { show(false); launch.focus(); };
  for (const id of ['partsInspectorMode','modelViewMode']) {
    document.getElementById(id).addEventListener('click', () => { if (!list.hidden) show(false); });
  }
  if (new URLSearchParams(location.search).get('printList')==='1') show(true);
}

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
    a.href = root + file + (file.startsWith('motor-') ? '?v=drive2' : '?v=cross1');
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
  const defaultHint = 'SlideLock 15 · Use the vented base for audio and side access. The TPU grips alone fit the original base but its solid wall blocks the audio ports.';
  const hint = make('p',defaultHint);
  intro.append(make('h2','Print List'), hint);
  const kits = make('div', '', 'catalog-settings');
  const total = Object.values(window.prototypePrintParts).reduce((n,g)=>n+Object.keys(g).length,0);
  const fullKit = download('Prototype-STLs.zip',total+' STL parts · ZIP','catalog-kit-download');
  const motorKit = 'motor-tail/SlideLock-Motor-JST.zip';
  const motorGroup = 'Motor & PCBs';
  kits.append(download('Phone-access-kit.zip','Base + TPU · ZIP','catalog-kit-download'),
    download('Phone-grip-TPU.zip','TPU only · ZIP','catalog-kit-download'),
    download('Display-strips.zip','Display strips · ZIP','catalog-kit-download'),
    download(motorKit,'Motor + PCBs · ZIP','catalog-kit-download'), fullKit,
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
  const fitting = make('details', '', 'catalog-resources');
  fitting.append(make('summary','Fitting the bare iPhone 17 Pro · TPU 95A'),
    make('p','Seat the long grip at the camera end with its tabs in the side openings. Seat the short grip in the USB-C opening. Lay the pad flat with its rounder corners toward USB-C.'),
    make('p','Slide the USB-C end under the two lips first. Gently peel back the camera lips and lower the phone. Check that all four lips hold the edges and that the side buttons release. Stop if the lid needs force.'),
    make('p','Print at 100% with a 0.4 mm nozzle. The three TPU parts take about 24 min and 4.13 g on a Prusa CORE One with three perimeters and no supports. Test the fit over a padded surface.'),
    download('SlideLock15-vented-base.stl','Download the rigid vented base · STL'));
  shell.append(header, bar, grid, fitting, hardware);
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
  const stripHint = 'PETG · 0.20 mm layers · 3 walls · no supports. Print with countersinks down. Tap both Ø1.6 mm pilots M2 × 0.4 for the M2 × 6 mm display screws.';
  const hints = {
    'Camera-grip':'TPU 95A · 0.20 mm layers · 1.60 g. Print lips down. Fit the longer arm on the power button side. The center gap clears the earpiece.',
    'USB-grip':'TPU 95A · 0.20 mm layers · 0.91 g. Print lips down with a 3 mm outer brim. Trim the brim and align the audio notches. USB-C opening 13 × 7 mm.',
    'Back-pad':'TPU 95A · 1.62 g. Print flat in two 0.25 mm layers including the first. Keep the camera opening clear.',
    'SlideLock15-vented-base':'Rigid PETG · 0.20 mm layers · supports on. Clear the audio vents and tab seats. Reuse the hinges, latch receiver and lid.',
    'SlideLock15-test-lid':'Secure each display strip with two M2.5 × 8 mm countersunk screws and two nuts. Keep all five tracks clear.',
    LowerHingeBracket:'Long base leaf. Keep the bore upright and check the five-knuckle joint.',
    UpperHingeBracket:'Short base leaf. Match with the short lid leaf.',
    LidHingeBracket1:'Tap both pilots M2.5 × 0.45. Install from inside with two M2.5 × 5 mm screws.',
    LidHingeBracket2:'Check the two stacked screw seats before fitting the short hinge.',
    HingePinGuard:'Support the raised mounting foot. Fit between the pin heads with two M2.5 × 5 mm screws.',
    DisplayStripLower:stripHint+' Fit across the SPI plug end. Align both feet at Y −6 mm.',
    DisplayStripUpper:stripHint+' Fit across the flex ribbon end. Align the left foot at Y 69 mm and the right at Y 62 mm.',
    MotorCradle:'Print one cradle for the FIT0302. Disconnect the battery and dry-fit the motor with the terminal board and cable in place.',
    SliderGuide1:'Lower guide at Y −64 mm. Check that the bolt slides freely.',
    SliderGuide2:'Upper guide at Y −46 mm. Check the steel guide plate alignment.',
    'Short-plate':'Five pieces including the short trial pin. Start here for a small fit check.',
    'Long-plate':'Five pieces including the long trial pin. Check the joint with four M2.5 × 5 mm screws.',
    'Stopper-plate':'Nine pieces including both pins. Check the stopper and open the test flat to 180°.',
    'Long-pin':'Ø3 × 48 mm shaft. Print head down for testing. Use steel for service.',
    'Short-pin':'Ø3 × 26 mm shaft. Print head down for testing. Use steel for service.',
    'M25-track-sample':'Check that a loose M2.5 nut slides freely before printing the lid.'
  };
  const colors = {'Case':[.29,.38,.43], 'Phone grip':[.04,.69,.58], Hinges:[.09,.45,.51],
    'Display and drive':[.84,.36,.1], 'Fit tests':[.21,.46,.39]};
  const previews = createPrintCatalogPreview(make, () => {}, '');
  // Use the fitted CAD meshes for purchased parts and fabricated boards.
  // Only the existing cradle contributes to printed-part progress.
  function driveCard({id, title, type, spec, note, parts, eye, links, more}) {
    const card = make('article', '', 'purchase-tile');
    card.dataset.category = motorGroup;
    const body = make('div', '', 'purchase-body');
    const actions = make('div', '', 'purchase-actions');
    const buttons = make('div', '', 'catalog-download-buttons');
    const downloads = () => links.map(([file, label]) => {
      const link = download(file, label);
      link.setAttribute('aria-label', title + ' · ' + label);
      return link;
    });
    buttons.append(...downloads());
    actions.append(buttons);
    const files = make('div', '', 'catalog-files');
    for (const [file, label] of more) files.append(download(file, label));
    body.append(make('small',type,'catalog-category'), make('h3',title),
      make('small',spec), make('p',note), files, actions);
    const media = previews.printFile('prototype-'+id, title,
      async () => window.PARTS.filter(part => parts.includes(part.name)), eye, downloads);
    card.append(media, body);
    grid.append(card);
  }
  function addDrive() {
    driveCard({
      id:'drive', title:'FIT0302 motor and cable', type:'Purchased motor · Assembly',
      spec:'30:1 gearmotor · 2-pin JST-PH · 2.0 mm pitch',
      note:'Connect the two boards with a straight-through 26 AWG pair and two PHR-2 plugs. Move the display cable clear before unplugging the motor.',
      parts:['MotorBody','MotorOutputShaft','MotorTailPCB','ElectronicsMotorPH','PHMotorHarness'],
      eye:[.32,-.95,1.88],
      links:[['motor-tail/SlideLock-Motor-Drive.step','Drive STEP'],[motorKit,'Full motor kit']],
      more:[['motor-tail/Assembly.txt','Assembly guide'],['motor-tail/SlideLock-Motor-Drive.png','Wiring preview']]
    });
    for (const tail of [true,false]) {
      const folder = tail ? 'motor-tail/' : 'motor-ph/';
      const stem = folder + (tail ? 'SlideLock-Motor-Tail' : 'SlideLock-Motor-PH');
      driveCard({
        id:tail ? 'tail-pcb' : 'controller-pcb',
        title:tail ? 'Motor terminal PCB' : 'Controller JST PCB',
        type:'Fabricate · 2-layer FR-4',
        spec:tail ? '8.4 × 24.5 × 0.8 mm' : '10 × 13.5 × 1.0 mm',
        note:tail ? 'Check the 8 mm tab spacing on your bare motor. Fit the side-entry JST-PH socket and one 100 nF capacitor before soldering the board to the tabs.' :
          'Mount on four posts at the edge of the perfboard. Connect the two columns to the DRV8835 motor outputs AOUT1 and AOUT2.',
        parts:[tail ? 'MotorTailPCB' : 'ElectronicsMotorPH'],
        eye:tail ? [1,.23,.36] : [-.4,-1,1.45],
        links:[[stem+'-Gerbers.zip','Gerbers + drill'],[stem+'-R1.zip','PCB kit ZIP']],
        more:[[stem+'.kicad_pcb','KiCad'],[stem+'.step','STEP'],[folder+'BOM.csv','Parts list'],
          tail ? [folder+'Assembly.txt','Assembly guide'] : [stem+'-Placement.svg','Placement']]
      });
    }
  }
  const key = 'prototype.print.v1';
  const boxes = [];
  let done = [];
  try { done = JSON.parse(localStorage.getItem(key) || '[]'); } catch {}
  function update() {
    const visible = boxes.filter(b => !b.closest('article').hidden);
    progress.textContent = visible.length ? visible.filter(b => b.checked).length+' of '+visible.length+' printed' : 'Optional tests';
    const checked = boxes.filter(b => b.checked).map(b => b.value);
    try { localStorage.setItem(key,JSON.stringify(checked)); } catch {}
  }
  let number = 0;
  for (const [group, entries] of Object.entries(groups)) {
    for (const [title, path] of Object.entries(entries)) {
      const file = path + '.stl', name = path.split('/').pop();
      if (name==='MotorCradle') addDrive();
      const id = 'prototype-' + name;
      const card = make('article', '', 'purchase-tile');
      card.dataset.category = group;
      if (name==='MotorCradle') card.dataset.drive = 'true';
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
      const strip = name.startsWith('DisplayStrip');
      const eye = strip ? [0,-1,1.3] : group === 'Phone grip' ? [.25,-1,1.3] :
        group === 'Hinges' || name.endsWith('-pin') ? [.6,-1,.3] : [1,-.38,1.3];
      const color = strip ? [1,.26,.045] : colors[group];
      const media = previews.printFile(id, title, () => readPrototypeSTL(root+file+'?v=cross1',id,title,color,size),
        eye, () => [link()]);
      card.append(media, body);
      grid.append(card);
    }
  }
  update();
  let gripFilter, motorFilter;
  for (const group of ['All', ...Object.keys(window.prototypePrintParts), motorGroup, 'Fit tests']) {
    const button = make('button',group);
    if (group==='Phone grip') gripFilter=button;
    if (group===motorGroup) motorFilter=button;
    button.setAttribute('aria-pressed',String(group==='All'));
    button.onclick = () => {
      for (const b of nav.children) b.setAttribute('aria-pressed',String(b===button));
      hint.textContent = group===motorGroup
        ? 'SlideLock 15 · Print the cradle, source the bare FIT0302 and order the two PCBs separately. Check the fit and wiring on the bench before closing the case.'
        : defaultHint;
      for (const card of grid.children) {
        const cradle = group===motorGroup && card.dataset.drive;
        card.hidden = group!=='All' && card.dataset.category!==group && !cradle;
      }
      const url = new URL(location.href);
      url.searchParams.set('printList',group===motorGroup ? 'motor' : '1');
      if (group!=='Phone grip') url.searchParams.delete('grip');
      history.replaceState(null,'',url);
      update();
      list.scrollTop = 0;
    };
    nav.append(button);
  }
  function show(open) {
    list.hidden = !open;
    workspace.classList.toggle('show-prototype-prints', open);
    const url = new URL(location.href);
    if (open) url.searchParams.set('printList',motorFilter.getAttribute('aria-pressed')==='true' ? 'motor' : '1');
    else url.searchParams.delete('printList');
    if (open && url.searchParams.has('grip')) gripFilter.click();
    history.replaceState(null,'',url);
    if (open) back.focus({preventScroll:true});
  }
  launch.onclick = () => show(true);
  back.onclick = () => { show(false); launch.focus(); };
  for (const id of ['partsInspectorMode','modelViewMode']) {
    document.getElementById(id).addEventListener('click', () => { if (!list.hidden) show(false); });
  }
  const initial = new URLSearchParams(location.search).get('printList');
  if (initial==='motor') motorFilter.click();
  if (initial==='1' || initial==='motor') show(true);
}

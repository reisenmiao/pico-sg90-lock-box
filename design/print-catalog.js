// The Pico drawer's downloadable prints, on the existing product workbench.
function makeCatalogFullscreenToggle(make, list) {
  const root = document.documentElement;
  const button = make('button', 'Full screen');
  button.type = 'button';
  button.className = 'catalog-fullscreen-toggle';
  button.setAttribute('aria-controls', list.id);
  button.setAttribute('aria-pressed', 'false');
  let active = false;
  let nativeRequested = false;

  function display(enabled) {
    active = enabled;
    root.classList.toggle('catalog-fullscreen', enabled);
    button.textContent = enabled ? 'Exit full screen' : 'Full screen';
    button.setAttribute('aria-pressed', String(enabled));
    if (!enabled && !list.closest('[hidden]')) button.focus({preventScroll:true});
  }
  function exit() {
    display(false);
    if (nativeRequested && document.fullscreenElement === root) {
      document.exitFullscreen().catch(() => {});
    }
  }
  button.onclick = async () => {
    if (active) return exit();
    display(true);
    // Keep body-level preview dialogs in the fullscreen tree. Embedded browsers
    // can deny the native request and still display the full-page catalog.
    if (!root.requestFullscreen || document.fullscreenElement || nativeRequested) return;
    nativeRequested = true;
    try {
      await root.requestFullscreen();
      if (!active && document.fullscreenElement === root) await document.exitFullscreen();
    } catch {
      nativeRequested = false;
    }
  };
  document.addEventListener('fullscreenchange', () => {
    if (nativeRequested && !document.fullscreenElement) {
      nativeRequested = false;
      if (active) display(false);
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && active && !event.defaultPrevented && !document.querySelector('dialog[open]')) {
      event.preventDefault();
      exit();
    }
  });
  const visibility = new MutationObserver(() => {
    if (active && list.closest('[hidden]')) exit();
  });
  for (const element of [list, list.closest('.workspace-panel'), list.closest('main')]) {
    if (element) visibility.observe(element, {attributes:true, attributeFilter:['hidden']});
  }
  return button;
}

function createPrintCatalog({make, list, grid, previews, directory, fabricationBoard, profiles, timeCards,
                            printDuration, materialPreference, partNames, phoneLimit, springTipButton, onFilter}) {
  const shell = make('div'), header = make('div'), intro = make('div'), settings = make('div');
  list.classList.add('print-catalog');
  shell.className = 'catalog-shell';
  header.className = 'catalog-header';
  settings.className = 'catalog-settings';
  intro.append(make('h2', 'Print List'), make('p', 'Pico SG90 PCB Drawer · Prusa CORE One+ (Gen. 2) INDX 8T'));
  const kit = make('a');
  kit.className = 'catalog-kit-download';
  const kitLabel = make('span'), kitShort = make('span', 'Project ZIP');
  kitLabel.className = 'catalog-kit-full';
  kitShort.className = 'catalog-kit-short';
  kit.append(kitLabel, kitShort);
  const materials = make('fieldset');
  materials.className = 'latch-choices print-material';
  materials.append(make('legend', 'Filament'));
  let material = materialPreference === 'PETG' ? 'PETG' : 'PLA';
  for (const name of Object.keys(profiles)) {
    const label = make('label'), radio = make('input');
    radio.type = 'radio';
    radio.name = 'pico-print-material';
    radio.value = name;
    radio.checked = name === material;
    radio.onchange = () => {
      material = name;
      try { localStorage.setItem('phone-lock.pico-drawer.indx-8t.filament', JSON.stringify(name)); } catch {}
      refresh();
    };
    label.append(radio, name);
    materials.append(label);
  }
  settings.append(materials, kit);
  header.append(intro, settings);

  const nav = make('div'), count = make('span');
  nav.className = 'catalog-nav';
  nav.setAttribute('role', 'group');
  nav.setAttribute('aria-label', 'Filter prints by category');
  count.className = 'catalog-count';
  count.setAttribute('role', 'status');
  grid.id = 'pico-print-catalog-grid';
  grid.className = 'print-grid catalog-grid';
  let category = 'all';
  function filterCards() {
    let visible = 0;
    for (const card of grid.children) {
      card.hidden = category !== 'all' && card.dataset.category !== category;
      if (!card.hidden) visible++;
    }
    count.textContent = visible + (visible === 1 ? ' item' : ' items');
  }
  for (const [key, name] of [['all','All prints'], ['test','Test prints'], ['fit','Fit checks'],
                             ['parts','Drawer parts'], ['badges','Badges & dial'], ['electronics','Electronics']]) {
    const button = make('button', name);
    button.setAttribute('aria-pressed', String(key === category));
    button.setAttribute('aria-controls', grid.id);
    button.onclick = () => {
      category = key;
      for (const other of nav.querySelectorAll('button')) other.setAttribute('aria-pressed', String(other === button));
      filterCards();
      onFilter();
    };
    nav.append(button);
  }
  nav.append(count);
  const browseBar = make('div');
  browseBar.className = 'catalog-browsebar';
  browseBar.append(nav, makeCatalogFullscreenToggle(make, list));

  function disclosure(title, className) {
    const details = make('details');
    if (className) details.className = className;
    details.append(make('summary', title));
    return details;
  }
  function downloadLink(label, file) {
    const link = make('a', label);
    link.download = file.split('/').pop();
    link.href = directory + file;
    return link;
  }
  const fabrication = make('article'), fabricationText = make('div'), fabricationLinks = make('div');
  fabrication.className = 'purchase-tile catalog-fabrication';
  fabrication.dataset.category = 'electronics';
  fabricationText.className = 'purchase-body';
  const fabricationTitle = make('h3', 'Mainboard PCB fabrication');
  fabricationTitle.id = 'mainboard-fabrication-title';
  fabrication.setAttribute('aria-labelledby', fabricationTitle.id);
  const setup = disclosure('CircuitPro setup', 'catalog-card-details'), guide = make('a', 'RWTH ProtoMat milling guide');
  guide.href = 'https://hci.rwth-aachen.de/protomat-milling-tutorial';
  setup.append(make('p', 'Extract the ZIP. In the DoubleSided template, import the top and bottom copper, board outline and both Excellon drill files. The 17 vias need electrical connections between the two faces.'), guide);
  const boardCategory = make('span', 'Electronics');
  boardCategory.className = 'catalog-category';
  const boardSpec = make('p', 'FR-4 · 146.5 × 30 × 1.6 mm · Two copper layers');
  boardSpec.className = 'part-print-time';
  fabricationLinks.className = 'purchase-actions';
  const boardFiles = make('div'), sourceFile = downloadLink('KiCad PCB', 'Pico-Drawer-Mainboard.kicad_pcb');
  const drillZip = downloadLink('Gerber & drill ZIP', 'Pico-Drawer-Mainboard-Gerbers.zip');
  sourceFile.setAttribute('aria-label', 'Editable KiCad PCB');
  drillZip.setAttribute('aria-label', 'Download Gerber & drill ZIP');
  boardFiles.className = 'catalog-download-buttons';
  boardFiles.append(sourceFile, drillZip);
  fabricationLinks.append(make('span', 'Qty 1'), boardFiles);
  const boardMedia = previews.mainboard(fabricationBoard);
  fabricationText.append(boardCategory, fabricationTitle, boardSpec,
    make('small', 'RWTH Fab Lab Aachen · LPKF ProtoMat S104'), setup, fabricationLinks);
  fabrication.append(boardMedia, fabricationText);
  const tests = [
    {name:'Mini latch test', key:'Latch-Feel-Test', mesh:'Latch-Sample', qty:'2 pieces',
      description:'Check the drawer click and release with a short spring carrier and slider.',
      instruction:'Hold the fixed pad. Start the slider groove on the guide, with the ramp facing the spring and the ribbed tab outside.',
      housing:'Spring carrier STL'},
    {name:'Guided latch test', key:'Latch-Guided-Test', mesh:'Latch-Guided', qty:'2 pieces',
      description:'Feel the same catch as the drawer moves between two guide rails.',
      instruction:'Hold the housing and insert the raised ramp end between the rails. Keep the perforated pull tab outside.',
      housing:'Guide housing STL'},
    {name:'Button grip test', key:'Button-Grip-Test', qty:'4 samples',
      description:'Check the center peg in your switch and find the jaw spacing that holds the hat.',
      instruction:'Print the flat pads on the bed with the jaws facing up. Start with one notch. Align the peg with the round hole and press straight down. If the seated sample slips off, try the next notch count. Choose the first that holds under a light tug and lets the switch spring back.'}
  ];
  let gripPreviewButton;
  for (const test of tests) {
    const card = make('article'), body = make('div'), actions = make('div');
    card.className = 'purchase-tile';
    card.dataset.category = 'test';
    body.className = 'purchase-body';
    actions.className = 'purchase-actions';
    const tag = make('small', 'Test print');
    tag.className = 'catalog-category';
    test.time = make('p');
    test.time.className = 'part-print-time';
    test.download = make('a');
    const media = test.mesh ? previews.latch(test.mesh) : previews.grips();
    if (!test.mesh) gripPreviewButton = media.querySelector('button');
    const details = disclosure('How to test', 'catalog-card-details');
    details.append(make('p', test.instruction));
    if (test.mesh) {
      const links = make('div');
      links.className = 'catalog-files';
      links.append(downloadLink(test.housing, 'fit-check/' + test.mesh + '-Housing.stl'),
        downloadLink('Slider STL', 'fit-check/' + test.mesh + '-Slider.stl'));
      details.append(make('p', 'Print both pieces at 100%. Push to the stop and feel for the click, then pull the slider straight back.'), links);
    }
    actions.append(make('span', test.qty), test.download);
    body.append(tag, make('h3', test.name), test.time, make('p', test.description), details, actions);
    card.append(media, body);
    grid.append(card);
  }

  grid.append(fabrication);

  const resources = make('section'), printer = disclosure('Printer setup & plate estimates');
  const assembly = disclosure('Assembly instructions & board files'), latch = disclosure('How the drawer latch clicks');
  resources.className = 'catalog-resources';
  resources.append(make('h2', 'Print resources'), printer, assembly, latch);
  const files = make('div');
  files.className = 'catalog-files';
  for (const [label, file] of [
    ['Drawer parts (STL ZIP)', 'Pico-Lock-Box-Print-Files.zip'],
    ['Electronics fit-check kit (ZIP)', 'Pico-Electronics-Fit-Checks.zip'],
    ['Rectangular mainboard (KiCad)', 'Pico-Drawer-Mainboard.kicad_pcb'],
    ['Mainboard mounting template (1:1 SVG)', 'Pico-Drawer-PCB-Template.svg'],
    ['Mainboard pinout', 'Pico-Drawer-PCB-Pinout.txt']
  ]) files.append(downloadLink(label, file));
  assembly.append(files);
  if (phoneLimit) assembly.append(make('p', 'Maximum phone size including case, buttons and camera bump: ' + phoneLimit.join(' × ') + ' mm (L × W × T).'));
  const drawing = make('img'), cutaway = make('a', 'Full drawer cutaway'), tip = make('a', 'Spring tip on the mini carrier');
  drawing.src = 'assets/products/pico-latch-click.svg';
  drawing.loading = 'lazy';
  drawing.alt = 'The moving ramp pushes the rounded spring tip aside, then passes it so the tip returns behind the crest.';
  cutaway.href = '../output/render/pico-drawer-snap-latch.png';
  tip.href = 'assets/products/pico-fixed-spring-tip.png';
  const illustrations = make('div');
  illustrations.className = 'catalog-files';
  illustrations.append(springTipButton(), tip, cutaway);
  latch.append(make('p', 'In the last 4 mm of travel the ramp bends the spring tip sideways by about 0.6 mm. Once the crest passes, the tip springs back behind it. Pulling the slider makes the tip ride up the return slope. On the full drawer, the tapered fin guides the drawer into its seat and the two marks meet at the seam.'), drawing, illustrations);
  const table = make('table'), caption = make('caption');
  table.className = 'print-time-table';
  table.append(caption);
  const columns = table.createTHead().insertRow();
  for (const label of ['3MF project', 'Parts printed individually', 'Whole plate']) {
    const th = make('th', label);
    th.scope = 'col';
    columns.append(th);
  }
  const rows = table.createTBody();
  printer.append(make('p', 'Open a 3MF as a project in PrusaSlicer. Use the stock 0.4 mm high-flow tools, 0.20 mm Balanced profile and 100% scale. Whole-plate estimates use normal mode.'),
    make('p', 'Load dark filament in tool 1, blue in tool 2 and white in tool 3, all in the selected material. Fit-Checks.3mf prints the four electronics gauges together. The housing and USB jig projects keep supports out of the cable-tie slot.'), table);
  shell.append(header, browseBar, grid, resources);
  list.append(shell);

  function refresh() {
    const times = profiles[material];
    kitLabel.textContent = 'Download ' + material + ' projects (3MF ZIP)';
    kit.setAttribute('aria-label', kitLabel.textContent);
    kit.download = 'Pico-Drawer-INDX-8T-' + material + '.zip';
    kit.href = directory + kit.download;
    // The standalone grip plate was sliced separately from the drawer bundle.
    for (const test of tests) {
      const plate = test.mesh ? times.plates[test.key] : times.gripPlate;
      test.time.textContent = material + ' · ' + printDuration(plate.seconds) + ' · ' + plate.grams.toFixed(2) + ' g';
      test.download.textContent = 'Download 3MF';
      test.download.setAttribute('aria-label', 'Download ' + material + ' ' + test.name + ' (3MF)');
      test.download.download = test.key + '-INDX-8T-' + material + '.3mf';
      test.download.href = directory + 'fit-check/' + test.download.download;
    }
    for (const [part, {time, projectLink}] of timeCards) {
      time.textContent = material + ' · ' + printDuration(times.parts[part]);
      if (projectLink) {
        projectLink.download = part + '-INDX-8T-' + material + '.3mf';
        projectLink.href = directory + 'fit-check/' + projectLink.download;
        projectLink.setAttribute('aria-label', 'Download ' + material + ' ' + partNames.get(part) + ' (3MF)');
      }
    }
    caption.textContent = material + ' · Estimated print times';
    rows.replaceChildren();
    for (const [name, plate] of Object.entries(times.plates)) {
      const row = rows.insertRow(), heading = make('th', name + '.3mf');
      heading.scope = 'row';
      row.append(heading);
      const parts = row.insertCell();
      for (const part of plate.parts) parts.append(make('div', (partNames.get(part) || part.replaceAll('-', ' ')) + ' · ' + printDuration(times.parts[part])));
      row.insertCell().textContent = printDuration(plate.seconds);
    }
    filterCards();
  }
  return {assembly, refresh, gripPreviewButton, boardPreviewButton:boardMedia.querySelector('button')};
}

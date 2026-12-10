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
  const viewButtons = new Map();
  const prototypePins = 'On R2, B1–B4 use GP12, GP13, GP14 and GP15 in order. J1 uses GP16 for SDA and GP17 for SCL (I²C0). J2 uses GP18 for the servo signal.';
  const boards = [
    {name:'Hand-wired perfboard', route:'mainboard-perfboard', perfboard:true, pinout:prototypePins,
      layers:'R2 · 2.54 mm pitch · Isolated pads',
      setup:'Use the 1:1 perfboard template in the build pack to cut and drill the board. Dry-fit the Pico, USB plug, buttons and both headers before soldering. Follow the hole addresses on the solder-side diagram and check each connection against the wire list. Earlier perfboards wired to GP0 and GP1 for the LCD use the original firmware.'},
    {name:'Single-sided prototype PCB', route:'mainboard-single-sided', singleSided:true, pinout:prototypePins,
      file:'Pico-Drawer-Mainboard-Single-Sided', layers:'R2 · One copper layer · Jumper-free',
      setup:'Use single-sided 1.6 mm FR-4 and the SingleSidedBottom template. Import the B_Cu, Edge_Cuts and NPTH drill files at 1:1 with their shared origin. The R2 component guide shows J1 one pitch (2.54 mm) farther inboard than on the two-layer board. All connections run on the solder side. An earlier board with a W1 ground jumper uses the original two-layer pin map and firmware.'},
    {name:'Mainboard PCB fabrication', route:'mainboard', file:'Pico-Drawer-Mainboard', layers:'Two copper layers',
      setup:'Extract the ZIP. In the DoubleSided template, import the top and bottom copper, board outline and both Excellon drill files. The 17 vias need electrical connections between the two faces.'}
  ];
  function fabricationCard(info) {
    const card = make('article'), body = make('div'), actions = make('div');
    card.className = 'purchase-tile catalog-fabrication';
    card.dataset.category = 'electronics';
    body.className = 'purchase-body';
    const title = make('h3', info.name);
    title.id = info.route + '-fabrication-title';
    card.setAttribute('aria-labelledby', title.id);
    const setup = disclosure(info.perfboard ? 'How to build' : 'CircuitPro setup', 'catalog-card-details');
    setup.append(make('p', info.setup));
    if (info.pinout) setup.append(make('p', info.pinout + ' The R2 firmware ZIP includes the ready-to-load UF2 and the Arduino sketch.'));
    const category = make('span', 'Electronics'), spec = make('p', 'FR-4 · 146.5 × 30 × 1.6 mm · ' + info.layers);
    category.className = 'catalog-category';
    spec.className = 'part-print-time';
    actions.className = 'purchase-actions';
    const files = make('div');
    files.className = 'catalog-download-buttons';
    const pinoutLink = info.pinout
      ? downloadLink('R2 firmware & pinout', 'Pico-Drawer-Prototype-R2-Firmware.zip')
      : downloadLink('Two-layer pinout', 'Pico-Drawer-PCB-Pinout.txt');
    files.append(pinoutLink);
    if (info.perfboard) {
      files.append(downloadLink('Download build pack (ZIP)', 'Pico-Drawer-Perfboard-Build-Pack.zip'));
    } else {
      const guide = make('a', 'RWTH ProtoMat milling guide');
      guide.href = 'https://hci.rwth-aachen.de/protomat-milling-tutorial';
      setup.append(guide);
      const source = downloadLink('KiCad PCB', info.file + '.kicad_pcb');
      const gerbers = downloadLink('Gerber & drill ZIP', info.file + '-Gerbers.zip');
      source.setAttribute('aria-label', 'Editable KiCad PCB');
      gerbers.setAttribute('aria-label', 'Download Gerber & drill ZIP');
      files.append(source, gerbers);
    }
    actions.append(make('span', 'Qty 1'), files);
    const media = previews.mainboard(fabricationBoard,info);
    const method = info.perfboard ? 'Hand soldering · Point-to-point wiring' : 'RWTH Fab Lab Aachen · LPKF ProtoMat S104';
    body.append(category, title, spec, make('small', method), setup, actions);
    card.append(media, body);
    viewButtons.set(info.route,media.querySelector('button'));
    return card;
  }
  const tests = [
    {name:'Mini latch test', key:'Latch-Feel-Test', mesh:'Latch-Sample', qty:'2 pieces',
      description:'Check the drawer click and release with a short spring carrier and slider.',
      instruction:'Hold the fixed pad. Start the slider groove on the guide, with the ramp facing the spring and the ribbed tab outside.',
      housing:'Spring carrier STL'},
    {name:'Guided latch test', key:'Latch-Guided-Test', mesh:'Latch-Guided', qty:'2 pieces',
      description:'Feel the same catch as the drawer moves between two guide rails.',
      instruction:'Hold the housing and insert the raised ramp end between the rails. Keep the perforated pull tab outside.',
      housing:'Guide housing STL'},
    {name:'Button grip test', key:'Button-Grip-Test', view:'button-grip', qty:'4 samples',
      description:'Check the center peg in your switch and find the jaw spacing that holds the hat.',
      instruction:'Print the flat pads on the bed with the jaws facing up. Start with one notch. Align the peg with the round hole and press straight down. If the seated sample slips off, try the next notch count. Choose the first that holds under a light tug and lets the switch spring back.'},
    {name:'Square socket grip test', key:'Square-Grip-Test', view:'square-grip', qty:'2 samples',
      description:'Compare two fits with broad retaining ribs inside a continuous square socket.',
      instruction:'Print flat side down. Start with Light (one notch, 3.65 mm between ribs). Align the center peg and seat it gently. Try Firm (two notches, 3.45 mm) only if Light slips off. Stop if seating takes force or the switch sticks on release.',
      stls:[['Light','Square-Grip-Light'],['Firm','Square-Grip-Firm']]},
    {name:'Four-sided lip grip test', key:'Square-Grip-Four-Sided', view:'square-lip', qty:'1 sample',
      description:'The three-notch sample has a retaining lip on all four inside walls, with a 3.75 mm opening.',
      instruction:'Print flat side down. Align the center peg with the hole in the bare switch and gently push the socket onto the stem. Check that the sample holds under a light tug and the switch springs back fully before printing the matching hats.',
      stls:[['Four-sided lip','Square-Grip-Four-Sided']]}
  ];
  const hatStems = ['B1-Unit','B2-Increase','B3-Decrease','B4-Start'];
  const referenceCapTitle = '12mm x 12mm Low Profile Tactile Switch Button Cap by Aizat F';
  const referenceCapUrl = 'https://makerworld.com/en/models/1510761-12mm-x-12mm-low-profile-tactile-switch-button-cap#profileId-1581731';
  const hatSets = [['Light','Light'],['Firm','Firm'],['Four-Sided','Four-sided lip']].map(([suffix,fit]) => ({
    key:'Square-Hats-' + suffix, name:'Square socket button hats · ' + fit, fit, qty:'4 hats',
    description:'B1 Unit, B2 Increase, B3 Decrease and B4 Start with ' +
      (suffix === 'Four-Sided' ? 'a retaining lip on all four inside walls.' : 'the ' + fit + ' square socket.'),
    instruction:'Use the socket that held on your switch in the grip test. The round outer hat and raised icon match the original. Print icon side down. Align the peg, seat the hat and check a full press and release.',
    stls:hatStems.map(stem => [stem.replace('-',' '),stem + '-Square-' + suffix])
  }));
  hatSets.push({
    key:'Low-Profile-Hats', name:'Low-profile button hats', fit:'Low profile', view:'low-profile-hats', qty:'4 hats',
    description:'The B1–B4 faces sit 0.40 mm lower and keep their original 14.4 mm diameter. Print B1 first to check the fit.',
    instruction:'Print icon side down at 100%. Fit B1 to the Unit switch, then press and release it through the drawer roof. Check that it holds under a light tug and springs back freely before printing B2–B4.',
    firstFit:'Print B1 first (STL)',
    creditIntro:'The drawer socket and icon faces were designed for this lock. The low-profile cap was inspired by ',
    credit:referenceCapTitle, source:referenceCapUrl,
    stls:hatStems.map(stem => [stem.replace('-',' '),stem + '-Low-Profile'])
  });
  if (Object.values(profiles).every(profile => profile.plates['Reference-Grip-Hats'])) {
    hatSets.push({
      key:'Reference-Grip-Hats', name:'Reference-grip button hats', fit:'Reference grip', view:'reference-grip-hats', qty:'4 hats',
      description:'The B1–B4 icon hats use the original FreeCAD cap’s flat-bottomed socket and two snap lips.',
      instruction:'Print B1 icon side down at 100%. Support the switch, line up its square stem with the socket and press straight on. Give the hat a light tug, then check that the switch returns freely after a full press before printing B2–B4.',
      showSocketFirst:true,
      socketNote:'The two amber lips are 3.60 mm apart and catch beneath the square switch head. The other two walls guide the stem into the flat-bottomed socket. The ribs at the bases of the walls come from the reference cap.',
      comparison:'assets/products/pico-reference-grip-comparison.png',
      firstFit:'Print B1 first (STL)',
      creditIntro:'Each hat uses the stem socket from ',
      credit:referenceCapTitle, source:referenceCapUrl, license:'https://creativecommons.org/licenses/by/4.0/',
      stls:hatStems.map(stem => [stem.replace('-',' '),stem + '-Reference-Grip'])
    });
  }
  function projectFile(item) {
    return (item.fit ? 'print/' : 'fit-check/') + item.key + '-INDX-8T-' + material + '.3mf';
  }
  function previewLinks(item, index) {
    const links = [downloadLink('Download ' + material + (item.fit ? ' hat set' : ' grip test') + ' (3MF)', projectFile(item))];
    if (!item.fit && item.view && item.stls && index !== null) {
      const hats = hatSets.find(set => set.fit === item.stls[index][0]);
      links.push(downloadLink('Matching ' + hats.fit + ' hats (3MF)', projectFile(hats)));
    }
    if (item.stls && index !== null) links.push(stlLink(item,item.stls[index]));
    else if (item.firstFit) links.push(stlLink(item,item.stls[0],item.firstFit));
    return links;
  }
  function stlLink(item, [label,stem], linkText = label + ' STL') {
    return downloadLink(linkText, (item.fit ? 'print/' : 'fit-check/') + stem + '.stl');
  }
  function projectCard(test) {
    const card = make('article'), body = make('div'), actions = make('div');
    card.className = 'purchase-tile';
    card.dataset.category = test.fit ? 'parts' : 'test';
    card.dataset.plate = test.key;
    card.setAttribute('aria-label',test.name);
    body.className = 'purchase-body';
    actions.className = 'purchase-actions';
    const tag = make('small', test.fit ? 'Drawer part' : 'Test print');
    tag.className = 'catalog-category';
    test.time = make('p');
    test.time.className = 'part-print-time';
    test.download = make('a');
    const linksFor = index => previewLinks(test,index);
    let media;
    if (test.mesh) {
      media = previews.latch(test.mesh);
    } else if (test.key === 'Button-Grip-Test') {
      media = previews.grips(linksFor,test.view);
    } else {
      media = previews.squareSockets(test,linksFor);
    }
    if (test.view) viewButtons.set(test.view,media.querySelector('button'));
    const details = disclosure(test.fit ? 'Print and fit' : 'How to test', 'catalog-card-details');
    details.append(make('p', test.instruction));
    if (test.source) {
      const citation = make('a', test.credit);
      citation.href = test.source;
      const credit = make('p', test.creditIntro);
      credit.append(citation);
      if (test.license) {
        const license = make('a', 'CC BY 4.0');
        license.href = test.license;
        credit.append(' under ', license);
      }
      credit.append('.');
      details.append(credit);
    }
    if (test.comparison) {
      const link = make('a', 'Compare the B1 STL with the reference socket');
      link.href = test.comparison;
      details.append(link);
    }
    if (test.mesh) {
      const links = make('div');
      links.className = 'catalog-files';
      links.append(downloadLink(test.housing, 'fit-check/' + test.mesh + '-Housing.stl'),
        downloadLink('Slider STL', 'fit-check/' + test.mesh + '-Slider.stl'));
      details.append(make('p', 'Print both pieces at 100%. Push to the stop and feel for the click, then pull the slider straight back.'), links);
    }
    if (test.stls) {
      const links = make('div');
      links.className = 'catalog-files';
      links.append(...test.stls.map(stl => stlLink(test,stl)));
      details.append(links);
    }
    actions.append(make('span', test.qty));
    if (test.firstFit) {
      const buttons = make('div');
      buttons.className = 'catalog-download-buttons';
      buttons.append(stlLink(test,test.stls[0],test.firstFit),test.download);
      actions.append(buttons);
    } else actions.append(test.download);
    body.append(tag, make('h3', test.name), test.time, make('p', test.description), details, actions);
    card.append(media, body);
    return card;
  }
  grid.append(...tests.map(projectCard), ...boards.map(fabricationCard));
  const hatCards = hatSets.map(projectCard);

  const resources = make('section'), printer = disclosure('Printer setup & plate estimates');
  const assembly = disclosure('Assembly instructions & board files'), latch = disclosure('How the drawer latch clicks');
  resources.className = 'catalog-resources';
  resources.append(make('h2', 'Print resources'), printer, assembly, latch);
  const files = make('div');
  files.className = 'catalog-files';
  for (const [label, file] of [
    ['Drawer parts (STL ZIP)', 'Pico-Lock-Box-Print-Files.zip'],
    ['Electronics fit-check kit (ZIP)', 'Pico-Electronics-Fit-Checks.zip'],
    ['Two-layer mainboard (KiCad)', 'Pico-Drawer-Mainboard.kicad_pcb'],
    ['Two-layer mounting template (1:1 SVG)', 'Pico-Drawer-PCB-Template.svg'],
    ['Two-layer and legacy W1 pinout', 'Pico-Drawer-PCB-Pinout.txt']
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
    for (const test of [...tests,...hatSets]) {
      const plate = test.key === 'Button-Grip-Test' ? times.gripPlate : times.plates[test.key];
      test.time.textContent = plate ? material + ' · ' + printDuration(plate.seconds) + ' · ' + plate.grams.toFixed(2) + ' g' : material;
      test.download.textContent = 'Download 3MF';
      test.download.setAttribute('aria-label', 'Download ' + material + ' ' + test.name + ' (3MF)');
      test.download.download = test.key + '-INDX-8T-' + material + '.3mf';
      test.download.href = directory + projectFile(test);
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
  return {assembly, refresh, hatCards, viewButtons};
}

'use strict';

window.mountApexPrint = function mountApexPrint(container, data, files, adjustCharger, chargerFit, testCover, previewDeck, previewTool) {
  const folder = data.config.nativePath.slice(0, data.config.nativePath.lastIndexOf('/') + 1);
  const ends = data.parts.filter(p => p.guide === 'end');
  const sides = data.parts.filter(p => p.guide === 'side');
  function make(tag, label, cls) {
    const node = document.createElement(tag);
    if (label) node.textContent = label;
    if (cls) node.className = cls;
    return node;
  }
  function download(file, text, label) {
    const link = make('a', text);
    link.href = folder + file;
    if(data.revisions?.[file] && location.protocol!=='file:') link.search='?v='+data.revisions[file];
    link.download = file;
    link.setAttribute('aria-label', label);
    return link;
  }
  const previews = createPrintCatalogPreview(make, () => {}, '');
  const part = name => data.parts.find(p => p.family === name);
  const shell = make('div', '', 'catalog-shell');
  container.classList.add('apex-print', 'print-catalog', 'print-list');
  container.append(shell);
  const heading = make('div', '', 'catalog-header');
  const intro = make('div');
  const subtitle = make('p');
  intro.append(make('h2', 'Print List'), subtitle);
  const plates = make('div', '', 'apex-plates');
  plates.setAttribute('role','group');
  plates.setAttribute('aria-label','Print downloads');
  const pdf = download('Test-prints.pdf','','Download the fillable test checklist PDF');
  pdf.className = 'catalog-kit-download';
  pdf.append(make('strong','Test checklist · PDF'),make('span','A4 · 10 checks'));
  const [mainDeck, deckArc, deckLink] = data.coreDeck || [];
  const split = !!(mainDeck && deckArc && deckLink);
  const deck = plate('Plate-A','Plate A','Bambu Lab A1 · One piece');
  const full = plate('Plate-B','Plate B','Frame kit · 16 parts');
  const ring = plate('Charger-ring','Ring kit','Ring, Ø56 × 0.8 mm shim + cover');
  const charger = plate('Charger-mount','Standard charger kit','4 × 9.8 mm stops, 0.8 mm shim + cover');
  const raisedCharger = plate('Charger-raised','Raised charger kit','4 × 16 mm stops, 7 mm shim + cover');
  const conversion = plate('Conversion-B','Conversion B','Twin upgrade · 10 parts');
  const camera = plate('Camera-mount','Camera mount','Pendant + 2 panels');
  if (!split) plates.append(deck);
  plates.append(full, conversion, ring, charger, raisedCharger, camera, pdf);
  heading.append(intro, plates);
  shell.append(heading);
  const bar = make('div', '', 'catalog-browsebar');
  const nav = make('div', '', 'catalog-nav');
  nav.setAttribute('role', 'group');
  nav.setAttribute('aria-label', 'Filter prints by category');
  const count = make('span', '', 'catalog-count');
  const grid = make('div', '', 'catalog-grid print-grid');
  bar.append(nav, makeCatalogFullscreenToggle(make, container));
  shell.append(bar);
  const deckOptions = make('section','','apex-thread-kit apex-charger-info');
  if (split) {
    const instructions = make('div');
    instructions.append(make('h3','Choose a deck'),
      make('p','Use Plate A on the Bambu Lab A1 (256 × 256 mm) or print both jobs on the Prusa CORE One+ (250 × 220 mm). Slice each CORE One+ file separately at 100% without a brim.'));
    const step = download('Core-One-Plus-deck.step','Split deck STEP','Download the assembled CORE One+ split deck STEP');
    instructions.lastChild.append(' ',step);
    const jobs = make('div','','apex-plates');
    jobs.setAttribute('role','group');
    jobs.setAttribute('aria-label','Deck downloads');
    jobs.append(deck,
      plate('Core-One-Plus-A','CORE One+ · Job 1','Main section'),
      plate('Core-One-Plus-B','CORE One+ · Job 2','Arc + 2 connector plates'));
    const preview=make('button','Preview split deck','apex-preview-deck');
    preview.onclick=previewDeck;
    deckOptions.append(instructions,preview,jobs);
    shell.append(deckOptions);
  }
  const settings = make('details', '', 'apex-settings');
  settings.append(
    make('summary', 'Print settings · PETG · 0.4 mm nozzle · 0.20 mm layers'),
    make('p', 'Print at 100% in millimetres. Start with a 0.4 mm nozzle, 0.20 mm layers, four perimeters, five top and bottom layers and 20% infill.'),
    make('p', 'Test estimates use a Bambu Lab A1 with one PETG color, no supports and no brim. For orange panels, assign their color in the slicer or print them separately.'),
    make('p', 'For a new stand, print one deck, Plate B and one charger kit. For a Twin conversion, use Conversion B in place of Plate B.'),
    make('p', 'All kits fit a Ø56 × 6 mm puck. Print the ring with the flat phone side down. Use one Ø56 × 0.8 mm shim for the ring or standard clips. Raised clips use the 7 mm shim, cable channel up. Print the cable cover hooks up with build-plate supports under the low end.'),
    make('p', 'Slide the cover into the rails by the empty seat. Start one M2.5 × 10 mm screw from below. Center the shim and puck, leave 2.25 mm between the puck and the curved cover edge, then tighten the screw. Lower the ring with its underside notch over the cable, or fit the four clips facing inward. Fasten with four M2.5 × 6 mm screws from above and nuts underneath.'),
    make('p', 'Select your printer and material in the slicer. The 244 mm one-piece deck leaves 6 mm per side on the A1. Check bed exclusions and brim clearance. Rearrange the other A1 plates for your own bed before slicing.'),
    make('p', 'For a Twin upgrade, keep the three legs and three spacers. Replace the deck. Conversion B supplies the roof, pendant, two clamp panels and all six M2.5 guides.'),
    make('p', 'If an earlier Balance uses M3 side guides, reprint the deck and both side guides. Keep existing M2.5 end guides. Check that the nuts slide freely in all six tracks.'),
    make('p', 'Check the USB mounting holes against the 24.9 mm post spacing. Verify a small gap under both USB-C sockets. Face the flat on each insulating washer toward its socket and keep it clear of the solder tabs.'),
    make('p', 'Print both 49.6 × 8.6 × 3 mm panels flat in orange PETG with the screw recesses facing up. Try sample 00h with your nylon screw and nut first. Count from the antenna on both header rows. Align the first panel over pins 1–3 and the second over pins 9–11. Measure your board and check pin clearance before tightening. The model uses estimated component heights.')
  );
  if (split) settings.append(
    make('p','Both CORE One+ files contain geometry only. Select the CORE One+ profile and center the main section with its 244 mm width along X. Allow 3 mm on each side. Disable the brim and check that any skirt fits.'),
    make('p','Lower the arc onto the three dovetails. Seat both connector plates across the seam. Fit four M2.5 metal nuts into the rectangular top pockets and insert four M2.5 × 6 mm socket-head screws from below. Tighten gently and check that the deck sits flat.')
  );
  shell.append(settings);
  const chargerInfo = make('section','','apex-thread-kit apex-charger-info');
  const fitText = make('div');
  const adjust = make('button','Compare kit heights');
  adjust.onclick=adjustCharger;
  const slideDemo = make('button','Test cover slide');
  slideDemo.onclick=testCover;
  chargerInfo.append(fitText,adjust,slideDemo);
  shell.append(chargerInfo);
  const screws = make('section', '', 'apex-thread-kit');
  const guide = make('div');
  const tuning = make('details', '', 'apex-settings');
  tuning.append(
    make('summary', 'Screw settings · PETG · 0.12 mm layers'),
    make('p', 'Open the A1 project in Bambu Studio. Plate 1 holds the test pair and plate 2 holds the full set. For other printers, use the separate Thread test and Plate C files.'),
    make('p', 'Place the hex heads flat on the bed with the threads pointing up. Use a 0.4 mm nozzle, four walls, 100% infill, 100% scale and a 4 mm outer brim. Trim any brim from both ends of the slot.'),
    make('p', 'Print 07a flat and 07d upright with both keys facing up. Keep support material out of the sockets. Check the keys, thin blade and rear opening in the slicer. Slide 07d over the tip to drive vertically. Remove it for final seating in recesses. Use metal M3 hardware for the working frame.')
  );
  guide.append(
    make('h3', 'Hex-head screws · unloaded fit check'),
    make('p', 'The external hex measures 5.5 mm across flats and 2 mm high. The straight slot runs across both flats, 1 mm wide and 0.92 mm deep. Test one pair first. The 3.1 mm thread has a 1.2 mm pitch and needs the matching printed nut.'),
    tuning
  );
  const kits = make('div', '', 'apex-plates');
  kits.append(
    plate('Driver-test','Tool test','Wrench, socket, screw + nut'),
    plate('Balance-Screws-A1-PETG','A1 project','PETG · Both plates'),
    plate('Thread-test','Thread test','1 hex-head screw + nut'),
    plate('Plate-C','Plate C','9 hex-head pairs')
  );
  screws.append(guide, kits);
  const next = make('section', '', 'apex-thread-kit');
  const reuse = make('div');
  reuse.append(make('h3','After all ten checks pass'),
    make('p','Keep the guide (04a), pendant (05), spacer (06), both panels (09) and cover (12). The test plate supplies the standard stops (10) and shim (11). For the ring, use the ring test plate with one 0.8 mm shim (11) instead. Set aside samples 00a–00h. Print your chosen deck and the 11 parts on Plate B after tests.'));
  const remaining = make('div','','apex-plates');
  if (!split) remaining.append(plate('Plate-A','Plate A','1 round deck'));
  remaining.append(plate('Plate-B-after-tests','Plate B after tests','11 remaining parts'));
  next.append(reuse, remaining);
  shell.append(screws, grid, next);
  const groups = new Map([['All prints',''], ...(split ? [['Deck','deck']] : []), ['Test prints','test'], ['Fit checks','fit'],
    ['Charger','charger'], ['Frame','frame'], ['Camera','camera'], ['Screws','screws']]);
  const slug = new URLSearchParams(location.search).get('category');
  let current = [...groups].find(([,key]) => key === slug)?.[0] || 'All prints';
  function filter(group = current) {
    current = group;
    const key = groups.get(group);
    const test = key === 'test';
    const url = new URL(location.href);
    if (key) url.searchParams.set('category',key);
    else url.searchParams.delete('category');
    if (url.href !== location.href) history.replaceState(history.state,'',url);
    grid.dataset.filter = key;
    full.hidden = !!key && key !== 'frame';
    charger.hidden = full.hidden && key !== 'charger';
    ring.hidden = raisedCharger.hidden = charger.hidden;
    if (split) deckOptions.hidden = charger.hidden && key !== 'deck' && !test;
    else deck.hidden = charger.hidden;
    const fit=chargerFit();
    chargerInfo.hidden = key !== 'charger' && !test;
    fitText.replaceChildren(
      make('h3',fit.size+' · '+(fit.useRing ? 'Ring' : fit.raised ? 'Raised clips' : 'Standard clips')+' kit in preview'),
      make('p',fit.note),
      make('p',test
        ? 'Test print 3 is for standard clips. For the ring and matching 0.8 mm shim, choose Ring fit test under Charger.'
        : 'Choose one kit. The ring and standard clips both use the Ø56 × 0.8 mm shim. Install either the ring or four clips.'));
    conversion.hidden = key !== 'frame';
    camera.hidden = key !== 'camera';
    pdf.hidden = key === 'screws';
    settings.hidden = key === 'screws';
    screws.hidden = key !== 'screws';
    next.hidden = !test;
    subtitle.textContent = data.config.title + (key==='screws'
      ? ' · Hex-head screws · PETG · 0.12 mm layers'
      : test
      ? ' · 3 test plates · 18 pieces · Slice the updated plates for current estimates'
      : key==='deck' ? ' · Ø244 mm deck · One piece or two sections'
      : ' · PETG · 0.4 mm nozzle · 0.20 mm layers');
    for (const button of nav.querySelectorAll('button')) {
      button.setAttribute('aria-pressed',String(button.textContent === group));
    }
    let visible = 0;
    for (const card of grid.children) {
      card.hidden = !!key && card.dataset.category !== group && !(key==='deck' && card.dataset.deck) &&
        !(key==='charger' && card.dataset.charger) && !(key==='camera' && card.dataset.camera);
      const checks = card.querySelector('.apex-checks');
      if (checks) checks.open = test;
      if (!card.hidden) visible++;
    }
    count.textContent = visible + (test ? ' plates' : ' files');
  }
  for (const group of groups.keys()) {
    const button = make('button',group);
    button.onclick = () => filter(group);
    nav.append(button);
  }
  nav.append(count);

  function testPlate(number, title, file, parts, eye, estimate, keep, checks) {
    const card = make('article','','purchase-tile apex-test');
    if(file==='Charger-test.3mf') card.dataset.charger='test';
    card.dataset.category = 'Test prints';
    const body = make('div','','purchase-body');
    const detail = make('details','','apex-checks');
    const summary = make('summary');
    detail.append(summary);
    const update = () => {
      summary.textContent = detail.querySelectorAll('input:checked').length + ' of ' + checks.length + ' checks passed';
    };
    for (const [label, instruction] of checks) {
      const row = make('label');
      const box = make('input');
      box.type = 'checkbox';
      box.onchange = update;
      const text = make('span');
      text.append(make('strong',label),document.createTextNode(instruction));
      row.append(box,text);
      detail.append(row);
    }
    update();
    const actions = make('div','','purchase-actions');
    actions.append(make('span',keep),download(file,'Download 3MF','Download '+title+' test plate as 3MF'));
    const description = make('div','','apex-test-heading');
    description.append(make('small','Test print '+number+' · '+parts.length+' pieces','catalog-category'),
      make('h3',title),make('p',estimate ? 'PETG · ≈ '+estimate : number===3 ? 'PETG · 10 mm cover travel' : 'PETG · M2.5 × 10 mm nylon','part-print-time'));
    body.append(description,actions,detail);
    const flip = file === 'Camera-mount.3mf' ? {
      eye:[.23,-.04,-1.6],
      labels:['Show nut pockets','Show screw recesses'],
      top:'Use six M2.5 × 10 mm nylon screws. Four fit the recessed orange panels and two fit the USB posts with washers.',
      bottom:'Six 5.2 × 6.2 mm pockets · 5.2 mm deep at the panels, 2 mm at the USB posts. Align nut flats with the long walls.'
    } : undefined;
    card.append(previews.plate('apex-test-'+number,title,parts,eye,flip),body);
    return card;
  }

  function tile(number, group, title, quantity, finish, note, mesh, file, eye) {
    const card = make('article', '', 'purchase-tile');
    if(number==='00h') card.dataset.camera='fit';
    if(number.startsWith('01')) card.dataset.deck='part';
    if(number==='00g'||card.dataset.deck) card.dataset.charger='part';
    card.dataset.category = group;
    const body = make('div', '', 'purchase-body');
    const actions = make('div', '', 'purchase-actions');
    const optional = group === 'Fit checks' || group === 'Screws';
    const format = file.endsWith('.3mf') ? '3MF' : 'STL';
    actions.append(
      make('span', (optional ? 'Optional · ' : '') + 'Qty ' + quantity),
      download(file, 'Download '+format, 'Download '+format+' for ' + title)
    );
    if(number==='07g') {
      actions.firstChild.replaceWith(download('Suspension-60.3mf','3 screws · 3MF','Download three 60 mm screws as 3MF'));
      actions.append(download('Suspension-spacers.3mf','Spacers · 3MF','Download three sets of 1, 2, 4 and 8 mm spacers'));
    }
    body.append(
      make('small', number+' · '+finish, 'catalog-category'),
      make('h3', title), make('p', note), actions
    );
    const id = 'apex-'+file.slice(0,-4).replaceAll('.','-');
    const preview = number==='00h' && Array.isArray(mesh)
      ? previews.plate(id,title,mesh,[.24,-.58,-1.7],{
          eye,labels:['Show screw side','Show nut pocket'],
          top:'The 5.2 × 6.2 mm pocket is 5.2 mm deep. Slide the nut in with its flats parallel to the long walls.',
          bottom:'Both through-holes are Ø3.1 mm. The orange clamp has a Ø5.8 mm recess for the screw head.'
        })
      : Array.isArray(mesh) ? previews.plate(id,title,mesh,eye) : previews.part(id,title,() => [mesh],eye);
    card.append(preview,body);
    return card;
  }
  function toolCard() {
    const card=make('article','','purchase-tile apex-card-tool');
    card.dataset.category='Screws';
    const body=make('div','','purchase-body'), actions=make('div','','purchase-actions');
    const preview=make('button','Try the dial');
    preview.onclick=previewTool;
    actions.append(preview,download('Tool-card.3mf','Download 3MF','Download the tool card and one-piece driver as 3MF'));
    body.append(make('small','07e + 07f · Optional · 2 prints','catalog-category'),
      make('h3','Tool card with gear-style thumbwheel'),
      make('p','The dial and vertical socket print as one piece. Add one M2.5 × 10 mm nylon screw and one M2.5 nut to hold the dial and adjust the drag.'),actions);
    const pieces=data.toolCard.parts.map(p=>({...p,title:p.title+(p.file?' · printed':' · hardware')}));
    card.append(previews.plate('apex-tool-card','Tool card',pieces,[.37,-1,1.3],{
      eye:[.45,-1,-1.25],labels:['Show socket','Show dial'],
      top:'The 3MF includes the card and dial. Drop the M2.5 nut into the top pocket before inserting the dial. The nut and side screw are purchased separately.',
      bottom:'The dial has a built-in socket. Turn the right-hand screw until its tip enters the shaft groove. Check that the dial stays in place and turns freely. Tighten gently for more drag.'
    }),body);
    return card;
  }
  const printedNotes = {
    HexDriver:'Print both sockets facing up. The left socket grips the hex head and slot together. The right socket seats an M3 nut. Use the narrow tip for recessed screws.',
    InlineSocket:'Print upright with the key up. Slide the rectangular end over the wrench tip for vertical use. Align the key with the slot and seat the hex head.',
    Printed16:'Fit three from below the deck and three through the roof. The lower heads sit 1.4 mm above the desk.',
    Printed45:'Pass through the inner roof holes, spacers and empty pendant. Fit metal screws before mounting the camera.',
    Printed60:'Use printed nut 08. Add the same 1, 2, 4 or 8 mm spacers above each 28 mm sleeve to lower the empty mount by 0–15 mm. Fit metal hardware before mounting the camera.',
    PrintedNut:'Fits all three printed screw lengths. The nut measures 5.5 mm across flats and 2.4 mm thick.'
  };
  // Look across the first stop at a low angle to show the lip over the rim.
  const stopEye = [.64,-.84,.24];
  grid.append(
    testPlate(1,'Frame joints and guides','Fit-checks.3mf',data.samples,[.12,-1,1.45],
      '1 h 30 min · 27.8 g','Keep guide and spacer',[
        ['Deck and foot · 00a + 00b','Slide an M3 nut into the short foot. Fit an M3 × 16 mm screw from below. The joint should sit flush with the head clear of the desk.'],
        ['Roof and leg top · 00c + 00d','Move the nut to the longer sample. Put the groove up and fit the same screw from above, near the curved rim. Check for rocking.'],
        ['Guide travel · 00e + 00f + 04a','Try the guide in both tracks with an M2.5 × 10 mm screw and nut. Check 15 mm of side travel and 18 mm of end travel. The nut should slide without spinning and lock when tightened.'],
        ['Spacer · 06','Print upright. Check for 28 mm height, flat ends and a clear bore for an M3 × 45 mm screw.']
      ]),
    testPlate(2,'ESP32-S3-CAM mount','Camera-mount.3mf',data.cameraKit,[1,-.15,1.45],
      null,'Keep all three parts',[
        ['Suspension · 00c + 06 + 05','On the bench, face the USB end toward you. Pass an M3 × 45 mm screw through the inner roof hole, spacer and left vent-side hole of the empty pendant. Fit a nut below. Check both ends sit flat, then disassemble.'],
        ['Pin clearance · 05 + two 09 panels','Unplug the board and seat it lens down. Count from the antenna. Fit the slots over pins 1–3 and 9–11 on both rows. Face the recesses up. Fit four M2.5 × 10 mm nylon screws with matching nuts in the rectangular pockets underneath. The panels should rest on plastic and clear the pins, ribbon and microSD socket.'],
        ['USB-C supports · 05','Check the 24.9 mm post spacing on your board. Seat both nuts in the rectangular pockets. Fit two M2.5 × 10 mm nylon screws with 1 mm insulating washers, flats toward the ports. Both plugs should seat with no board flex or solder contact. The gap below each socket is 0.24 mm in CAD.']
      ]),
    testPlate(3,'Standard charger · Ø56 × 6 mm','Charger-test.3mf',data.chargerKit,[1,-.15,1.55],
      null,'Keep stops, cover and 0.8 mm shim',[
        ['Fit the cover · 00g + 12','Support the low end from the build plate. With the hooks up, slide the nut from the rectangular pocket to the screw hole. Feed the plug edgewise and hold the lead low. Lower both hooks by the empty seat. Check 10 mm of travel. Start one M2.5 × 10 mm screw loosely from below.'],
        ['Secure the puck · 11 + 10','Place the Ø56 × 6 mm puck on the 0.8 mm shim. Set the cover 2.25 mm from the puck and tighten its screw. Fit the four 9.8 mm stops with their lips inward. Use four M2.5 × 6 mm screws from above and nuts underneath. Leave 0.25 mm between each stop and the puck for 1.95 mm of lip overlap. Tighten gently and check that the screw tips clear the desk.'],
        ['Try the phone','Check that the phone sits flat and charges across the 1.2 mm gap. Lift it and confirm the puck stays seated. If the camera bump touches the deck, replace all four stops and the shim with 10R and 11R for 6.2 mm more clearance.']
      ]),
    tile('01','Frame','One-piece deck',1,'Bambu Lab A1',
      'Print the complete Ø244 mm deck flat. Clear both rail entrances and the recessed screw slot underneath for the hooked cable cover (12).',
      part('Deck'),files.Deck,[.3,-1,1.1]),
    ...(split ? [
      tile('01a','Frame','Split deck · Main section',1,'CORE One+ · Job 1',
        'Center the 244 mm width along X. With just 3 mm on each side, print without a brim. Keep the cable cover guides clear.',
        mainDeck,'01a-Deck-main-x1.stl',[.3,-1,1.1]),
      tile('01b','Frame','Split deck · Arc',1,'CORE One+ · Job 2',
        'Lower the arc onto the three dovetails on 01a. Check the seam sits flush. Seat both connector plates (01c) in the top recesses across the seam.',
        deckArc,'01b-Deck-arc-x1.stl',[.15,-1,1.3]),
      tile('01c','Frame','Split deck · Connector plate',2,'CORE One+ · Job 2',
        'Fit four M2.5 metal nuts in the rectangular top pockets. Insert four M2.5 × 6 mm socket-head screws from below. Tighten gently and check the deck sits flat.',
        deckLink,'01c-Deck-link-x2.stl',[.25,-1,1.5])
    ] : []),
    tile('10B','Charger','Charger ring cover',1,'Signal orange',
      'Print flat with the phone side down. Use shim 11. Center the underside notch over the cable and leave 0.35 mm along the curved joint with the cover. Secure the ring with four M2.5 × 6 mm screws and nuts underneath. The Ø53.2 mm opening leaves the charging face exposed.',
      data.chargerRing,files.ChargerRing,[.42,-.8,1.35]),
    tile('11R','Charger','Charger shim · Ø56 × 7 mm',1,'Silver grey',
      'Place the flat base on the deck. Align the cable channel with the rear cover, channel up. Use only with the four raised stops.',
      data.raisedMount.find(p=>p.family==='Shim'),files.RaisedShim,[-.8,-.4,1.15]),
    tile('00g + 10B','Charger','Ring fit test',1,'4 pieces',
      'Test the seat, ring, 0.8 mm shim and stepped cover before printing the deck. Check for an even 0.35 mm gap between the arcs. Check the cable bend and verify the puck stays seated when you lift the phone.',
      data.ringKit,'Charger-ring-test.3mf',[.25,-.6,1.6]),
    tile('10','Charger','Standard stop · 9.8 mm',4,'Signal orange',
      'Seat the puck on shim 11 first. Slide each lip 1.95 mm over the rim. Secure each stop with an M2.5 × 6 mm screw and a nut under the deck.',
      part('Jaw'),files.Jaw,stopEye),
    tile('11','Charger','Standard shim · Ø56 × 0.8 mm',1,'Silver grey',
      'Center one shim under the Ø56 × 6 mm puck. Pair it with the ring (10B) or four standard stops (10). The standard test plate includes this set.',
      part('Shim'),files.Shim,[.15,-1,1]),
    tile('10R','Charger','Raised stop · 16 mm',4,'Signal orange',
      'Seat the puck on shim 11R first. Point all four lips inward, 1.95 mm over the rim. Use one M2.5 × 6 mm screw and a nut underneath each stop.',
      data.raisedMount.find(p=>p.family==='Jaw'),files.RaisedJaw,stopEye),
    tile('12','Charger','Sliding cable cover',1,'Matte graphite',
      'The 56 × 25 mm cover has a rounded 4.2 mm step. Point the concave end toward the puck. Print hooks up with build-plate supports under the low end. Drop the nut into the pocket and slide it to the round hole. Engage the rails by the empty puck seat and lock with one M2.5 × 10 mm screw from below.',
      part('CableCover'),files.CableCover,[.25,-1,.44]),
    tile('02','Frame','Twin leg',3,'Silver grey',
      'Print all three legs on their broad faces. Each leg has two straight slots.',
      flatLeg(data.parts.find(p => p.name === 'Strut_3')),files.Strut,[.18,-.6,1]),
    tile('03','Frame','Circular roof',1,'Matte graphite',
      'Check bridging under the recesses. Align the rear spoke with the rear leg.',
      part('Canopy'),files.Canopy,[.28,-1,1.2]),
    tile('04a','Frame','End guide · M2.5',ends.length,'Matte graphite',
      'Fit two at each end with the tall edges facing the phone. Each takes one M2.5 × 10 mm screw and an M2.5 nut.',
      ends[0],files.end),
    tile('04b','Frame','Side guide · M2.5',sides.length,'Signal orange',
      'Fit one on each side with the tall edge facing the phone. Use the same M2.5 × 10 mm screws and nuts as the end guides.',
      sides[0],files.side),
    tile('05','Camera','Extended camera pendant',1,'Matte graphite',
      'Seat six nylon nuts from below, flats parallel to the long pocket walls. Use M2.5 × 10 mm screws at all six positions and 1 mm insulating washers at the two USB posts.',
      part('Pendant'),files.Pendant,[.5,-1,1.25]),
    tile('06','Camera','Suspension spacer',3,'Silver grey',
      'Print upright. Check that all three sleeves are 28 mm tall with flat, even ends.',
      part('Spacer'),files.Spacer),
    tile('09','Camera','Camera clamp panel',2,'Orange PETG',
      'Print flat with Ø5.8 mm recesses up. Fit over pins 1–3 and 9–11 counting from the antenna. Use two M2.5 × 10 mm nylon screws per panel.',
      part('Clamp'),files.Clamp,[.25,-1,1.6]),
    ...(data.toolCard?[toolCard()]:[]),
    ...data.fasteners.map(p => tile(p.file.split('-')[0], 'Screws', p.title, p.qty,
      ['HexDriver','InlineSocket'].includes(p.name) ? 'Hand tool' : 'Fit check only', printedNotes[p.name], p, p.file,
      p.name === 'HexDriver' ? [-.23,-.68,1.6] : p.name === 'PrintedNut' || p.name === 'InlineSocket' ? [.45,-1,1.3] : [-1.65,-1,.35])),
    tile('00a','Fit checks','Joint seat',1,'Optional sample',
      'Pair with the foot sample. Fit a 16 mm M3 screw from below to check the joint.',
      data.samples[0],'00a-Optional-joint-seat.stl'),
    tile('00b','Fit checks','Joint foot',1,'Optional sample',
      'Slide an M3 nut in from the side. Check that the tab seats fully in the joint sample.',
      data.samples[1],'00b-Optional-joint-foot.stl'),
    tile('00c','Fit checks','Roof seat',1,'Optional sample',
      'Use the hole by the curved rim for the leg and the inner hole for the suspension.',
      data.samples[2],'00c-Roof-seat.stl'),
    tile('00d','Fit checks','Leg top',1,'Optional sample',
      'Seat the longer leg sample in 00c. Fit an M3 × 16 mm screw from above and a nut from the side.',
      data.samples[3],'00d-Leg-top.stl'),
    tile('00e','Fit checks','Side track',1,'Optional sample',
      'Fit 04a with an M2.5 × 10 mm screw and nut. Check for 15 mm of travel before tightening.',
      data.samples[4],'00e-Side-track.stl'),
    tile('00f','Fit checks','End track',1,'Optional sample',
      'Move the same guide to this track. Check for 18 mm of travel and a firm hold when tightened.',
      data.samples[5],'00f-End-track.stl'),
    tile('00g','Fit checks','Charger seat',1,'Optional sample',
      'Test the plug, cable bend and both rails. Check 10 mm of cover travel and tighten the recessed screw from below. The seat should rest flat.',
      data.chargerKit[0],'00g-Charger-seat.stl',[1,-.15,1.6]),
    tile('00h','Fit checks','Camera screw and nut fit',1,'Two-piece sample',
      'Test the 5.2 × 6.2 mm pocket with your M2.5 nut. The nut should seat without force and stay still as you tighten the M2.5 × 10 mm screw.',
      data.panelFit,'00h-Panel-fastener-fit.stl',[.3,-1,1.3])
  );
  filter();

  const resources = make('div','','catalog-resources');
  const hardware = make('ul');
  for (const line of [
    '6 × M3 × 16 mm socket-head screws for the feet and canopy',
    '3 × M3 × 45 mm socket-head screws for the camera suspension',
    '4 × M2.5 × 6 mm socket-head screws for the charger ring or four stops',
    ...(split ? ['For the split deck only, add 4 × M2.5 × 6 mm socket-head screws and 4 M2.5 metal nuts, 5 mm across flats and 2 mm thick.'] : []),
    '1 × M2.5 × 10 mm socket-head screw under the deck for the sliding cable cover',
    (ends.length+sides.length)+' × M2.5 × 10 mm socket-head screws for the four end guides and two side guides',
    '6 × M2.5 × 10 mm nylon screws and 6 matching nuts for the four panel holes and two USB posts',
    '2 × insulating washers for the USB screws, Ø5 mm outside, Ø2.7 mm bore, 1 mm thick. Trim a flat 1.65 mm from the center toward each port.',
    (ends.length+sides.length+5)+' × M2.5 metal hex nuts for guides, charger stops and the cable cover, 5 mm across flats and 2 mm thick',
    '9 × M3 hex nuts for the frame and camera suspension, 5.5 mm across flats and 2.4 mm thick'
  ]) hardware.append(make('li',line));
  const kit = make('a','BerryBase DBSET-25-NB');
  kit.href = 'https://www.berrybase.de/380-teiliges-nylon-abstandshalter-sortiment-in-kunststoffbox-m2-5-schwarz';
  kit.target = '_blank';
  kit.rel = 'noopener noreferrer';
  const fitNote = make('p');
  fitNote.append(kit,' includes the 10 mm nylon screws. The nuts are modeled 5 mm across flats and 2 mm thick. Check the actual heads against sample 00h and verify plug clearance at both USB ports.');
  resources.append(make('h2','Hardware for the complete stand'),hardware,fitNote);
  shell.append(resources);
  return filter;

  function plate(filename, title, contents) {
    const file = filename+'.3mf';
    const button = download(file,'','Download '+title+' 3MF · '+contents);
    button.className = 'catalog-kit-download';
    button.title = file;
    button.append(make('strong',title+' · 3MF'),make('span',contents));
    return button;
  }
  // Match apex.py lay_strut. Undo the rear Balance leg's 180° rotation first.
  function flatLeg(leg) {
    const a = -Math.atan2(220,46-108), c = Math.cos(a), s = Math.sin(a);
    const bounds = [Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
    const vertices = leg.vertices.map(([x,y,z]) => {
      const point = [-c*x-s*z,-s*x+c*z,y];
      for (let i=0;i<3;i++) {
        bounds[i] = Math.min(bounds[i],point[i]);
        bounds[i+3] = Math.max(bounds[i+3],point[i]);
      }
      return point;
    });
    return {...leg,vertices,bounds,fitCorners:null};
  }
};

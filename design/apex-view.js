'use strict';
(() => {
  const data = window.PRODUCT_DATA;
  const root = data.config.nativePath.slice(0, data.config.nativePath.lastIndexOf('/') + 1);
  const bearings = [-60,60,180].map(a=>a*Math.PI/180);
  const workspace = $('workspace-model');
  const main = $('viewer').closest('.viewerPanel'), inspector = $('model-part-preview');
  const full = $('modelViewMode'), inspect = $('partsInspectorMode');
  const ports = workspace.querySelector('.viewports');
  let mode, filterPrint;
  const expanded = {Frame:true, 'Phone guides':true, 'Wireless charging':true, 'Camera mount':true, 'Printed screws':true, 'Reference devices':true, Hardware:false};
  const files = {
    Deck:'01-Deck-x1.stl', Canopy:'03-Circular-roof-x1.stl',
    end:'04a-End-guide-M2.5-x4.stl', side:'04b-Side-guide-M2.5-x2.stl',
    Strut:'02-Twin-leg-x3.stl',
    ChargerRing:'10-Charger-ring-x1.stl',
    Jaw:'10-Charger-stop-x4.stl', Shim:'11-Charger-shim-0.8mm.stl',
    RaisedJaw:'10-Charger-stop-raised-x4.stl', RaisedShim:'11-Charger-shim-7mm.stl',
    CableCover:'12-Cable-cover-x1.stl',
    Pendant:'05-Pendant-x1.stl', Spacer:'06-Spacer-x3.stl', Clamp:'09-Orange-clamp-x2.stl'
  };
  const partKey = p => p.family==='PrintedFastener' ? p.name : p.guide || p.family || p.name;
  const hints = {
    ToolCard:'The left socket grips the hex head and slot together. The center holds an M3 nut. The gear-style thumbwheel and vertical socket print as one piece. The screw on the right adjusts turning resistance.',
    HexDriver:'The left socket grips both the hex and slot. The right seat holds an M3 nut. Slide 07d onto the tip to drive the screw vertically.',
    InlineSocket:'Slide the rectangular opening onto tool 07a. The raised key enters the slot while the six walls grip the head. Print with the key up.',
    Printed16:'External hex · 5.5 mm across flats, 2 mm tall. The 1 mm slot runs from edge to edge for access inside the deck. Fit three at the feet and three at the roof with matching printed nuts.',
    Printed45:'External hex · 5.5 mm across flats, 2 mm tall. The 1 mm slot runs from edge to edge for access inside the roof recess. Test with the spacers and empty pendant. Install metal hardware before adding the camera.',
    Printed60:'60 mm under the head with 25.2 mm of thread. Use nut 08 and the same 1, 2, 4 or 8 mm spacers above each 28 mm sleeve to lower the empty mount by up to 15 mm. Fit metal hardware before installing the camera.',
    PrintedNut:'Fits all three printed screw lengths. The 3.1 mm thread has a 1.2 mm pitch. Keep these nuts separate from standard M3 hardware.',
    Deck:'Feed the plug through the slot behind the puck. Press the cable into the underside channel and check that the deck sits flat.',
    ChargerRing:'Fit the Ø56 × 6 mm puck on the Ø56 × 0.8 mm shim. Center the underside notch over the cable. Leave an even 0.35 mm gap along the curved cover edge. Fasten the ring with four M2.5 × 6 mm screws. The Ø53.2 mm opening exposes the charging face.',
    Jaw:'Choose four matching stops for the shim. Secure with M2.5 × 6 mm screws and nuts underneath.',
    Shim:'The Ø56 mm shim matches the puck. Use 0.8 mm for the ring or standard clips. Raised clips take the 7 mm shim with the channel facing up toward the cable cover.',
    CableCover:'The concave end follows the ring. Leave 0.35 mm between the arcs. With clips, leave 2.25 mm between the cover and puck. Print hooks up with build-plate supports under the low end. Drop the nut into the underside pocket and slide it to the round hole. Insert both hooks by the empty puck seat and slide toward the rear leg. Fasten from below.',
    CoverScrew:'Insert one M2.5 × 10 mm screw up through the recessed slot under the deck. Loosen it slightly to slide the cover and tighten gently to lock.',
    CoverNut:'Turn the cover hooks up. Drop the M2.5 nut into the rectangular pocket with two flats parallel to the long edges. Slide it to the screw hole.',
    Charger:'Use Charger fit to choose between the 0.8 and 7 mm shim kits for a Ø56 × 6 mm puck.',
    ChargerLead:'The cable bends under the cover after its black strain relief. Check the bend before tightening. Raised clips need a low cable exit.',
    ChargerScrews:'Use four M2.5 × 6 mm socket-head screws from above. Check the tips clear the desk.',
    ChargerNuts:'Slide four M2.5 nuts into the tracks under the deck. Check they hold when tightened.',
    Strut:'Three Twin legs stand 120° apart around the deck.',
    end:'Fit one M2.5 × 10 mm socket-head screw from above and an M2.5 nut under the deck.',
    side:'Use an M2.5 × 10 mm screw from above. Slide the M2.5 nut into the track under the deck.',
    Pendant:'Fit the camera lens down on the USB-end posts. Check clearance at both USB-C stops. Six 5.2 × 6.2 mm rectangular pockets hold four panel nuts and two USB nuts.',
    Clamp:'Face the screw recesses up. Counting from the antenna, fit panel 1 over pins 1–3 and panel 2 over pins 9–11. Each panel takes two M2.5 × 10 mm nylon screws.',
    Spacer:'The three 28 mm sleeves keep the camera cradle level.',
    Canopy:'The outer holes secure the legs. The inner three suspend the camera.',
    Camera:'diymore ESP32-S3-CAM N16R8 · OV5640 · Component heights are estimated.',
    Phone:'150 × 71.9 mm reference phone. With the ring or standard clips, face the camera toward the APEX lettering to clear the cable cover. With raised clips, face it toward the cable.',
    ClampScrews:'Fit two M2.5 × 10 mm nylon screws per panel before attaching the roof. The Ø5.8 mm head recesses are 1.4 mm deep. Check the fit with sample 00h.',
    ClampNuts:'Insert four M2.5 nylon nuts from below. Align two flats with the long walls of each 5.2 × 6.2 mm rectangular pocket. Seat each nut 5.2 mm into the pendant.',
    USBScrews:'Check the actual board holes against the 24.9 mm spacing. Fit two M2.5 × 10 mm nylon screws and the 1 mm insulating washers before installing the roof.',
    USBWashers:'Use 1 mm thick insulating washers, Ø5 mm with a Ø2.7 mm bore. Trim each flat 1.65 mm from the center and face it toward the adjacent USB tab.',
    USBNuts:'Seat two M2.5 nylon nuts in the 2 mm deep USB pockets. Align the flats with the long walls, parallel to the USB edge. Tighten gently with the board sitting flat.',
    FootScrews:'Three M3 × 16 mm screws run up from below the deck.',
    CrownScrews:'Three M3 × 16 mm screws join the canopy and leg tabs.',
    LegNuts:'One M3 nut at each end of the three legs.',
    EndGuideScrews:'Four M2.5 × 10 mm socket-head screws secure the end guides.',
    EndGuideNuts:'Four M2.5 hex nuts slide in the end tracks. Each is 5 mm across flats and 2 mm thick.',
    SideGuideScrews:'Two M2.5 × 10 mm socket-head screws secure the side guides.',
    SideGuideNuts:'Two M2.5 hex nuts slide in the side tracks. Each is 5 mm across flats and 2 mm thick.',
    LongScrews:'Three M3 × 45 mm screws pass through the canopy and spacers.',
    PendantNuts:'Three exposed M3 nuts secure the suspended cradle.'
  };
  function element(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  }
  function link(label, path) {
    const node = element('a','',label);
    node.href = root+path;
    if(data.revisions?.[path] && location.protocol!=='file:') node.search='?v='+data.revisions[path];
    node.download = path.split('/').pop();
    return node;
  }
  function icon(button, path) {
    button.insertAdjacentHTML('afterbegin',
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" '+
      'stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path d="'+path+'"/></svg>');
  }
  function addRenders(header) {
    const renders=[
      ['APEX-03-Balance','Front'],['Angle','Side angle'],['Above','Above'],['Plan','Plan'],
      ['Exploded','Exploded view'],['Top','Top'],['Roof','Circular roof'],['Pendant','Camera cradle · original hardware'],
      ['Mount','Slotted camera panels · original hardware'],['Supports','USB-C stops · original supports'],['USB','USB-C assembly · original hardware'],
      ['ESP32-S3-CAM','ESP32-S3-CAM · Both faces'],['Floor','Wireless charger · earlier cover'],
      ['Underside','Cable route · earlier deck'],['Seat','Stops and shim · earlier deck']
    ];
    const open=element('button','apex-renders','Renders');
    const thumb=element('img');
    thumb.src=root+renders[0][0]+'.png';
    thumb.alt='';
    open.prepend(thumb);
    open.setAttribute('aria-haspopup','dialog');
    header.querySelector('h2').after(open);
    const dialog=element('dialog','apex-photos');
    dialog.setAttribute('aria-label',data.config.title+' renders');
    const picture=element('img'), controls=element('div');
    const back=element('button','','‹'), next=element('button','','›'), close=element('button','','Close');
    const name=element('strong');
    name.setAttribute('aria-live','polite');
    back.setAttribute('aria-label','Previous render');
    next.setAttribute('aria-label','Next render');
    controls.append(back,next,name,close);
    dialog.append(picture,controls);
    main.append(dialog);
    let index=0;
    function show(i) {
      index=(i+renders.length)%renders.length;
      const [file,label]=renders[index];
      picture.src=root+file+'.png';
      picture.alt=data.config.title+' · '+label;
      name.textContent=(index+1)+' / '+renders.length+'  ·  '+label;
    }
    open.onclick=()=>{show(index); dialog.showModal();};
    close.onclick=()=>dialog.close();
    back.onclick=()=>show(index-1);
    next.onclick=()=>show(index+1);
    dialog.onkeydown=event=>{
      if(event.key==='ArrowRight') show(index+1);
      if(event.key==='ArrowLeft') show(index-1);
    };
  }
  function bounds(points) {
    const b = [Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
    for (const point of points) for (let n=0;n<3;n++) {
      b[n]=Math.min(b[n],point[n]);
      b[n+3]=Math.max(b[n+3],point[n]);
    }
    return b;
  }
  function triples(base64, coords) {
    const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
    const a=coords?new Int16Array(bytes.buffer):new Uint16Array(bytes.buffer);
    const s=coords?100:1, out=[];
    for (let j=0;j<a.length;j+=3) out.push([a[j]/s,a[j+1]/s,a[j+2]/s]);
    return out;
  }
  function decodeMesh(p) {
    p.id=p.name;
    p.vertices=triples(p.xyz,true);
    p.faces=triples(p.triangles,false);
    p.bounds=bounds(p.vertices);
    p.colors=new Array(p.faces.length);
    let at=0;
    for(const [end,hex] of p.runs) {
      p.colors.fill(hex.match(/../g).map(v=>parseInt(v,16)/255),at,end);
      at=end;
    }
    delete p.runs; delete p.xyz; delete p.triangles;
  }
  const toolPieces=data.toolCard?.parts || [];
  const [toolCard,thumbwheel,dialScrew,dialNut]=toolPieces;
  for(const p of [...PARTS,data.chargerRing,...data.extras,...data.fasteners,...toolPieces]) decodeMesh(p);
  const parts=[...PARTS,data.chargerRing,...data.extras.filter(p=>!p.name.endsWith('Finish')),...data.fasteners];
  if(toolCard)parts.push(toolCard);

  // Shared navigation. Preserve the existing sidebar and model/inspector buttons.
  full.textContent='Main View';
  const catalog=element('button','','Print List');
  catalog.id='apexPrintMode';
  catalog.setAttribute('aria-controls','apexPrint');
  inspect.after(catalog);
  icon(full,'M12 2 3 7v10l9 5 9-5V7L12 2Zm0 20V12l9-5M3 7l9 5');
  icon(inspect,'m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5');
  icon(catalog,'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11.5h1');
  const downloads=element('div','apex-files');
  const step=link('Assembly STEP',data.config.nativePath.slice(root.length).replace(/\.FCStd$/,'.step'));
  $('nativeModel').before(downloads);
  downloads.append(step,$('nativeModel'));
  $('nativeModel').textContent='FreeCAD';
  const nativeRevision=data.revisions?.[data.config.nativePath.slice(root.length)];
  if(nativeRevision && location.protocol!=='file:') $('nativeModel').search='?v='+nativeRevision;
  for(const a of downloads.children) icon(a,'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5');
  const printList=element('section');
  printList.id='apexPrint'; printList.hidden=true;
  workspace.append(printList);
  main.querySelector('h2').textContent=data.config.title;
  const bar=main.querySelector('.toolbar');
  const command=element('div','apex-head');
  main.prepend(command);
  command.append(main.querySelector('h2'),bar);
  addRenders(command);
  bar.replaceChildren($('reset'));
  bar.insertAdjacentHTML('afterbegin',
    '<button id="apexDeck">Split deck</button><button id="apexCharge">Charger fit</button><button id="apexSlide">Cover slide</button>'+
    '<button id="apexPhone">Phone</button><button id="apexHardware">Hardware</button>'+
    '<button id="apexExplode">Exploded view</button>');
  icon($('reset'),'M4 4v6h6M4 10a8.3 8.3 0 1 1 1 7');
  const readout=element('div','apex-specs');
  readout.append(element('strong','','ESP32-S3-CAM  /  OV5640'),element('span','','Ø 244 mm  ·  238 mm high'));
  $('viewer').after(readout);
  main.querySelector('.hint').textContent='Select a part to inspect · Drag to rotate · Scroll to zoom';
  const tools=element('div','apex-head');
  const actions=element('div','apex-part-actions'), partReset=$('partReset');
  const lensSide=element('button','','Lens side'), cardSide=element('button','','Card side');
  const screwFace=element('button','','Screw head');
  const isDriver=p=>p.name==='HexDriver' || p.name==='InlineSocket';
  const driverViews = {tool:'Tool only', head:'Screw fit', section:'Cutaway', nut:'Nut fit', vertical:'Vertical fit', blade:'Bare tip', back:'Back'};
  const driverNotes = {
    tool:hints.HexDriver,
    head:'Line up the straight slot with the raised key. Press the screw head into the hex socket and turn gently. Switch to the tip when the rim reaches the frame.',
    section:'The blue key enters the slot in the orange screw. The socket walls surround the six flats. This section shows the seated head and the base of the shaft.',
    nut:'The ledge supports a 5.5 mm hex nut and the 4 mm through-hole clears the screw. The matching printed nut is shown. Use standard M3 nuts with metal M3 screws.',
    vertical:'The slip-on socket grips the slot and the outer hex together. Hold it in place while starting the screw. Remove it to reach recessed heads with the bare tip.',
    back:'The rectangular socket grips the shaft of 07a. A deeper groove keeps pressure off the thin blade.',
    blade:'The short blade reaches the slot inside the deck and roof recesses. Keep the tool straight and stop if the blade flexes.'
  };
  const driverNote=element('span','',hints.HexDriver);
  const driverButtons = Object.entries(driverViews).map(([key,title])=>{
    const b=element('button','',title);
    b.dataset.pose=key;
    b.onclick=()=>{driverView=key; reset(detail); syncUrl();};
    return b;
  });
  let driverView=Object.hasOwn(driverViews,query.get('driver'))?query.get('driver'):'tool';
  const driverMates=new Map();
  function driverParts() {
    if(driverView==='tool' || driverView==='back')return [chosen];
    if(driverView==='section') {
      const section=chosen.name==='InlineSocket'?data.inlineSection:data.driverSection;
      for(const p of section) if(!p.vertices) decodeMesh(p);
      return section;
    }
    if(driverView==='vertical') {
      if(!driverMates.has('vertical')) {
        const handle=data.fasteners.find(p=>p.name==='HexDriver');
        const adapter=data.fasteners.find(p=>p.name==='InlineSocket');
        const screw=data.fasteners.find(p=>p.name==='Printed16');
        const {center,shoulder,thickness}=handle.fit;
        const {floor,insert}=adapter.fit;
        function upright(p,pose) {
          const vertices=p.vertices.map(pose);
          const id=p.name+'-upright';
          return {...p,id,name:id,vertices,bounds:bounds(vertices)};
        }
        driverMates.set('vertical',[
          upright(handle,([x,y,z])=>[y-center,thickness/2-z,shoulder-x-insert]),
          upright(adapter,([x,y,z])=>[x,-y,-z]),
          upright(screw,([x,y,z])=>[-z,-y,-floor-x])
        ]);
      }
      return driverMates.get('vertical');
    }
    if(!driverMates.has(driverView)) {
      // The web screw runs along +X from its face. Rotate it to +Z so the
      // slot (local Y) meets the key (tool X) at the socket floor.
      const {ring,nut,shoulder,center,drive,seat,thickness}=chosen.fit;
      const source=data.fasteners.find(p=>p.name===(driverView==='nut'?'PrintedNut':'Printed16'));
      const pose={
        head:([x,y,z])=>[ring+y,center+z,drive+x],
        nut:([x,y,z])=>[nut-y,center+x,seat+z],
        blade:([x,y,z])=>[shoulder+x,center-z,thickness/2+y]
      };
      const vertices=source.vertices.map(pose[driverView]);
      const id='Driver-'+driverView;
      driverMates.set(driverView,{...source,name:id,id,vertices,bounds:bounds(vertices)});
    }
    return [chosen,driverMates.get(driverView)];
  }
  actions.setAttribute('role','group');
  actions.setAttribute('aria-label','Part views');
  inspector.prepend(tools);
  tools.append($('detailTitle'),actions);
  actions.append(partReset);
  const wheelPanel=element('div','apex-charge apex-wheel');
  wheelPanel.hidden=true;
  tools.after(wheelPanel);
  const spin=element('button'), wheelRange=element('input'), wheelValue=element('output');
  const wheelLabel=element('label','','Dial angle'), wheelMeasure=element('div','apex-measure');
  wheelRange.type='range';
  wheelRange.id='apexDialAngle';
  wheelRange.min=0; wheelRange.max=360; wheelRange.value=0;
  wheelLabel.htmlFor=wheelRange.id;
  wheelValue.setAttribute('for',wheelRange.id);
  wheelValue.setAttribute('aria-hidden','true');
  wheelMeasure.append(wheelLabel,wheelRange,wheelValue);
  wheelPanel.append(spin,wheelMeasure);
  const toolViews={
    assembled:['Assembled',[.37,-1,1.3],hints.ToolCard],
    underside:['Underside',[.45,-1,-1.25],'Align the raised key with the screw slot and seat the hex head in the socket. Check that the dial stays in place and spins freely. Tighten the side screw lightly for more drag. Never force it.'],
    exploded:['Exploded',[.63,-1,.58],'Drop an M2.5 nut into the rectangular pocket from above, then insert the dial. Thread an M2.5 × 10 mm nylon screw in from the right until its tip enters the shaft groove. Check that the dial stays in place and turns freely.']
  };
  let toolView=Object.hasOwn(toolViews,query.get('tool'))?query.get('tool'):'assembled';
  const toolNote=element('span');
  const toolButtons=Object.entries(toolViews).map(([key,[caption]])=>{
    const b=element('button','',caption);
    b.dataset.pose=key;
    b.onclick=()=>{toolView=key;reset(detail);syncUrl();};
    return b;
  });
  let spinFrame=0, wheelCos=1, wheelSin=0;
  function toolPoint(v,p) {
    const [x,y,z]=v, apart=toolView==='exploded';
    if(apart && p===dialScrew)return [x+18,y,z];
    if(apart && p===dialNut)return [x,y,z+14];
    if(p!==thumbwheel)return v;
    const [cx,cy]=data.toolCard.axis;
    const lift=apart?22:0;
    return [cx+wheelCos*(x-cx)-wheelSin*(y-cy),cy+wheelSin*(x-cx)+wheelCos*(y-cy),z+lift];
  }
  function turnWheel(degrees) {
    // Positive dial readings turn clockwise when viewed from above.
    const angle=-degrees*Math.PI/180;
    wheelCos=Math.cos(angle); wheelSin=Math.sin(angle);
    wheelRange.value=Math.round(degrees);
    wheelValue.value=wheelRange.value+'°';
    wheelRange.setAttribute('aria-valuetext',wheelRange.value+' degrees');
  }
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  function stopSpin() {
    cancelAnimationFrame(spinFrame);
    spinFrame=0;
    spin.textContent=reducedMotion.matches?'Turn 30°':'Spin dial';
  }
  spin.onclick=()=>{
    if(spinFrame)return stopSpin();
    const from=Number(wheelRange.value)%360;
    if(reducedMotion.matches) {
      turnWheel((from+30)%360);detail.draw();return;
    }
    const start=performance.now();
    spin.textContent='Stop dial';
    function tick(now) {
      const progress=Math.min(1,Math.max(0,(now-start)/2100));
      const angle=from+180*(1-Math.cos(progress*Math.PI));
      turnWheel(angle>360?angle-360:angle);
      detail.draw();
      if(progress<1)spinFrame=requestAnimationFrame(tick);
      else stopSpin();
    }
    spinFrame=requestAnimationFrame(tick);
  };
  wheelRange.oninput=()=>{stopSpin();turnWheel(Number(wheelRange.value));detail.draw();};
  reducedMotion.addEventListener('change',stopSpin);
  turnWheel(0);
  stopSpin();
  const info=element('div','apex-info');
  inspector.append(info);
  $('viewer').setAttribute('aria-label','APEX camera tripod. Rotate or select a part to inspect.');
  $('partViewer').setAttribute('aria-label','Isolated component. Drag to rotate.');
  let chosen=parts.find(p=>p.name===query.get('part')) || PARTS[0];
  const charge = $('apexCharge');
  const sizeLabel=element('span','apex-puck-size');
  charge.append(sizeLabel);
  const adjust = element('div','apex-charge');
  adjust.id='apex-charge-fit';
  charge.setAttribute('aria-controls',adjust.id);
  command.after(adjust);
  const puck = element('button','','Hide puck');
  const underside = element('button','','Underside');
  const openStops=element('button','','Open stops');
  const ringButton=element('button','','Ring · 0.8 mm');
  const standard=element('button','','Clips · 0.8 mm');
  const high=element('button','','Clips · 7 mm');
  const choices=element('div','apex-deck-views');
  choices.setAttribute('role','group');
  choices.setAttribute('aria-label','Charger mount and shim');
  choices.append(ringButton,standard,high);
  const guideText=element('span','apex-charge-note');
  guideText.setAttribute('aria-live','polite');
  const controls=element('div','apex-fit-actions');
  controls.append(openStops,underside,puck);
  adjust.append(element('strong','','Ø56 × 6 mm'),choices,controls,guideText);
  let fitting=query.has('charger') && query.get('fit')!=='0', withPuck=true;
  let phone=!fitting || query.get('phone')==='on', hardware=true, explode=false;
  let useRing=chosen===data.chargerRing || (query.get('mount')!=='clips' && chosen.family!=='Jaw');
  const jointParts=[PARTS.find(p=>p.name==='CableCover'),data.chargerRing];
  const canShowJoint=()=>useRing && jointParts.includes(chosen);
  let showJoint=query.get('joint')==='ring' && canShowJoint();
  const jointButton=element('button','','Ring fit');
  jointButton.onclick=()=>{showJoint=!showJoint;updateDetail();syncUrl();};
  let raised=!useRing && query.get('shim')==='7', stopsOpen=false;
  const ringParts=[...PARTS.filter(p=>p.family!=='Jaw'),data.chargerRing];
  const assemblyParts=()=>useRing ? ringParts : PARTS;
  const inMount=p=>useRing ? p.family!=='Jaw' : p!==data.chargerRing;
  const raisedParts=new Map();
  for(const p of data.raisedMount) {
    decodeMesh(p);
    const name=p.name.replace(/Raised$/,'');
    raisedParts.set(name,{...p,name});
  }
  const standardLead=triples(data.standardLeadXYZ,true);
  const lowCable={...data.extras.find(p=>p.name==='ChargerLead'),vertices:standardLead,bounds:bounds(standardLead)};
  const fittedPart=p=>raised ? (raisedParts.get(p.name) || p) : p.name==='ChargerLead' ? lowCable : p;
  const mountFile=key=>files[raised?'Raised'+key:key];
  const dimensions=()=>'Ø56 × 6 mm';
  const shimNote=()=>raised
    ? 'The Ø56 mm shim matches the puck. Aim its channel toward the rear cover. A low cable exit is required. The side guides sit below the phone.'
    : 'Center the Ø56 × 0.8 mm shim under the puck. Point the phone camera toward the APEX lettering to clear the cable cover.';
  function showFit() {
    standard.setAttribute('aria-pressed',String(!raised && !useRing));
    high.setAttribute('aria-pressed',String(raised && !useRing));
    ringButton.setAttribute('aria-pressed',String(useRing));
    sizeLabel.textContent=dimensions();
    openStops.textContent=useRing ? (stopsOpen?'Seat ring':'Lift ring') : (stopsOpen?'Close stops':'Open stops');
    const instruction=useRing
      ? 'Center the underside notch over the cable. Leave a 0.35 mm gap along the curve between the ring and cover. Fit four M2.5 × 6 mm screws with nuts underneath.'
      : stopsOpen ? 'Each stop slides out 2.4 mm. Position the shim and puck, then close the stops.'
      : 'Leave 2.25 mm between the cover and puck. Seat all four lips over the rim. Use four M2.5 × 6 mm screws with nuts underneath.';
    guideText.textContent=instruction+' '+shimNote();
    controls.querySelectorAll('a').forEach(node=>node.remove());
    if(useRing) controls.append(link('Ring STL',files.ChargerRing));
    controls.append(link('Shim STL',mountFile('Shim')),useRing ? link('Ring kit · 3MF','Charger-ring.3mf')
      : link(raised?'Raised kit · 3MF':'Standard kit · 3MF',raised?'Charger-raised.3mf':'Charger-mount.3mf'));
  }
  showFit();

  // Test 00g and 12 on their own, without the puck obstructing the
  // loading end. The same cover and fastener meshes serve the assembly.
  const slideButton=$('apexSlide');
  const slidePanel=element('div','apex-charge apex-slide');
  adjust.after(slidePanel);
  const slideBar=element('div','apex-measure'), slideControls=element('div','apex-fit-actions');
  const slideInput=element('input'), slideValue=element('output'), slideLabel=element('label','','Cover travel');
  slideInput.type='range'; slideInput.id='apexCoverTravel';
  slideInput.min=0;slideInput.max=10;slideInput.step=.1;
  slideInput.value='2';
  slideLabel.htmlFor=slideInput.id;
  slideLabel.append(element('small','','0–10 mm'));
  slideBar.append(slideLabel,slideInput,slideValue);
  const lock=element('button'), remove=element('button'), flipSlide=element('button','','Underside');
  const slideNote=element('span','apex-charge-note');
  slideNote.setAttribute('aria-live','polite');
  slideControls.append(lock,remove,flipSlide,link('Test plate · 3MF','Charger-test.3mf'));
  slidePanel.append(slideBar,slideControls,slideNote);
  let sliding=query.get('cover')==='slide' && !query.has('view') && !query.has('part');
  let fastened=false, unloaded=false, loading=0, slideFrame=0;
  const seat={...data.chargerKit[0],name:'SlideSeat'};
  decodeMesh(seat);
  const slidePieces=[seat,...parts.filter(p=>['CableCover','CoverScrew','CoverNut'].includes(p.name))].map(p=>{
    const tint={SlideSeat:[.24,.31,.39],CableCover:[1,.36,.04],CoverScrew:[.74,.81,.87],CoverNut:[.82,.85,.89]}[p.name];
    return {...p,colors:Array(p.faces.length).fill(tint)};
  });
  const slideOffset=()=>Number(slideInput.value)-2;
  function slidePoint(v,p) {
    if(p===slidePieces[0])return v.map((a,i)=>a-data.slideOrigin[i]);
    const shift=slideOffset(), run=Math.min(1,loading/.75);
    if(p.name==='CableCover'||p.name==='CoverNut')return [v[0]+shift+(30-shift)*run,v[1],v[2]+Math.max(0,loading-.75)*64];
    return [v[0]+shift,v[1],v[2]+(p.name==='CoverScrew' && !fastened ? -.25 : 0)];
  }
  function updateSlide() {
    slideInput.disabled=fastened||unloaded||!!slideFrame;
    lock.textContent=fastened?'Loosen screw':'Tighten screw';
    lock.disabled=unloaded||!!slideFrame;
    remove.disabled=fastened||!!slideFrame;
    remove.textContent=unloaded?'Insert cover':'Show rails';
    slideValue.textContent=Number(slideInput.value).toFixed(1)+' mm';
    slideInput.setAttribute('aria-valuetext',slideValue.textContent);
    slideNote.textContent=unloaded
      ? 'Drop the nut into the underside pocket and slide it to the hole. Hold the lead low, lower the hooks by the empty puck seat and slide toward the rear leg.'
      : fastened ? 'Locked from below with one M2.5 × 10 mm screw. Loosen it before adjusting the cover.'
      : 'Test seat 00g · The cover slides 10 mm on the empty seat. Set it to 2 mm for the Ø56 mm puck. The nut is inside the cover and the M2.5 × 10 mm screw is recessed underneath.';
  }
  function toggleRails() {
    const start=performance.now(), from=loading;
    unloaded=!unloaded;
    const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:900;
    const tick=now=>{
      const t=duration?Math.min(1,Math.max(0,(now-start)/duration)):1;
      loading=from+((unloaded?1:0)-from)*t*t*(3-2*t);
      if(t<1)slideFrame=requestAnimationFrame(tick);
      else {slideFrame=0;updateSlide();}
      view.draw();
    };
    slideFrame=requestAnimationFrame(tick);
    updateSlide();
  }
  if(sliding) {fitting=false;phone=true;}
  const jawDirs=[55,125,235,305].map(angle=>[Math.cos(angle*Math.PI/180),Math.sin(angle*Math.PI/180)]);
  const isPuck=p=>p.name==='Charger'||p.name==='ChargerLead';
  function position(v,p) {
    const [x,y,z]=v;
    const open=stopsOpen && fitting && mode==='main' && !explode;
    if(useRing && open && p.family==='ChargerRing') return [x,y,z+22];
    if(p.name==='ChargerScrews' || p.name==='ChargerNuts' || p.family==='Jaw') {
      const [u,w]=p.family==='Jaw'?jawDirs[Number(p.name.at(-1))-1]:
        jawDirs[y>=0?(x>0?0:1):(x<0?2:3)];
      // Ring bores are at R40. Clip seats are at R46.25 on the same tracks.
      const offset=useRing ? -6.25 : open ? 2.4 : 0;
      return [x+offset*u,y+offset*w,z+(open && useRing && p.name==='ChargerScrews'?30:0)];
    }
    // Reference meshes start at the 0.8 mm phone height and 2 mm puck height.
    if(p.name==='Phone') return raised ? [x,y,z+6.2] : [-x,-y,z];
    if(p.name==='Charger') return [x,y,z+(raised?5:-1.2)];
    return v;
  }
  selected={title:CFG.title,parts:[]};
  const finishTarget=p=>p.name.endsWith('Finish')?p.name.slice(0,-6):p.name;
  const include = p => {
    if (p.name==='Phone') return phone;
    if (isPuck(p)) return withPuck;
    if(p.name==='CoverScrew'||p.name==='CoverNut') return withPuck && hardware;
    if (fitting && !/^(DeckFinish|Charger|SideGuide|EndGuide)/.test(p.name)) return false;
    if (p.name.endsWith('Finish')) return true;
    return p.name==='Camera'||hardware;
  };
  function explodeOffset(p) {
    const name=finishTarget(p);
    if (name.startsWith('Strut_')) {
      const a=bearings[Number(name.at(-1))-1];
      return [Math.cos(a)*49,Math.sin(a)*49,35];
    }
    if (name.startsWith('Stop_')) return [0,0,21];
    if (name.startsWith('Sleeve_')) return [0,0,85];
    if (name.startsWith('Clamp_')) return [0,0,90];
    if (p.family==='Jaw' || p.family==='ChargerRing') return [0,0,50];
    const dz={Canopy:142,Pendant:55,Phone:63,Camera:71,ClampScrews:109,ClampNuts:42,
      Charger:31,ChargerLead:31,CableCover:49,CoverScrew:-19,CoverNut:49,Shim:12,ChargerNuts:-16,ChargerScrews:68,
      USBScrews:105,USBWashers:84,USBNuts:41,
      FootScrews:-31,CrownScrews:162,LegNuts:35,LongScrews:173,
      PendantNuts:37,EndGuideScrews:44,SideGuideScrews:44,EndGuideNuts:-16,SideGuideNuts:-16};
    return [0,0,dz[name] || 0];
  }

  // Apply the original GLB display texture on the phone plane, with depth testing
  // so the legs still pass in front when the assembly rotates.
  function phoneTexture(view) {
    const gl=view.gl;
    if (!gl) return;
    const compile=(kind,source)=>{
      const shader=gl.createShader(kind);
      gl.shaderSource(shader,source);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      return shader;
    };
    const program=gl.createProgram();
    gl.attachShader(program,compile(gl.VERTEX_SHADER,
      'attribute vec3 p;attribute vec2 coords;varying vec2 uv;void main(){gl_Position=vec4(p,1.);uv=coords;}'));
    gl.attachShader(program,compile(gl.FRAGMENT_SHADER,
      'precision mediump float;uniform sampler2D wallpaper;varying vec2 uv;void main(){gl_FragColor=texture2D(wallpaper,uv);}'));
    gl.bindAttribLocation(program,0,'p');gl.bindAttribLocation(program,1,'coords');gl.linkProgram(program);
    const buf=gl.createBuffer(), tex=gl.createTexture(), screen=new Image();
    const corners=[];
    for (let i=0;i<4;i++) for(let j=0;j<=12;j++) {
      const t=(i+j/12)*Math.PI/2;
      corners.push([(i===0||i===3?63:-63)+9.98*Math.cos(t),(i<2?24:-24)+9.98*Math.sin(t),22.94]);
    }
    const p=parts.find(item=>item.name==='Phone');
    screen.onload=()=>{
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,screen);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      view.paintScreen=()=>{
        const scale=view.baseScale*view.zoom, c=view.canvas;
        const vertices=[];
        for(const v of corners) {
          const q=view.project(view.point(v,p));
          vertices.push((q[0]-view.center[0])*2*scale/c.clientWidth,
            (q[1]-view.center[1])*2*scale/c.clientHeight, -(q[2]-view.center[2])/1200,
            (v[0]+73)/146,(34-v[1])/68);
        }
        gl.useProgram(program);gl.bindTexture(gl.TEXTURE_2D,tex);
        gl.bindBuffer(gl.ARRAY_BUFFER,buf);
        gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.DYNAMIC_DRAW);
        gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0);
        gl.vertexAttribPointer(1,2,gl.FLOAT,false,20,12);
        gl.drawArrays(gl.TRIANGLE_FAN,0,corners.length);
        view.bindProjectedBuffer();
      };
      view.draw();
    };
    screen.src='data:image/png;base64,'+data.wallpaper;
  }
  // Print coordinates on the CORE One+ plates differ from the deck's CAD
  // frame. Keep the three original meshes intact for the individual STL tiles.
  const deckButton=$('apexDeck');
  const deckPanel=element('section','apex-charge apex-deck');
  deckPanel.id='apex-deck-preview';
  deckPanel.setAttribute('aria-label','Split deck preview');
  deckButton.setAttribute('aria-controls',deckPanel.id);
  deckButton.hidden=data.coreDeck?.length!==3;
  slidePanel.after(deckPanel);
  const deckViews=element('div','apex-deck-views');
  const deckSide=element('button','','Underside'), deckPrints=element('button','','Deck prints');
  const deckNote=element('span','apex-charge-note');
  deckNote.setAttribute('aria-live','polite');
  const deckStates={
    stand:['Full assembly','The blue front arc joins the main deck with two orange plates. All three legs mount to the main section.'],
    split:['Deck only','The blue arc fits over three dovetails. Two orange plates bridge the seam.'],
    exploded:['Exploded deck','Lower the arc vertically onto the keys, then seat the two plates. Fit the nuts from above and the four M2.5 × 6 mm screws from below.'],
    joint:['Joint detail','One of two connectors. The 5.4 × 6.4 mm rectangular pockets keep the nuts from turning. Flip the deck to see the screw heads.'],
  };
  let deckMode=!deckButton.hidden && !sliding && !query.has('view') && !query.has('part') &&
    Object.hasOwn(deckStates,query.get('deck')) ? query.get('deck') : '';
  if (deckMode) {fitting=false;phone=true;}
  for (const [key,[title]] of Object.entries(deckStates)) {
    const button=element('button','',title);
    button.dataset.pose=key;
    button.onclick=()=>setDeck(key);
    deckViews.append(button);
  }
  deckPrints.onclick=()=>{setMode('print-list');filterPrint('Deck');printList.scrollTop=0;};
  deckSide.onclick=()=>{
    view.tilt=Math.sin(view.tilt)<0 ? 1.14 : -1.32;
    view.fit();
  };
  deckPanel.append(element('strong','','Split deck · Ø244 mm'),deckViews,deckSide,
    link('Split deck STEP','Core-One-Plus-deck.step'),deckPrints,deckNote);

  function assembleDeck() {
    const [base,arc,plate]=data.coreDeck;
    for(const part of data.coreDeck) if(!part.vertices) decodeMesh(part);
    const pieces=[];
    function place(source, transform, tint, offset, fastener=false) {
      const vertices=source.vertices.map(transform);
      const name=source.name+'-'+pieces.length;
      pieces.push({name,id:name,family:'SplitDeck',vertices,faces:source.faces,
        colors:Array(source.faces.length).fill(tint),bounds:bounds(vertices),offset,fastener});
    }
    // Both deck sections were rotated 90 degrees on the print bed.
    place(base,([u,v,w])=>[v-122,122-u,w],[.22,.29,.37],[0,0,0]);
    place(arc,([u,v,w])=>[v+65.6,arc.bounds[3]/2-u,w],[.20,.52,.70],[58,0,18]);
    const screw=data.extras.find(p=>p.name==='CoverScrew');
    const nut=data.extras.find(p=>p.name==='CoverNut');
    for (const y of [-40.5,40.5]) {
      place(plate,([u,v,w])=>[51.5+u,y-7+v,4.6+w],[1,.36,.04],[29,0,48]);
      for (const x of [57,74]) {
        // Preserve the cover screw's socket and head. Only the 10 mm shank
        // above the 2.8 mm shoulder shortens to 6 mm for the split deck.
        place(screw,([u,v,w])=>[x+u+40.25,y+v-9.1,w<=2.8?w:2.8+(w-2.8)*.6],
          [.53,.62,.72],[x<65.5?0:58,0,-29],true);
        place(nut,([u,v,w])=>[x+u+40.25,y+v-9.1,w-4],
          [.84,.87,.91],[29,0,74],true);
      }
    }
    return pieces;
  }
  let deckPieces;
  function previewDeck() {
    const pieces=(deckPieces ||= assembleDeck()).filter(p=>hardware || !p.fastener);
    if(deckMode!=='stand')return pieces;
    return [...pieces,...assemblyParts().filter(p=>p.family!=='Deck').map(fittedPart),...data.extras.filter(include).map(fittedPart)];
  }
  function setDeck(next) {
    if(next && sliding)setSlide(false);
    if(next && fitting)setFitting(false);
    deckMode=next;
    toggles();reset(view);syncUrl();
  }
  deckButton.onclick=()=>setDeck(deckMode?'':'stand');
  function openDeck() {
    setMode('main');setDeck('stand');
    deckViews.firstChild.focus({preventScroll:true});
  }

  class ApexView extends KitModelView {
    visible() {
      if (this.kind==='full' && deckMode) return previewDeck();
      if (this.kind==='full' && sliding) return loading || slideFrame ? slidePieces.filter(p=>p.name!=='CoverScrew') : slidePieces;
      if (this.kind==='full') return [...assemblyParts().filter(p=>
        (!fitting || ['Deck','Stop','Jaw','ChargerRing','Shim','CableCover'].includes(p.family)) &&
        (p.family!=='CableCover'||withPuck)).map(fittedPart),...data.extras.filter(include).map(fittedPart)];
      if(chosen===toolCard)return toolPieces;
      if(showJoint && canShowJoint())return jointParts;
      return isDriver(chosen) ? driverParts() : [fittedPart(chosen)];
    }
    point(v,p) {
      if(this.kind!=='full' && chosen===toolCard)return toolPoint(v,p);
      if (this.kind==='full' && sliding) return slidePoint(v,p);
      v=position(v,p);
      if (this.kind!=='full') return v;
      if (deckMode==='exploded') v=[v[0]+p.offset[0],v[1]+p.offset[1],v[2]+p.offset[2]];
      if (explode && !deckMode) v=this.separate(v,p);
      // On Balance the phone slides in from +X. Show that side as Front.
      return [v[1],-v[0],v[2]];
    }
    separate(v,p) {
      const offset=p.offset ||= explodeOffset(p);
      if (p.name==='LegNuts') {
        const a=Math.atan2(v[1],v[0]);
        const t=bearings.reduce((near,b)=>Math.cos(a-b)>Math.cos(a-near)?b:near);
        return [v[0]+49*Math.cos(t),v[1]+49*Math.sin(t),v[2]+35];
      }
      return [v[0]+offset[0],v[1]+offset[1],v[2]+offset[2]];
    }
    fit(resetZoom=true) {
      if (!this.canvas.clientWidth || !this.canvas.clientHeight) return;
      if (resetZoom) this.zoom=1;
      const lo=[Infinity,Infinity,Infinity], hi=[-Infinity,-Infinity,-Infinity];
      // Center the close-up on a single connector while retaining the
      // surrounding deck, including the screw heads when viewed from below.
      const focus=this.kind==='full' && deckMode==='joint';
      for(const part of focus ? [{bounds:[42,-57,0,89,-24,9]}] : this.visible()) {
        // Use the vertex envelope for the circular deck and angled struts.
        const vs=part.family?part.vertices:fitVertices(part);
        for(const v of vs) {
          const d=this.project(this.point(v,part));
          for(let k=0;k<3;k++) {
            lo[k]=Math.min(lo[k],d[k]);hi[k]=Math.max(hi[k],d[k]);
          }
        }
      }
      this.center=lo.map((x,i)=>(x+hi[i])/2);
      const fill=this.kind==='full' || chosen.family==='Strut' || chosen.name==='Camera' ? .87 : .74;
      this.baseScale=fill*Math.min(
        this.canvas.clientWidth/Math.max(1,hi[0]-lo[0]),this.canvas.clientHeight/Math.max(1,hi[1]-lo[1]));
      this.draw();
    }
    draw() {
      if (!this.canvas.clientWidth || !this.canvas.clientHeight) return;
      super.draw();
      const whole=this.kind==='full';
      if (whole && fitting) underside.textContent=Math.sin(this.tilt)<0?'Top view':'Underside';
      if (!whole && chosen.name==='Camera') {
        const x=Math.cos(this.yaw), z=Math.sin(this.tilt);
        lensSide.setAttribute('aria-pressed',String(x<-.99999 && z<-.99999));
        cardSide.setAttribute('aria-pressed',String(x>.99999 && z>.99999));
      }
      if (whole && sliding) flipSlide.textContent=Math.sin(this.tilt)<0?'Top view':'Underside';
      if (whole && deckMode) deckSide.textContent=Math.sin(this.tilt)<0?'Top view':'Underside';
      if ((whole && phone && !sliding && (!deckMode || deckMode==='stand')) || (!whole && chosen.name==='Phone')) this.paintScreen?.();
      this.tag.textContent = whole ? '' : showJoint && canShowJoint() ? '2 printed parts' : chosen===toolCard ? '2 printed parts · screw + nut' : chosen.family ? 'Printed part' :
        ['Camera','Phone'].includes(chosen.name)||isPuck(chosen)?'Reference device':'Assembly hardware';
    }
  }
  const view=new ApexView('viewer','full','viewtag'), detail=new ApexView('partViewer','apex-item','partViewtag');
  view.retainOpaqueGeometry=detail.retainOpaqueGeometry=true;
  view.buttonControls={
    idFor:p=>deckMode || sliding ? null : finishTarget(p),press(){},
    release(name,activate){
      if(!activate||sliding||deckMode)return;
      const part=parts.find(item=>item.name===name);
      if(part) { chosen=part; $('search').value=''; setMode('parts-inspector'); }
    }
  };
  function showBoardSide(lens) {
    // The mounted board faces -Z. Keep the antenna at +Y on both sides.
    detail.yaw=lens ? Math.PI : 0;
    detail.tilt=lens ? -Math.PI/2 : Math.PI/2;
    detail.fit();
  }
  lensSide.onclick=()=>showBoardSide(true);
  cardSide.onclick=()=>showBoardSide(false);
  screwFace.onclick=()=>setCadView(detail,[-1,0,0]);
  function reset(v) {
    if (v===view) {
      const pose={split:[.42,1.05],exploded:[1.08,.72],joint:[1.34,1.03],stand:[.19,.56]}[deckMode];
      // Keep the camera end at the top in the charger view. The low kit
      // places that end over the lettering to clear the high end of the cable cover.
      v.yaw=pose ? pose[0] : sliding ? -.15 : raised ? 0 : fitting ? Math.PI : Math.PI-.48;
      v.tilt=pose ? pose[1] : sliding ? .91 : fitting ? 1.33 : .536;
    } else if (showJoint && canShowJoint()) {
      v.yaw=-.21;
      v.tilt=1.12;
    } else if (chosen.name==='Camera') {
      return showBoardSide(true);
    } else if (chosen===toolCard) {
      toolButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pose===toolView)));
      toolNote.textContent=toolViews[toolView][2];
      return setCadView(v,toolViews[toolView][1]);
    } else if (isDriver(chosen)) {
      const inline=chosen.name==='InlineSocket';
      driverButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pose===driverView)));
      driverNote.textContent=driverNotes[driverView];
      if(inline && driverView==='tool')driverNote.textContent=hints.InlineSocket;
      if(inline && driverView==='section')driverNote.textContent='The socket drives the orange screw through both the hex and the slot. The dark handle seats below, with space around its thin blade.';
      const poses={tool:inline?[.52,-1,1.35]:[-.28,-.7,1.45],head:[-.58,-1,1.24],section:inline?[.19,-1,.24]:[.25,-1,.5],
        nut:[-.3,-1,1.45],vertical:[.54,-1,.22],blade:[-.5,-1,.58],back:[.33,-1,-1.7]};
      return setCadView(v,poses[driverView]);
    } else if (chosen.family==='PrintedFastener' && chosen.name!=='PrintedNut') {
      return setCadView(v,[-1.65,-1,.35]);
    } else if (chosen.family==='Strut') {
      // Start on the broad face so every leg shows its slots.
      v.yaw=-bearings[Number(chosen.name.at(-1))-1]-.11;
      v.tilt=.14;
    } else {
      v.yaw=chosen.name==='Phone' ? (raised ? -1 : 1)*Math.PI/2 : chosen.name==='CableCover' ? .48 : -.55;
      v.tilt=chosen.name==='CableCover' ? .55 : .67;
    }
    v.fit();
  }
  $('reset').onclick=()=>reset(view);
  partReset.onclick=()=>{
    if(chosen===toolCard) {
      stopSpin();turnWheel(0);toolView='assembled';syncUrl();
    }
    reset(detail);
  };
  function toggles() {
    slideButton.setAttribute('aria-pressed',String(sliding));
    slidePanel.hidden=!sliding;
    deckButton.setAttribute('aria-pressed',String(!!deckMode));
    deckPanel.hidden=!deckMode;
    if(deckMode) {
      for(const b of deckViews.children) b.setAttribute('aria-pressed',String(b.dataset.pose===deckMode));
      deckNote.textContent=deckStates[deckMode][1];
    }
    $('apexPhone').hidden=sliding || (!!deckMode && deckMode!=='stand');
    $('apexHardware').hidden=sliding;
    $('apexExplode').hidden=sliding || !!deckMode;
    $('viewer').setAttribute('aria-label',deckMode?'APEX split deck · '+deckStates[deckMode][0]+'. Drag to rotate.':
      sliding?'APEX cable cover slide. Drag to rotate.':'APEX camera tripod. Rotate or select a part to inspect.');
    if(sliding)updateSlide();
    main.querySelector('.hint').textContent=sliding||deckMode?'Drag to rotate · Scroll to zoom':'Select a part to inspect · Drag to rotate · Scroll to zoom';
    adjust.hidden=!fitting;
    charge.setAttribute('aria-pressed',String(fitting));
    puck.textContent=withPuck?'Hide puck':'Show puck';
    readout.hidden=fitting||sliding||!!deckMode;
    $('apexPhone').setAttribute('aria-pressed',String(phone));
    $('apexHardware').setAttribute('aria-pressed',String(hardware));
    $('apexExplode').setAttribute('aria-pressed',String(explode));
    view.fit(false);
  }
  let savedAssembly;
  function setSlide(on) {
    if(on)deckMode='';
    if(slideFrame)cancelAnimationFrame(slideFrame);
    slideFrame=0;loading=0;unloaded=false;fastened=false;
    sliding=on;
    if(on) {
      slideInput.value='2';
      if(fitting){
        phone=savedAssembly?.phone??true;
        explode=savedAssembly?.explode??false;
        withPuck=true;
        fitting=false;
      }
    }
    toggles();reset(view);syncUrl();
  }
  slideButton.onclick=()=>setSlide(!sliding);
  slideInput.oninput=()=>{updateSlide();view.draw();};
  lock.onclick=()=>{fastened=!fastened;updateSlide();view.draw();};
  remove.onclick=toggleRails;
  flipSlide.onclick=()=>{
    view.tilt=Math.sin(view.tilt)<0 ? .91 : -1.3;
    view.fit();
  };
  function setFitting(on) {
    if(on)deckMode='';
    if(sliding)setSlide(false);
    if(on) {
      if(!fitting) savedAssembly={phone,explode};
      phone=false; explode=false; withPuck=true;
    } else {
      phone=savedAssembly?.phone??true;
      explode=savedAssembly?.explode??false;
      withPuck=true;
    }
    fitting=on; stopsOpen=false; showFit();
    toggles();reset(view);syncUrl();
  }
  charge.onclick=()=>setFitting(!fitting);
  underside.onclick=()=>{
    view.yaw=raised ? 0 : Math.PI;
    view.tilt=Math.sin(view.tilt)<0?1.33:-Math.PI/2;
    view.fit();
  };
  puck.onclick=()=>{withPuck=!withPuck;toggles();};
  function setHeight(highProfile,ring=false) {
    if(raised!==highProfile) view.yaw+=highProfile ? -Math.PI : Math.PI;
    raised=highProfile; useRing=ring; stopsOpen=false;
    if(!inMount(chosen))chosen=ring?data.chargerRing:PARTS.find(p=>p.family==='Jaw');
    showFit(); toggles(); syncUrl();
  }
  ringButton.onclick=()=>setHeight(false,true);
  standard.onclick=()=>setHeight(false);
  high.onclick=()=>setHeight(true);
  openStops.onclick=()=>{
    stopsOpen=!stopsOpen;
    phone=false; explode=false;
    showFit(); toggles(); syncUrl();
  };
  $('apexPhone').onclick=()=>{phone=!phone; if(phone && stopsOpen){stopsOpen=false;showFit();} toggles();syncUrl();};
  $('apexHardware').onclick=()=>{hardware=!hardware;toggles();};
  $('apexExplode').onclick=()=>{explode=!explode;view.zoom=1;toggles();};
  function groupOf(p) {
    if(p.family==='PrintedFastener' || p===toolCard)return 'Printed screws';
    if(p.family==='Stop')return 'Phone guides';
    if(['Jaw','ChargerRing','Shim','CableCover'].includes(p.family))return 'Wireless charging';
    if(['Canopy','Spacer','Pendant','Clamp'].includes(p.family))return 'Camera mount';
    if(p.family)return 'Frame';
    return ['Phone','Camera'].includes(p.name)||isPuck(p)?'Reference devices':'Hardware';
  }
  function showTree() {
    const filter=$('search').value.toLowerCase().trim();
    const active=parts.filter(inMount);
    const found=active.filter(p=>[fittedPart(p).title,p.name,p.family,p.file,groupOf(p),hints[partKey(p)]]
      .join(' ').toLowerCase().includes(filter));
    const tree=$('parts');
    tree.replaceChildren();
    for(const group of Object.keys(expanded)) {
      const items=found.filter(p=>groupOf(p)===group);
      if(!items.length) continue;
      const section=element('details'), header=element('summary','',group);
      section.open=!!filter||expanded[group]||items.includes(chosen);
      section.ontoggle=()=>{if(section.isConnected&&!filter)expanded[group]=section.open;};
      header.append(element('small','',items.length));
      section.append(header);
      for(const p of items) {
        const button=element('button','apex-part',fittedPart(p).title);
        button.dataset.part=p.name;
        button.setAttribute('aria-pressed',String(chosen===p));
        button.onclick=()=>{
          chosen=p;
          for(const row of tree.querySelectorAll('button')) row.setAttribute('aria-pressed',String(row===button));
          updateDetail(); syncUrl();
        };
        section.append(button);
      }
      tree.append(section);
    }
    if(!found.length) tree.append(element('p','','No matching parts.'));
    $('count').textContent=found.length+' of '+active.length+' entries · '+assemblyParts().length+' printed pieces';
  }
  $('search').oninput=showTree;
  function inspectTool(name,pose='tool') {
    chosen=parts.find(p=>p.name===name);
    driverView=pose;
    if(chosen===toolCard)toolView='assembled';
    $('search').value='';
    setMode('parts-inspector');
    (chosen===toolCard?spin:actions.firstChild).focus({preventScroll:true});
  }
  function toolLink(title,name,pose) {
    const b=element('button','',title);
    b.onclick=()=>inspectTool(name,pose);
    return b;
  }
  function updateDetail() {
    if(!canShowJoint())showJoint=false;
    $('detailTitle').textContent=showJoint?'Cable cover and charger ring':fittedPart(chosen).title;
    const card=chosen===toolCard;
    stopSpin();
    // The dial and socket are one solid. Both hardware pieces stay still.
    detail.rigidParts=card;
    wheelPanel.hidden=!card;
    $('partViewer').setAttribute('aria-label',card?'Tool card with a gear-style thumbwheel, built-in socket and adjustable side screw. Drag to rotate the view.':'Isolated component. Drag to rotate.');
    const camera=chosen.name==='Camera';
    const printedFastener=chosen.family==='PrintedFastener';
    const driver=isDriver(chosen);
    const inline=chosen.name==='InlineSocket';
    const screw=printedFastener && !driver && chosen.name!=='PrintedNut';
    actions.classList.toggle('toolbar',camera || printedFastener || card || canShowJoint());
    if(canShowJoint()) {
      jointButton.setAttribute('aria-pressed',String(showJoint));
      actions.replaceChildren(jointButton,partReset);
      if(showJoint) {
        $('partViewer').setAttribute('aria-label','Curved joint between the cable cover and charger ring. Drag to rotate.');
        info.replaceChildren(element('strong','','Radial gap · 0.35 mm'),
          element('span','','The cover follows the ring. Turn the model over to see where the cable passes under the rim. Print both parts together for this fit.'),
          link('Cover STL',files.CableCover),link('Ring STL',files.ChargerRing),
          link('Ring kit · 3MF','Charger-ring.3mf'),link('Test fit · 3MF','Charger-ring-test.3mf'));
        return reset(detail);
      }
    }
    if (camera) {
      actions.replaceChildren(lensSide,cardSide,partReset);
      const boardFiles=element('div','apex-board-files');
      boardFiles.append(link('Camera STEP','ESP32-S3-CAM.step'),link('Camera GLB','ESP32-S3-CAM.glb'));
      info.replaceChildren(element('strong','','PCB · 67.6 × 28.3 mm incl. antenna'),element('span','',hints.Camera),boardFiles);
      return reset(detail);
    }
    if(card) actions.replaceChildren(...toolButtons,partReset);
    else if(driver) {
      const options=inline?['tool','vertical','section','back']:['tool','head','section','nut','vertical','blade'];
      if(!options.includes(driverView))driverView='tool';
      driverButtons[0].textContent=inline?'Socket only':'Tool only';
      actions.replaceChildren(...options.map(key=>driverButtons.find(b=>b.dataset.pose===key)),partReset);
    } else if(screw) actions.replaceChildren(screwFace,partReset);
    else if(!canShowJoint())actions.replaceChildren(partReset);
    const key=partKey(chosen);
    const b=fittedPart(chosen).bounds;
    const dims=(card?data.toolCard.size:chosen.stlSize || b.slice(3).map((v,i)=>Number((v-b[i]).toFixed(2)))).join(' × ')+' mm';
    info.replaceChildren(element('strong','',(driver||card?'Tool size · ':'XYZ envelope · ')+dims),
      card?toolNote:driver?driverNote:element('span','',hints[key]));
    if(card) {
      info.append(link('2 prints · 3MF','Tool-card.3mf'),link('Tool card STEP','Tool-card.step'),
        toolLink('07a wrench','HexDriver'));
    } else if(key==='ChargerRing') {
      info.append(link('Ring STL',files.ChargerRing),link('Ring kit · 3MF','Charger-ring.3mf'),
        link('Test fit · 3MF','Charger-ring-test.3mf'));
    } else if(key==='Shim'||key==='Jaw') {
      info.append(link('Download STL',mountFile(key)));
    } else if(chosen.family) {
      info.append(link('Download STL',printedFastener ? chosen.file : files[key]));
    }
    if(driver) {
      info.append(link('Download STEP',inline?'07d-Inline-socket.step':'07a-Hex-driver.step'),
        link('4-piece test · 3MF','Driver-test.3mf'),
        inline?toolLink('View wrench','HexDriver'):toolLink('Vertical cutaway','InlineSocket','section'));
      if(toolCard)info.append(toolLink('07e tool card','ToolCard'));
    }
    if(key==='Printed60')info.append(link('3 screws · 3MF','Suspension-60.3mf'),
      link('Height spacers · 3MF','Suspension-spacers.3mf'));
    if(screw || chosen.name==='PrintedNut') {
      info.append(toolLink('View hand tool','HexDriver',screw?'head':'nut'));
    }
    if(card || printedFastener || ['FootScrews','CrownScrews','LongScrews','LegNuts','PendantNuts'].includes(key)) {
      const printed = element('button','',card || printedFastener?'Screw plates':'View printable screws');
      printed.onclick=()=>{
        setMode('print-list');
        filterPrint('Screws');
        printList.scrollTop=0;
        catalog.focus({preventScroll:true});
      };
      info.append(printed);
    }
    if(['Deck','Jaw','ChargerRing','Shim','Charger','ChargerLead','CableCover','CoverScrew','CoverNut'].includes(key)) {
      const size=element('button','','Adjust charger');
      size.onclick=()=>{setMode('main');setFitting(true);};
      info.append(size);
      if(['Deck','CableCover','CoverScrew','CoverNut'].includes(key)) {
        const test=element('button','','Test cover slide');
        test.onclick=()=>{setMode('main');setSlide(true);};
        info.append(test);
      }
    }
    if(key==='Deck' && !deckButton.hidden) {
      const preview=element('button','','Preview split deck');
      preview.onclick=openDeck;
      info.append(preview);
    }
    reset(detail);
  }
  function syncUrl() {
    const url=new URL(location.href);
    if(mode==='main') url.searchParams.delete('view'); else url.searchParams.set('view',mode);
    if(mode==='parts-inspector') url.searchParams.set('part',chosen.name); else url.searchParams.delete('part');
    if(mode==='parts-inspector' && showJoint && canShowJoint()) url.searchParams.set('joint','ring');
    else url.searchParams.delete('joint');
    if(mode==='parts-inspector' && isDriver(chosen) && driverView!=='tool') url.searchParams.set('driver',driverView);
    else url.searchParams.delete('driver');
    if(mode==='parts-inspector' && chosen===toolCard && toolView!=='assembled') url.searchParams.set('tool',toolView);
    else url.searchParams.delete('tool');
    if(mode!=='print-list') url.searchParams.delete('category');
    if(fitting) {
      url.searchParams.set('charger','56');url.searchParams.set('thickness','6');
    } else {
      url.searchParams.delete('charger');url.searchParams.delete('thickness');
    }
    if(fitting || raised) url.searchParams.set('shim',raised?'7':'0.8'); else url.searchParams.delete('shim');
    if(!useRing) url.searchParams.set('mount','clips'); else url.searchParams.delete('mount');
    if(fitting && phone) url.searchParams.set('phone','on'); else url.searchParams.delete('phone');
    url.searchParams.delete('fit');
    if(sliding && mode==='main') url.searchParams.set('cover','slide');
    else url.searchParams.delete('cover');
    if(deckMode && mode==='main') url.searchParams.set('deck',deckMode);
    else url.searchParams.delete('deck');
    url.searchParams.delete('leg');
    history.replaceState(null,'',url);
  }
  const showModel=full.onclick, showInspector=inspect.onclick;
  function setMode(next) {
    if(next!=='parts-inspector') {stopSpin();wheelPanel.hidden=true;}
    if(sliding && next!=='main')setSlide(false);
    if(deckMode && next!=='main')setDeck('');
    mode=next;
    const listing=mode==='print-list', inspecting=mode==='parts-inspector';
    if(inspecting) showInspector(); else showModel();
    full.setAttribute('aria-pressed',String(mode==='main'));
    catalog.setAttribute('aria-pressed',String(listing));
    ports.hidden=listing;printList.hidden=!listing;
    if(listing) {
      if(!filterPrint) {
        for(const p of [...data.samples,...data.cameraKit,...data.chargerKit,...data.ringKit,...(data.coreDeck || [])].concat(data.panelFit)) if(!p.vertices) decodeMesh(p);
        filterPrint=window.mountApexPrint(printList,data,files,()=>{setMode('main');setFitting(true);},
          ()=>({size:dimensions(),note:shimNote(),raised,useRing}),
          ()=>{setMode('main');setSlide(true);},openDeck,()=>inspectTool('ToolCard'));
      } else {
        filterPrint();
      }
    } else if(inspecting) {
      showTree();updateDetail();
      const active=$('parts').querySelector('[aria-pressed=true]');
      if(active) $('parts').scrollTop+=active.getBoundingClientRect().top-$('parts').getBoundingClientRect().top-105;
    } else { view.fit(false); }
    syncUrl();
  }
  full.onclick=()=>setMode('main');
  inspect.onclick=()=>setMode('parts-inspector');
  catalog.onclick=()=>setMode('print-list');
  reset(view);
  toggles();
  setMode(query.get('view')==='print-list'?'print-list':
    query.get('view')==='parts-inspector'||query.has('part')?'parts-inspector':'main');
  phoneTexture(view);phoneTexture(detail);
})();

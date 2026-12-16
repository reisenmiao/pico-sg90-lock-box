(() => {
  const posterRoot=document.getElementById('poster');
  const shopRoot=document.getElementById('shop');

  // Instantiate the same hierarchy, inspector and camera tools twice, before
  // populating either tree. Labels and controls stay scoped to their scene.
  for(const name of ['studio-hierarchy','studio-toolbar']) {
    const copy=posterRoot.querySelector('.'+name).cloneNode(true);
    for(const node of copy.querySelectorAll('[id],[for],[aria-controls]')) {
      for(const field of ['id','for','aria-controls']) {
        if(node.hasAttribute(field)) node.setAttribute(field,node.getAttribute(field).replace('poster-','shop-'));
      }
    }
    shopRoot.querySelector(name==='studio-toolbar'?'.studio-view':'.studio-workspace').prepend(copy);
  }
  const expand=document.getElementById('lock-expand');
  const full=expand.cloneNode(true);
  full.id='poster-expand';
  posterRoot.querySelector('.studio-heading').append(full);
  const fit=posterRoot.querySelector('#poster-fit').cloneNode(true);
  fit.id='shop-fit';
  shopRoot.querySelector('.studio-toolbar').append(fit);

  function modes(root,toggle,onChange) {
    const bar=root.querySelector('.studio-heading');
    const switcher=document.createElement('div');
    switcher.className='scene-modes';
    switcher.setAttribute('role','group');
    switcher.setAttribute('aria-label','Scene mode');
    switcher.innerHTML='<button type="button" data-mode="view">View</button><button type="button" data-mode="edit">Edit</button>';
    bar.prepend(switcher);
    function mode(next) {
      root.dataset.mode=next;
      for(const b of switcher.children) b.setAttribute('aria-pressed',String(b.dataset.mode===next));
      onChange(next==='edit');
    }
    switcher.onclick=e=>{if(e.target.dataset.mode) mode(e.target.dataset.mode);};
    mode('view');
    function expandScene(value) {
      root.classList.toggle('scene-full',value);
      toggle.setAttribute('aria-pressed',String(value));
      toggle.setAttribute('aria-label',toggle.title=value?'Exit full screen':'Full screen');
      toggle.querySelector('path').setAttribute('d',value?'M4 9h5V4m6 0v5h5M9 20v-5H4m16 0h-5v5':
        'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5');
    }
    expandScene(false);
    toggle.onclick=()=>expandScene(!root.classList.contains('scene-full'));
    window.addEventListener('keydown',e=>{
      if(e.key==='Escape' && root.classList.contains('scene-full') && !root.querySelector('dialog[open]')) expandScene(false);
    });
    new MutationObserver(()=>{if(root.hidden) expandScene(false);}).observe(root,{attributes:true,attributeFilter:['hidden']});
  }

  initStudio(posterRoot);
  initStudio(shopRoot,window.shopScene);

  function initStudio(poster,shop) {
  const byId = id => document.getElementById(shop ? id.replace(/^poster-/,'shop-') : id);
  const stylePicker = byId('poster-style');
  const cameraPicker = byId('poster-camera');
  const projection = byId('poster-projection');
  const viewport = shop ? document.getElementById('funding-drawer-canvas') : byId('poster-viewport');
  const printImage = byId('poster-print-view');
  const inspection = byId('poster-inspector');
  const cameraInspector=byId('poster-camera-inspector');
  const timeEditor=shop && byId('poster-time-editor');
  if(timeEditor) inspection.querySelector('.studio-transform').before(timeEditor);
  const tree = byId('poster-tree');
  const sceneKey='smart-phone-lock.'+poster.id;
  const camerasKey = sceneKey+'Cameras.v1';
  // Older public releases saved a horizontal arrangement even on read-only visits.
  // Keep that workspace available without letting it override the published poster.
  const publishedPoster=!shop && location.hostname.endsWith('.github.io');
  const layoutURL=new URL(location.href);
  const previousLayout=publishedPoster && layoutURL.searchParams.get('posterLayout')==='previous';
  const prefix=publishedPoster && !previousLayout ? sceneKey+'.compact150.' : sceneKey;
  if(publishedPoster && (previousLayout || read(sceneKey+'Placement.v1') ||
      Array.from({length:13},(_,i)=>read(sceneKey+'TextBoards.v'+(13-i))).some(Array.isArray))) {
    const link=document.createElement('a');
    link.textContent=previousLayout?'Current layout':'Previous layout';
    link.id='poster-layout-switch';
    if(previousLayout) layoutURL.searchParams.delete('posterLayout');
    else layoutURL.searchParams.set('posterLayout','previous');
    layoutURL.hash='poster';
    link.href=layoutURL.href;
    stylePicker.after(link);
  }
  const layoutKey = prefix+'Placement.v1';
  const styleKey = prefix+'Style';
  const cameraViews = shop ? shop.views : [
    {id:'poster', name:'Main camera', projection:'perspective'},
    {id:'composition', name:'Collection view', projection:'perspective'},
    {id:'cards', name:'Cards view', projection:'orthographic', preset:'top'},
    {id:'top', name:'Overhead view', projection:'orthographic'},
    {id:'front', name:'Front view', projection:'orthographic'}
  ];
  const labels = [['x','X (mm)'], ['y','Y (mm)'], ['z','Z (mm)'], ['rotation','Rotation (°)']];
  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  }
  function store(key, value) {
    try { localStorage.setItem(key,JSON.stringify(value)); } catch { /* Session-only when storage is unavailable. */ }
  }
  const layout = read(layoutKey);
  const placements = layout && typeof layout==='object' && !Array.isArray(layout) ? layout : {};
  function item(id,name,x,y,rotation,href,z=0) {
    const base = {x,y,z,rotation};
    const stored = placements[id];
    const pose = stored && labels.every(([key]) => Number.isFinite(stored[key])) ? stored : base;
    return {id,name,base,href,x:pose.x,y:pose.y,z:pose.z,rotation:pose.rotation,visible:!shop || stored?.visible!==false};
  }
  const deck = '#application-card';
  const examples = [
    item('card-night','Good Night',-743,-190,0,deck,1), item('card-breath','A New Breath',-493,-190,0,deck,1),
    item('card-rest','Rest',-243,-190,0,deck,1)
  ];
  const ideas=window.posterIdeas.map(({id,name},i)=>{
    const {x,y}=examples[i].base;
    return item(id,name,x,y-19,0,deck);
  });
  const cardObjects=[...examples,...ideas];
  const contactPanel=item('contact-panel','Contact',51,-190,0,'#impressum');
  const preorderPanel=item('preorder-panel','Preorder now!',192,-190,0,'#shop');
  preorderPanel.targetId='pico-open';
  preorderPanel.roundShadow=true;
  let preorderNote;
  const groups = shop ? shop.groups(item) : [
    {name:'Lock boxes', children:[
      {name:'Pico SG90 PCB Drawer', children:[
        item('pico-clear','Transparent shell',-237,110,90,'?version=pico-lockbox-pcb&view=transparent#model'),
        item('pico-open','Open drawer',92,110,90,'?version=pico-lockbox-pcb&opening=110#model')]},
      {name:'ClearView Rotary Lock', children:[
        item('rotary-closed','Closed',-805,110,0,'?version=top-display#model'),
        item('rotary-open','Fully open · 180°',-592,110,0,'?version=top-display&opening=180#model')]},
      item('slider','SlideLock 15 E-Paper',-428,110,0,'?version=slider15#model')]},
    {name:'Application cards', children:cardObjects}
  ];
  const objects = new Map();
  const rows = new Map();
  const cameraRows = new Map();
  const fields = new Map();
  const saved = read(camerasKey);
  const savedViews = Array.isArray(saved) ? saved.filter(v=>v && typeof v.name==='string' &&
    typeof v.id==='string' && v.id.startsWith('saved-') && v.camera && Array.isArray(v.camera.target)) : [];
  let renderer, selected = null, activeCamera = 'orbit', started = false, printTimer, printDirty=true;
  const boardsPrefix=prefix+'TextBoards.v';
  const boardsVersion=shop?6:13;
  const boardsKey=boardsPrefix+boardsVersion;
  const boardText=byId('poster-board-text');
  const boardStyle=byId('poster-board-style'),arrowTargets=byId('poster-arrow-targets');
  const targetInputs=[];
  const targetFamilies=new Map();
  for(const family of (shop?groups[0].children:[...groups[0].children,...cardObjects])) {
    for(const obj of family.children || [family]) {
      targetFamilies.set(obj.id,family.name);
      const label=document.createElement('label');
      const input=document.createElement('input');
      input.type='checkbox';
      input.value=obj.id;
      input.dataset.caption=family.children?family.name+' · '+obj.name:obj.name;
      label.append(input,input.dataset.caption);
      targetInputs.push(input);
      arrowTargets.append(label);
    }
  }
  let savedVersion=boardsVersion,savedBoards;
  for(;savedVersion>0;savedVersion--) {
    savedBoards=read(boardsPrefix+savedVersion);
    if(Array.isArray(savedBoards)) break;
  }
  const titleId='text-board-title',subtitleId='text-board-subtitle';
  const headings=shop ? [] : [
    {id:titleId,text:byId('poster-title-copy').textContent.trim(),role:'title',x:-515,y:292},
    {id:subtitleId,text:byId('poster-subtitle-copy').textContent.trim(),role:'subtitle',x:-108,y:292}
  ];
  const caseCaption={
    id:'text-board-mobility',text:'Foldable phone cases',targetIds:['rotary-closed','slider'],
    role:'caption',side:'above',x:-605,y:228
  };
  const productCaptions=[
    caseCaption,
    {id:'text-board-diy',text:'DIY lock box',targetIds:['pico-open'],role:'caption',side:'above',x:83,y:220}
  ];
  const stateTags=[
    {id:'text-board-rotary-closed',text:'Closed',targetIds:['rotary-closed'],role:'state',side:'above',x:-805,y:228},
    {id:'text-board-rotary-open',text:'Open',targetIds:['rotary-open'],role:'state',side:'left',x:-732,y:110},
    {id:'text-board-pico-closed',text:'Closed',targetIds:['pico-clear'],role:'state',side:'above',x:-231,y:211},
    {id:'text-board-pico-open',text:'Open',targetIds:['pico-open'],role:'state',side:'below',x:65,y:5}
  ];
  const cardIds=examples.map(card=>card.id);
  const programId='text-board-program-idea';
  const additions=[
    {id:'text-board-phone',text:'Smartphone',role:'caption',x:-550,y:-4,targetIds:['rotary-open'],side:'below'},
    {id:'text-board-apps',text:'Application cards',role:'caption',x:-770,y:-42,
      targetIds:['card-night'],beside:cardIds,side:'above'}
  ];
  const previousBoards=shop ? [] : [
    ...headings,
    ...productCaptions,...stateTags,...additions
  ];
  const programBoard={id:programId,text:'combine your idea to your program',role:'caption',
    x:-230,y:-38,targetIds:['pico-clear']};
  // The main poster uses compact paper at 150%. The three spare sheets
  // peek out along the right edge of Rest, below the illustrated card.
  const compactPositions={
    'rotary-open':[-805,122], 'rotary-closed':[-840,-107], slider:[-678,-107],
    'pico-open':[-210,188], 'pico-clear':[-471,79],
    'card-night':[-428,-116], 'card-breath':[-302,-115], 'card-rest':[-187,-117],
    'card-idea-1':[-181,-116], 'card-idea-2':[-176,-115], 'card-idea-3':[-172,-114],
    'contact-panel':[-51,-116], 'preorder-panel':[-202,52]
  };
  function posterBoards() {
    return [
      {...headings[0],x:-729,y:275}, {...headings[1],x:-376,y:267},
      {...caseCaption,x:-657,y:15,visible:false},
      {...productCaptions[1],text:'a DIY suitable drawer',x:47,y:276,visible:false},
      {...stateTags[0],x:-852,y:25}, {...stateTags[1],x:-648,y:81},
      {...stateTags[2],x:-490,y:201,visible:false}, {...stateTags[3],x:-238,y:50,visible:false},
      {...additions[0],x:-637,y:224},
      {...additions[1],x:-555,y:-15,targetIds:['pico-clear','card-night']},
      {...programBoard,x:-84,y:-5,targetIds:['pico-open'],visible:false}
    ];
  }
  // Old versions wrote defaults even on a read-only visit. Upgrade those
  // automatically, but preserve edits and the spacing of custom card layouts.
  if(!shop && savedVersion>0 && savedVersion<13) {
    const title=savedBoards.find(board=>board?.id===titleId);
    const previousTitle=savedVersion===12?'Project Smartphone Lock':'Smart Phone Lock';
    if(title?.text===previousTitle) title.text=headings[0].text;
  }
  const contact=placements[contactPanel.id];
  const untouchedV5=savedVersion===5 && Object.keys(placements).length===1 &&
    contact?.x===165 && contact.y===-210 && contact.z===0 && contact.rotation===0;
  const oldDefaults=[...headings,{id:'text-board-boxes',text:'Phone lock boxes'},
    {id:'text-board-rhythm',text:'Choose your rhythm'},caseCaption,
    {...productCaptions[1],text:'a DIY suitable drawer'},...stateTags];
  function matchesStock(stock,matchHome=false) {
    return savedBoards?.length===stock.length && stock.every((board,i)=>{
      const old=savedBoards[i];
      return old?.id===board.id && old.text===board.text && old.role===(board.role||'board') &&
        old.visible && old.z===0 && old.rotation===0 &&
        old.x===(matchHome?old.homeX:board.x) && old.y===(matchHome?old.homeY:board.y) &&
        JSON.stringify(old.targetIds)===JSON.stringify(board.targetIds||[]);
    });
  }
  const noPlacements=Object.keys(placements).length===0;
  const untouched=!shop && (untouchedV5 || (savedVersion===6 && noPlacements)) && matchesStock(oldDefaults,true);
  const useDefaultTable=!shop && (untouched || (noPlacements &&
    (!savedVersion || (savedVersion>=10 && matchesStock([...previousBoards,programBoard])))));
  const legacy=!shop && savedVersion>0 && savedVersion<7 && !untouched;
  const compactCards=!shop && (useDefaultTable || legacy || read(prefix+'CompactCards')===true);
  const compactTable=useDefaultTable || (compactCards && savedVersion>=11);
  const compactSize=150;
  const customRow=!shop && !useDefaultTable && (compactCards || examples.some(c=>placements[c.id]));
  const migrateRow=customRow && savedVersion<11;
  const defaultCardSize=compactCards || (migrateRow && savedVersion<10)?100:migrateRow?70:90;
  let initialBoards=useDefaultTable?posterBoards():savedVersion?savedBoards.slice():previousBoards.slice();
  if(!shop && savedVersion<9) {
    const apps=initialBoards.find(b=>b?.id==='text-board-apps');
    if(apps?.role==='heading' && apps.text==='Application cards') apps.role='caption';
  }
  if(!shop && savedVersion<8) {
    // Drop only the retired stock labels. Keep renamed boards and user poses.
    const retired={
      'text-board-boxes':['Phone lock boxes','Smartphone lock box'],
      'text-board-rhythm':['Choose your rhythm'],
      'text-board-firmware':['combine them and make your own firmware']
    };
    initialBoards=initialBoards.filter(b=>!retired[b?.id]?.includes(b.text));
    const apps=initialBoards.find(b=>b?.id==='text-board-apps');
    if(apps && !apps.targetIds?.length) apps.targetIds=['card-night'];
  }
  const newAnnotations=legacy?[
    ...(savedVersion<3?productCaptions:[]),
    ...(savedVersion<4?stateTags:[]),...additions
  ]:[];
  initialBoards.push(...newAnnotations);
  if(!shop && !useDefaultTable && savedVersion<10) {
    const apps=initialBoards.find(b=>b?.id==='text-board-apps');
    if(!customRow && apps?.x===-735 && apps.y===-162 && apps.text==='Application cards') {
      Object.assign(apps,{x:-770,y:-42,homeX:-770,homeY:-42});
    }
    initialBoards.push({...programBoard,targetIds:[customRow?'pico-open':'pico-clear']});
  }
  if(!shop && savedVersion<11) {
    const open=initialBoards.find(b=>b?.id==='text-board-pico-open');
    if(open?.x===220 && open.y===5 && open.text==='Open' && !placements['pico-open']) {
      open.x=open.homeX=65;
    }
  }
  if(legacy && savedVersion<2) initialBoards.unshift(...headings);
  const boards=[];
  function boardName(id,text,role,targetIds) {
    if(id===titleId) return 'Poster title';
    if(id===subtitleId) return 'Poster subtitle';
    const label=text.trim().split('\n')[0] || 'Text board';
    if(role!=='state' || !targetIds.length) return label;
    const families=new Set(targetIds.map(target=>targetFamilies.get(target)));
    return label+' · '+[...families].join(' / ');
  }
  function makeBoard(data) {
    let text=data.text.slice(0,100);
    const role=data.id===titleId?'title':data.id===subtitleId?'subtitle':
      ['caption','state','heading'].includes(data.role)?data.role:'board';
    let targets=data.targetIds;
    if(!Array.isArray(targets)) {
      targets=[data.targetId];
      if(savedVersion===3 && role==='caption') {
        targets=data.id===caseCaption.id?['slider']:
          productCaptions.find(caption=>caption.id===data.id)?.targetIds || [];
      }
    }
    if(savedVersion<5 && data.id===caseCaption.id && role==='caption' &&
       /^(mobility case|foldable phone cases?)$/i.test(text.trim())) {
      text=caseCaption.text;
      targets=caseCaption.targetIds;
    }
    const targetIds=[...new Set(targets.filter(id=>targetFamilies.has(id)))];
    const homeX=Number.isFinite(data.homeX)?data.homeX:data.x;
    const homeY=Number.isFinite(data.homeY)?data.homeY:data.y;
    const obj=item(data.id,boardName(data.id,text,role,targetIds),homeX,homeY,0,null);
    // Keep saved connections. Only the cards feed into this caption.
    if(!shop && obj.id==='text-board-apps') obj.incomingIds=cardObjects.map(card=>card.id);
    if(obj.id===programId) obj.sourceIds=cardIds;
    return Object.assign(obj,{text,role,targetIds,visible:data.visible!==false,
      x:data.x,y:data.y,z:Number.isFinite(data.z)?data.z:0,rotation:Number.isFinite(data.rotation)?data.rotation:0});
  }
  for(const record of initialBoards) {
    if(record && typeof record.id==='string' && record.id.startsWith('text-board-') &&
        typeof record.text==='string' && Number.isFinite(record.x) && Number.isFinite(record.y) &&
        !boards.some(b=>b.id===record.id)) boards.push(makeBoard(record));
  }
  function saveBoards() {
    store(boardsKey,boards.map(({id,text,role,targetIds,visible,x,y,z,rotation,base})=>
      ({id,text,role,targetIds,visible,x,y,z,rotation,homeX:base.x,homeY:base.y})));
  }
  let cardRevision=0, renderedCardRevision=0, refreshingCards=false;
  const paths = {
    title:'<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M7 10h10m-5 0v5"/>',
    qr:'<path d="M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h3v3h4v4h-7z"/>',
    box:'<path d="m3 7 9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10"/>',
    card:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8m-8 7h8"/>',
    camera:'<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
    eye:'<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.4"/>',
    off:'<path d="m3 3 18 18M9 6.5a12 12 0 0 1 3-.5c6 0 10 6 10 6a20 20 0 0 1-3.1 3.4M6.3 7.5A18 18 0 0 0 2 12s4 6 10 6c1.4 0 2.7-.3 3.9-.8"/>',
    remove:'<path d="m6 6 12 12M18 6 6 18"/>'
  };
  function icon(type) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[type]+'</svg>';
  }
  function element(tag,className,text) {
    const el = document.createElement(tag);
    if(className) el.className=className;
    if(text) el.textContent=text;
    return el;
  }
  function button(className, action) {
    const el=element('button',className);
    el.type='button';
    el.addEventListener('click',action);
    return el;
  }
  function branch(parent,name) {
    const fold=element('details','poster-branch');
    fold.open=true;
    const children=element('div','poster-children');
    fold.append(element('summary','',name),children);
    parent.append(fold);
    return children;
  }
  const sizePanel=byId('poster-card-size'), sizeSlider=byId('poster-size-slider');
  function sizeCard(obj,size,source=obj.originalMeshes) {
    obj.originalMeshes=source;
    obj.cardSize=size;
    const k=size/100;
    obj.meshes=size===100?source:source.map(mesh=>({...mesh,
      positions:mesh.positions.map((value,i)=>i%3===2?value:value*k)}));
  }
  function resizeCard(size) {
    const obj=objects.get(selected);
    if(!obj?.originalMeshes) return;
    sizeCard(obj,size);
    sizeSlider.value=size;
    sizePanel.querySelector('output').value=size+'%';
    renderer.setObjects([...objects.values()],false);
    updatePose(obj);
  }
  if(!shop) {
    sizeSlider.oninput=()=>resizeCard(sizeSlider.valueAsNumber);
    byId('poster-size-reset').onclick=()=>resizeCard(compactTable?compactSize:100);
    byId('poster-reset-camera').onclick=()=>switchCamera('poster');
  }
  function selectObject(id) {
    cameraInspector.hidden=true;
    selected=objects.has(id) ? id : null;
    const obj=objects.get(selected);
    renderer?.select(selected);
    for(const [key,row] of rows) {
      row.classList.toggle('is-selected',key===selected);
      row.querySelector('.node-label').setAttribute('aria-pressed',String(key===selected));
    }
    inspection.hidden=!obj;
    if(timeEditor) timeEditor.hidden=id!=='clock';
    byId('poster-selection').textContent=obj ? obj.name : '';
    if(!obj) return;
    byId('poster-picked').textContent=obj.name;
    byId('poster-board-editor').hidden=obj.text===undefined;
    if(obj.text!==undefined) {
      boardText.value=obj.text;
      boardStyle.parentElement.hidden=obj.role==='title' || obj.role==='subtitle';
      boardStyle.value=obj.role;
      arrowTargets.hidden=!['caption','state','heading'].includes(obj.role);
      arrowTargets.querySelector('legend').textContent=obj.incomingIds?'Arrows':'Arrows to';
      for(const input of targetInputs) {
        input.checked=obj.targetIds.includes(input.value);
        const direction=obj.incomingIds?(obj.incomingIds.includes(input.value)?'From ':'To '):'';
        input.nextSibling.textContent=direction+input.dataset.caption;
      }
    }
    sizePanel.hidden=!obj.originalMeshes;
    if(!sizePanel.hidden) {
      sizePanel.querySelector('label').textContent=obj===preorderPanel?'Note size':'Card size';
      sizeSlider.value=obj.cardSize;
      sizePanel.querySelector('output').value=obj.cardSize+'%';
    }
    byId('poster-view-qr').hidden=obj!==contactPanel;
    for(const [key,input] of fields) {
      input.parentElement.hidden=obj.id==='socket' && (key==='z'||key==='rotation');
      input.value=obj[key];
    }
    const link=byId('poster-open-object');
    link.hidden=!obj.href || obj===contactPanel;
    if(!link.hidden) {
      link.href=obj.href;
      link.textContent=obj===preorderPanel ? 'Open Shop ↗' : obj.href===deck ? 'Open application cards ↗' : 'Open model ↗';
    }
    for(let node=rows.get(id).parentElement;node && node!==tree;node=node.parentElement) {
      if(node.tagName==='DETAILS') node.open=true;
    }
  }
  const reader=byId('poster-reader');
  const contactDialog=byId('poster-contact-panel');
  function showContactPanel() {
    if(!contactDialog.open) contactDialog.showModal();
  }
  if(!shop) byId('poster-view-qr').onclick=showContactPanel;
  let readingIndex=0;
  function showCardFace(index) {
    const faces=window.posterReadingFaces();
    readingIndex=(index+faces.length)%faces.length;
    const face=faces[readingIndex];
    face.removeAttribute('tabindex');
    face.removeAttribute('title');
    byId('poster-reader-face').replaceChildren(face);
    const page=byId('poster-reader-page');
    page.textContent=(readingIndex+1)+' / '+faces.length;
    page.setAttribute('aria-label','Card '+(readingIndex+1)+' of '+faces.length+', '+face.getAttribute('aria-label'));
    reader.scrollTop=0;
  }
  function openReader(id) {
    const index=cardObjects.findIndex(card=>card.id===id);
    showCardFace(index<0?0:index);
    if(!reader.open) reader.showModal();
  }
  if(!shop) {
  byId('poster-read-cards').onclick=()=>openReader(selected);
  const zoomCard=byId('poster-reader-zoom');
  function zoomReader(on) {
    reader.classList.toggle('enlarged',on);
    zoomCard.setAttribute('aria-pressed',String(on));
    zoomCard.setAttribute('aria-label',zoomCard.title=on?'Fit card':'Enlarge card');
    reader.scrollTo(0,0);
  }
  zoomCard.onclick=()=>zoomReader(!reader.classList.contains('enlarged'));
  reader.onclose=()=>zoomReader(false);
  byId('poster-reader-close').onclick=()=>reader.close();
  byId('poster-reader-prev').onclick=()=>showCardFace(readingIndex-1);
  byId('poster-reader-next').onclick=()=>showCardFace(readingIndex+1);
  reader.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight') {
      e.preventDefault();
      showCardFace(readingIndex+(e.key==='ArrowLeft'?-1:1));
    }
  });
  for(const link of poster.querySelectorAll('[data-read-card]')) {
    link.addEventListener('click',e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey) return;
      e.preventDefault();
      openReader(link.dataset.readCard);
    });
  }
  }
  function addObjects(parent,nodes) {
    for(const obj of nodes) {
      if(obj.children) {addObjects(branch(parent,obj.name),obj.children);continue;}
      const row=element('div','poster-node');
      const label=button('node-label',()=>{
        selectObject(obj.id);
        if(obj.originalMeshes) revealControls(sizePanel);
        if(timeEditor && obj.id==='clock') revealControls(timeEditor);
      });
      label.innerHTML=icon(obj===contactPanel||obj===preorderPanel?'qr':obj.text!==undefined?'title':obj.href===deck?'card':'box');
      label.append(element('span','',obj.name));
      label.setAttribute('aria-pressed','false');
      label.ondblclick=()=>frameObject(obj.id);
      const visibility=button('node-action',()=>{
        obj.visible=!obj.visible;
        renderer?.setVisible(obj.id,obj.visible);
        syncEye();
        if(obj.text!==undefined) saveBoards();
        else if(shop) updatePose(obj);
        queuePrintView();
      });
      function syncEye() {
        visibility.innerHTML=icon(obj.visible?'eye':'off');
        visibility.title=(obj.visible?'Hide ':'Show ')+obj.name;
        visibility.setAttribute('aria-label',visibility.title);
        visibility.setAttribute('aria-pressed',String(obj.visible));
        row.classList.toggle('is-hidden',!obj.visible);
      }
      syncEye();
      row.append(label,visibility);
      parent.append(row);
      objects.set(obj.id,obj);
      rows.set(obj.id,row);
    }
  }
  const collection=branch(tree,shop?'Shop tabletop':'Product collection');
  addObjects(collection,groups);
  const boardBranch=branch(collection,'Text boards');
  addObjects(boardBranch,boards);
  if(!shop) addObjects(branch(collection,'Lock box links'),[contactPanel,preorderPanel]);
  if(untouched) {
    delete placements[contactPanel.id];
    Object.assign(contactPanel,contactPanel.base);
  }
  if(compactTable) {
    for(const [id,[x,y]] of Object.entries(compactPositions)) {
      const obj=objects.get(id);
      Object.assign(obj.base,{x,y});
      if(!placements[id]) Object.assign(obj,obj.base);
    }
  } else if(legacy) {
    // Older layouts stored only moved objects. Preserve the rest of a custom scene too.
    const previous=savedVersion===6?{
      'card-night':[-267,-167,0], 'card-breath':[-194,-168,0], 'card-rest':[-120,-168,0],
      'pico-clear':[-363,36,90], 'pico-open':[-145,186,90], 'rotary-closed':[-841,59,0],
      'rotary-open':[-646,130,0], slider:[-571,-105,0], 'contact-panel':[-43,-168,0]
    }:{
      'card-night':[-118,-209,9], 'card-breath':[-17,-216,0], 'card-rest':[84,-210,-8],
      'pico-clear':[203,108,80], 'pico-open':[132,-62,80], 'rotary-closed':[-200,100,78],
      'rotary-open':[-146,-50,80], slider:[0,120,84]
    };
    for(const [id,[x,y,rotation]] of Object.entries(previous)) {
      if(placements[id]) continue;
      placements[id]={x,y,z:0,rotation};
      Object.assign(objects.get(id),placements[id]);
    }
  }
  function prepareBoard(obj) {
    obj.art=window.createPosterTextBoard(obj.text,obj.role,stylePicker.value);
    obj.meshes=obj.art.meshes;
    if(!shop && ['caption','state'].includes(obj.role)) {
      const scale=(compactCards?1:obj.role==='caption'?1.35:1.16) *
        (obj.id===programId && obj.role==='caption'?1.36:1);
      for(const {positions} of obj.meshes) {
        for(let i=0;i<positions.length;i++) if(i%3!==2) positions[i]*=scale;
      }
    }
  }
  function placeHeadings() {
    const content=[...objects.keys()].filter(id=>id!==titleId && id!==subtitleId);
    const bounds=renderer.sceneBounds(content);
    if(!bounds) return;
    let bottom=bounds[4]+24;
    const pieces=[subtitleId,titleId].map(id=>({obj:objects.get(id),bounds:renderer.sceneBounds([id])}));
    if(pieces.some(piece=>!piece.bounds)) return;
    const totalHeight=pieces.reduce((h,piece)=>h+piece.bounds[4]-piece.bounds[1]+4,0);
    if(bottom+totalHeight>1000) bottom=bounds[1]-24-totalHeight;
    for(const {obj,bounds:panel} of pieces) {
      const width=panel[3]-panel[0],height=panel[4]-panel[1];
      obj.x=Math.round(Math.max(-1000,Math.min(1000,bounds[0]+width/2)));
      obj.y=Math.round(Math.max(-1000,Math.min(1000,bottom+height/2)));
      Object.assign(obj.base,{x:obj.x,y:obj.y});
      renderer.setTransform(obj.id,obj);
      bottom+=height+4;
    }
  }
  function placeBeside(obj,neighborId,side='right',save=true) {
    const position=renderer.spaceBeside(obj.id,neighborId,side);
    if(position) {
      Object.assign(obj,position);
      if(obj.text!==undefined) Object.assign(obj.base,position);
    }
    updatePose(obj,save);
  }
  // Migrate a custom row once. Keep the example poses and expose just the
  // bottom edge of each blank sheet. The six cards remain independently editable.
  function tuckIdeas() {
    const lift=Math.max(0,1-Math.min(...examples.map(c=>c.z)));
    for(const [i,card] of examples.entries()) {
      if(!placements[card.id]) {
        Object.assign(card,savedVersion===10?{x:-795+i*135,y:-190}:{x:-493+i*187,y:-164});
      }
      card.z+=lift;
      const sheet=ideas[i], angle=card.rotation*Math.PI/180;
      const reveal=(compactCards?63.5:170)*card.cardSize/800;
      Object.assign(sheet,{x:Math.round(card.x+reveal*Math.sin(angle)),
        y:Math.round(card.y-reveal*Math.cos(angle)),z:0,rotation:card.rotation});
      updatePose(card);
      updatePose(sheet);
    }
  }
  function revealControls(panel) {
    showTree(true);
    panel.scrollIntoView({block:'nearest'});
  }
  byId('poster-add-board').onclick=()=>{
    const id='text-board-'+crypto.getRandomValues(new Uint32Array(4)).join('-');
    const obj=makeBoard({id,text:'New text board',x:197,y:-215});
    boards.push(obj);
    prepareBoard(obj);
    addObjects(boardBranch,[obj]);
    renderer.setObjects([...objects.values()],false);
    placeBeside(obj,shop?'box':contactPanel.id);
    selectObject(obj.id);
    frameObject(null);
    revealControls(byId('poster-board-editor'));
    boardText.focus({preventScroll:true});
    boardText.select();
  };
  function refreshBoardName(obj) {
    obj.name=boardName(obj.id,obj.text,obj.role,obj.targetIds);
    const row=rows.get(obj.id), eye=row.querySelector('.node-action');
    row.querySelector('.node-label span').textContent=obj.name;
    eye.title=(obj.visible?'Hide ':'Show ')+obj.name;
    eye.setAttribute('aria-label',eye.title);
    byId('poster-picked').textContent=byId('poster-selection').textContent=obj.name;
  }
  boardText.oninput=()=>{
    const obj=objects.get(selected);
    if(!obj?.art) return;
    obj.text=boardText.value;
    refreshBoardName(obj);
    obj.art.setText(obj.text);
    renderer.refreshTexture(obj.art.texture);
    saveBoards();
    queuePrintView();
  };
  function updateAnnotation() {
    const obj=objects.get(selected);
    if(!obj?.art || obj.role==='title' || obj.role==='subtitle') return;
    if(obj.role!==boardStyle.value) {
      obj.role=boardStyle.value;
      prepareBoard(obj);
    }
    obj.targetIds=targetInputs.filter(input=>input.checked).map(input=>input.value);
    arrowTargets.hidden=!['caption','state','heading'].includes(obj.role);
    refreshBoardName(obj);
    renderer.setObjects([...objects.values()],false);
    saveBoards();
    queuePrintView();
  }
  boardStyle.onchange=arrowTargets.onchange=updateAnnotation;
  byId('poster-board-delete').onclick=()=>{
    const obj=objects.get(selected);
    if(!obj?.art) return;
    boards.splice(boards.indexOf(obj),1);
    objects.delete(obj.id);
    rows.get(obj.id).remove();
    rows.delete(obj.id);
    selectObject(null);
    renderer.setObjects([...objects.values()],false);
    saveBoards();
    queuePrintView();
    byId('poster-add-board').focus({preventScroll:true});
  };
  const cameraBranch=branch(collection,'Cameras');
  // Match each renderer's native coordinates. The poster revolves around a
  // 3D target. The fitted Shop camera pans in the plane of the screen.
  const degrees=180/Math.PI;
  const cameraFields=[
    ...(shop ? [
      ['panX','Pan X (mm)',-25000,25000],['panY','Pan Y (mm)',-25000,25000],
      ['zoom','Zoom (%)',18,1200,100]
    ] : [
      [0,'Target X (mm)',-25000,25000],[1,'Target Y (mm)',-25000,25000],
      [2,'Target Z (mm)',-25000,25000],['distance','Distance (mm)',12,25000]
    ]),
    ['yaw','Yaw (°)',-360,360,degrees],['pitch','Pitch (°)',shop?28.65:2,90,degrees]
  ];
  let resetView;
  const cameraInputs=new Map();
  for(const [key,name,min,max,factor=1] of cameraFields) {
    const label=element('label','',name), input=element('input');
    input.type='number'; input.step='any'; input.min=min; input.max=max;
    input.onchange=()=>{
      if(input.value && input.validity.valid) {
        const state=renderer.getCamera(), value=input.valueAsNumber/factor;
        if(typeof key==='number') state.target[key]=value;
        else state[key]=value;
        renderer.setCamera(state);
        markCamera('orbit');
      }
      syncCameraFields();
    };
    cameraInputs.set(key,input);
    label.append(input);
    cameraInspector.querySelector('.camera-fields').append(label);
  }
  function syncCameraFields() {
    if(cameraInspector.hidden || !renderer) return;
    const state=renderer.getCamera();
    for(const [key,,,,factor=1] of cameraFields) {
      const value=typeof key==='number'?state.target[key]:state[key];
      cameraInputs.get(key).value=Number(((key==='yaw'?value%(2*Math.PI):value)*factor).toFixed(2));
    }
    const name=cameraPicker.selectedOptions[0].textContent;
    cameraInspector.querySelector('strong').textContent=name;
    byId('poster-selection').textContent=name;
  }
  function inspectCamera() {
    selectObject(null);
    resetView={id:activeCamera,state:renderer.getCamera()};
    cameraInspector.hidden=false;
    syncCameraFields();
    revealControls(cameraInspector);
  }
  cameraInspector.querySelector('button').onclick=()=>{
    renderer.setCamera(resetView.state);
    markCamera(cameraRows.has(resetView.id)?resetView.id:'orbit');
  };
  function markCamera(id) {
    activeCamera=id;
    cameraPicker.value=id;
    for(const [key,label] of cameraRows) label.setAttribute('aria-pressed',String(key===id));
    const camera=renderer?.getCamera();
    if(camera) projection.value=camera.projection;
    syncCameraFields();
  }
  function switchCamera(id,inspect=false) {
    if(!renderer) return;
    const savedView=savedViews.find(v=>v.id===id);
    if(savedView) renderer.setCamera(savedView.camera);
    else if(id!=='orbit') {
      const view=cameraViews.find(view=>view.id===id);
      renderer.setProjection(view.projection);
      renderer.setView(view.preset||id,id==='cards'?cardObjects.map(card=>card.id):null);
    }
    markCamera(id);
    if(inspect) inspectCamera();
    queuePrintView();
  }
  function buildCameras() {
    cameraBranch.replaceChildren();
    cameraPicker.replaceChildren(new Option('Free orbit','orbit'));
    cameraRows.clear();
    for(const view of [...cameraViews,...savedViews]) {
      cameraPicker.add(new Option(view.name,view.id));
      const row=element('div','poster-node is-camera');
      const label=button('node-label',()=>switchCamera(view.id,true));
      label.innerHTML=icon('camera');
      label.append(document.createTextNode(view.name));
      row.append(label);
      if(view.camera) {
        const remove=button('node-action',()=>{
          savedViews.splice(savedViews.indexOf(view),1);
          store(camerasKey,savedViews);
          if(activeCamera===view.id) activeCamera='orbit';
          buildCameras();
        });
        remove.title='Delete '+view.name;
        remove.setAttribute('aria-label',remove.title);
        remove.innerHTML=icon('remove');
        row.append(remove);
      }
      cameraBranch.append(row);
      cameraRows.set(view.id,label);
    }
    markCamera(activeCamera);
  }
  buildCameras();
  cameraPicker.onchange=()=>switchCamera(cameraPicker.value,true);
  byId('poster-save-camera').onclick=()=>{
    if(!renderer) return;
    let number=1;
    while(savedViews.some(v=>v.name==='Camera '+number)) number++;
    const view={id:'saved-'+number,name:'Camera '+number,camera:renderer.getCamera()};
    savedViews.push(view);
    store(camerasKey,savedViews);
    activeCamera=view.id;
    buildCameras();
    inspectCamera();
  };
  projection.onchange=()=>{renderer?.setProjection(projection.value);markCamera('orbit');queuePrintView();};
  function frameObject(id) {
    const obj=objects.get(id);
    if(obj && !obj.visible) rows.get(id).querySelector('.node-action').click();
    renderer?.frame(id);
    markCamera('orbit');
    queuePrintView();
  }
  byId('poster-fit').onclick=()=>frameObject(null);
  byId('poster-frame').onclick=()=>frameObject(selected);
  // XY and rotation carry the socket with the drawer. Only a height edit
  // needs a new bend so the end of the cable remains flush with the table.
  function groundLead(obj) {
    const lead=obj.meshes?.find(mesh=>mesh.atHeight);
    if(!lead || lead.height===obj.z) return false;
    obj.meshes=obj.meshes.map(mesh=>mesh===lead?lead.atHeight(obj.z):mesh);
    return true;
  }
  function updatePose(obj,save=true) {
    const pose=Object.fromEntries(labels.map(([key])=>[key,obj[key]]));
    if(shop) pose.visible=obj.visible;
    if(obj.originalMeshes) pose.cardSize=obj.cardSize;
    if(!shop && groundLead(obj)) renderer.setObjects([...objects.values()],false);
    else renderer?.setTransform(obj.id,pose);
    if(save) {
      if(obj.text!==undefined) saveBoards();
      else {placements[obj.id]=pose;store(layoutKey,placements);}
    }
    queuePrintView();
  }
  function moveOnTable(id,x,y,finished) {
    const obj=objects.get(id);
    for(const [key,value] of [['x',x],['y',y]]) {
      const input=fields.get(key);
      obj[key]=Math.max(Number(input.min),Math.min(Number(input.max),Math.round(value)));
      if(selected===id) input.value=obj[key];
    }
    updatePose(obj,finished);
  }
  for(const [key,text] of labels) {
    const label=element('label','',text);
    const input=element('input');
    input.type='number'; input.step='1';
    input.min=key==='z'?0:key==='rotation'?-360:-1000; input.max=key==='rotation'?360:1000;
    input.onchange=()=>{
      const obj=objects.get(selected);
      if(!obj) return;
      if(input.value!=='' && input.checkValidity()) {obj[key]=input.valueAsNumber;updatePose(obj);}
      else input.value=obj[key];
    };
    fields.set(key,input);
    label.append(input);
    byId('poster-transforms').append(label);
  }
  byId('poster-reset-transform').onclick=()=>{
    const obj=objects.get(selected);
    if(!obj) return;
    Object.assign(obj,obj.base); updatePose(obj); selectObject(obj.id);
  };
  const treeToggle=byId('poster-tree-toggle');
  function showTree(show) {
    treeToggle.setAttribute('aria-expanded',String(show));
    byId('poster-tree-panel').hidden=!show;
  }
  const compact=matchMedia('(max-width:840px)');
  showTree(!compact.matches);
  compact.addEventListener('change',()=>showTree(!compact.matches));
  treeToggle.onclick=()=>showTree(treeToggle.getAttribute('aria-expanded')!=='true');
  function applyStyle(value) {
    const style=Array.from(stylePicker.options).some(o=>o.value===value)?value:'sketch';
    stylePicker.value=style;
    poster.dataset.style=style;
    if(!shop) {
    byId('poster-download').href='assets/smart-phone-lock-poster'+(style==='monochrome'?'':'-'+style)+'.pdf?v=2663487024bbbc860d';
    const artwork=byId('poster-art'), url=new URL(artwork.src);
    url.hash=style==='monochrome'?'':style;
    if(url.href!==artwork.src) artwork.src=url.href;
    }
    renderer?.setStyle(style);
    if(preorderNote) {
      preorderNote.setStyle(style);
      renderer.refreshTexture(preorderNote.texture);
    }
    for(const {role,art} of boards) {
      if(art && role!=='board') {
        art.setStyle(style);
        renderer.refreshTexture(art.texture);
      }
    }
    queuePrintView();
  }
  let initialStyle;
  try {initialStyle=localStorage.getItem(styleKey);} catch { /* Defaults also work offline. */ }
  applyStyle(initialStyle);
  stylePicker.onchange=()=>{
    applyStyle(stylePicker.value);
    try {localStorage.setItem(styleKey,stylePicker.value);} catch {}
  };

  // Navigation belongs to the viewport only while the right button is held.
  const viewArea=poster.querySelector('.studio-view'), keys=new Set();
  let navigating=null, movement=0, lastMove;
  function endNavigation() {
    navigating=null;
    keys.clear();
    cancelAnimationFrame(movement);
    movement=0;
  }
  function fly(now) {
    movement=0;
    if(navigating===null || !keys.size || poster.hidden) return;
    const dt=Math.max(0,Math.min(.06,(now-lastMove)/1000));
    lastMove=now;
    const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
    renderer.navigate(axis('d','a')*dt,axis('e','q')*dt,axis('w','s')*dt);
    movement=requestAnimationFrame(fly);
  }
  viewArea.addEventListener('pointerdown',e=>{
    if(e.button===2 && renderer && poster.dataset.mode==='edit' && e.target.closest('.studio-stage,.shop-stage')) {
      navigating=e.pointerId;
    }
  },true);
  for(const name of ['pointerup','pointercancel','lostpointercapture']) {
    window.addEventListener(name,e=>{if(e.pointerId===navigating) endNavigation();},true);
  }
  window.addEventListener('keydown',e=>{
    if(navigating===null || e.ctrlKey || e.altKey || e.metaKey || poster.hidden) return;
    const key=e.key.toLowerCase();
    if(!['w','a','s','d','q','e'].includes(key)) return;
    e.preventDefault();
    keys.add(key);
    if(!movement) {
      lastMove=performance.now();
      movement=requestAnimationFrame(fly);
    }
  });
  window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur',endNavigation);
  modes(poster,shop ? expand : full,editing=>{
    endNavigation();
    selectObject(null);
    if(shop) shop.setEditing(editing);
    else {
      viewport.setAttribute('aria-label',editing ?
        'Poster editor. Drag a piece to move it, or use Transform in the hierarchy.' :
        'Interactive poster. Click a card to read it. Switch to Edit to move the camera.');
      viewport.setAttribute('aria-describedby','poster-title-copy poster-subtitle-copy'+(editing?' poster-camera-help':''));
    }
    renderer?.resize();
  });
  if(shop) {
    for(const obj of boards) prepareBoard(obj);
    renderer=shop.connect({
      onPick:id=>{
        selectObject(id);
        if(id==='clock') revealControls(timeEditor);
      },
      onMove:moveOnTable,
      onCameraChange:()=>markCamera('orbit')
    });
    renderer.setObjects([...objects.values()]);
    renderer.setStyle(stylePicker.value);
    markCamera('orbit');
    return;
  }
  function capturePrintView() {
    if(!renderer || poster.hidden || poster.dataset.scene!=='ready') return;
    try {
      const shot=renderer.snapshot();
      if(shot && shot!=='data:,') {
        printImage.src=shot;
        printImage.hidden=false;
        printDirty=false;
      } else printImage.hidden=true;
    } catch {printImage.hidden=true;}
  }
  function queuePrintView() {
    if(shop) return;
    printDirty=true;
    clearTimeout(printTimer);
    if(renderer && !poster.hidden) printTimer=setTimeout(capturePrintView,500);
  }
  window.addEventListener('beforeprint',()=>{if(printDirty) capturePrintView();});
  byId('print-poster').onclick=async()=>{
    capturePrintView();
    if(!printImage.hidden) {
      try {await printImage.decode();} catch {printImage.hidden=true;}
    }
    window.print();
  };
  const loadStatus=byId('poster-load');
  const printButton=byId('print-poster');
  async function refreshCards() {
    if(refreshingCards || poster.hidden || poster.dataset.scene!=='ready' || renderedCardRevision===cardRevision) return;
    refreshingCards=true;
    try {
      while(renderedCardRevision!==cardRevision && !poster.hidden) {
        const revision=cardRevision;
        const cards=await window.loadPosterCards(compactCards);
        if(revision!==cardRevision) continue;
        for(const [id,meshes] of cards) {
          const obj=objects.get(id);
          sizeCard(obj,obj.cardSize,meshes);
        }
        renderer.setObjects([...objects.values()]);
        renderedCardRevision=revision;
        queuePrintView();
      }
    } catch(error) {
      console.warn('Could not update the poster card faces',error);
    } finally {refreshingCards=false;}
  }
  window.addEventListener('poster-cards-changed',()=>{
    cardRevision++;
    if(reader.open) showCardFace(readingIndex);
    refreshCards();
  });
  async function enterScene() {
    if(poster.hidden) {
      if(reader.open) reader.close();
      if(contactDialog.open) contactDialog.close();
      return;
    }
    if(started) {renderer?.resize();refreshCards();return;}
    started=true;
    printButton.disabled=true;
    const workspace=poster.querySelector('.studio-workspace');
    workspace.inert=true;
    try {
      renderer=window.createPosterRenderer(viewport,{
        canEdit:()=>poster.dataset.mode==='edit',
        onPick:id=>{if(poster.dataset.mode==='edit') selectObject(id);},
        onTap:id=>{
          const obj=objects.get(id);
          if(poster.dataset.mode==='edit') {
            if(obj?.art) revealControls(byId('poster-board-editor'));
            else if(obj?.originalMeshes) revealControls(sizePanel);
            return;
          }
          if(obj?.href===deck) openReader(id);
          else if(obj===contactPanel) showContactPanel();
          else if(obj===preorderPanel) location.hash=obj.href;

        },
        onMove:moveOnTable,
        onCameraChange:manual=>{if(manual) markCamera('orbit');queuePrintView();}
      });
      const revision=cardRevision;
      const [models,cards,contactMeshes]=await Promise.all([
        window.loadPosterModels(),window.loadPosterCards(compactCards),
        window.loadPosterContactPanel(compactCards)
      ]);
      cards.set(contactPanel.id,contactMeshes);
      preorderNote=window.createPosterPreorderNote(preorderPanel.name,compactCards,stylePicker.value);
      cards.set(preorderPanel.id,preorderNote.meshes);
      for(const obj of boards) prepareBoard(obj);
      for(const obj of objects.values()) {
        if(cards.has(obj.id)) {
          const paired=examples[ideas.indexOf(obj)];
          const size=paired && savedVersion<11 ? paired.cardSize : placements[obj.id]?.cardSize;
          const initial=compactTable?compactSize:cardObjects.includes(obj)?defaultCardSize:100;
          sizeCard(obj,Number.isFinite(size)?Math.max(50,Math.min(400,size)):initial,cards.get(obj.id));
        } else obj.meshes=obj.meshes || models.get(obj.id);
        if(!obj.meshes?.length) throw Error('Missing poster object: '+obj.id);
        groundLead(obj);
      }
      if(migrateRow) tuckIdeas();
      else if(savedVersion<11) {
        // A previous visit may have saved only the detached blanks.
        for(const sheet of ideas) if(placements[sheet.id]) {
          Object.assign(sheet,sheet.base);
          updatePose(sheet);
        }
      }
      renderer.setObjects([...objects.values()]);
      // Place new annotations around the user's existing arrangement.
      if(customRow && savedVersion<10) renderer.setVisible(programId,false);
      for(const {id} of newAnnotations) renderer.setVisible(id,false);
      if(legacy) {
        renderer.setVisible(preorderPanel.id,false);
        if(!placements[contactPanel.id]) placeBeside(contactPanel,'card-rest');
        renderer.setVisible(preorderPanel.id,true);
        placeBeside(preorderPanel,contactPanel.id);
        store(prefix+'CompactCards',true);
      }
      if(newAnnotations.length) {
        if(savedVersion<2) placeHeadings();
        for(const {id,targetIds,beside,side} of newAnnotations) {
          renderer.setVisible(id,true);
          placeBeside(objects.get(id),beside||targetIds,side,false);
        }
      }
      if(customRow && savedVersion<10) {
        renderer.setVisible(programId,true);
        placeBeside(objects.get(programId),cardIds,'above',false);
      }
      if(legacy || untouched) store(layoutKey,placements);
      if(useDefaultTable) store(prefix+'CompactCards',true);
      if(useDefaultTable || savedVersion<boardsVersion) saveBoards();
      renderer.setStyle(stylePicker.value);
      switchCamera('poster');
      poster.dataset.scene='ready';
      renderedCardRevision=revision;
      refreshCards();
      loadStatus.hidden=true;
      queuePrintView();
    } catch(error) {
      console.warn('3D poster unavailable',error);
      poster.dataset.scene='fallback';
      const notice=element('p','studio-error','3D preview unavailable. Showing the illustrated poster.');
      notice.setAttribute('role','status');
      poster.querySelector('.studio-heading').after(notice);
    } finally {workspace.inert=false;printButton.disabled=false;}
  }
  viewport.onkeydown=e=>{
    if(poster.dataset.mode!=='edit') return;
    if(e.key.toLowerCase()==='f'){e.preventDefault();frameObject(selected);}
    if(e.key==='Home'){e.preventDefault();switchCamera('poster');}
  };
  new ResizeObserver(()=>{if(!poster.hidden){renderer?.resize();syncCameraFields();queuePrintView();}}).observe(viewport);
  new MutationObserver(enterScene).observe(poster,{attributes:true,attributeFilter:['hidden']});
  enterScene();
  }
})();

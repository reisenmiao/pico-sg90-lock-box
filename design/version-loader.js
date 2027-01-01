'use strict';
const versions=Object.fromEntries(Array.from(document.getElementById('productVersion').options,o=>[o.value,o.text]));
const query=new URLSearchParams(location.search);
const aliases = new Map([
 ['apex-03-round','apex-03-balance'],
 ['pico-box','empty'],
 ['pico-lockbox','pico-lockbox-pcb'],
 ['pico-lockbox-16x9','pico-lockbox-pcb'],
 ['pico-lockbox-white','pico-lockbox-pcb']
]);
if(aliases.has(query.get('version'))){
 const url=new URL(location.href);
 const canonical=aliases.get(query.get('version'));
 url.searchParams.set('version',canonical);query.set('version',canonical);
 history.replaceState(null,'',url);
}
const version=Object.hasOwn(versions,query.get('version'))?query.get('version'):document.getElementById('productVersion').options[0].value;
const picker=document.getElementById('productVersion');
picker.value=version;
const isPrototype=version==='prototype';
const isSlideLock=isPrototype || version==='slider15';
if(version==='timer-mailbox')document.getElementById('model').classList.add('mailbox-workspace');
const picoBox = version === 'pico-lockbox-pcb';
const apexProduct = version === 'apex-03-balance';
if(apexProduct){
 document.getElementById('model').classList.add('apex-workspace');
 for(const href of ['apex.css?v=32c040867bd3','apex-print.css?v=4a78f6944059']){
  const link=document.createElement('link');
  link.rel='stylesheet';link.href=href;document.head.appendChild(link);
 }
}
const hierarchyView = version === 'empty' || picoBox;
if(hierarchyView)document.getElementById('model').classList.add('empty-workspace');
if(picoBox) document.getElementById('model').classList.add('lockbox-workspace');
if(isSlideLock){
 document.getElementById('viewer').dataset.poster='window';
 document.getElementById('partViewer').dataset.poster='board';
}
picker.onchange=()=>{
 const url=new URL(location.href);
 url.searchParams.set('version',picker.value);
 for(const key of ['opening','lid','hinge','plate','printList','grip','focus'])url.searchParams.delete(key);
 url.searchParams.delete('part');
 url.searchParams.delete('category');
 if(apexProduct)for (const key of ['leg','charger','thickness','fit','shim','phone','mount']) url.searchParams.delete(key);
 location.assign(url.href);
};
const englishPage = document.documentElement.lang === 'en';
document.getElementById('versionSummary').textContent=(englishPage ? 'Loading ' : 'Loading ')+versions[version]+'…';
const script=document.createElement('script');script.src=isPrototype?'versions/prototype-m25.js':apexProduct?'versions/apex-03-balance.js?v=6442cd987bff':'versions/'+(picoBox ? 'pico-lockbox' : version==='slider15' ? 'slider15-m25' : version)+'.js?v=ece4ae924f41';
script.onerror=()=>{document.getElementById('versionSummary').textContent=englishPage ? 'Could not load the model. Reload to try again.' : 'Model failed to load. Check the versions folder. ';};
let rearPrintLoading;
window.ensureRearPrint=()=>{
 if(version!=='slider15')return Promise.resolve();
 if(!rearPrintLoading)rearPrintLoading=new Promise((resolve,reject)=>{
  const layers=document.createElement('script');layers.src='versions/rearshell-print-layers.js?v=b64a59151d82';
  layers.onerror=()=>reject(new Error('Print data failed to load'));
  layers.onload=()=>{const detailed=document.createElement('script');detailed.src='rearshell-print.js?v=b64a59151d82';detailed.onload=resolve;detailed.onerror=()=>reject(new Error('Print animation failed to load'));document.body.appendChild(detailed);};document.body.appendChild(layers);
 }).catch(error=>{rearPrintLoading=null;throw error;});
 return rearPrintLoading;
};
script.onload=async()=>{
 if(isSlideLock && query.get('lid')!=='plain'){
  const load=src=>new Promise((resolve,reject)=>{
   const tag=document.createElement('script');
   tag.src=src;tag.onload=resolve;tag.onerror=reject;document.body.appendChild(tag);
  });
  try{
   if(isPrototype){
    await Promise.all(['prototype-tracks.js?v=strips1','versions/prototype-tracks.js?v=strips1','versions/prototype-print.js?v=strips1',
      'versions/prototype-tpu.js?v=access2','prototype-print.js?v=strips1','print-catalog.js?v=12e0b8326c79','print-catalog-preview.js?v=catalog1'].map(load));
   }else await Promise.all([load('slider15-tracks.js?v=2c85a28c4202'),load('versions/slider15-tracks.js?v=15db4e31fe5f')]);
   installTestLid(PRODUCT_DATA,window.TEST_LID);
  }catch(error){
   console.warn('Test lid unavailable. Loading plain lid.',error);
  }
 }
 if(isPrototype){
  Object.assign(PRODUCT_DATA.config,{title:versions.prototype,prototypeModel:true,
   alignment:'Hinge walls meet at 180° · Shell exteriors aligned at Z −3 mm'});
 }
 if(isSlideLock){
  for(const part of PRODUCT_DATA.parts){
   if(!part.colors && part.color)part.colors=Array(part.faces.length).fill(part.color);
  }
 }
 window.CONFIG=PRODUCT_DATA.config;window.PARTS=PRODUCT_DATA.parts;window.MISSING=PRODUCT_DATA.missing;
 document.title=CONFIG.title+' | Phone Lock';
 document.getElementById('versionSummary').textContent=CONFIG.description;
 if(CONFIG.nativePath)document.getElementById('nativeModel').href=CONFIG.nativePath;
 document.getElementById('gearsView').textContent=CONFIG.driveType==='slider'?'Eccentric cam and sliding bolt':'Gear train';
 const viewer=document.createElement('script');viewer.src=isPrototype?'viewer.js?v=strips1':'viewer.js?v=proto-list1';
 viewer.onload=()=>{
  if(CONFIG.viewerOnly){
   const mailbox=document.createElement('script');mailbox.src=apexProduct?'apex-view.js?v=10a058007af2':hierarchyView?'main-view.js?v=34caa12a8e2d':'mailbox-view.js?v=b64a59151d82';
   mailbox.onerror=()=>{document.querySelector('.viewerPanel h2').textContent=englishPage ? 'Could not load the 3D viewer.' : 'Mailbox viewer failed to load';};
   document.body.appendChild(mailbox);return;
  }
  const opening = Number(query.get('opening'));
  if ((isPrototype || version === 'top-display') && opening > 0 && opening <= CONFIG.openingMax) {
   const hinge = document.getElementById('hinge');
   hinge.value = String(opening);
   hinge.dispatchEvent(new Event('input'));
  }
  if (CONFIG.layoutRevision === 'InvertedPerf29') {
   mountPlacementEditor();
   if (query.get('view') === 'layout') {
    document.getElementById('editPlacement').click();
    if (matchMedia('(max-width:1100px)').matches)
     requestAnimationFrame(()=>document.getElementById('detailTitle').scrollIntoView({block:'start'}));
   }
  }
  const assembly=document.createElement('script');assembly.src='assembly.js?v=proto-list1';assembly.onload=()=>{const motor=document.createElement('script');motor.async=false;motor.src='motor-assembly.js?v=51d5ffbffb66';document.body.appendChild(motor);
   if(CONFIG.directMounts){
    const sequence=document.createElement('script');
    sequence.async=false;
    sequence.src=isPrototype?'prototype-process.js?v=strips1':'slider15-process.js?v=0b3ecdea25a0';
    document.body.appendChild(sequence);
   }
   const guide=document.createElement('script');guide.async=false;guide.src='manufacturing.js?v=e7bed62b9e2d';guide.onload=()=>{window.ensureProcessAssets?.();};guide.onerror=()=>{document.getElementById('craftTitle').textContent='Process guide could not load — check manufacturing.js';};document.body.appendChild(guide);};document.body.appendChild(assembly);};
 viewer.onerror=()=>{document.getElementById('status').textContent=englishPage ? 'Could not load the viewer controls. Reload to try again.' : 'Viewer controls failed to load. Refresh the page. ';};
 document.body.appendChild(viewer);
};
async function loadModel() {
 if (picoBox || apexProduct) {
  const dependencies = apexProduct ? ['print-catalog.js?v=0f28753982a1', 'print-catalog-preview.js?v=a66d19ce6235', 'apex-print.js?v=a5ca116a5f0b'] : ['empty', version + '-mechanics', version + '-legend', version + '-electronics',
    'button-window', 'surface-defaults', 'surface-design', 'pico-latch-tip', 'pico-spring-inspection', 'pico-print-times', 'pico-horn-variants']
    .map(file => file === 'pico-horn-variants' ? 'versions/pico-horn-variants.js?v=ae7ecd6068ec' : 'versions/' + file + '.js?v=ece4ae924f41');
  if(picoBox) dependencies.push('print-catalog.js?v=312b64eac5f2', 'print-catalog-preview.js?v=c8baccaaf7cf');
  // Fetch in parallel while preserving execution order for the shared CAD globals.
  await Promise.all(dependencies.map(src => new Promise((resolve,reject) => {
   const dependency = document.createElement('script');
   dependency.async = false;
   dependency.src = src;
   dependency.onload = resolve;
   dependency.onerror = reject;
   document.body.appendChild(dependency);
  })));
 }
 if(isSlideLock && location.protocol!=='file:' && 'DecompressionStream' in window){
  // The local static server sends gzip files as bytes. Some hosts decode them automatically.
  try{
   const response=await fetch(isPrototype?'versions/prototype-m25.json.gz':'versions/slider15-m25.json.gz');
   if(!response.ok)throw Error(response.statusText);
   const bytes=new Uint8Array(await response.arrayBuffer());
   const stream=new Blob([bytes]).stream();
   window.PRODUCT_DATA=await new Response(bytes[0]===31 && bytes[1]===139
    ? stream.pipeThrough(new DecompressionStream('gzip')) : stream).json();
  }catch(error){
   document.body.appendChild(script);
   return;
  }
  script.onload();
  return;
 }
 document.body.appendChild(script);
}
loadModel().catch(script.onerror);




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
if(version==='timer-mailbox')document.getElementById('model').classList.add('mailbox-workspace');
const picoBox = version === 'pico-lockbox-pcb';
const apexProduct = version === 'apex-03-balance';
if(apexProduct){
 document.getElementById('model').classList.add('apex-workspace');
 for(const href of ['apex.css?v=41274efda3ba','apex-print.css?v=4a78f6944059']){
  const link=document.createElement('link');
  link.rel='stylesheet';link.href=href;document.head.appendChild(link);
 }
}
const hierarchyView = version === 'empty' || picoBox;
if(hierarchyView)document.getElementById('model').classList.add('empty-workspace');
if(picoBox) document.getElementById('model').classList.add('lockbox-workspace');
if(version==='slider15'){
 document.getElementById('viewer').dataset.poster='window';
 document.getElementById('partViewer').dataset.poster='board';
}
picker.onchange=()=>{
 const url=new URL(location.href);
 url.searchParams.set('version',picker.value);
 url.searchParams.delete('opening');
 url.searchParams.delete('part');
 url.searchParams.delete('category');
 if(apexProduct)for (const key of ['leg','charger','thickness','fit']) url.searchParams.delete(key);
 location.assign(url.href);
};
const englishPage = document.documentElement.lang === 'en';
document.getElementById('versionSummary').textContent=(englishPage ? 'Loading ' : 'Loading ')+versions[version]+'…';
const script=document.createElement('script');script.src=apexProduct?'versions/apex-03-balance.js?v=1875eab2c841':'versions/'+(picoBox ? 'pico-lockbox' : version)+'.js?v=ece4ae924f41';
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
script.onload=()=>{
 window.CONFIG=PRODUCT_DATA.config;window.PARTS=PRODUCT_DATA.parts;window.MISSING=PRODUCT_DATA.missing;
 document.title=CONFIG.title+' | Phone Lock';
 document.getElementById('versionSummary').textContent=CONFIG.description;
 if(CONFIG.nativePath)document.getElementById('nativeModel').href=CONFIG.nativePath;
 document.getElementById('gearsView').textContent=CONFIG.driveType==='slider'?'Eccentric cam and sliding bolt':'Gear train';
 const viewer=document.createElement('script');viewer.src='viewer.js?v=e18b78f3f62f';
 viewer.onload=()=>{
  if(CONFIG.viewerOnly){
   const mailbox=document.createElement('script');mailbox.src=apexProduct?'apex-view.js?v=7fbb313cf98b':hierarchyView?'main-view.js?v=ece4ae924f41':'mailbox-view.js?v=b64a59151d82';
   mailbox.onerror=()=>{document.querySelector('.viewerPanel h2').textContent=englishPage ? 'Could not load the 3D viewer.' : 'Mailbox viewer failed to load';};
   document.body.appendChild(mailbox);return;
  }
  const opening = Number(query.get('opening'));
  if (version === 'top-display' && opening > 0 && opening <= CONFIG.openingMax) {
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
  const assembly=document.createElement('script');assembly.src='assembly.js?v=b64a59151d82';assembly.onload=()=>{const motor=document.createElement('script');motor.async=false;motor.src='motor-assembly.js?v=b64a59151d82';document.body.appendChild(motor);const guide=document.createElement('script');guide.async=false;guide.src='manufacturing.js?v=b64a59151d82';guide.onload=()=>{window.ensureProcessAssets?.();};guide.onerror=()=>{document.getElementById('craftTitle').textContent='Process guide could not load — check manufacturing.js';};document.body.appendChild(guide);};document.body.appendChild(assembly);};
 viewer.onerror=()=>{document.getElementById('status').textContent=englishPage ? 'Could not load the viewer controls. Reload to try again.' : 'Viewer controls failed to load. Refresh the page. ';};
 document.body.appendChild(viewer);
};
async function loadModel() {
 if (picoBox || apexProduct) {
  const dependencies = apexProduct ? ['print-catalog.js?v=0f28753982a1', 'print-catalog-preview.js?v=a66d19ce6235', 'apex-print.js?v=fdedfba912f1'] : ['empty', version + '-mechanics', version + '-legend', version + '-electronics',
    'button-window', 'surface-defaults', 'surface-design', 'pico-latch-tip', 'pico-spring-inspection', 'pico-print-times']
    .map(file => 'versions/' + file + '.js?v=ece4ae924f41');
  if(picoBox) dependencies.push('print-catalog.js?v=ece4ae924f41', 'print-catalog-preview.js?v=a66d19ce6235');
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
 document.body.appendChild(script);
}
loadModel().catch(script.onerror);




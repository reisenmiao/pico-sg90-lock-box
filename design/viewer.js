'use strict';
const $=id=>document.getElementById(id),CFG=window.CONFIG,STROKE=CFG.boltStroke;
$('bolt').max=STROKE;$('hinge').max=CFG.openingMax;
let selected=PARTS[0],angle=0,bolt=STROKE,playing=false,time=0,last=0;
let shellTransparent=CFG.driveType!=='slider',shellOpacity=.18;
const SLIDER=CFG.driveType==='slider';
const portraitLayout=CFG.layoutRevision==='InvertedPerf29';
let fitRequest=0, fitLoad, fitAssembly;
const fitButtons=new Map();
const fitDownload='../output/cad/slider15/Slider15-FIT0302-ePaper.FCStd';
const mechanismNames=new Set(['MotorSaddle','MotorClampScrew1','MotorClampScrew2','MountScrew3','MountScrew4','CamSetScrew','MotorCradle','MotorFaceScrew1','MotorFaceScrew2','MotorBody','MotorGearbox','MotorOutputShaft','DriveCam','EccentricPin','LockHead','LockGuideTrack','LockTrackScrew1','LockTrackScrew2','LockGuideInsert1','LockGuideInsert2','LockSlider','SliderGuide1','SliderGuide2','LockKeeper','LockKeeperScrew1','LockKeeperScrew2','CamMagnet','PositionSensor1','PositionSensor2']);
if(CFG.layoutRevision==='InvertedPerf29')mechanismNames.add('MotorShim');
const prototypeDrive=CFG.prototypeModel && CFG.tracks;
if(prototypeDrive)mechanismNames.add('MotorTailPCB');
const shellNames=new Set(['RearShellFit','LidShellFit','ElectronicsCarrier','InnerCoverPanel','LockHousing']);
// Bounding corners conservatively enclose every vertex under our rigid transforms.
// Camera fitting does not need to walk the full tessellated model on every drag.
function fitVertices(p){if(!p.fitCorners){const b=p.bounds;p.fitCorners=[];for(const x of [b[0],b[3]])for(const y of [b[1],b[4]])for(const z of [b[2],b[5]])p.fitCorners.push([x,y,z]);}return p.fitCorners;}
const storageKey='phone-lock-prompts-'+CFG.version+'-v1';let drafts={};let storageOK=true;
try{drafts=JSON.parse(localStorage.getItem(storageKey)||'{}');if(!drafts||Array.isArray(drafts)||typeof drafts!=='object')drafts={};}catch(e){storageOK=false;drafts={};}
// Keep user drafts accessible when CAD objects are revised.
for(const [oldName,newName] of [['RearShellPocket','RearShellFit'],['LidShellPocket','LidShellFit'],['PhoneReference_80x166x12','PhoneReference_iPhone17Pro']])if(typeof drafts[oldName]==='string' && !(newName in drafts))drafts[newName]=drafts[oldName];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function save(){drafts[selected.name]=$('prompt').value;try{localStorage.setItem(storageKey,JSON.stringify(drafts));storageOK=true;}catch(e){storageOK=false;}$('saveStatus').textContent=storageOK?'Draft saved in this browser':'Browser storage unavailable — download your drafts';}
function download(name,text,type='text/plain'){const u=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
const treeOpen=new Map();
const displaySupportParts=/^Display(Tray|Strip|Screw|TrackScrew|TrackNut)/;
function partCategory(p){
 const n=p.name;
 if(prototypeDrive && /^(MotorTailPCB|PHMotorHarness|ElectronicsMotorPH)$/.test(n))return 'Motor and mount';
 if(p.track)return 'Adjustable mounts';
 if(/^(TopNut|BoardStud)/.test(n))return 'Fasteners';
 if(n==='ElectronicsCarrier')return 'Shell and supports';
 if(/^TPU/.test(n))return 'Phone grip';
 if(/PhoneReference/.test(n))return 'Phone reference';
 if(/Ear|PinA|Hinge/.test(n))return 'Hinges and pins';
 if(/^Display(Header|HATHeader)/.test(n)&&CFG.wiringRevision)return 'Electronics and power';
 if(/^(Display|Button)/.test(n))return 'Electronics and power';
 if(/^(Electronics|Controller|MainPCB|Battery|MotorWire|MotorConnector|SensorConnector|MainDisplay)/.test(n))return 'Electronics and power';
 if(/^(LockMotor|Motor)/.test(n))return 'Motor and mount';
 if(CFG.version==='slider15'&&/^MountScrew[34]$/.test(n))return 'Latch and drive';
 if(/^(Lock|DriveCam|CamSetScrew|Eccentric|Slider|CamMagnet|PositionSensor)/.test(n))return 'Latch and drive';
 if(/Screw|Mount/.test(n))return 'Fasteners';
 return 'Shell and supports';
}
const partLabels={LockHead:'Latch head slider',LockGuideTrack:'Enclosed guide track',LockTrackScrew1:'Track screw 1',LockTrackScrew2:'Track screw 2',LockGuideInsert1:'Bracket threaded insert 1',LockGuideInsert2:'Bracket threaded insert 2',SliderGuide1:'Reinforced guide 1',SliderGuide2:'Reinforced guide 2',LockKeeperScrew1:'Receiver screw 1',LockKeeperScrew2:'Receiver screw 2',HingePinGuard:'Pin retainer',HingeGuardInsert1:'Retainer insert 1',HingeGuardInsert2:'Retainer insert 2',HingeGuardScrew1:'Retainer screw 1',HingeGuardScrew2:'Retainer screw 2',LowerHingeBracket:'Lower hinge bracket',UpperHingeBracket:'Upper hinge bracket',LowerHingeInsert1:'Lower hinge insert 1',LowerHingeInsert2:'Lower hinge insert 2',UpperHingeInsert1:'Upper hinge insert 1',UpperHingeInsert2:'Upper hinge insert 2',LowerHingeScrew1:'Lower countersunk hinge screw 1',LowerHingeScrew2:'Lower countersunk hinge screw 2',UpperHingeScrew1:'Upper countersunk hinge screw 1',UpperHingeScrew2:'Upper countersunk hinge screw 2',RearShellFit:'Lower shell',LidShellFit:'Upper shell',InnerCoverPanel:'Inner cover panel',ClearWindow:'Clear window',LockKeeper:'Latch receiver',LockBolt:'Fixed locking pin',LockRotaryLatch:'Rotary latch disc',LockSlider:'Sliding bolt',DriveCam:'Eccentric cam',EccentricPin:'Eccentric pin',MainPCB:'Main circuit board',DisplayPCB:'Display PCB',DisplayReference:'Digital display',DisplayBezel:'Display bezel',MotorBody:'Motor',MotorGearbox:'Gearbox',MotorOutputShaft:'Motor output shaft',MotorCradle:'Motor bracket',PhoneReference_iPhone17Pro:'iPhone 17 Pro reference model'};
function partLabel(p){
 if(CFG.directMounts && /Screw|Hinge|ShellFit/.test(p.name))return p.title;
 if(CFG.layoutRevision==='InvertedPerf29'&&(p.purchasedModule||p.name==='ClearWindow'))return p.title;
 if(p.componentVertexRanges||p.name==='LidShellFit'&&p.title.includes('integral')||p.name==='DriveCam'&&p.title.includes('integral'))return p.title;
 if(['Waveshare13890','Waveshare14657'].includes(CFG.displayModule)&&/^(Display|Button)/.test(p.name))return p.title;return partLabels[p.name]||p.title;}
function assemblyName(p){
 if(p.group==='HingeBridge'||/Ear|PinA|Hinge/.test(p.name))return 'Hinge';
 return p.group==='FrontCover'?'Upper shell':'Lower shell';
}
function electronicsPath(p){
 const n=p.name;
 if(CFG.layoutRevision==='InvertedPerf29'){
  if(CFG.tracks&&displaySupportParts.test(n))return CFG.prototypeModel?'Display strips and fasteners':'Display tray and fasteners';
  if(n.startsWith('Display'))return CFG.tracks?'Waveshare 12956 · 2.9″ black and white/portrait':'2.9″ three-color e-paper display/portrait';
  if(n.startsWith('Battery'))return 'EEMB Battery and mounting';
  if(n==='ElectronicsPerfboard')return 'Perfboard and mounting';
 }
 if(/^ElectronicsOLED|^Display(Header|HATHeader)/.test(n))return 'OLED Wiring/'+(p.wiringGroup||(CFG.displayModule==='Waveshare14657'?'Four-pin plug':'40 -pin connector'));
 if(/^(Display|Button)/.test(n))return CFG.displayModule==='Waveshare14657'?'Display':'Display and buttons';
 if(p.portLocations)return 'Pico controller';
 if(/^ElectronicsPico/.test(n))return 'Pico controller/'+(/Pad/.test(n)?'Solder pads':'Module');
 if(/^ElectronicsUSBService/.test(n))return 'Pico controller/External debug port';
 if(/^ElectronicsRTC/.test(n))return 'RTC Clock';
 if(/^ElectronicsCharger/.test(n))return 'USB-C charging';
 if(p.purchasedModule==='AkygaAKY0638')return 'Battery and protection/Akyga AKY0638 battery pack';
 if(/^BatteryAdapter/.test(n))return 'Battery and protection/SYP to PH2 Wiring';
 if(/^Battery/.test(n))return 'Battery and protection/Secure and fit temperature sensor';
 if(/^Electronics(MotorDriver|Driver)/.test(n))return 'Motor driver';
 if(/^ElectronicsWire/.test(n))return (CFG.carrierRevision?'Component-side wiring/':'Lid wiring/')+(p.wiringGroup||'Power');
 if(/^Electronics(InlineFuse|BlockingDiode|DiodeBand|ProtectionLeads)/.test(n))return 'Power protection';
 if(/^ElectronicsOutputPlug/.test(n))return 'USB-C charging/OUT Wiring';
 if(/^ElectronicsMotorTerminal/.test(n))return 'Motor wiring';
 if(/^Electronics(Carrier|Retainer)/.test(n))return 'Carrier and retainers';
 if(/Reserve/.test(n))return 'Power distribution pads';
 return 'Other harnesses';
}
function selectStructure(key,title){
 const [assembly,category,...sub]=key.split('/');
 const parts=key==='product'?PARTS:PARTS.filter(p=>assemblyName(p)===assembly&&(!category||partCategory(p)===category)&&(!sub.length||(electronicsPath(p)+'/').startsWith(sub.join('/')+'/')));
 const item={name:'assembly:'+key,title:key==='product'?'Lockbox':[assembly,category,...sub].filter(Boolean).join(' / '),id:'Assembly',parts,
 status:'Assembly group · '+parts.length+' parts',role:'Shows all components in their assembled positions. ',
 dimensions:'Contains '+parts.length+' parts',interfaces:'Rotate or zoom to inspect how the parts fit together. ',
 design:parts.map(partLabel).join(', '),checks:'For visual inspection only. Manufacturing and strength require separate validation. ',
 prompt:'Version: '+CFG.title+'\n Assembly: '+key+'\n Included parts: '+parts.map(p=>p.name).join(', ')+'\n Requested changes: \n Constraints and dimensions: '};
 select(item);
}

function list(){
 const q=$('search').value.trim().toLowerCase(),groups=new Map();let count=0;
 for(const p of PARTS){const assembly=assemblyName(p),category=partCategory(p);
 if(q&&![p.name,p.title,p.id,partLabel(p),assembly,category,electronicsPath(p)].join(' ').toLowerCase().includes(q))continue;
 if(!groups.has(assembly))groups.set(assembly,new Map());const categories=groups.get(assembly);
 if(!categories.has(category))categories.set(category,[]);categories.get(category).push(p);count++;}
 function branch(title,key,children,total,depth){
 const group=document.createElement('div'),row=document.createElement('div'),toggle=document.createElement('button'),label=document.createElement('button'),body=document.createElement('div');
 const stateKey=q?'search:'+q+':'+key:key,open=treeOpen.has(stateKey)?treeOpen.get(stateKey):(q?true:depth<=1),active=selected.name==='assembly:'+key;
 group.className='part-group';row.className='tree-row'+(active?' active':'');body.className='tree-children';body.hidden=!open;
 toggle.className='tree-toggle';toggle.textContent=open?'▾':'▸';toggle.setAttribute('aria-label',(open?'Collapse ':'Open flat ')+title);toggle.setAttribute('aria-expanded',String(open));toggle.onclick=()=>{treeOpen.set(stateKey,!open);list();};
 label.className='tree-label';label.setAttribute('aria-pressed',String(active));label.innerHTML=esc(title)+`<span>${total} parts</span>`;label.title='Show complete assembly';label.onclick=()=>selectStructure(key,title);
 row.replaceChildren(toggle,label);body.replaceChildren(...children);group.replaceChildren(row,body);return group;
 }

 const roots=[];
 for(const assembly of ['Upper shell','Hinge','Lower shell']){if(!groups.has(assembly))continue;const categories=groups.get(assembly),branches=[];let total=0;
 function leaf(p){const row=document.createElement('div'),spacer=document.createElement('span'),b=document.createElement('button');row.className='tree-row'+(p===selected?' active':'');spacer.className='tree-spacer';b.className='tree-label';b.setAttribute('aria-pressed',String(p===selected));b.title=p.name;b.innerHTML=esc(partLabel(p))+`<span>${esc(p.id+' · '+p.name)}</span>`;b.onclick=()=>select(p);row.replaceChildren(spacer,b);return row;}
 function detailTree(parts,prefix,level){const children=[],buckets=new Map();for(const p of parts){const name=electronicsPath(p).split('/')[level];if(!name){children.push(leaf(p));continue;}if(!buckets.has(name))buckets.set(name,[]);buckets.get(name).push(p);}for(const [name,members] of buckets)children.push(branch(name,prefix+'/'+name,detailTree(members,prefix+'/'+name,level+1),members.length,level+3));return children;}
 for(const [category,parts] of categories){total+=parts.length;const key=assembly+'/'+category;const buttons=category==='Electronics and power'?detailTree(parts,key,0):parts.map(leaf);branches.push(branch(category,key,buttons,parts.length,2));}

 roots.push(branch(assembly,assembly,branches,total,1));}
 const position=$('parts').scrollTop;$('parts').replaceChildren(...(roots.length?[branch('Lockbox','product',roots,count,0)]:[]));$('parts').scrollTop=position;
 $('count').textContent=`${count} / ${PARTS.length} parts`;
}

function select(p){
 selected=p;
 list();
 const material=window.suggestPartMaterial?.(p);
 const sections=[['Function',p.role],['Nominal dimensions',p.dimensions]];
 if(material)sections.push(['Suggested material',material.material+' · '+material.kind]);
 sections.push(['Interfaces and clearances',p.interfaces],[p.parts?'Included parts':'Design work remaining',p.design],['Checks still required',p.checks]);
 $('doc').innerHTML=`<span class="pill">${esc(p.status)}</span><h2>${esc(p.title)}</h2><p>${esc(p.id+' / '+p.name)}</p>`
  +sections.map(([title,text])=>`<h3>${title}</h3><p>${esc(text)}</p>`).join('');
 $('promptPart').textContent=p.id+' / '+p.title;
 $('prompt').value=typeof drafts[p.name]==='string'?drafts[p.name]:p.prompt;
 $('saveStatus').textContent=storageOK?(p.name in drafts?'Local notes restored':'Edits save automatically in this browser'):'Browser storage unavailable — download your drafts';
 view('isolated');
 draw();
 window.updateCraft?.(p);
}
$('search').oninput=list;$('prompt').oninput=save;
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('prompt').value);$('saveStatus').textContent='Prompt copied — paste it into the chat';}catch(e){$('prompt').focus();$('prompt').select();$('saveStatus').textContent='Press Ctrl+C to copy the selected prompt';}};
$('download').onclick=()=>download(selected.name.replace(/[\\/:*?"<>|]/g,'-')+'-prompt.txt',$('prompt').value);
$('allDrafts').onclick=()=>{save();download('phone-lock-prompts.json',JSON.stringify({version:1,exported:new Date().toISOString(),drafts},null,2),'application/json');};
$('template').onclick=()=>{if(confirm('Replace this part’s draft with the starter prompt?')){$('prompt').value=selected.prompt;save();}};
$('missing').innerHTML=MISSING.map(([t,s])=>`<p><strong>${esc(t)}</strong><br>${esc(s)}</p>`).join('');
function rotate(p,a,z){let t=a*Math.PI/180,x=p[0]-CFG.hingeX,d=p[2]-z;return[CFG.hingeX+x*Math.cos(t)-d*Math.sin(t),p[1],z+x*Math.sin(t)+d*Math.cos(t)];}
const KEYHOLE=['HeadedKeyhole-Y-v1','SidewallKeyhole-Y8-v2','ClosedSidewall-XY-v3','InwardRegular-XY-v4'].includes(CFG.lockRevision);
const LOCK_TRAVEL=CFG.lockTravel||3;
function sliderRetraction(s){return LOCK_TRAVEL/2*(1-Math.cos(Math.PI*s));}
function drivePoint(p,part,s){if(SLIDER){const v=p.slice(),t=Math.max(0,Math.min(1,s));
 if(part.motionRole==='head2'){const dy=sliderRetraction(t);v[1]-=dy;v[0]-=2.3*(1-Math.max(0,Math.min(1,(LOCK_TRAVEL-dy)/.8)));}
 if(part.motionRole==='slider')v[KEYHOLE?1:0]-=sliderRetraction(t);
 if(part.motionRole==='cam'){const a=Math.PI*t,z=v[2]-(CFG.camAxisZ||19);
  if(KEYHOLE){const y=v[1]-CFG.camY;v[1]=CFG.camY+y*Math.cos(a)+z*Math.sin(a);v[2]=(CFG.camAxisZ||19)-y*Math.sin(a)+z*Math.cos(a);}
  else{const x=v[0]-22;v[0]=22+x*Math.cos(a)+z*Math.sin(a);v[2]=(CFG.camAxisZ||19)-x*Math.sin(a)+z*Math.cos(a);}
 }return v;}let v=p.slice(),t=Math.max(0,s-CFG.releaseTravel),role=part.motionRole||'fixed';
 if(role==='bolt'){v[1]+=Math.min(t,CFG.boltSlide);v[2]+=Math.max(0,t-CFG.boltSlide);}
 if(role==='cam')v[1]+=t;
 if(['motor','gear_a','gear_b'].includes(role)){const axes={motor:[CFG.motorX,CFG.motorY,4860],gear_a:[CFG.gearAX,CFG.gearAY,-1620],gear_b:[CFG.gearBX,CFG.gearBY,540]},[cx,cy,deg]=axes[role],a=deg*Math.min(1,t)*Math.PI/180,x=v[0]-cx,y=v[1]-cy;v[0]=cx+x*Math.cos(a)-y*Math.sin(a);v[1]=cy+x*Math.sin(a)+y*Math.cos(a);}
 if(role==='rotor'){const a=-Math.PI*Math.min(1,t),x=v[0]-CFG.rotorX,y=v[1]-CFG.rotorY;v[0]=CFG.rotorX+x*Math.cos(a)-y*Math.sin(a);v[1]=CFG.rotorY+x*Math.sin(a)+y*Math.cos(a);}
 if(role==='screw'){const a=2*Math.PI*t/CFG.screwPitch,x=v[0]-CFG.screwAxisX,z=v[2]-CFG.screwAxisZ;v[0]=CFG.screwAxisX+x*Math.cos(a)-z*Math.sin(a);v[2]=CFG.screwAxisZ+x*Math.sin(a)+z*Math.cos(a);}
 return v;}
function world(p,part,a=angle,s=bolt){let v=drivePoint(p,part,s);a=Math.max(0,Math.min(CFG.openingMax,a));if(part.group==='FrontCover')v=rotate(v,a*CFG.rotationRatio,CFG.axisB);if(part.group!=='FixedCase')v=rotate(v,a*CFG.rotationRatio,CFG.axisA);return v;}
// Per-part selection styles keep purchased materials readable. Weld duplicate
// face vertices before extracting creases, so triangulation diagonals stay hidden.
const highlightCache=new WeakMap();
function highlightStyle(part){
 const n=part.name;
 if(/Wire|Harness|Lead/.test(n))return {type:'wire',color:[.95,.48,.08],width:2.6,crease:.15};
 if(/Screw|Pin|Insert|Shaft|Bolt/.test(n))return {type:'hardware',color:[.72,.35,.94],width:2,crease:.5};
 if(/PCB|Pico|Driver|Charger|OLED|Display/.test(n))return {type:'electronics',color:[0,.68,.82],width:1.8,crease:.7};
 if(/Battery/.test(n))return {type:'battery',color:[.10,.65,.48],width:2,crease:.7};
 return {type:'structure',color:[.08,.52,.95],width:2,crease:.86};
}
function isEmissiveFace(part, index) {
 const range = part.emissiveFaceRange;
 return range && index >= range[0] && index < range[1];
}

function litFaceColor(part, index, rgb, normal, ambient) {
 if (isEmissiveFace(part, index)) return rgb;
 const length = Math.hypot(...normal) || 1;
 let [x, y, z] = normal;
 const diffuse = ambient + (1 - ambient) * Math.abs((.3*x + .4*y + .85*z) / length);
 if (CFG.version !== 'pico-lockbox-pcb') return rgb.map(channel => channel * diffuse);

 // A broad softbox above the left of the camera reflects off dark plastic.
 // Fade its contribution on brighter pigments so printed markings retain contrast.
 const darkWeight = Math.max(0, Math.min(1, (.5 - Math.max(...rgb)) / .25));
 if (!darkWeight) return rgb.map(channel => channel * diffuse);
 const facingLength = z < 0 ? -length : length;
 x /= facingLength;
 y /= facingLength;
 z /= facingLength;
 const key = Math.max(0, -.66*x + .61*y + .44*z);
 const fill = Math.max(0, .76*x - .24*y + .60*z);
 const sheen = Math.max(0, -.39*x + .36*y + .85*z) ** 10;
 const reflection = .035 + .19*key + .04*fill + .17*sheen;
 const lit = .72 + .34*key + .17*fill;
 return rgb.map(channel => {
   const base = channel * diffuse;
   const studio = channel * lit + (1 - channel) * reflection;
   return base + darkWeight * (studio - base);
 });
}
function highlightGeometry(part){
 if(highlightCache.has(part))return highlightCache.get(part);
 const weld=new Map(),ids=part.vertices.map(v=>{const k=v.map(x=>Math.round(x*10000)).join(',');if(!weld.has(k))weld.set(k,weld.size);return weld.get(k);});
 const edges=new Map(),normals=[];
 part.faces.forEach((f,fi)=>{const a=part.vertices[f[0]],b=part.vertices[f[1]],c=part.vertices[f[2]],u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],len=Math.hypot(...n)||1;normals.push(n.map(x=>x/len));
  if(isEmissiveFace(part,fi))return;
  for(let j=0;j<3;j++){const a=f[j],b=f[(j+1)%3],ia=ids[a],ib=ids[b];if(ia===ib)continue;const key=ia<ib?ia+':'+ib:ib+':'+ia;if(!edges.has(key))edges.set(key,{a,b,faces:[]});edges.get(key).faces.push(fi);}
 });
 const style=highlightStyle(part),result={style,edges:[...edges.values()].map(e=>({...e,sharp:e.faces.length!==2||normals[e.faces[0]].reduce((sum,x,i)=>sum+x*normals[e.faces[1]][i],0)<style.crease}))};
 highlightCache.set(part,result);return result;
}
const CAD_VIEWS={front:{label:'Front',direction:[0,-1,0]},back:{label:'Back',direction:[0,1,0]},left:{label:'Left',direction:[-1,0,0]},right:{label:'Right',direction:[1,0,0]},top:{label:'Top',direction:[0,0,1]},bottom:{label:'Bottom',direction:[0,0,-1]}};
// Some product assemblies have the user-facing opening at the positive Y end.
function cadDirection(point){
 if(CFG.cadRightY===-1)return [point[1],-point[0],point[2]];
 return CFG.cadFrontY===1?[-point[0],-point[1],point[2]]:point;
}
for(const face of Object.values(CAD_VIEWS))face.direction=cadDirection(face.direction);
function setCadView(view,direction){const [x,y,z]=direction,len=Math.hypot(x,y,z);view.yaw=Math.abs(x)+Math.abs(y)<1e-9?(CFG.cadRightY===-1?Math.PI/2:0):Math.atan2(-x,-y);view.tilt=Math.asin(z/len);view.fit();}
function orbitCadView(view,dx,dy,sensitivity){
 // Wrap angles rather than clamping at the top/bottom poles.
 const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
 view.yaw=wrap(view.yaw+dx*sensitivity);
 view.tilt=wrap(view.tilt+dy*sensitivity);
}
class ViewCube{
 constructor(view){
  this.view=view;this.host=document.createElement('div');this.host.className='cad-viewcube';this.host.setAttribute('aria-label','View cube');
  this.host.innerHTML='<svg viewBox="0 0 112 104" role="group" aria-label="Click a face to change view"></svg><div class="cube-tools"><button type="button" aria-label="Rotate view left 90 degrees">↶</button><button type="button" aria-label="Isometric view">◇</button><button type="button" aria-label="Rotate view right 90 degrees">↷</button></div><div class="cube-directions" role="group" aria-label="Standard views">'+Object.entries(CAD_VIEWS).map(([k,v])=>'<button type="button" data-direction="'+k+'" aria-label="'+v.label+' view" aria-pressed="false">'+v.label+'</button>').join('')+'</div>';
  view.canvas.parentElement.style.position='relative';view.canvas.parentElement.appendChild(this.host);this.svg=this.host.querySelector('svg');
  const buttons=this.host.querySelectorAll('.cube-tools button');buttons[0].onclick=()=>{view.yaw-=Math.PI/2;view.fit();};buttons[1].onclick=()=>setCadView(view,cadDirection([1,-1,1]));buttons[2].onclick=()=>{view.yaw+=Math.PI/2;view.fit();};
  this.host.querySelectorAll('[data-direction]').forEach(button=>{button.onclick=()=>setCadView(view,CAD_VIEWS[button.dataset.direction].direction);});
  let drag=null,moved=false,face=null;this.svg.onpointerdown=e=>{face=e.target.closest('[data-view]')?.getAttribute('data-view');drag=[e.clientX,e.clientY];moved=false;this.svg.setPointerCapture(e.pointerId);};
  this.svg.onpointermove=e=>{if(!drag)return;const dx=e.clientX-drag[0],dy=e.clientY-drag[1];if(Math.abs(dx)+Math.abs(dy)>2)moved=true;orbitCadView(view,dx,dy,.012);drag=[e.clientX,e.clientY];view.queueCameraFrame();};
  this.svg.onpointerup=e=>{drag=null;if(!moved&&CAD_VIEWS[face])setCadView(view,CAD_VIEWS[face].direction);if(moved){this.blockClick=true;setTimeout(()=>this.blockClick=false,0);}};this.svg.onpointercancel=()=>{drag=null;};
 }
 update(){
  const signature=this.view.kind+':'+this.view.yaw+':'+this.view.tilt;if(signature===this.signature)return;this.signature=signature;
  const v=this.view,ns='http://www.w3.org/2000/svg',make=(tag,attrs)=>{const el=document.createElementNS(ns,tag);for(const [k,val]of Object.entries(attrs))el.setAttribute(k,val);return el;};
  const faces=[['front',[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]]],['back',[[1,1,-1],[-1,1,-1],[-1,1,1],[1,1,1]]],['left',[[-1,1,-1],[-1,-1,-1],[-1,-1,1],[-1,1,1]]],['right',[[1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1]]],['top',[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]],['bottom',[[-1,1,-1],[1,1,-1],[1,-1,-1],[-1,-1,-1]]]];
  const nodes=[];
  for(const [key,coords]of faces){const def=CAD_VIEWS[key],depth=v.project(def.direction)[2];if(depth<.001)continue;const pts=coords.map(p=>v.project(cadDirection(p))),group=make('g',{role:'button',tabindex:0,'aria-label':def.label+' view','data-view':key,class:'cube-face'});const poly=make('polygon',{points:pts.map(p=>(56+p[0]*25)+','+(49-p[1]*25)).join(' '),fill:depth>.99?'#d5e8f1':depth>.6?'#eef5f8':'#dfe8ec'});const text=make('text',{x:56+pts.reduce((a,p)=>a+p[0],0)*6.25,y:53-pts.reduce((a,p)=>a+p[1],0)*6.25,'text-anchor':'middle'});text.textContent=def.label;group.append(poly,text);group.onclick=()=>{if(!this.blockClick)setCadView(v,def.direction);};group.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setCadView(v,def.direction);}};nodes.push(group);}
  this.svg.replaceChildren(...nodes);
  const current=Object.entries(CAD_VIEWS).find(([,d])=>v.project(d.direction)[2]>.9999);this.host.querySelectorAll('[data-direction]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.direction===current?.[0])));
 }
}

// Keep board labels on the original board/pouch when its connector or flying lead extends farther.
const componentBoundsCache=new WeakMap();
function componentBounds(part,name){
 const range=part.componentVertexRanges?.[name];
 if(!range)return part.bounds;
 let cache=componentBoundsCache.get(part);
 if(!cache){cache=new Map();componentBoundsCache.set(part,cache);}
 if(!cache.has(name)){
  const [start,count]=range,b=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
  for(let i=start;i<start+count;i++)for(let axis=0;axis<3;axis++){
   const x=part.vertices[i][axis];b[axis]=Math.min(b[axis],x);b[axis+3]=Math.max(b[axis+3],x);
  }
  cache.set(name,b);
 }
 return cache.get(name);
}
const electronicsNames={ElectronicsCarrier:'Electronics carrier',ElectronicsPicoPCB:'Pico Controller board',ElectronicsMotorDriver:'DRV8838 Motor driver board',ElectronicsChargerPCB:'USB-C Charger board',DisplayOLED14657:'Waveshare 0.91″ OLED',BatteryLiPo:'AKY0638 LiPo battery',MotorBody:'Pololu 992 Gearmotor',ElectronicsInlineFuse:'F1 Fuse (Envelope)',ElectronicsBlockingDiode:'D1 Blocking diode',PositionSensor1:'Position sensor 1 (clearance)',PositionSensor2:'Position sensor 2 (clearance)',BatteryNTC:'Battery temperature probe'};
class ElectronicsLabels{
 constructor(view){this.view=view;this.host=document.createElement('div');this.host.className='electronics-labels';this.host.hidden=true;this.svg=document.createElementNS('http://www.w3.org/2000/svg','svg');this.select=document.createElement('select');this.select.setAttribute('aria-label','Show electronics labels');this.host.append(this.svg,this.select);view.canvas.parentElement.append(this.host);this.select.onchange=()=>{this.signature=null;view.draw();};}
 update(){const v=this.view;this.host.hidden=v.kind!=='electronics';if(this.host.hidden)return;const parts=v.visible(),w=v.canvas.clientWidth,h=v.canvas.clientHeight;if(!w||!h)return;
 if(this.parts!==parts.map(p=>p.name).join('|')){this.parts=parts.map(p=>p.name).join('|');this.select.replaceChildren();const all=document.createElement('option');all.value='';all.textContent='Part name · Overview';this.select.append(all);for(const p of parts){const o=document.createElement('option');o.value=p.name;o.textContent=CFG.layoutRevision==='InvertedPerf29'?partLabel(p):electronicsNames[p.name]||partLabel(p);this.select.append(o);}}
 const sig=[v.yaw,v.tilt,v.zoom,...v.center,v.baseScale,w,h,this.select.value].join(':');if(sig===this.signature)return;this.signature=sig;
 const targets=this.select.value?parts.filter(p=>p.name===this.select.value):parts.filter(p=>electronicsNames[p.name]);
 const make=(tag,attrs)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const[k,val]of Object.entries(attrs))e.setAttribute(k,val);return e;};
 this.svg.setAttribute('viewBox','0 0 '+w+' '+h);this.svg.replaceChildren();
 const shortNames={ElectronicsCarrier:'Electronics carrier',ElectronicsPicoPCB:'Pico',ElectronicsMotorDriver:'DRV8838',ElectronicsChargerPCB:'USB-C Charger board',DisplayOLED14657:'OLED 0.91″',BatteryLiPo:'AKY0638',MotorBody:'Pololu 992',ElectronicsInlineFuse:'F1 Fuse',ElectronicsBlockingDiode:'D1 Diode',PositionSensor1:'Sensor 1',PositionSensor2:'Sensor 2',BatteryNTC:'Temperature probe'};
 for(const p of targets){const b=componentBounds(p,p.name),flip=CFG.orientationRevision==='InwardFaces-v1',z=p.name==='ElectronicsCarrier'?23.55:flip?b[2]-.04:b[5]+.04,x=p.name==='ElectronicsCarrier'?19:(b[0]+b[3])/2,y=p.name==='ElectronicsCarrier'?-65:(b[1]+b[4])/2,scale=v.baseScale*v.zoom;
 const project=q=>{const r=v.project(v.point(q,p));return [(r[0]-v.center[0])*scale+w/2,h/2-(r[1]-v.center[1])*scale,r[2]];};
 const o=project([x,y,z]),a=project([x+(flip?-1:1),y,z]),d=project([x,y-1,z]),normal=project([x,y,z+(flip?-1:1)]);if(normal[2]-o[2]<.08)continue;
 const portrait=CFG.layoutRevision==='InvertedPerf29',full=portrait?partLabel(p):electronicsNames[p.name]||partLabel(p),text=portrait?full.split(' · ')[0]:shortNames[p.name]||full;
 const chars=[...text].reduce((n,c)=>n+(c.charCodeAt(0)>255?1:.58),0),size=Math.min(13,Math.max(6,(b[3]-b[0])*.84*scale/Math.max(chars,1)));
 const sx=(a[0]-o[0])/scale,sy=(a[1]-o[1])/scale,tx=(d[0]-o[0])/scale,ty=(d[1]-o[1])/scale;
 const group=make('g',{transform:'matrix('+[sx,sy,tx,ty,o[0],o[1]].join(' ')+')'});
 const width=chars*size+6;group.append(make('rect',{x:-width/2,y:-size*.68,width,height:size*1.4,rx:2,fill:'#152d25dd'}));
 const label=make('text',{x:0,y:0,'text-anchor':'middle','dominant-baseline':'central','font-size':size,'font-weight':600,fill:'#ffffff'});label.textContent=text;const title=make('title',{});title.textContent=full;group.append(label,title);this.svg.append(group);
 }

 }
}

function cadProgram(gl, vertexSource, fragmentSource) {
 const compile=(type,source)=>{
  const shader=gl.createShader(type);
  gl.shaderSource(shader,source);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
  return shader;
 };
 const program=gl.createProgram();
 gl.attachShader(program,compile(gl.VERTEX_SHADER,vertexSource));
 gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragmentSource||'precision mediump float;varying vec3 col;uniform float opacity;void main(){gl_FragColor=vec4(col,opacity);}'));
 gl.bindAttribLocation(program,0,'position');gl.bindAttribLocation(program,1,'color');
 gl.bindAttribLocation(program,2,'normal');
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 return program;
}

// Keep assembled positions, pigments and flat facet normals in GPU memory
// while the camera moves. The light matches litFaceColor() for the Pico drawer.
class OpaqueDrawerBuffer {
 constructor(gl) {
  this.program=cadProgram(gl,`
   attribute vec3 position, color, normal;
   uniform mat3 rotation;
   uniform vec3 center, clipScale;
   varying vec3 col;
   void main() {
    gl_Position=vec4((rotation*position-center)*clipScale,1.);
    col=color;
    if(dot(normal,normal)>0.) {
     vec3 n=normalize(rotation*normal);
     float diffuse=.52+.48*abs(dot(n,vec3(.3,.4,.85)));
     if(n.z<0.) n=-n;
     float key=max(0.,dot(n,vec3(-.66,.61,.44)));
     float fill=max(0.,dot(n,vec3(.76,-.24,.60)));
     float sheen=pow(max(0.,dot(n,vec3(-.39,.36,.85))),10.);
     float reflection=.035+.19*key+.04*fill+.17*sheen;
     vec3 studio=color*(.72+.34*key+.17*fill)+(1.-color)*reflection;
     col=mix(color*diffuse,studio,clamp((.5-max(color.r,max(color.g,color.b)))*4.,0.,1.));
    }
   }`);
  this.rotation=gl.getUniformLocation(this.program,'rotation');
  this.center=gl.getUniformLocation(this.program,'center');
  this.scale=gl.getUniformLocation(this.program,'clipScale');
  gl.useProgram(this.program);
  gl.uniform1f(gl.getUniformLocation(this.program,'opacity'),1);
  this.buffer=gl.createBuffer();
 }
 upload(view, parts) {
  const gl=view.gl;
  this.vertexCount=3*parts.reduce((sum,p)=>sum+p.faces.length,0);
  const data=new Float32Array(this.vertexCount*9);
  this.pickParts=[];
  this.ranges=view.rigidParts ? [] : null;
  let at=0;
  for(const part of parts) {
   // The e-paper assembly has rigid bodies. Keep vertices in local coordinates.
   if(this.ranges)this.ranges.push({part,start:at/9,count:part.faces.length*3});
   const points=this.ranges ? part.vertices : part.vertices.map(vertex=>view.point(vertex,part));
   if(view.buttonControls) {
    const bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
    for(const point of points)for(let k=0;k<3;k++){
     bounds[k]=Math.min(bounds[k],point[k]);bounds[k+3]=Math.max(bounds[k+3],point[k]);
    }
    this.pickParts.push({part,points,corners:fitVertices({bounds})});
   }
   for(let i=0;i<part.faces.length;i++){
    const [ia,ib,ic]=part.faces[i], a=points[ia], b=points[ib], c=points[ic];
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2];
    const vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    const normal=isEmissiveFace(part,i)?[0,0,0]:[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];
    for(const p of [a,b,c]) {
     data.set(p,at);data.set(part.colors[i],at+3);data.set(normal,at+6);at+=9;
    }
   }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
 }
 draw(view,w,h) {
  const gl=view.gl, scale=view.baseScale*view.zoom;
  gl.useProgram(this.program);gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
  gl.enableVertexAttribArray(2);
  for(let i=0;i<3;i++)gl.vertexAttribPointer(i,3,gl.FLOAT,false,36,i*12);
  const cy=Math.cos(view.yaw),sy=Math.sin(view.yaw),ct=Math.cos(view.tilt),st=Math.sin(view.tilt);
  gl.uniformMatrix3fv(this.rotation,false,[cy,sy*st,-sy*ct,-sy,cy*st,-cy*ct,0,ct,st]);
  gl.uniform3fv(this.center,view.center);gl.uniform3f(this.scale,scale*2/w,scale*2/h,-1/1200);
  if(this.ranges){
   // Transform the local basis using the same joint math as the part inspector.
   for(const {part,start,count} of this.ranges){
    const project=p=>view.project(view.point(p,part));
    const origin=project([0,0,0]);
    const axes=[[1,0,0],[0,1,0],[0,0,1]].flatMap(v=>project(v).map((x,i)=>x-origin[i]));
    gl.uniformMatrix3fv(this.rotation,false,axes);
    gl.uniform3fv(this.center,view.center.map((x,i)=>x-origin[i]));
    gl.drawArrays(gl.TRIANGLES,start,count);
   }
  }else gl.drawArrays(gl.TRIANGLES,0,this.vertexCount);
  gl.disableVertexAttribArray(2);view.bindProjectedBuffer();
  for(const item of this.pickParts) {
   view.cachePickMesh(item.part,item.corners.map(v=>view.project(v)),item.points);
  }
 }
}

class ModelView{
 constructor(id,kind,tag,options){this.canvas=$(id);this.kind=kind;this.tag=$(tag);this.yaw=-.45;this.tilt=.85;this.zoom=1;this.center=[0,0];this.depth=0;this.baseScale=1;this.drag=null;this.gl=kind==='print'&&!options?.webgl?null:this.canvas.getContext('webgl',{antialias:true});
 const gl=this.gl;if(gl){
  this.projectedProgram=cadProgram(gl,'attribute vec3 position;attribute vec3 color;varying vec3 col;void main(){gl_Position=vec4(position,1.0);col=color;}');
  this.buffer=gl.createBuffer();gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1);this.bindProjectedBuffer();
  this.opacityUniform=gl.getUniformLocation(this.projectedProgram,'opacity');gl.uniform1f(this.opacityUniform,1);gl.enable(gl.DEPTH_TEST);
 }
 const c=this.canvas;this.bindModelPointer();c.addEventListener('wheel',e=>{e.preventDefault();this.zoom=Math.max(.3,Math.min(6,this.zoom*Math.exp(-e.deltaY*.001)));this.queueCameraFrame(false);},{passive:false});new ResizeObserver(()=>this.fit(false)).observe(c);if(c.parentElement && kind!=='print'){this.navigation=new ViewCube(this);this.labels=new ElectronicsLabels(this);}
 }
 bindProjectedBuffer(){
  const gl=this.gl;
  gl.useProgram(this.projectedProgram);gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
 }
 queueCameraFrame(refit=true){
  this.refitCamera ||= refit;
  if(this.pendingFit)return;
  this.pendingFit=true;
  requestAnimationFrame(()=>{
   this.pendingFit=false;
   const refit=this.refitCamera;
   this.refitCamera=false;
   this.cameraOnly=true;
   try {if(refit)this.fit(false);else this.draw();}
   finally {this.cameraOnly=false;}
   if(this.drewMotionMesh){
    clearTimeout(this.detailTimeout);
    this.detailTimeout=setTimeout(()=>{if(this.drewMotionMesh)this.draw();},100);
   }
  });
 }
 bindModelPointer(){
  const c=this.canvas;
  let gesture=null;
  const finish=(e,commit)=>{
   if(!gesture || gesture.pointer!==e.pointerId)return;
   const {button,controls,startX,startY}=gesture;
   gesture=null;
   if(button!=null){
    const distance=Math.hypot(e.clientX-startX,e.clientY-startY);
    const activate=commit && controls===this.buttonControls && distance<=5 &&
      (distance===0 || this.pickButton(e.clientX,e.clientY)===button);
    controls.release(button,activate);
   }
  };
  c.onpointerdown=e=>{
   if(gesture){finish({pointerId:gesture.pointer},false);return;}
   if(e.isPrimary===false)return;
   const controls=this.buttonControls;
   const button=e.button===0?this.pickButton(e.clientX,e.clientY):null;
   gesture={pointer:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,button,controls};
   c.setPointerCapture(e.pointerId);
   if(button!=null)controls.press(button);
  };
  c.onpointermove=e=>{
   if(!gesture){
    if(this.buttonControls && e.pointerType!=='touch')c.style.cursor=this.pickButton(e.clientX,e.clientY)!=null?'pointer':'';
    return;
   }
   if(gesture.pointer!==e.pointerId)return;
   if(gesture.button!=null){
    if(Math.hypot(e.clientX-gesture.startX,e.clientY-gesture.startY)<=5)return;
    gesture.controls.release(gesture.button,false);
    gesture.button=null;c.style.cursor='';
   }
   orbitCadView(this,e.clientX-gesture.x,e.clientY-gesture.y,.008);
   gesture.x=e.clientX;gesture.y=e.clientY;
   this.queueCameraFrame();
  };
  c.onpointerup=e=>finish(e,true);
  c.onpointercancel=c.onlostpointercapture=e=>finish(e,false);
  c.onpointerleave=()=>{if(this.buttonControls)c.style.cursor='';};
 }
 cachePickMesh(part,points,worldPoints){
  if(!this.buttonControls || !points.length)return;
  let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
  for(const [x,y] of points){
   left=Math.min(left,x);right=Math.max(right,x);bottom=Math.min(bottom,y);top=Math.max(top,y);
  }
  this.pickMeshes.push({part,points:worldPoints?null:points,worldPoints,left,right,bottom,top});
 }
 pickButton(clientX,clientY){
  if(!this.buttonControls || !this.pickMeshes?.length)return null;
  const c=this.canvas,rect=c.getBoundingClientRect(),scale=this.baseScale*this.zoom;
  if(!rect.width || !rect.height || !scale)return null;
  const x=this.center[0]+((clientX-rect.left)/rect.width-.5)*c.clientWidth/scale;
  const y=this.center[1]+(.5-(clientY-rect.top)/rect.height)*c.clientHeight/scale;
  const candidates=this.pickMeshes.filter(m=>x>=m.left && x<=m.right && y>=m.bottom && y<=m.top);
  if(!candidates.some(m=>this.buttonControls.idFor(m.part)!=null))return null;
  let nearest=-Infinity,button=null;
  for(const mesh of candidates){
   const {part}=mesh,points=mesh.points??=mesh.worldPoints.map(v=>this.project(v));
   for(let index=0;index<part.faces.length;index++){
    const [i,j,k]=part.faces[index],a=points[i],b=points[j],d=points[k];
    const bx=b[0]-a[0],by=b[1]-a[1],dx=d[0]-a[0],dy=d[1]-a[1],area=bx*dy-by*dx;
    if(Math.abs(area)<1e-10)continue;
    const u=((x-a[0])*dy-(y-a[1])*dx)/area,v=(bx*(y-a[1])-by*(x-a[0]))/area;
    if(u<0 || v<0 || u+v>1)continue;
    const z=a[2]+u*(b[2]-a[2])+v*(d[2]-a[2]);
    if(z>nearest){nearest=z;button=this.buttonControls.idFor(part,index)??null;}
   }
  }
  return button;
 }
 visible(){
  if(this.focusParts)return this.focusParts;
  if(this.kind==='window')return PARTS.filter(p=>p.name==='LidShellFit'||p.name==='ClearWindow'||p.name.startsWith('Display'));
  if(this.kind==='board')return PARTS.filter(p=>/^(Electronics|Display|PerfMountScrew)/.test(p.name));
  if(this.studyParts)return this.studyParts;if(SLIDER&&['lock','gears'].includes(this.kind))return PARTS.filter(p=>mechanismNames.has(p.name));if(this.kind==='electronics')return PARTS.filter(p=>/^(Electronics|Display|Controller|Battery|MotorWire|Sensor|PositionSensor)/.test(p.name)||['MainPCB','MotorBody','MotorGearbox','LockMotorCan','LockMotorShaft'].includes(p.name));return this.kind==='full'?PARTS:this.kind==='gears'?PARTS.filter(p=>p.name.startsWith('Lock')&&!['LockHousing','LockGearCarrierPlate','LockMotorCan','LockMotorFrontCap','LockMotorRearCap'].includes(p.name)):this.kind==='lock'?PARTS.filter(p=>p.name.startsWith('Lock')):this.kind==='electronics'?PARTS.filter(p=>p.name.startsWith('Electronics')||['LockMotorCan','LockMotorShaft'].includes(p.name)):(selected.parts||[selected]);}
 point(v,p,a=angle,s=bolt){
  if(p.track && this.usesPlacementDraft)v=[v[0],v[1]+p.trackY-p.y,v[2]];
  if(this.pressedCap===p)v=[v[0],v[1],v[2]-.65];
  if(this.usesPlacementDraft && p.layoutOffset)v=[v[0]+p.layoutOffset[0],v[1]+p.layoutOffset[1],v[2]];
  // Inspect the lid in its own coordinates without moving the actual hinge.
  const q=this.lidFrame||this.kind==='trial'?drivePoint(v,p,s):['isolated','window','board','print'].includes(this.kind)?v:['lock','electronics','gears'].includes(this.kind)?world(v,p,0,s):world(v,p,a,s);
  if(p.mountOffset && this.kind==='full' && this.usesPlacementDraft)q[1]+=p.mountOffset;
  return this.kind==='electronics'&&CFG.orientationRevision==='InwardFaces-v1'?[-q[0],q[1],-q[2]]:q;
 }
 project(v){let[x,y,z]=v,a=x*Math.cos(this.yaw)-y*Math.sin(this.yaw),b=x*Math.sin(this.yaw)+y*Math.cos(this.yaw);return[a,b*Math.sin(this.tilt)+z*Math.cos(this.tilt),-b*Math.cos(this.tilt)+z*Math.sin(this.tilt)];}
 fit(resetZoom=true){
  if(resetZoom)this.zoom=1;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const poses=this.kind==='full'&&!this.closedFraming&&!this.lidFrame?[0,45,90,135,180]:[0];
  const parts=this.framingParts || this.visible();
  for(const a of poses)for(const s of [0,STROKE])for(const p of parts)for(const v of fitVertices(p)){
   const q=this.project(this.point(v,p,a,s));
   for(let i=0;i<3;i++){min[i]=Math.min(min[i],q[i]);max[i]=Math.max(max[i],q[i]);}
  }
  this.center=min.map((v,i)=>(v+max[i])/2);
  // On narrow screens the view cube becomes a row above the module.
  const cube=this.navigation?.host;
  const inset=(this.focusPaper||this.driveCamera) && cube && getComputedStyle(cube).display==='flex' ? cube.offsetTop+cube.offsetHeight : 0;
  this.baseScale=.78*Math.min(this.canvas.clientWidth/Math.max(1,max[0]-min[0]),Math.max(1,this.canvas.clientHeight-inset)/Math.max(1,max[1]-min[1]));
  if(inset && this.baseScale)this.center[1]+=inset/(2*this.baseScale*this.zoom);
  this.draw();
 }
 reset(){
  if(this.driveCamera){
   [this.yaw,this.tilt]=this.driveCamera;
  }else if(prototypeDrive && this.kind==='isolated' && selected.name==='MotorTailPCB'){
   this.yaw=-2.08;this.tilt=.32;
  }else if(this.focusStrips || (CFG.prototypeModel && this.kind==='isolated' && /^DisplayStrip/.test(selected.name))){
   this.yaw=0;this.tilt=.85;
  }else if(portraitLayout&&['window','board','full'].includes(this.kind)){
   this.yaw=-.10;this.tilt=1.34;
  }else{
   this.yaw=['lock','gears'].includes(this.kind)?-.35:-.45;
   this.tilt=['lock','gears'].includes(this.kind)?1.05:.85;
  }
  this.fit();
 }
 draw(){this.pickMeshes=[];this.navigation?.update();this.labels?.update();this.tag.textContent=!this.gl?'Static preview · WebGL unavailable':this.kind==='window'?(CFG.tracks?'Lid exterior · E-paper opening':'Lid exterior · Clear window'):this.kind==='board'?'Perfboard · Component side':this.studyParts?(this.studyTitle||'Slider15 · FIT0302 / e-Paper'):this.kind==='full'?(shellTransparent?'FULL PRODUCT · TRANSPARENT SHELL':'Complete case · Outline indicates the selected part'):this.kind==='gears'?(SLIDER?'ECCENTRIC CAM · '+LOCK_TRAVEL+' mm SLIDER':'27:1 · THREE-STAGE GEAR DRIVE'):this.kind==='lock'?'LOCK · OPEN SURFACE VIEW':this.kind==='electronics'?'PCB · MOTOR · WIRING ALLOCATIONS':(selected.parts?selected.title+' · '+selected.parts.length+' parts':selected.id+' · '+selected.name);if(!this.gl){
  const poster=portraitLayout&&(this.kind==='board'?'board':['window','full'].includes(this.kind)?'window':'');
  if(this.canvas.dataset){
   if(poster)this.canvas.dataset.poster=poster;
   else delete this.canvas.dataset.poster;
  }
  this.tag.textContent=poster?'Static preview · '+(poster==='board'?'Perfboard component side':'Lid window'):'3D view requires WebGL';
  return;
 }
 if(this.canvas.dataset?.poster)delete this.canvas.dataset.poster;
 const gl=this.gl,c=this.canvas,w=c.clientWidth,h=c.clientHeight,d=Math.min(devicePixelRatio||1,2);if(!w||!h)return;if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d);}gl.viewport(0,0,c.width,c.height);if(this.transparentBackground)gl.clearColor(0,0,0,0);else gl.clearColor(.902,.922,.886,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);const verts=[],translucent=[],selectionEdges=[],scale=this.baseScale*this.zoom;gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1f(this.opacityUniform,1);
 let remaining=this.visible(), retainedTriangles=0;
 const paper=CFG.tracks&&this.usesPlacementDraft&&remaining.find(p=>p.name==='DisplayActive');
 const paperBoard=CFG.prototypeModel&&CFG.tracks&&remaining.find(p=>p.name==='DisplayEPaper29');
 if(this.retainOpaqueGeometry){
  const solid=[], overlay=[];
  for(const part of remaining){
   const outlined=this.kind==='full' && (!this.rigidParts || selected.name!=='assembly:product') && (part===selected || selected.parts?.includes(part));
   if(!outlined && this.partOpacity(part)===1 && part.colors?.length===part.faces.length)solid.push(part);
   else overlay.push(part);
  }
  if(solid.length){
   const batch=this.opaqueDrawerBuffer ||= new OpaqueDrawerBuffer(gl);
   const reuse=this.rigidParts
    ? batch.ranges?.length===solid.length && solid.every((p,i)=>batch.ranges[i].part===p)
    : this.cameraOnly;
   if(!reuse || !batch.vertexCount)batch.upload(this,solid);
   batch.draw(this,w,h);
   retainedTriangles=batch.vertexCount/3;
  }else if(this.opaqueDrawerBuffer)this.opaqueDrawerBuffer.vertexCount=0;
  remaining=overlay;
 }
 for(const part of remaining){const customOpacity=CFG.layoutRevision==='InvertedPerf29'&&part.name==='ClearWindow' ? .22 : this.studyParts && part.name==='DisplayInnerLens' ? .22 : this.studyParts && part.name==='DisplayRoofSection' ? .20 : this.partOpacity?.(part);const transparent=customOpacity!==undefined?customOpacity<.999:(shellTransparent&&part.name==='ElectronicsCarrier')||this.transparentPart?.(part)||(this.kind==='full'&&((shellTransparent&&shellNames.has(part.name))||part.name==='ClearWindow'));const p=part.vertices.map(v=>this.project(this.point(v,part)));if(customOpacity!==0)this.cachePickMesh(part,p);let rgb=part.kind==='phone'?[.16,.22,.2]:part.kind==='bolt'?[.95,.52,.12]:part.group==='FrontCover'?[.67,.72,.62]:part.group==='HingeBridge'?[.35,.52,.57]:[.40,.56,.47];if(part.kind==='display')rgb=[.26,.44,.34];if(['cam','rotor'].includes(part.motionRole))rgb=[.25,.6,.75];if(part.motionRole==='gear_a')rgb=[.87,.65,.24];if(part.motionRole==='gear_b')rgb=[.68,.42,.2];if(part.motionRole==='motor')rgb=[.73,.44,.25];if(part.motionRole==='bolt')rgb=[.95,.52,.12];if(part.name.includes('Reference')&&part.name.startsWith('Lock'))rgb=[.5,.43,.64];if(part.name==='ElectronicsPCB')rgb=[.1,.55,.3];if(part.name.includes('WirePlus'))rgb=[.85,.13,.1];if(part.name.includes('WireMinus'))rgb=[.13,.16,.19];if(part.name==='ElectronicsBatteryReference')rgb=[.3,.42,.62];if(part.name.startsWith('Electronics')&&part.name.includes('Connector'))rgb=[.85,.85,.75];if(['ElectronicsMCU','ElectronicsMotorDriver','ElectronicsPower'].includes(part.name))rgb=[.16,.18,.2];
 for (const [faceIndex, face] of part.faces.entries()) {
  if (part.colors?.[faceIndex]) rgb = part.colors[faceIndex];
  if (this.kind === 'lock' && ['LockHousing','LockKeeper'].includes(part.name) &&
      face.every(i => part.vertices[i][0] < CFG.lockX - .001)) continue;
  const triangle = face.map(i => p[i]);
  const u = triangle[1].map((x,i) => x - triangle[0][i]);
  const v = triangle[2].map((x,i) => x - triangle[0][i]);
  const normal = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]];
  const color = litFaceColor(part, faceIndex, rgb, normal, .52);
  const dest = transparent ? [] : verts;
  for (const q of triangle) {
   dest.push((q[0]-this.center[0])*scale*2/w, (q[1]-this.center[1])*scale*2/h,
             -(q[2]-this.center[2])/1200, ...color);
  }
  if (transparent) translucent.push({depth:(triangle[0][2]+triangle[1][2]+triangle[2][2])/3,
                                     data:dest, opacity:customOpacity??this.previewOpacity??shellOpacity});
 }
 for(const mark of this.panelMarks?.get(part.name)||[]){
  for(const i of [0,1,2,0,2,3]){
   const q=this.project(this.point(mark.quad[i],part));
   verts.push((q[0]-this.center[0])*scale*2/w,(q[1]-this.center[1])*scale*2/h,-(q[2]-this.center[2])/1200,...mark.ink);
  }
 }
 if(this.kind==='full'&&(!this.rigidParts || selected.name!=='assembly:product')&&(part===selected||selected.parts?.includes(part))){
  const hg=highlightGeometry(part),facing=part.faces.map(f=>{const a=p[f[0]],b=p[f[1]],c=p[f[2]];return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);});
  if(hg.style.type==='wire'&&part.routePoints?.length){const pts=part.routePoints.map(v=>this.project(this.point(v,part)));for(let i=1;i<pts.length;i++)selectionEdges.push([pts[i-1],pts[i],hg.style]);}
  else for(const e of hg.edges){const silhouette=e.faces.length===2&&facing[e.faces[0]]*facing[e.faces[1]]<0;if((hg.style.type!=='wire'&&e.sharp)||silhouette||e.faces.length===1)selectionEdges.push([p[e.a],p[e.b],hg.style]);}
 }
 }
 if(verts.length){
  gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLES,0,verts.length/6);
 }
 this.lastDraw={opaqueTriangles:retainedTriangles+verts.length/18,transparentTriangles:translucent.length};
 if(paper)drawPaperFace(this,paper,angle>.01?'Lid open':bolt<.001?'Locked':bolt>.999?'Unlocked':'Moving',w,h,scale);
 if(paperBoard)drawPaperFace(this,paperBoard,null,w,h,scale);
 if(translucent.length){
   translucent.sort((a,b)=>a.depth-b.depth);const glass=new Float32Array(translucent.length*18);translucent.forEach((t,i)=>glass.set(t.data,i*18));
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.uniform1f(this.opacityUniform,this.previewOpacity??shellOpacity);
   gl.bufferData(gl.ARRAY_BUFFER,glass,gl.DYNAMIC_DRAW);for(let start=0;start<translucent.length;){let end=start+1;while(end<translucent.length&&translucent[end].opacity===translucent[start].opacity)end++;
   gl.uniform1f(this.opacityUniform,translucent[start].opacity);gl.drawArrays(gl.TRIANGLES,start*3,(end-start)*3);start=end;}
   gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1f(this.opacityUniform,1);
 }
 if(selectionEdges.length){
  const lines=[];
  for(const [a,b,style] of selectionEdges){const dx=(b[0]-a[0])*scale,dy=(b[1]-a[1])*scale,len=Math.hypot(dx,dy);if(len<.2)continue;const ox=-dy/len*style.width/2,oy=dx/len*style.width/2;
   const v=(q,x,y)=>[(q[0]-this.center[0])*scale*2/w+x*2/w,(q[1]-this.center[1])*scale*2/h+y*2/h,-(q[2]-this.center[2])/1200-.000035,...style.color];
   const aa=v(a,ox,oy),ab=v(a,-ox,-oy),ba=v(b,ox,oy),bb=v(b,-ox,-oy);lines.push(...aa,...ab,...ba,...ba,...ab,...bb);
  }
  gl.depthMask(false);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(lines),gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLES,0,lines.length/6);gl.depthMask(true);
 }

 }
}
const productView=CFG.viewerOnly?null:new ModelView('viewer','full','viewtag'),partView=CFG.viewerOnly?null:new ModelView('partViewer','isolated','partViewtag');
const showSelectedMaterial=CFG.viewerOnly?null:window.mountPartMaterials?.(()=>PARTS,partLabel);
if(productView && CFG.directMounts){
 productView.rigidParts=productView.retainOpaqueGeometry=true;
 productView.partOpacity=p=>p.name==='ClearWindow' ? .22 : shellTransparent && shellNames.has(p.name) ? shellOpacity : 1;
 const toolbar=$('reset').parentElement;
 const picker=document.createElement('select');
 picker.setAttribute('aria-label','Assembly focus');
 const overview=CFG.tracks?`Waveshare 2.9″ · 5 open nut tracks · ${CFG.trackPitch} mm spacing`:'27 M2.5 screws · tapped mounts';
 const hingeInfo=CFG.prototypeModel?'Ø3 mm single-head pin · Ø3.30 mm bore · M2.5 × 5 mm screws':'Ø3 mm barrels · 3 mm lid screws · 4 mm base screws';
 const gripViews=CFG.prototypeModel && CFG.tracks ? [
  ['Phone + grip',/^(RearShellFit|PhoneReference|TPU|LockKeeper)/,'Blue marks the active display · 1.74 mm to the grips',-.06,1.34,'1'],
  ['USB-C + audio',/^(RearShellFit|PhoneReference|TPU|LockKeeper)/,'13 × 7 mm USB-C opening · 10 audio ports',0,0,'ports'],
  ['TPU grip only',/^TPU/,'TPU 95A · Two end grips and a 0.50 mm pad',-.16,.92,'only']
 ]:[];
 const groups=[
  ['Full assembly',null,overview],
  ...gripViews,
  ['Long hinge',/^(LowerHinge|LowerPinA|LidHinge(Bracket|Screw)1)/,hingeInfo,-1.32,.42],
  ['Short hinge',/^(UpperHinge|UpperPinA|LidHinge(Bracket|Screw)2)/,hingeInfo,-1.32,.42],
  ...(CFG.prototypeModel?[['Pins + stopper',/PinA$|HingeGuard|HingePinGuard|HingeBracket/,'Both heads face the center stopper · 0.35 mm travel',1.38,.36]]:[]),
  ['All fasteners',/Screw|PinA|TestNut|TopNut|BoardStud|DisplayTrackNut/,CFG.tracks?'M2 display screws · M2.5 mounts · 2 smooth pivot pins':'M2.5 screws · 2 smooth pivot pins'],
  ['Latch receiver',/^LockKeeper/,'2 × M2.5 × 4 mm · tapped latch receiver',-1.2,.25]
 ];
 const displayMountParts=/^(Display|LidShellFit|BoardStud|TopNut|MotorSaddle|LockGuideTrack|ElectronicsPerfboard)/;
 const moduleParts=/^Display(?!Tray|Strip|Screw|Track)/;
 const rearParts=/^Display(?!Tray|Strip|Screw|Track|SPIPlug|SPICable)/;
 // The two boards and plugs are native lid parts. Reuse those same meshes
 // in each close-up so the assembly, inspector and downloads stay aligned.
 const motor=/^Motor(Body|OutputShaft|TailPCB)$/;
 const phBoard=/^MotorTailPCB$/, phController=/^ElectronicsMotorPH$/;
 const phFit=/^(MotorBody|MotorOutputShaft|MotorTailPCB|ElectronicsMotorPH|PHMotorHarness)$/;
 const lidViews=new Map(prototypeDrive ? [
  [displayMountParts,'display'],[displaySupportParts,'strips'],[moduleParts,'epaper'],[rearParts,'epaper-back'],
  [motor,'motor'],[phBoard,'motor-pcb'],[phController,'motor-controller'],[phFit,'motor-fit']
 ] : []);
 if(CFG.tracks)groups.push(
  ['Display and mounts',displayMountParts,CFG.prototypeModel?'12 M2.5 top nuts · 4 display · 4 board · 4 drive':'12 M2.5 top nuts · 4 tray · 4 board · 4 drive'],
  ['E-paper module',moduleParts,'Waveshare 12956 · 296 × 128 · Clock and lock preview',0,Math.PI/2],
  ...(CFG.prototypeModel?[['E-paper rear PCB',rearParts,'Cable unplugged · Approximate component positions',-1.92,-2.21]]:[]),
  CFG.prototypeModel
   ? ['Display strips',displaySupportParts,'2 horizontal PETG strips · 4 × M2 × 6 mm for the PCB · 4 × M2.5 × 8 mm for the lid',0,.85]
   : ['Display tray',displaySupportParts,'4 × M2 × 6 mm for the display · 4 × M2.5 × 8 mm for the tray',-.42,.84]
 );
 if(prototypeDrive)groups.push(
  ['Motor · JST-PH',motor,'FIT0302 · 30:1 · 3 mm D-shaft · 2-pin socket',-2.56,.43],
  ['Motor tail PCB',phBoard,'8.4 × 24.5 mm · 2 mm pitch · C4 100 nF',-2.08,.32],
  ['Controller JST PCB',phController,'10 × 13.5 mm · Four posts on the perfboard',-.39,.86],
  ['Motor + cable',phFit,'FIT0302 · Two JST-PH boards · Removable lead',-.27,1.07]
 );
 for(const [i,[label]] of groups.entries())picker.add(new Option(label,i));
 const info=document.createElement('span');
 info.className='joint-summary';
 function motorLinks(pattern){
  function link(label,href){
   const a=document.createElement('a');
   a.textContent=label;a.href=href;
   info.append(' · ',a);
   return a;
  }
  function switchTo(label,part){
   const next=new URL(location.href);
   next.searchParams.set('focus',lidViews.get(part));
   link(label,next).onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    picker.selectedIndex=groups.findIndex(group=>group[1]===part);focus();
   };
  }
  if(pattern===motor||pattern===phFit)switchTo('Tail PCB',phBoard);
  if(pattern===phFit)switchTo('Controller PCB',phController);
  else switchTo('Show cable',phFit);
  const [label,file]=pattern===phFit ? ['Drive STEP','motor-tail/SlideLock-Motor-Drive.step'] :
   pattern===phController ? ['Controller ZIP','motor-ph/SlideLock-Motor-PH-R1.zip'] :
    ['Tail PCB ZIP','motor-tail/SlideLock-Motor-Tail-R1.zip'];
  link(label,'../output/cad/prototype/'+file+'?v=drive1').download='';
  link('Wiring','?version=prototype&view=wiring#model');
 }
 function focus(){
  const [,pattern,summary,yaw=-.10,tilt=1.34,grip]=groups[Number(picker.value)];
  productView.focusParts=pattern?PARTS.filter(p=>pattern.test(p.name)):null;
  const lidView=lidViews.get(pattern);
  productView.driveCamera=lidView?.startsWith('motor')?[yaw,tilt]:null;
  productView.focusStrips=lidView==='strips';
  productView.focusPaper=lidView==='epaper'||lidView==='epaper-back';
  productView.lidFrame=!!lidView;
  productView.navigation.host.classList.toggle('lid-frame',productView.lidFrame);
  info.textContent=productView.lidFrame?'Camera follows lid · '+summary:summary;
  productView.yaw=yaw;productView.tilt=tilt;
  if(gripViews.length){
   const url=new URL(location.href);
   if(lidView)url.searchParams.set('focus',lidView);
   else if([...lidViews.values()].includes(url.searchParams.get('focus')))url.searchParams.delete('focus');
   if(lidView==='strips')appendDisplayStripDownloads(info);
   if(productView.focusPaper){
    const rear=lidView==='epaper-back';
    const flip=document.createElement('a');
    const target=new URL(url);
    target.searchParams.delete('grip');
    target.searchParams.set('focus',rear?'epaper':'epaper-back');
    flip.href=target;
    flip.textContent=rear?'Show display':'Show rear PCB';
    flip.onclick=e=>{
     if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
     e.preventDefault();
     picker.selectedIndex=groups.findIndex(group=>group[1]===(rear?moduleParts:rearParts));
     focus();
    };
    info.append(' · ',flip);
   }
   const canvas=productView.canvas;
   const landscape=canvas.clientWidth ? canvas.clientWidth>canvas.clientHeight : innerWidth>innerHeight;
   if(landscape && grip && grip!=='ports')productView.yaw-=Math.PI/2;
   if(!landscape && lidView==='epaper-back')productView.yaw=-.14;
   if(grip){
    url.searchParams.set('grip',grip);
    const link=document.createElement('a');
    link.download=grip==='only'?'Phone-grip-TPU.zip':'Phone-access-kit.zip';
    link.href='../output/cad/prototype/'+link.download+'?v=access2';
    link.textContent=grip==='only'?'TPU kit · ZIP':'Base + TPU · ZIP';
    info.append(' · ',link);
   }else url.searchParams.delete('grip');
   history.replaceState(null,'',url);
  }
  if(pattern===displaySupportParts && !CFG.prototypeModel){
   const link=document.createElement('a');
   link.href='../output/cad/slider15/test-lid/DisplayTray.stl';
   link.download='DisplayTray.stl';link.textContent='Tray STL';
   info.append(' · ',link);
  }
  if(productView.driveCamera)motorLinks(pattern);
  if(lidView==='display')setCadView(productView,CAD_VIEWS.front.direction);
  else productView.fit();
 }
 info.textContent=overview;
 picker.onchange=focus;
 toolbar.prepend(picker);
 toolbar.append(info);
 if(window.mountTrackControls)mountTrackControls(toolbar,picker,productView,info);
 else if(!CFG.tracks){
  const variant=document.createElement('a');
  const target=new URL(location.href);target.searchParams.set('lid','tracks');
  variant.href=target;variant.textContent='Test lid';toolbar.insertBefore(variant,info);
 }
 $('modelViewMode').addEventListener('click',()=>{if(picker.selectedIndex){picker.selectedIndex=0;focus();}});
 $('partsInspectorMode').addEventListener('click',()=>{if(picker.selectedIndex){picker.selectedIndex=0;focus();}});
 const query=new URLSearchParams(location.search);
 const initialView=groups.find(group=>lidViews.get(group[1])===query.get('focus'))
  || gripViews.find(group=>group[5]===query.get('grip'));
 if(initialView){
  if(initialView[1]===displayMountParts)shellTransparent=true;
  picker.selectedIndex=groups.indexOf(initialView);
  requestAnimationFrame(focus);
 }
}
if(productView)productView.usesPlacementDraft=partView.usesPlacementDraft=portraitLayout;
// Ink follows the original cap and LCD faces through the lid's hinge transform.
// The timer setting is a viewer preview. Lock uses the assembly's existing interlock.
function bindClearViewPanel(views){
 const guide=document.createElement('span');
 guide.className='model-button-guide';
 guide.textContent='Click a button · Drag to rotate';
 $('fit').parentElement?.append(guide);
 const caps=PARTS.filter(p=>/^Button[1-4]$/.test(p.name)).sort((a,b)=>a.name.localeCompare(b.name));
 const fields=['days','hours','minutes'],limits=[999,23,59],values=[365,23,59];
 const marks=new Map(),light=[.97,.97,.92],dark=[.025,.045,.035];
 let field=-1;
 function line(target,x,y,z,endX,endY,width,ink){
  const length=Math.hypot(endX-x,endY-y),ox=-(endY-y)/length*width/2,oy=(endX-x)/length*width/2;
  target.push({ink,quad:[[x+ox,y+oy,z],[x-ox,y-oy,z],[endX-ox,endY-oy,z],[endX+ox,endY+oy,z]]});
 }
 for(const [index,cap] of caps.entries()){
  const [x0,y0,,x1,y1,z1]=cap.bounds,x=(x0+x1)/2,y=(y0+y1)/2,z=z1+.025;
  const strokes=[],stroke=(a,b,c,d)=>line(strokes,x+a,y+b,z,x+c,y+d,.48,light);
  if(index===0){for(const dy of [-1.25,0,1.25])stroke(-1.6,dy,1.6,dy);}
  if(index===1 || index===2){
   stroke(-1.7,0,1.7,0);
   if(index===1)stroke(0,-1.7,0,1.7);
  }
  if(index===3){
   stroke(-1.5,-1.6,1.5,-1.6);stroke(1.5,-1.6,1.5,.4);stroke(1.5,.4,-1.5,.4);stroke(-1.5,.4,-1.5,-1.6);
   stroke(-.92,.4,-.92,1.42);stroke(-.92,1.42,0,1.95);stroke(0,1.95,.92,1.42);stroke(.92,1.42,.92,.4);
  }
  marks.set(cap.name,strokes);
 }
 // The CAD display uses DDD:HH:MM and raised demonstration digits.
 // Draw the adjustable segments above those digits without changing the solid.
 function renderTime(){
  const strokes=[{ink:[.57,.65,.51],quad:[[-21,51.3,24.16],[21,51.3,24.16],[21,60.5,24.16],[-21,60.5,24.16]]}];
  const patterns=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
  const segments={a:[.3,5.6,2.7,5.6],b:[2.85,5.45,2.85,3.05],c:[2.85,2.65,2.85,.25],d:[.3,.1,2.7,.1],
   e:[.15,.25,.15,2.65],f:[.15,3.05,.15,5.45],g:[.3,2.85,2.7,2.85]};
  let x=-17.5;
  values.forEach((value,i)=>{
   const first=x;
   for(const digit of String(value).padStart(i===0?3:2,'0')){
    for(const segment of patterns[Number(digit)]){
     const [a,b,c,d]=segments[segment];line(strokes,x+a,53+b,24.19,x+c,53+d,.48,dark);
    }
    x+=4.3;
   }
   if(i===field)line(strokes,first,52.1,24.19,x-1.3,52.1,.38,dark);
   if(i<2){
    for(const y of [54.6,57.2])line(strokes,x+.2,y,24.19,x+.75,y,.58,dark);
    x+=2;
   }
  });
  marks.set('DisplayReference',strokes);
 }
 function activate(cap){
  playing=false;
  const index=caps.indexOf(cap);
  if(index===3){
   if(angle===0){time=0;bolt=0;}
  }else{
   if(index===0)field=(field+1)%fields.length;
   else{
    if(field<0)field=0;
    const range=limits[field]+1;
    values[field]=(values[field]+(index===1?1:-1)+range)%range;
   }
   renderTime();
  }
  state();
  const setting=values.map((v,i)=>String(v).padStart(i===0?3:2,'0')).join(':');
  $('status').textContent+=' · '+(index===3?(angle===0?'LOCK pressed':'Close the lid to lock'):'Setting '+fields[field]+' · '+setting);
 }
 const controls={
  idFor:part=>caps.includes(part)?part:undefined,
  press:cap=>{for(const v of views)v.pressedCap=cap;draw();},
  release:(cap,commit)=>{for(const v of views)v.pressedCap=null;if(commit)activate(cap);else draw();}
 };
 for(const v of views){
  v.panelMarks=marks;v.buttonControls=controls;
  const c=v.canvas;
  c.tabIndex=0;
  const hint='Click a cap or focus the model and press 1 for SET, 2 for UP, 3 for DOWN, or 4 for LOCK. Drag to rotate.';
  c.title=hint;c.setAttribute('aria-label',hint);
  let held=null;
  c.addEventListener('keydown',e=>{
   const cap=caps[Number(e.key)-1];
   if(held || e.repeat || !/^[1-4]$/.test(e.key) || !v.visible().includes(cap))return;
   e.preventDefault();held=cap;controls.press(cap);
  });
  c.addEventListener('keyup',e=>{
   if(!held || held!==caps[Number(e.key)-1])return;
   const cap=held;held=null;controls.release(cap,true);
  });
  c.addEventListener('blur',()=>{if(held){controls.release(held,false);held=null;}});
 }
}
function draw(){productView.draw();partView.draw();}
function view(m){window.closePlacementEditor?.();clearFitStudy();
 showSelectedMaterial?.(m==='isolated'&&!selected.parts ? selected : null);
 if(portraitLayout){
  const board=m==='board',windowView=m==='window';
  $('screenView').classList.toggle('active',windowView);
  if(board||windowView){
   partView.kind=m;
   for(const id of ['isolate','lockview','gearsView','electronicsView'])$(id).classList.toggle('active',board&&id==='electronicsView');
   $('detailTitle').textContent=board?'Perfboard layout':CFG.tracks?'Waveshare 12956 · lid exterior':'Lid window';
   $('detailHint').textContent=CFG.tracks?(board?'Components face the lid · Solder joints face the phone':CFG.prototypeModel?
    'Rotate to inspect the two horizontal PETG strips, four M2 display screws and SPI cable path.':
    'Only the active area shows through the lid. Rotate to inspect the tray, M2 screws and concealed SPI cable.'):
    board?'Components face the window and solder joints face the phone · Secured at all four corners':'Clearance on each side of the active area: 0.50 mm · Window installs from inside the lid';
   partView.reset();
   return;
  }
 }
 partView.kind=['lock','electronics','gears'].includes(m)?m:'isolated';for(const [id,k] of [['lockview','lock'],['electronicsView','electronics'],['gearsView','gears'],['isolate','isolated']])$(id).classList.toggle('active',partView.kind===k);$('detailTitle').textContent=m==='gears'?(SLIDER?'Eccentric cam and sliding bolt · '+LOCK_TRAVEL+' mm travel':'27:1 Gear train · Cutaway housing'):m==='lock'?'Lock mechanism':m==='electronics'?'Circuit board and wiring':(selected.parts?selected.title+' · '+selected.parts.length+' parts':'Selected part');$('detailHint').textContent=m==='gears'?(SLIDER?(KEYHOLE?'Close lid → Insert head into the wide opening → Slide along the sidewall toward the camera to lock':'Motor → Eccentric cam 180° → Bolt travel 3 mm'):'Motor → 12:36 → 12:36 → 12:36 → Latch disc 180° · Housing and upper plate hidden'):m==='lock'?(SLIDER?'Fixed receiver and sliding bolt. Power-off holding needs testing':'Motor 13.5 turns → Latch disc 180° · Lower pin fixed'):m==='electronics'?'PCB → H-bridge → motor · paired wiring':(selected.parts?'Complete assembly · Assembled positions · Drag to rotate and scroll to zoom':'Static inspection · Drag to rotate and scroll to zoom');partView.reset();if(m==='electronics')$('detailTitle').textContent='Circuit board and wiring · Component side';}
$('gearsView').onclick=()=>view('gears');

function state(){
 angle=Math.max(0,Math.min(CFG.openingMax,angle));bolt=Math.max(0,Math.min(STROKE,bolt));
 if(angle>0)bolt=STROKE;
 if(portraitLayout && productView.closedFraming!==(angle===0&&!playing)){
  productView.closedFraming=angle===0&&!playing;
  productView.fit(false);
 }
 $('hinge').value=angle;$('bolt').value=bolt;$('angleLabel').textContent=Math.round(angle)+'°';
 $('boltLabel').textContent=SLIDER?(sliderRetraction(bolt)).toFixed(2)+' / '+LOCK_TRAVEL+' mm':Math.round(180*bolt)+' / 180°';
 $('hinge').disabled=bolt<.999;$('bolt').disabled=angle>.001;$('engage').disabled=angle>.001;
 $('openFlat').disabled=$('alignment').disabled=bolt<.999;
 const lock=bolt<.001?'Locked':bolt<.999?'Unlocking':'Unlocked';
 $('status').textContent=CFG.title+' · '+lock+' · Lid angle '+Math.round(angle)+'° · '+(SLIDER?'Bolt retraction '+(sliderRetraction(bolt)).toFixed(2)+' mm':'Latch disc '+Math.round(180*bolt)+'° · Motor '+(13.5*bolt).toFixed(2)+' turns · 27:1');
 if(angle>=179.99)$('status').textContent+=' · '+CFG.alignment;
 $('play').textContent=playing?'Pause':'Play / Resume';draw();
}
function bindShellControls(assembly, detail){
 const toggle=$('transparentShell'),slider=$('shellOpacity'),label=$('shellOpacityLabel');
 function sync(){
  toggle.classList.toggle('active',shellTransparent);
  toggle.setAttribute('aria-pressed',String(shellTransparent));
  toggle.textContent='Transparent shell: '+(shellTransparent?'On':'Off');
  slider.disabled=!shellTransparent;
  $('opacityControl').hidden=!shellTransparent;
  slider.value=Math.round(shellOpacity*100);
  label.textContent=slider.value+'%';
 }
 toggle.onclick=()=>{
  shellTransparent=!shellTransparent;
  sync();assembly.draw();detail?.draw();
 };
 slider.oninput=()=>{
  shellOpacity=Number(slider.value)/100;
  label.textContent=slider.value+'%';assembly.draw();
 };
 sync();
}
function stop(){playing=false;state();}
$('electronicsView').onclick=()=>view(portraitLayout?'board':'electronics');$('lockview').onclick=()=>view('lock');$('isolate').onclick=()=>view('isolated');$('fit').onclick=()=>productView.fit();$('reset').onclick=()=>productView.reset();$('partFit').onclick=()=>partView.fit();$('partReset').onclick=()=>partView.reset();
// Read the user's new value before rendering; stop() would restore the old value.
$('hinge').oninput=()=>{const value=+$('hinge').value;playing=false;time=0;if(bolt>=STROKE-.001)angle=value;state();};$('bolt').oninput=()=>{const value=+$('bolt').value;playing=false;time=0;if(angle<.001)bolt=value;state();};
for(const id of ['hinge','bolt'])$(id).onpointerdown=()=>{playing=false;$('play').textContent='Play';};
$('openFlat').onclick=()=>{if(bolt<.999)return;playing=false;time=0;angle=CFG.openingMax;state();};$('alignment').onclick=()=>{if(bolt<.999)return;playing=false;time=0;bolt=STROKE;angle=CFG.openingMax;productView.yaw=0;productView.tilt=0;productView.fit();state();};
$('closed').onclick=()=>{stop();time=0;angle=0;state();};$('unlock').onclick=()=>{stop();time=0;bolt=STROKE;state();};$('engage').onclick=()=>{stop();time=0;if(angle===0)bolt=0;state();};
$('animation').onchange=()=>{stop();time=0;};$('play').onclick=()=>{if(playing){stop();return;}if($('animation').value==='lock'){angle=0;if(!partView.studyParts)view('gears');}playing=true;last=performance.now();state();};
function frame(now){if(playing&&(!window.activeWorkspaceTab||window.activeWorkspaceTab==='model')&&now-last>=50){time+=Math.min((now-last)/1000,.1)*Number($('speed').value||1);let t=time%16,s=u=>.5-.5*Math.cos(Math.PI*Math.max(0,Math.min(1,u))),m=$('animation').value;if(m==='lock'){angle=0;bolt=STROKE/2-STROKE/2*Math.cos((time%8)*Math.PI/4);}else if(t<2){angle=0;bolt=m==='cycle'?STROKE*s(t/2):STROKE;}else if(t<7){angle=CFG.openingMax*s((t-2)/5);bolt=STROKE;}else if(t<8){angle=CFG.openingMax;bolt=STROKE;}else if(t<13){angle=CFG.openingMax*(1-s((t-8)/5));bolt=STROKE;}else{angle=0;bolt=m==='cycle'?STROKE*(1-s((t-13)/2)):STROKE;}state();last=now;}if(!playing)last=now;requestAnimationFrame(frame);}
if(!CFG.viewerOnly){
if(CFG.version==='top-display')bindClearViewPanel([productView,partView]);
bindShellControls(productView,partView);selectStructure('product','Lockbox');
if(portraitLayout){
 if(CFG.directMounts)$('reset').onclick=()=>{
  const picker=$('reset').parentElement.querySelector('select');
  picker.selectedIndex=0;picker.onchange();
 };
 $('screenView').hidden=false;$('screenView').onclick=()=>view('window');
 if(CFG.tracks){
  $('screenView').textContent='E-paper display';
  const tick=()=>{
   if(!document.hidden&&!playing)draw();
   setTimeout(tick,60010-Date.now()%60000);
  };
  setTimeout(tick,60010-Date.now()%60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)draw();});
 }
 $('electronicsView').textContent='Perfboard layout';
 productView.closedFraming=true;
 productView.reset();view('board');
}else productView.fit();
state();requestAnimationFrame(frame);
}


// Slider lock and drive shortcuts share the same geometry; expose one entry.
if(SLIDER){$('gearsView').hidden=true;$('lockview').textContent='Latch and drive';}

function clearFitStudy(){
 fitRequest++;
 if(!partView.studyParts)return;
 productView.studyParts=partView.studyParts=null;
 partView.studyTitle='';
 for(const button of fitButtons.values())button.classList.toggle('active',false);
 $('versionSummary').textContent=CFG.description;
 $('nativeModel').href=CFG.nativePath;
 $('nativeModel').textContent='Download current FreeCAD';
 productView.fit(false);
}

async function showFitStudy(mode){
 const request=++fitRequest;
 if(!fitLoad){
  fitLoad=new Promise((resolve,reject)=>{
   const tag=document.createElement('script');
   tag.src='versions/slider15-fit0302.js?v=b64a59151d82';
   tag.onload=resolve;
   tag.onerror=()=>{tag.remove();reject(new Error('Fit-study data failed to load. Try again. '));};
   document.body.appendChild(tag);
  }).catch(error=>{fitLoad=null;throw error;});
 }
 try{await fitLoad;}catch(error){if(request===fitRequest)$('detailHint').textContent=error.message;return;}
 if(request!==fitRequest)return;
 const study=window.SLIDER15_FIT, meshes=study.meshes;
 if(!fitAssembly){
  for(const mesh of Object.values(meshes))mesh.colors=Array(mesh.faces.length).fill(mesh.color);
  const inherited=PARTS.filter(p=>!meshes[p.name]&&!p.name.startsWith('Display')&&!p.name.startsWith('ElectronicsOLED'));
  fitAssembly=inherited.concat(Object.values(meshes).filter(p=>!p.name.endsWith('RoofSection')));
 }
 const motor=mode==='motor';
 productView.studyParts=fitAssembly;
 partView.studyParts=motor
  ?fitAssembly.filter(p=>mechanismNames.has(p.name)||p.name==='MotorShim').concat(meshes.MotorRoofSection)
  :Object.values(meshes).filter(p=>p.name.startsWith('Display'));
 partView.kind='trial';
 partView.studyTitle=motor?'FIT0302 · Motor bracket and cam':'1.54″ E-paper display · Internal clear window';
 $('detailTitle').textContent=partView.studyTitle;
 $('detailHint').textContent=motor?'Move the bolt slider to inspect 8 mm travel. The lid section shows clearance above the motor of 0.30 mm clearance. ':'Rotate to inspect the driver board, clamps and connector envelope. Nominal glass-to-window clearance 0.40 mm. ';
 for(const id of ['isolate','lockview','electronicsView','gearsView'])$(id).classList.toggle('active',false);
 for(const [key,button] of fitButtons)button.classList.toggle('active',mode===key);
 $('versionSummary').textContent='FIT0302 + Waveshare 12955 (1.54″ SPI) · Slider15 · 15 mm';
 $('nativeModel').href=fitDownload;
 $('nativeModel').textContent='Download fit-study FreeCAD';
 partView.yaw=motor?-.6:-.25;
 partView.tilt=motor ? .48 : 1.15;
 partView.fit();productView.fit(false);
}
if(SLIDER && CFG.layoutRevision!=='InvertedPerf29' && $('lockview').parentElement){
 for(const [mode,label] of [['motor','FIT0302 fit study'],['display','E-paper fit study']]){
  const button=document.createElement('button');button.textContent=label;
  button.onclick=()=>showFitStudy(mode);fitButtons.set(mode,button);
  $('lockview').parentElement.append(button);
 }
 document.querySelector('.workspace-tabs')?.addEventListener('click',()=>{
  if(window.activeWorkspaceTab!=='model' && (fitLoad||partView.studyParts))view('isolated');
 });
}

// The imported switch has many more facets than Canvas can paint within one
// frame. During a software orbit, weld nearby vertices and skip collapsed
// triangles. Keep the original facet indices for the switch finishes.
const switchOrbitMeshes=new WeakMap();
function switchOrbitFaces(part){
 let mesh=switchOrbitMeshes.get(part);
 if(mesh?.vertices===part.vertices && mesh.faces===part.faces)return mesh.facets;
 const cells=new Map();
 const indices=part.vertices.map((point,index)=>{
  const key=point.map(x=>Math.round(x/.08)).join(',');
  if(!cells.has(key))cells.set(key,index);
  return cells.get(key);
 });
 const facets=[];
 part.faces.forEach(([a,b,c],index)=>{
  const i=indices[a],j=indices[b],k=indices[c];
  if(i!==j && i!==k && j!==k)facets.push([i,j,k,index]);
 });
 switchOrbitMeshes.set(part,{vertices:part.vertices,faces:part.faces,facets});
 return facets;
}

// Both starter-kit scenes also support software rendering.
class KitModelView extends ModelView {
    transparentBackground = $('model').classList.contains('apex-workspace');
    partOpacity(){return 1;}
    draw(){
      if(this.gl){super.draw();return;}
      // Render the same selectable meshes on browsers without WebGL.
      const c=this.canvas,ctx=c.getContext('2d'),w=c.clientWidth,h=c.clientHeight;
      if(!ctx||!w||!h)return;
      this.navigation?.update();
      const ratio=Math.min(devicePixelRatio||1,2);
      if(c.width!==Math.round(w*ratio)||c.height!==Math.round(h*ratio)){
        c.width=Math.round(w*ratio);c.height=Math.round(h*ratio);
      }
      ctx.setTransform(ratio,0,0,ratio,0,0);ctx.globalAlpha=1;
      if(this.transparentBackground)ctx.clearRect(0,0,w,h);
      else {ctx.fillStyle='#e6ebe2';ctx.fillRect(0,0,w,h);}
      this.pickMeshes=[];
      this.drewMotionMesh=false;
      const scale=this.baseScale*this.zoom,faces=[];
      for(const part of this.visible()){
        const opacity=this.partOpacity(part);
        const points=part.vertices.map(v=>this.project(this.point(v,part)));
        if(opacity!==0)this.cachePickMesh(part,points);
        const simplify=this.cameraOnly && this.retainOpaqueGeometry && /^(button-[1-4]|Cap[1-4])$/.test(part.id) && part.faces.length>2000;
        const facets=simplify?switchOrbitFaces(part):part.faces;
        this.drewMotionMesh ||= simplify;
        facets.forEach((face,faceIndex)=>{
          const [i,j,k,idx=faceIndex]=face;
          const a=points[i],b=points[j],d=points[k];
          const u=b.map((n,l)=>n-a[l]),v=d.map((n,l)=>n-a[l]);
          const normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
          const highlight=this.kind==='full'&&selected.parts?.includes(part)&&!isEmissiveFace(part,idx);
          const pigment=highlight ? part.colors[idx].map((n,i)=>.6*n+.4*[.05,.65,.88][i]) : part.colors[idx];
          const color=litFaceColor(part,idx,pigment,normal,.60).map(n=>Math.round(n*255));
          faces.push({pts:[a,b,d],z:a[2]+b[2]+d[2],color:'rgb('+color.join(',')+')',opacity});
        });
      }
      for(const f of faces.sort((a,b)=>a.z-b.z)){
        ctx.globalAlpha=f.opacity;
        ctx.beginPath();f.pts.forEach(([x,y],i)=>ctx[i?'lineTo':'moveTo'](w/2+(x-this.center[0])*scale,h/2-(y-this.center[1])*scale));
        ctx.closePath();ctx.fillStyle=ctx.strokeStyle=f.color;ctx.lineWidth=.45;ctx.fill();ctx.stroke();
      }
    }
}

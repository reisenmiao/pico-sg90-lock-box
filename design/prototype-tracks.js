// Merge the optional test lid into the existing part list only for the test variant.
function installTestLid(data,model){
 const lid=data.parts.find(p=>p.name==='LidShellFit');
 const config=data.config;
 data.parts=data.parts.filter(p=>!model.omitted.includes(p.name));
 config.tracks=true;
 config.trackPitch=model.trackPitch;
 config.displayModule='Waveshare12956';
 config.nativePath='../output/cad/prototype/phone-grip/SlideLock15-TPU.FCStd?v=drive1';
 config.description='iPhone 17 Pro · TPU grips · Waveshare 12956 · 2 horizontal PETG strips · FIT0302 with JST-PH · 5 tracks · 12 M2.5 nuts';
 data.missing=data.missing.map(row=>row[0]==='Physical dimensions'?
  [row[0],'Verify the display corner holes, screw heads, glass clearance, active area alignment, ribbon fold and SPI plug against your module.']:row);
 const notice=document.querySelector('.motion-controls + .notice');
 if(notice)notice.textContent='The e-paper preview shows local time and the simulated lock state. Hardware fit, display firmware and lock performance still need testing.';
 let id=Math.max(...data.parts.map(p=>Number(p.id)));
 const motorDetails={
  MotorBody:{
   status:'Purchased · FIT0302',
   interfaces:'The shaft flat locates the cam. The saddle holds the motor by its body. The rear tabs pass through the tail PCB.',
   design:'Compare the gearbox, rear cap and tabs with your production sample.',
   checks:'Confirm the shaft turns freely and the motor cannot slide in the cradle.'
  },
  MotorTailPCB:{
   status:'Motor end · custom PCB',
   interfaces:'The two holes fit over the motor tabs. The side-entry socket faces the controller. C4 bridges the motor terminals.',
   design:'Check the tab pitch and orientation on the bare FIT0302 before ordering the board.',
   checks:'Insulate the solder side. Verify the joints and board edges remain clear of the battery.'
  },
  ElectronicsMotorPH:{
   status:'Controller end · custom PCB',
   interfaces:'Four tinned posts link the adapter to the perfboard. Connect DRV8835 AOUT1 and AOUT2 to separate columns.',
   design:'Check the perfboard grid and socket overhang before soldering.',
   checks:'Verify each column independently and route the Hall wires clear of the connector.'
  },
  PHMotorHarness:{
   status:'Removable motor cable',
   interfaces:'Each end uses a two-position PHR-2 plug. Mark both ends MOTOR to distinguish them from battery connectors.',
   design:'Cut both wires to the measured route with enough slack to unplug them.',
   checks:'Test continuity end to end. Inspect the crimps, connector seating and clearance to the moving cam.'
  }
 };
 for(const [name,mesh] of Object.entries({...model.updates,...window.PROTOTYPE_TPU})){
  let p=data.parts.find(p=>p.name===name);
  if(!p){
   p={name,id:String(++id),group:lid.group};
   data.parts.push(p);
  }
  const b=mesh.bounds;
  Object.assign(p,mesh,{dimensions:[0,1,2].map(k=>(b[k+3]-b[k]).toFixed(2)).join(' × ')+' mm',
   prompt:mesh.role,interfaces:mesh.role,design:mesh.role,checks:'Verify fit on a physical prototype.',...motorDetails[name]});
  if(p.track)p.trackY=p.y;
 }
 const phone=data.parts.find(p=>p.name==='PhoneReference_iPhone17Pro');
 if(phone)markPrototypePhone(phone);
 config.partCount=data.parts.length;
}

// Approximate visual markers on the existing phone only. Apple iPhone 17 Pro
// drawing, sheets 1 and 3. CAD, fit bounds and the inspector tree stay unchanged.
function markPrototypePhone(phone){
 const {vertices,faces,colors}=phone;
 const first=faces.length;
 // Local axes wind outwards (+Z, −Y, +X). Separate ink layers to avoid z-fighting.
 const front=(x,y,d)=>[x,y,11.05+d];
 const bottom=(x,z,d)=>[x,-75.005-d,6.675+z];
 const right=(y,z,d)=>[35.95+d,y,6.675+z];
 function mark(plane,x,y,w,h,r,color,d=.04){
  const center=vertices.push(plane(x,y,d))-1;
  const steps=r>4?14:6;
  for(let q=0;q<4;q++){
   const cx=x+(q===0||q===3?1:-1)*(w/2-r),cy=y+(q<2?1:-1)*(h/2-r);
   for(let i=0;i<=steps;i++){
    if(i===steps&&(q%2?h:w)<=2*r)continue; // Shared tangent on pills and circles.
    const a=(q+i/steps)*Math.PI/2;
    vertices.push(plane(cx+r*Math.cos(a),cy+r*Math.sin(a),d));
   }
  }
  for(let i=center+1;i<vertices.length;i++){
   faces.push([center,i,i+1===vertices.length?center+1:i+1]);
   colors.push(color);
  }
 }
 const ink=[.025,.045,.075],silver=[.87,.91,.94];
 mark(front,0,0,66.57,144.73,9.8,[.68,.84,.99]);
 mark(front,0,67.015,20.76,6.07,3.035,ink,.08);
 mark(front,0,-70.2,21,.85,.425,[.25,.36,.48],.08);
 mark(front,0,73.63,28.85,.45,.225,[.28,.33,.38]);
 for(const x of [15.40,17.65,19.91,22.16,24.42,47.43,49.69,51.94,54.20,56.45])
  mark(bottom,x-35.925,0,1.06,1.06,.53,ink);
 mark(bottom,0,0,9.6,3.74,1.87,silver);
 mark(bottom,0,0,9,3.14,1.57,ink,.08);
 mark(right,-23.395,0,17.9,3.83,1.915,silver);
 mark(right,-23.395,0,17.1,3.03,1.515,ink,.08);
 phone.emissiveFaceRange=[first,faces.length];
}

// Draw a one-bit portrait frame at the module's actual pixel resolution.
// The clock uses browser time. No countdown or battery reading is inferred.
function paperFrame(now,status){
 const canvas=document.createElement('canvas');
 canvas.width=128;canvas.height=296;
 const c=canvas.getContext('2d');
 c.fillStyle='white';c.fillRect(0,0,128,296);
 c.fillStyle=c.strokeStyle='black';c.textAlign='center';
 const label=(s,y,size,bold=700)=>{
  c.font=bold+' '+size+'px Arial, sans-serif';c.fillText(s,64,y,116);
 };
 const date=now.toLocaleDateString('en-GB',{weekday:'short',day:'2-digit',month:'short'}).replace(',','').toUpperCase();
 label(date,24,13);
 label(now.toTimeString().slice(0,5),67,40);
 c.fillRect(10,82,108,2);
 c.save();c.translate(64,154);
 for(let i=0;i<48;i++){
  c.fillRect(-1,-51,2,i%4===0?8:3);
  c.rotate(Math.PI/24);
 }
 c.restore();
 const open=status==='Unlocked'||status==='Lid open';
 c.lineWidth=6;
 c.beginPath();c.moveTo(50,152);c.lineTo(50,139);
 c.arc(64,139,14,Math.PI,0);c.lineTo(78,open?141:153);c.stroke();
 c.beginPath();c.roundRect(41,149,46,32,5);c.fill();
 c.fillStyle='white';c.beginPath();c.arc(64,162,5,0,Math.PI*2);c.fill();
 c.fillRect(62,164,4,9);
 c.fillStyle='black';c.fillRect(7,222,114,34);
 c.fillStyle='white';label(status,246,21);
 c.fillStyle='black';label('S L I D E L O C K',281,12);
 const frame=c.getImageData(0,0,128,296);
 for(let i=0;i<frame.data.length;i+=4){
  const ink=frame.data[i]<128;
  frame.data.set(ink?[25,28,30]:[231,233,225],i);
 }
 return frame;
}

// Rear artwork is visual only. Match the PCB's CAD axes (+Y right, +X up).
// The purchased module has several revisions. Only use the print on the
// physical module to identify its wiring and factory jumper settings.
function paperSilkscreen(){
 const canvas=document.createElement('canvas');
 canvas.width=2048;canvas.height=1024;
 const c=canvas.getContext('2d');
 c.scale(canvas.width/89.5,canvas.height/38);
 c.translate(17,29);
 const white='#f0f5f2',trace='#0b3466';
 function line(points,width=.13,color=white){
  c.strokeStyle=color;c.lineWidth=width;
  c.beginPath();for(const [y,x] of points)c.lineTo(y,-x);c.stroke();
 }
 function frame(y,x,w,h,width=.14){
  c.lineWidth=width;c.strokeStyle=white;c.strokeRect(y-w/2,-x-h/2,w,h);
 }
 function label(text,y,x,size){
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=white;
  c.font='bold '+(size*40)+'px Arial, sans-serif';
  c.save();c.scale(.025,.025);c.fillText(text,40*y,-40*x);c.restore();
 }
 for(const x of [-6.5,26.5])for(const y of [-14.5,70]){
  c.beginPath();c.arc(y,-x,1.48,0,Math.PI*2);c.strokeStyle='#d5d9d8';c.lineWidth=.85;c.stroke();
 }
 // Keep the open solder mask visible across the middle of the module.
 for(let i=0;i<2;i++){
  const d=i*.48;
  line([[-7.6,7.16-d],[-6.83+d,7.16-d],[-6.05+d,6.38-d],[-.7+d,6.38-d],[10.52+d,17.6-d],[29.5,17.6-d],[32,15.1-d]],.17,trace);
 }
 for(const [i,pin] of ['BUSY','RST','DC','CS','CLK','DIN','GND','VCC'].entries()){
  label(pin,-4.3,17-2*i,1.23);
 }
 label('Waveshare',14.3,12.25,2.18);
 label('2.9inch  e-Paper',13.5,5.25,3.05);
 label('BS',33.42,16.98,1.38);frame(33.45,14.7,6.13,1.82);
 label('0',29.32,14.7,1.23);label('1',37.55,14.7,1.23);
 frame(34,7.3,12,6.9);
 line([[31,3.85],[31,10.75]]);
 for(const x of [6.15,8.45])line([[28,x],[40,x]]);
 for(const [i,text] of ['Interface','3-wire SPI','4-wire SPI'].entries()){
  label(['BS','1','0'][i],29.5,9.58-i*2.3,1.35);
  label(text,35.5,9.58-i*2.3,1.35);
 }
 frame(45.6,16.2,4.4,4.42);
 for(const x of [11.8,8.5,5.2])frame(46,x,6.24,2.28);
 for(const [y,count] of [[53,6],[57.65,8]]){
  frame(y,4.35+(count-1)*.905,3.56,count*1.81);
  for(let i=1;i<count;i++)line([[y-1.78,3.445+i*1.81],[y+1.78,3.445+i*1.81]],.10);
 }
 return canvas;
}

// Project either side onto its own surface. The same depth test used by
// the moving glass also hides ink behind sockets, hardware and the shell.
function drawPaperFace(view,part,status,w,h,scale){
 const rear=part.name==='DisplayEPaper29';
 const gl=view.gl,[x0,y0,z0,x1,y1,z1]=part.bounds;
 const project=(x,y)=>view.project(view.point([x,y,rear?z0:z1],part));
 const a=rear?project(x1,y0):project(x0,y1),b=project(x1,y1),c=project(x0,y0);
 if((b[0]-a[0])*(c[1]-a[1])>=(b[1]-a[1])*(c[0]-a[0]))return;
 const side=rear?'paperInk':'paper';
 if(!view[side]){
  view.paperProgram ||= cadProgram(gl,
   'attribute vec3 position,color;varying vec2 uv;void main(){gl_Position=vec4(position,1.);uv=color.xy;}',
   'precision mediump float;varying vec2 uv;uniform sampler2D ink;void main(){gl_FragColor=texture2D(ink,uv);}');
  view[side]={texture:gl.createTexture()};
  gl.bindTexture(gl.TEXTURE_2D,view[side].texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,rear?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,rear?gl.LINEAR:gl.NEAREST);
 }
 const p=view[side],now=new Date(),key=rear?'ink':status+Math.floor(now.getTime()/60000);
 gl.useProgram(view.paperProgram);
 gl.bindTexture(gl.TEXTURE_2D,p.texture);
 if(p.key!==key){
  // Filter fine lettering in premultiplied space when zoomed out.
  if(rear)gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,rear?paperSilkscreen():paperFrame(now,status));
  if(rear){
   gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
   gl.generateMipmap(gl.TEXTURE_2D);
  }
  p.key=key;
 }
 const vertex=([x,y,depth],u,v)=>[(x-view.center[0])*scale*2/w,(y-view.center[1])*scale*2/h,
  -(depth-view.center[2])/1200-.00002,u,v,0];
 const quad=[...vertex(a,0,0),...vertex(b,1,0),...vertex(c,0,1),...vertex(rear?project(x0,y1):project(x1,y0),1,1)];
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(quad),gl.DYNAMIC_DRAW);
 if(rear){
  gl.depthMask(false);gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 }
 gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
 if(rear){gl.disable(gl.BLEND);gl.depthMask(true);}
 view.bindProjectedBuffer();
}
function appendDisplayStripDownloads(host){
 const pair=document.createElement('a');
 pair.download='Display-strips.zip';
 pair.href='../output/cad/prototype/Display-strips.zip?v=cross1';
 pair.textContent='Both strips ZIP';
 host.append(' · ',pair);
 for(const end of ['Lower','Upper']){
  const link=document.createElement('a');
  link.download='DisplayStrip'+end+'.stl';
  link.href='../output/cad/prototype/test-lid/'+link.download+'?v=cross1';
  link.textContent=end+' strip STL';
  host.append(' · ',link);
 }
}
function mountTrackControls(toolbar,focusPicker,view,summary){
 const root='../output/cad/prototype/test-lid/';
 const variant=document.createElement('a');
 const url=new URL(location.href);
 url.searchParams.set('lid',CFG.tracks?'plain':'tracks');
 for(const key of ['view','grip','printList','focus'])url.searchParams.delete(key);
 url.hash='model';
 variant.href=url;variant.textContent=CFG.tracks?'Plain lid':'Test lid';
 toolbar.insertBefore(variant,summary);
 if(!CFG.tracks)return;
 mountPrototypePrint(toolbar,variant);
 mountHingeTests(toolbar,variant);
 const toggle=document.createElement('button');
 toggle.textContent='Adjust nuts';
 toggle.setAttribute('aria-controls','trackEditor');
 toggle.setAttribute('aria-expanded','false');
 toolbar.insertBefore(toggle,variant);
 const panel=document.createElement('div');
 panel.id='trackEditor';panel.hidden=true;
 panel.innerHTML=`
 <select aria-label="Nut track">
  <option value="1">Left · X −34.5</option>
  <option selected value="5">Center · X 0</option>
 </select>
 <label>A <input type="range" aria-label="Nut A position in millimeters"><output></output></label>
 <label>B <input type="range" aria-label="Nut B position in millimeters"><output></output></label>
 <strong></strong><button>Reset all</button>
 <div class="mount-sliders"><label>Display strips <input aria-label="Display strips offset in millimeters" type="range" min="-0.2" max="0.2" step="0.05" value="0"><output>0 mm</output></label>
 <label>Board <input aria-label="Board offset in millimeters" type="range" min="-0.5" max="0.3" step="0.1" value="0"><output>0 mm</output></label>
 <label>Motor + lock <input aria-label="Drive offset in millimeters" type="range" min="-3" max="3" step="0.25" value="0"><output>0 mm</output></label></div>
 <div>A and B move loose nuts. Unplug the motor lead before adjusting either board. The lead is hidden here. Reset offsets before closing. Keep tools clear of the battery and motor. <a download href="${root}SlideLock15-test-lid.stl">Lid STL</a><span class="strip-downloads"></span> · <a download href="${root}MotorCradle.stl">Motor cradle STL</a> · <a download href="${root}M25-track-sample.stl">Track sample</a> · <a download href="${root}../hinge-test.zip">Hinge test kit</a> · <a download href="${root}../SlideLock15-vented-base.stl">Base STL</a></div>`;
 appendDisplayStripDownloads(panel.querySelector('.strip-downloads'));
 toolbar.append(panel);
 const track=panel.querySelector('select');
 const sliders=[...panel.querySelectorAll(':scope > label input')];
 const offsets=[...panel.querySelectorAll('.mount-sliders input')];
 const groups=[/^Display/, /^(BoardStud|TopNut[1-4]|Electronics(?!Hall))/, /^(TopNut[5-8]|Motor|DriveCam|LockSlider|LockHead|LockGuideTrack|SliderGuide|Cam|PositionSensor|ElectronicsHall)/];
 function moveMounts(reset){
  offsets.forEach((s,i)=>{
   if(reset)s.value='0';
   s.nextElementSibling.textContent=s.value+' mm';
   for(const p of PARTS)if(groups[i].test(p.name))p.mountOffset=Number(s.value);
  });
 }
 for(const s of offsets)s.oninput=()=>{moveMounts(false);view.draw();};
 const nuts=PARTS.filter(p=>p.track);
 const pair=()=>nuts.filter(p=>p.track===Number(track.value));
 function sync(){
  const [a,b]=pair();
  sliders.forEach((s,i)=>{
   const p=i?b:a;
   s.step='0.5';
   s.min=i?a.trackY+7:p.low;s.max=i?p.high:b.trackY-7;
   s.value=p.trackY;
   s.nextElementSibling.textContent=p.trackY+' mm';
  });
  panel.querySelector('strong').textContent=(b.trackY-a.trackY)+' mm apart';
 }
 function highlight(){
  for(const p of nuts)p.colors.fill(!panel.hidden&&p.track===Number(track.value)?[1,.49,.04]:[.93,.62,.16]);
  if(view.opaqueDrawerBuffer)view.opaqueDrawerBuffer.ranges=null;
  view.draw();
 }
 function display(open){
  panel.hidden=!open;
  toggle.classList.toggle('active',open);
  toggle.setAttribute('aria-expanded',String(open));
  if(open){
   if(focusPicker.selectedIndex){focusPicker.selectedIndex=0;focusPicker.onchange();}
   // The two boards move on separate track groups. Show them unplugged.
   view.focusParts=PARTS.filter(p=>p.group==='FrontCover' && p.name!=='PHMotorHarness');
   playing=false;angle=0;time=0;state();
   view.yaw=0;view.tilt=Math.PI/2;view.fit();
   sync();
  }else{
   moveMounts(true);
   if(!focusPicker.selectedIndex)view.focusParts=null;
   view.fit();
  }
  highlight();
 }
 sliders.forEach((s,i)=>s.oninput=()=>{
  pair()[i].trackY=Number(s.value);
  sync();view.draw();
 });
 track.onchange=()=>{sync();highlight();};
 panel.querySelector('button').onclick=()=>{
  moveMounts(true);
  for(const p of nuts)p.trackY=p.y;
  sync();view.draw();
 };
 toggle.onclick=()=>display(panel.hidden);
 focusPicker.addEventListener('change',()=>{if(!panel.hidden)display(false);});
}

function mountHingeTests(toolbar,anchor){
 const launch=document.createElement('button');
 launch.textContent='Hinge tests';
 toolbar.insertBefore(launch,anchor);
 const dialog=document.createElement('dialog');
 dialog.id='hingeTests';
 dialog.setAttribute('aria-label','Hinge fit tests');
 dialog.innerHTML=`
 <style>
 #hingeTests{width:min(920px,94vw);max-height:94dvh;border:1px solid #becfc3;border-radius:14px;padding:16px;color:#213e34;background:white;font:14px/1.45 system-ui}
 #hingeTests::backdrop{background:#122d25a8}
 #hingeTests .row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
 #hingeTests h2{margin:0 auto 0 0;font-size:19px}
 #hingeTests button,#hingeTests a{font:inherit;cursor:pointer;padding:6px 11px;border:1px solid #bdcec3;border-radius:7px;background:white;color:#244e3e;text-decoration:none}
 #hingeTests button[aria-pressed=true],#hingeTests a:first-of-type{background:#305e4c;color:white;border-color:#305e4c}
 #hingeTests .scene{position:relative;margin:12px 0}
 #hingeTests canvas{display:block;width:100%;height:clamp(230px,48dvh,510px);border-radius:9px;touch-action:none;background:#e6ebe2}
 #hingeTests small{position:absolute;bottom:9px;left:12px;background:#ffffffdc;border-radius:4px;padding:4px 8px;pointer-events:none}
 #hingeTests input{flex:1;min-width:100px;accent-color:#305e4c}
 #hingeTests p{margin:10px 0;color:#415a50}
 </style>
 <div class="row"><h2>Hinge fit test</h2><button data-size="Stopper">Pins + stopper</button><button data-size="Short">Short · 25.9 mm</button><button data-size="Long">Long · 48 mm</button><button id="htClose">Close</button></div>
 <div class="scene"><canvas id="htCanvas" aria-label="Rotatable hinge test"></canvas><span hidden id="htTag"></span><small>Drag to rotate · Scroll to zoom</small></div>
 <div class="row"><button data-mode="fit">Assembled</button><button data-mode="apart">Exploded</button><button data-mode="plate">Print plate</button><label for="htAngle">Opening</label><input id="htAngle" type="range" min="0" max="180" value="180"><output id="htValue"></output><button id="htReset">Reset view</button></div>
 <p id="htNote"></p>
 <div class="row"><a download id="htFile"></a><a download href="../output/cad/prototype/hinge-test.zip">All tests + pins</a><span id="htMeasure"></span></div>`;
 document.body.append(dialog);
 const root='../output/cad/prototype/hinge-test/';
 const angle=$('htAngle'),url=new URL(location.href);
 let size=({short:'Short',long:'Long'})[url.searchParams.get('hinge')]||'Stopper',mode=url.searchParams.get('plate')==='1'?'plate':'fit',model,loading;
 function update(reset=true){
  const both=size==='Stopper',short=size==='Short',plate=mode==='plate',apart=mode==='apart';
  const kit=window.hingeKits[size];
  kit.forEach((p,i)=>p.colors??=Array(p.faces.length).fill(p.name.endsWith('-pin')?[1,.55,.09]:i>=2?[.11,.48,.51]:[.39,.47,.52]));
  const pattern=both?/Hinge|PinA$/:short?/^(UpperPinA|UpperHinge|LidHinge(Bracket|Screw)2)/:/^(LowerPinA|LowerHinge|LidHinge(Bracket|Screw)1)/;
  const parts=plate?kit:[...kit.slice(0,2),...PARTS.filter(p=>pattern.test(p.name))];
  model.visible=()=>parts;
  model.point=([x,y,z],p)=>{
   const i=kit.indexOf(p);
   if(plate)return [x+p.offset[0],y+p.offset[1],z];
   if(i===0){x+=CFG.hingeX;y+=short?49.5:-78.005;z-=3;}
   if(i===1){x+=CFG.hingeX;y=short||both?78.005-y:-28-y;z=27.5-z;}
   if(apart&&both){
    if(p.name==='HingePinGuard')x-=14;
    if(p.name.endsWith('PinA'))y+=p.name==='LowerPinA'?22:-18;
    if(p.name.startsWith('HingeGuardScrew'))x+=12;
   }else if(apart)x+=p.name.includes('Screw')?12:i<0?-7:0;
   return p.name.startsWith('Lid')?rotate([x,y,z],+angle.value,12.25):[x,y,z];
  };
  if(reset)[model.yaw,model.tilt]=plate?[-1.4,1.25]:both?[1.35,.42]:[.18,.32];
  for(const b of dialog.querySelectorAll('[data-size],[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.size===size||b.dataset.mode===mode));
  angle.disabled=plate;
  $('htValue').textContent=plate?'—':angle.value+'°';
  $('htNote').textContent=both?
   (plate?'Nine parts including both Ø3 mm trial pins in gold (48 and 26 mm shafts). Print pins head down. Support the stopper foot.':
    'Slide the Ø3 mm pins outward from the center. Both Ø4.7 mm heads face the Ø5.30 mm cylindrical stopper. Use two M2.5 × 5 mm screws from inside to secure it.') :
   (plate?'Five parts including the Ø3 mm trial pin in gold. Print at 100% in mm, pin head down.':'Tap both leaves M2.5 × 0.45. Drive four M2.5 × 5 mm screws from inside. Fit the Ø3 × '+(short?'26':'48')+' mm pin in the Ø3.30 mm bore. Use Pins + stopper to test retention.');
  $('htFile').href=root+size+'-plate.stl';
  $('htFile').textContent='Download '+size.toLowerCase()+' plate STL';
  $('htMeasure').textContent=both?'Plate · 49.90 × 156.01 mm':'Plate · 62.7 × '+(short?'31.2':'50.0')+' mm';
  model.fit(reset);
 }
 function open(){
  dialog.showModal();
  if(!model){
   model=new ModelView('htCanvas','guide','htTag');
   model.retainOpaqueGeometry=model.rigidParts=true;
   model.partOpacity=()=>1;
  }
  update();
 }
 launch.onclick=()=>{
  if(window.hingeKits)return open();
  if(loading)return;
  loading=document.createElement('script');
  loading.src='versions/prototype-hinges.js?v=pinplate1';
  loading.onload=open;
  loading.onerror=()=>{loading=null;launch.textContent='Retry hinge tests';};
  document.body.append(loading);
 };
 function sync(){
  const target=new URL(location.href);
  if(dialog.open)target.searchParams.set('hinge',size.toLowerCase());
  else target.searchParams.delete('hinge');
  if(dialog.open && mode==='plate')target.searchParams.set('plate','1');
  else target.searchParams.delete('plate');
  history.replaceState(history.state,'',target);
 }
 dialog.querySelectorAll('[data-size]').forEach(b=>b.onclick=()=>{size=b.dataset.size;angle.value=size==='Stopper'?0:180;sync();update();});
 dialog.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;sync();update();});
 angle.oninput=()=>update(false);
 $('htReset').onclick=()=>{angle.value=size==='Stopper'?0:180;update();};
 $('htClose').onclick=()=>dialog.close();
 dialog.onclose=sync;
 if(size==='Stopper')angle.value=0;
 if(['short','long','stopper'].includes(url.searchParams.get('hinge')))setTimeout(()=>launch.click(),0);
}

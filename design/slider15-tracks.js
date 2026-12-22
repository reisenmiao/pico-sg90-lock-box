// Merge the optional test lid into the existing part list only for the test variant.
function installTestLid(data,model){
 const lid=data.parts.find(p=>p.name==='LidShellFit');
 const config=data.config;
 data.parts=data.parts.filter(p=>!model.omitted.includes(p.name));
 config.tracks=true;
 config.trackPitch=model.trackPitch;
 config.displayModule='Waveshare12956';
 config.nativePath='../output/cad/slider15/test-lid/SlideLock15-test-lid.FCStd';
 config.description='Waveshare 12956 · M2 display tray · 5 open tracks · 12 installed M2.5 nuts';
 data.missing=data.missing.map(row=>row[0]==='Physical dimensions'?
  [row[0],'Verify the display corner holes, screw heads, glass clearance, active area alignment, ribbon fold and SPI plug against your module.']:row);
 const notice=document.querySelector('.motion-controls + .notice');
 if(notice)notice.textContent='The e-paper preview shows local time and the simulated lock state. Hardware fit, display firmware and lock performance still need testing.';
 let id=Math.max(...data.parts.map(p=>Number(p.id)));
 for(const [name,mesh] of Object.entries(model.updates)){
  let p=data.parts.find(p=>p.name===name);
  if(!p){
   p={name,id:String(++id),group:lid.group};
   data.parts.push(p);
  }
  const b=mesh.bounds;
  Object.assign(p,mesh,{dimensions:[0,1,2].map(k=>(b[k+3]-b[k]).toFixed(2)).join(' × ')+' mm',
   prompt:mesh.role,interfaces:mesh.role,design:mesh.role,checks:'Verify fit on a physical prototype.'});
  if(p.track)p.trackY=p.y;
 }
 config.partCount=data.parts.length;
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

// Keep the pixels on the moving glass with the same depth test as the CAD.
function drawPaperFace(view,part,status,w,h,scale){
 const gl=view.gl,[x0,y0,,x1,y1,z]=part.bounds;
 const project=(x,y)=>view.project(view.point([x,y,z],part));
 const a=project(x0,y1),b=project(x1,y1),c=project(x0,y0);
 if((b[0]-a[0])*(c[1]-a[1])>=(b[1]-a[1])*(c[0]-a[0]))return;
 if(!view.paper){
  const program=cadProgram(gl,
   'attribute vec3 position,color;varying vec2 uv;void main(){gl_Position=vec4(position,1.);uv=color.xy;}',
   'precision mediump float;varying vec2 uv;uniform sampler2D ink;void main(){gl_FragColor=texture2D(ink,uv);}');
  view.paper={program,texture:gl.createTexture()};
  gl.bindTexture(gl.TEXTURE_2D,view.paper.texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
 }
 const p=view.paper,now=new Date(),key=status+Math.floor(now.getTime()/60000);
 gl.useProgram(p.program);
 gl.bindTexture(gl.TEXTURE_2D,p.texture);
 if(p.key!==key){
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,paperFrame(now,status));
  p.key=key;
 }
 const vertex=([x,y,depth],u,v)=>[(x-view.center[0])*scale*2/w,(y-view.center[1])*scale*2/h,
  -(depth-view.center[2])/1200-.00002,u,v,0];
 const quad=[...vertex(a,0,0),...vertex(b,1,0),...vertex(c,0,1),...vertex(project(x1,y0),1,1)];
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(quad),gl.DYNAMIC_DRAW);
 gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
 view.bindProjectedBuffer();
}
function mountTrackControls(toolbar,focusPicker,view,summary){
 const root='../output/cad/slider15/test-lid/';
 const variant=document.createElement('a');
 const url=new URL(location.href);
 url.searchParams.set('lid',CFG.tracks?'plain':'tracks');
 url.searchParams.delete('view');url.hash='model';
 variant.href=url;variant.textContent=CFG.tracks?'Plain lid':'Test lid';
 toolbar.insertBefore(variant,summary);
 if(!CFG.tracks)return;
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
 <div class="mount-sliders"><label>Display tray <input aria-label="Display tray offset in millimeters" type="range" min="-0.2" max="0.2" step="0.05" value="0"><output>0 mm</output></label>
 <label>Board <input aria-label="Board offset in millimeters" type="range" min="-0.5" max="0.5" step="0.1" value="0"><output>0 mm</output></label>
 <label>Motor + lock <input aria-label="Drive offset in millimeters" type="range" min="-3" max="3" step="0.25" value="0"><output>0 mm</output></label></div>
 <div>A and B move loose nuts. Reset offsets before closing. Keep tools clear of the battery and motor. <a download href="${root}SlideLock15-test-lid.stl">Lid STL</a> · <a download href="${root}DisplayTray.stl">Tray STL</a> · <a download href="${root}MotorCradle.stl">Motor cradle STL</a> · <a download href="${root}M25-track-sample.stl">Fit sample</a></div>`;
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
   view.focusParts=PARTS.filter(p=>p.group==="FrontCover");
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

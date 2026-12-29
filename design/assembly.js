const CAD_ASSEMBLY={"STEPS": ["Locate receiver", "Fasten receiver from inside", "Fit threaded inserts", "Position hinge brackets", "Tighten lower hinge screws", "Tighten upper hinge screws", "Align shells", "Insert both hinge pins", "Fit pin retainer", "Secure pin retainer", "Close with bolt retracted", "Insert head and slide to lock", "Transparent overall view"], "STEP_TIMES": [0, 5, 10, 15, 20, 22, 25, 30, 35, 40, 45, 50, 55], "REFERENCE_CAMERA_Q": [0.3029354742349912, 0.215514938140032, 0.2888425821446608, 0.8822433749417018], "CAMERA_SHOTS": [[0, [-55, 0, 12], 250], [3, [28, -53, 12], 72], [10, [28, -53, 12], 72], [13, [-40, 0, 10], 190], [16, [-40, 0, 10], 180], [19.5, [-39, -58, 8], 66], [22, [-39, -58, 8], 66], [23, [-39, 65, 8], 52], [25, [-39, 65, 8], 52], [28, [-42, 0, 10], 235], [31, [-42, 0, 12], 190], [34, [-42, 0, 12], 185], [39, [-40, -18, 9], 82], [45, [-40, -18, 9], 82], [46, [-40, 0, 12], 240], [49, [-5, 0, 12], 210], [52, [32, -53, 12], 65], [55, [32, -53, 12], 60], [60, [0, 0, 12], 230]]};
function cadCameraPose(t){
 const shots=CAD_ASSEMBLY.CAMERA_SHOTS;let a=shots[0],b=shots.at(-1);
 for(let i=1;i<shots.length;i++)if(t<=shots[i][0]){a=shots[i-1];b=shots[i];break;}
 let u=Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0])));u=u*u*(3-2*u);
 return {center:a[1].map((v,i)=>v+(b[1][i]-v)*u),height:Math.exp(Math.log(a[2])*(1-u)+Math.log(b[2])*u)};
}
// The factory pigtail stays attached while its connector is plugged in.
function factoryPlugWeight(part,vertex){
 if(part.name==='BatteryJSTPlug')return 1;
 if(part.name.startsWith('BatteryLead'))return Math.max(0,Math.min(1,(vertex[1]+15.5)/5.5));
 if(part.name!=='BatteryLiPo'||!part.componentVertexRanges)return 0;
 let weights=factoryPlugWeights.get(part);
 if(!weights){
  weights=new WeakMap();
  const ranges=part.componentVertexRanges;
  for(const name of ['BatteryLeadRed','BatteryLeadBlack','BatteryJSTPlug']){
   const range=ranges[name];if(!range)continue;
   const [start,count]=range;
   const verts=part.vertices.slice(start,start+count);
   // The wires exit the cell on the left and terminate together inside the plug.
   let xmin=Infinity;for(const p of verts)xmin=Math.min(xmin,p[0]);
   const [plugStart,plugCount]=ranges.BatteryJSTPlug;
   let plugX=-Infinity;for(let i=plugStart;i<plugStart+plugCount;i++)plugX=Math.max(plugX,part.vertices[i][0]);
   for(const p of verts)weights.set(p,name==='BatteryJSTPlug'?1:Math.max(0,Math.min(1,(p[0]-xmin-.35)/(plugX-xmin-.7))));
  }
  factoryPlugWeights.set(part,weights);
 }
 return weights.get(vertex)||0;
}
const factoryPlugWeights=new WeakMap();
function cadProject(v){
 const [x,y,z,w]=CAD_ASSEMBLY.REFERENCE_CAMERA_Q;
 return [(1-2*y*y-2*z*z)*v[0]+(2*x*y+2*z*w)*v[1]+(2*x*z-2*y*w)*v[2],
 (2*x*y-2*z*w)*v[0]+(1-2*x*x-2*z*z)*v[1]+(2*y*z+2*x*w)*v[2],
 (2*x*z+2*y*w)*v[0]+(2*y*z-2*x*w)*v[1]+(1-2*x*x-2*y*y)*v[2]];
}
// Assembly uses the same CAD meshes and hinge transforms as the product viewer.
function screwInstallPoint(q,p,progress,side=1,stand=20){
 const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 const approach=ease(progress/.4),engage=ease((progress-.4)/.6);
 const gap=(stand-2)*(1-approach)+2*(1-engage),r=side*10*Math.PI*(1-engage);
 const cy=Math.round((p.bounds[1]+p.bounds[4])*50)/100,cz=Math.round((p.bounds[2]+p.bounds[5])*50)/100,y=q[1]-cy,z=q[2]-cz;
 q[1]=cy+y*Math.cos(r)-z*Math.sin(r);q[2]=cz+y*Math.sin(r)+z*Math.cos(r);q[0]+=side*gap;
}
// An exploded layout separates every selected CAD object at its original scale.
(()=>{
 const host=document.createElement('section');host.id='explodedPanel';host.className='controls';host.hidden=true;
 host.innerHTML=animationHTML(`<div class="brand">Current selection / Blast View</div><h2 id="explodedTitle">Full exploded view</h2><p>Parts are grouped by assembly. Drag to rotate and scroll to zoom. Collapse the view to restore their assembled positions. </p><div class="assembly-stage"><canvas id="explodedCanvas" aria-label="Exploded view of the selection"></canvas><span id="explodedTag"></span></div><div class="playrow"><button id="explodedPlay" class="primary">Assemble</button><button id="explodedOpen">Fully exploded</button><button id="explodedClose">Assembled position</button><button id="explodedReset">Reset view</button><output id="explodedCount"></output></div><label>Explode amount <input id="explodedSeek" aria-label="Explode amount" type="range" min="0" max="100" value="100" step="1"></label><p class="notice">Show each of the current selections CAD Object, including hardware; whole view containing mobile phone reference model. Separated for the identification of parts and plugging is not a validated physical installation path. </p>`);
 document.getElementById('craftPanel').before(host);
 const el=id=>document.getElementById(id);let members=[],offsets=new Map(),amount=1,running=false,target=0,last=0,fitting=false;
 const view=new ModelView('explodedCanvas','exploded','explodedTag');
 view.visible=()=>members;
 view.point=(v,p,a)=>{const q=world(v,p,180,STROKE),u=fitting?a:amount,off=offsets.get(p.name)||[0,0,0];return q.map((x,i)=>x+off[i]*u);};
 function layout(){
  offsets=new Map();let x=0,y=0,row=0,group='';const gap=12,width=360;
  for(const p of members){
   const b=p.bounds,points=[];for(const xx of [b[0],b[3]])for(const yy of [b[1],b[4]])for(const zz of [b[2],b[5]])points.push(world([xx,yy,zz],p,180,STROKE));
   const lo=[0,1,2].map(i=>Math.min(...points.map(v=>v[i]))),hi=[0,1,2].map(i=>Math.max(...points.map(v=>v[i]))),w=Math.max(6,hi[0]-lo[0]),h=Math.max(6,hi[1]-lo[1]);
   if((group&&group!==p.group)||x+w>width){x=0;y+=row+gap;row=0;}group=p.group;
   offsets.set(p.name,[x-lo[0],y-lo[1],-lo[2]]);x+=w+gap;row=Math.max(row,h);
  }
 }
 view.fit=function(reset=true){if(reset)this.zoom=1;if(!members.length)return;const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];fitting=true;for(const a of [0,1])for(const p of members)for(const v of fitVertices(p)){const q=this.project(this.point(v,p,a));for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],q[i]);hi[i]=Math.max(hi[i],q[i]);}}fitting=false;this.center=lo.map((v,i)=>(v+hi[i])/2);this.baseScale=.86*Math.min(this.canvas.clientWidth/Math.max(1,hi[0]-lo[0]),this.canvas.clientHeight/Math.max(1,hi[1]-lo[1]));this.draw();};
 const render=view.draw.bind(view);view.draw=()=>{render();el('explodedTag').textContent=animationText('Current selection · '+members.length+' objects · '+Math.round(amount*100)+'% Open flat');};
 function draw(){el('explodedSeek').value=Math.round(amount*100);el('explodedPlay').textContent=animationText(running?'Pause':amount>.5?'Assemble':'Explode');view.draw();}
 el('explodedPlay').onclick=()=>{if(running)running=false;else{target=amount>.5?0:1;running=true;}draw();};
 el('explodedOpen').onclick=()=>{amount=1;running=false;draw();};el('explodedClose').onclick=()=>{amount=0;running=false;draw();};el('explodedReset').onclick=()=>view.reset();
 el('explodedSeek').oninput=()=>{amount=+el('explodedSeek').value/100;running=false;draw();};
 window.showExploded=(show,p)=>{host.hidden=!show;running=false;if(show){members=(p.parts||[p]).slice();amount=1;layout();el('explodedTitle').textContent=animationText(p.name==='assembly:product'?'Lockbox · Full exploded view':p.title+' · Structure explosion diagram');el('explodedCount').textContent=animationText(members.length+' / '+members.length+' objects');view.reset();draw();}};
 function tick(now){if(now-last<33){requestAnimationFrame(tick);return;}const dt=Math.min((now-last)/1000,.1);last=now;if(running&&!host.hidden&&!document.hidden&&window.activeWorkspaceTab==='process'){amount=Math.max(0,Math.min(1,amount+(target===1?1:-1)*dt/8));if(amount===target)running=false;draw();}requestAnimationFrame(tick);}requestAnimationFrame(tick);
})();
(()=>{
 const host=document.createElement('section');host.id='assemblyPanel';host.className='controls';host.hidden=true;
 host.innerHTML=animationHTML(`<div class="brand">Lockbox / Total</div><h2>Upper cap and lower shell · 3D Combining Process</h2><p>Two caps of internal components installed → Hinge alignment → Insert hinge pins → Check lid movement and locking</p><div class="assembly-stage"><canvas id="assemblyCanvas" aria-label="Shell assembly animation"></canvas><span id="assemblyTag"></span></div><div class="playrow"><button id="assemblyPlay" class="primary">Play</button><button id="assemblyRestart">Restart</button><button id="assemblyReset">Reset view</button><label>Speed <select id="assemblySpeed"><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option></select></label><output id="assemblyTime"></output></div><input id="assemblySeek" aria-label="Assembly progress" type="range" min="0" max="30" step="0.01" value="0"><div id="assemblySteps" class="craft-steps"></div><p id="assemblyCaption" role="status"></p><p class="notice">Drag to rotate · Scroll to zoom. Cell phone reference model hidden when it’s always loaded. This sequence joins the two shells. Check pin retention, assembly clearance and interference on the prototype. 30 Seconds are the duration of a demonstration. </p>`);
 document.getElementById('craftPanel').before(host);
 const detachable=PARTS.some(p=>p.name==='LowerHingeBracket');const el=id=>document.getElementById(id);
 const guarded=PARTS.some(p=>p.name==='HingePinGuard');
 let steps=detachable?[
 ['Prepare parts','First, take out the phone and turn on the top. Each removable hinge bracket takes two short M2 brass inserts and two M2×4 Countersunk screws fitted horizontally. '],
 ['Fit threaded inserts','From the inside face, heat-set the short brass insert sideways into the blind bore in the separate hinge bracket. Keep the outer wall intact. Let the insert cool before fitting the hinge bracket. Animation does not simulate heating. '],
 ['Position hinge brackets','Place both removable hinge brackets in the locating slots in the lower shell. Allow side clearance of 0.15 mm Assembly clearance. '],
 ['Tighten screws','The screw axes are perpendicular to the side wall. Working from inside, fit four M2×4 Countersunk screw through the reinforced lower wall into the brass hinge insert. The screw heads sit flush with the inner wall. The outer wall has no exposed screw holes. '],
 ['Align shells','Top cap spread to 180°, Align the holes in the hinge lugs on both shells with those in the removable hinge brackets. '],
 ['Insert hinge pins',guarded?'Both axes go in from the center to both ends, and both axes remain in the centre. At this point, the retreating arcs are not installed and will not block access. ':'Up and down the metallic axes, respectively. Head of the lower axis 40.5 mm, Up axle outward; Axial defense exit mode still pending. '],
 ['Close with bolt retracted','Locker back to the inside side 2.3 mm, Keep the latch opening clear. Close the lid on its hinges and seat it fully before operating the slider. '],
 ['Insert head and slide to lock','When it’s closed, in front of the slider 0.8 mm Process is sent horizontally from the lock head by slashing slot 2.3 mm; And then he slipped along the side wall of his cell phone towards the camera 7.2 mm, Put your head in the trough. Unlock the lock and take it back horizontally before you can open it. ']
 ]:[['Prepare shells','Prepare for upper and lower caps and metal axes. '],['Align hinges','Align the hinge holes in the two shells. '],['Insert hinge pins','Go up and down to the metal axle by axis. '],['Trial closure','Close with the latch unlocked. '],['Lock','Lock after closed. ']];
 if(guarded){steps.splice(6,0,['Fit pin retainer','Seat both pins fully, then lower the cylindrical retainer with its inserts into the locating slot. Its end face retains only the lower pin. The cylinder extends to the phone button opening, leaving 0.5 mm Gap. '],['Secure pin retainer','From inside the shell, fit the two M2 × 4 mm screws perpendicular to the wall to secure the lower pin retainer. Remove the retainer before withdrawing the pin.']);steps[1][1]+='Fit both brass inserts in the lower hinge barrel at this stage. ';}
 if(CFG.directMounts)steps[1]=['Check the tapped holes','Check both M2.5 threads in each base bracket and the four threads in the lid.'];
 const hingeSteps=steps.slice();
 const preassembledOffset=detachable?20:0;
 if(detachable)steps=steps.slice(4);
 steps[0]=['Prepare complete shells','Both shells have their internal components, latch and hinge brackets installed. Align the hinge holes, insert the pins, then fit the lower pin retainer. '];
 const shellSteps=steps.slice();let keeperAssembly=false,scopeNames=null,assemblyMode='shells';
 let duration=steps.length*5;el('assemblySeek').max=duration;
 if(detachable){host.querySelector('h2+p').textContent=animationText('Fit threaded inserts in the hinge brackets → Put it in the locator slot → Tighten the wall from inside → Two pairs → Insert the hinge pins');host.querySelector('.notice').textContent=animationText('Specially hide the shell installation wall to see the connector; whole machine displays the actual shell. The screw heads are inside the enclosure. Remove the phone before installing or removing the screws. M2 Test the short brass insert, the material behind the blind hole and pin retention on a prototype. Threads are schematic. 45 Seconds are the duration of a demonstration. ');}
 if(guarded){host.querySelector('h2+p').textContent=animationText('Secure the hinge brackets → Two pairs → From the center, through the axis → Block the axis → Fixed backstops on the inside → Open inspection');host.querySelector('.notice').textContent=animationText('Fit the inserts in the cylindrical lower pin retainer first. Install the retainer after inserting the pins. Only the lower pin uses this retainer. Close-up hides the shell for observation. Threads and heat-set inserts are schematic. Verify printed-part strength, tightening torque and pry resistance on a prototype. 55 Seconds are the duration of a demonstration. ');}
 host.querySelector('h2').textContent=animationText('From full upper and lower shell to assembly');
 host.querySelector('h2+p').textContent=animationText('Full upper and lower shell → Align hinges → Insert hinge pins → Fit the retaining hardware → Open and lock check');
 host.querySelector('.notice').textContent=animationText('Both shells have their internal parts and hinge brackets installed. Fit the hinge pins and retainers separately. Cell phone reference model hidden. This process does not repeat internal parts assembly. '+duration+' Seconds are the duration of a demonstration. ');
 const focus=document.createElement('select');focus.id='assemblyFocus';focus.setAttribute('aria-label','Assembly focus');focus.innerHTML='<option value="all">Complete case</option><option value="Lower">Lower hinge</option><option value="Upper">Upper hinge</option>';if(detachable)el('assemblyReset').after(focus);
 if(guarded)focus.insertAdjacentHTML('beforeend','<option value="Guard">Pin retainer</option>');
 let t=0,running=false,last=0,fitting=false;
 const smooth=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v);};
 const pinNames=new Set(PARTS.filter(p=>/PinA$/.test(p.name)).map(p=>p.name));
 const smallOLED=CFG.displayModule==='Waveshare14657';
 const horizontalPico=['PicoHorizontal-v3','PicoTop-v4','PicoCenter-v5'].includes(CFG.layoutRevision);
 const hasKeycaps=PARTS.some(p=>p.name==='DisplayKeycap1');
 function scopePose(v,p,time){
  const q=v.slice(),n=p.name;
  if(assemblyMode==='Lower shell'){
   if(n==='LockKeeper')q[2]+=26*(1-smooth((time-5)/5));
   if(/^LockKeeperScrew/.test(n)){const u=smooth((time-10)/5),cy=(p.bounds[1]+p.bounds[4])/2,cz=(p.bounds[2]+p.bounds[5])/2,y=q[1]-cy,z=q[2]-cz,r=8*Math.PI*u;q[1]=cy+y*Math.cos(r)-z*Math.sin(r);q[2]=cz+y*Math.sin(r)+z*Math.cos(r);q[0]-=16*(1-u);}
   if(n.startsWith('PhoneReference'))q[2]+=55*(1-smooth((time-20)/5));
  }else{
   if(n==='LidShellFit')return q;
   if(CFG.layoutRevision==='InvertedPerf29' && assemblyMode==='Upper shell'){
    if(n==='ClearWindow')q[2]-=16*(1-smooth(time/5));
    else if(n.startsWith('Battery'))q[2]-=20*(1-smooth((time-5)/5));
    else if(/^(DisplayClipScrew|PerfMountScrew)/.test(n))q[2]-=38*(1-smooth((time-20)/5));
    else if(/^(Display|Electronics)/.test(n))q[2]-=30*(1-smooth((time-15)/5));
    return q;
   }
   if(CFG.carrierRevision){
    const tray=-35*(1-smooth((time-30)/5));
    if(n.startsWith('ElectronicsCarrierInsert')||n==='DisplayBezel'||n.startsWith('DisplayFrameScrew'))return q;
    if(n.startsWith('ElectronicsCarrierScrew')){const u=smooth((time-35)/5);q[2]-=20*(1-u);return q;}
    if(n==='InnerCoverPanel'){q[2]-=45*(1-smooth((time-50)/3));return q;}
    if(n.startsWith('InnerCoverScrew')){q[2]-=52*(1-smooth((time-53)/2));return q;}
    if(n.startsWith('Motor')||n.startsWith('ElectronicsMotorTerminal')||/^(Lock|DriveCam|Cam|Eccentric|Slider|PositionSensor)/.test(n))return q;
    q[2]+=tray;
    const start=n==='ElectronicsCarrier'?0:n.startsWith('Display')||n==='ElectronicsOLEDPlug'?5:n.startsWith('ElectronicsPico')||n==='ElectronicsRetainer2'?10:n.startsWith('ElectronicsCharger')||n.startsWith('ElectronicsDriver')||['ElectronicsMotorDriver','ElectronicsRetainer3','ElectronicsRetainer4'].includes(n)?15:n.startsWith('Battery')&&!n.startsWith('BatteryAdapter')?40:20;
    if(n!=='ElectronicsCarrier')q[2]-=20*(1-smooth((time-start)/5));
    q[0]+=6*factoryPlugWeight(p,v)*(1-smooth((time-45)/5));
    return q;
   }
   if(CFG.roofWiringRevision){
    // Install prewired leads before the rigid modules.
    let start=n.startsWith('Display')||n==='ElectronicsOLEDPlug'?10:n.startsWith('ElectronicsPico')||n==='ElectronicsRetainer2'?15:n.startsWith('ElectronicsDriver')||n==='ElectronicsMotorDriver'||n==='ElectronicsRetainer3'?20:n.startsWith('BatteryStrap')||n==='BatteryNTC'?40:n.startsWith('Battery')&&!n.startsWith('BatteryAdapter')?35:n==='InnerCoverPanel'?50:5;
    if(n.startsWith('ElectronicsCharger')||n==='ElectronicsRetainer4'){q[2]-=30*(1-smooth((time-25)/3));q[0]+=6*(1-smooth((time-28)/2));return q;}
    q[2]-=30*(1-smooth((time-start)/5));
    q[0]+=6*factoryPlugWeight(p,v)*(1-smooth((time-45)/5));
    return q;
   }
   if(CFG.orientationRevision==='InwardFaces-v1'){
    let start=n.startsWith('Display')?0:n.startsWith('ElectronicsPico')||n==='ElectronicsRetainer2'?5:['ElectronicsMotorDriver','ElectronicsDriverIC','ElectronicsRetainer3'].includes(n)?10:n==='ElectronicsWiringReserve'?20:n.startsWith('ElectronicsOLED')?25:n.startsWith('ElectronicsHarness')||n.startsWith('BatteryAdapter')?30:n.startsWith('BatteryStrap')||n==='BatteryNTC'?40:n.startsWith('Battery')?35:n==='InnerCoverPanel'?50:0;
    if(n.startsWith('ElectronicsCharger')||n==='ElectronicsRetainer4'){q[2]-=35*(1-smooth((time-15)/3));q[0]-=6*(1-smooth((time-18)/2));return q;}
    q[2]-=30*(1-smooth((time-start)/5));
    if(n==='BatteryJSTPlug')q[0]+=6*(1-smooth((time-45)/5));
    return q;
   }
   if(CFG.mountRevision?.startsWith('UpperRoof')){
    if(n.startsWith('BatteryAdapter')){q[2]-=25*(1-smooth((time-45)/5));return q;}
    if(n.startsWith('BatteryStrap')){q[2]-=20*(1-smooth((time-15)/5));return q;}
    if(n.startsWith('Battery')){q[1]+=60*(1-smooth((time-10)/5));if(n==='BatteryJSTPlug')q[0]-=6*(1-smooth((time-50)/5));return q;}
    if(n.startsWith('ElectronicsPico')||n==='ElectronicsRetainer2'){q[1]-=32*(1-smooth((time-5)/5));return q;}
    if(['ElectronicsMotorDriver','ElectronicsDriverIC','ElectronicsRetainer3'].includes(n)){q[1]+=20*(1-smooth((time-25)/5));return q;}
    if(n.startsWith('ElectronicsCharger')||n==='ElectronicsRetainer4'){q[2]-=35*(1-smooth((time-30)/3));q[0]-=6*(1-smooth((time-33)/2));return q;}
    const start=n==='InnerCoverPanel'?55:n.startsWith('Display')?20:n==='ElectronicsWiringReserve'?35:n.startsWith('ElectronicsOLED')?40:n.startsWith('ElectronicsHarness')?45:0;
    q[2]-=30*(1-smooth((time-start)/5));return q;
   }

   if(smallOLED&&n==='ElectronicsOLEDPlug'){q[0]+=9*(1-smooth((time-35)/5));return q;}
   if(smallOLED&&/^Display/.test(n)){const start=n==='DisplayBezel'?0:n==='DisplayOLED14657'?2.5:5;q[2]-=(n==='DisplayBezel'?18:28)*(1-smooth((time-start)/2.5));return q;}
   if(hasKeycaps){
    if(n==='DisplayBezel'){q[2]-=30*(1-smooth(time/2));return q;}
    if(/^DisplayKeycap/.test(n)||n==='DisplayJoystickCap'){q[2]-=18*(1-smooth((time-2)/3));return q;}
   }
   if(CFG.electronicsRevision==='PicoRTCv1'){
    const realTime=time;
    if(horizontalPico){
     if(n.startsWith('ElectronicsCharger')||n==='ElectronicsRetainer4'){
      q[2]-=55*(1-smooth((realTime-70)/3));q[0]-=6*(1-smooth((realTime-73)/2));return q;
     }
     if(n.startsWith('Battery')){const start=n.startsWith('BatteryStrap')?78:75;q[2]-=70*(1-smooth((realTime-start)/(n.startsWith('BatteryStrap')?2:3)));return q;}
    }
    if(CFG.wiringRevision)time=time<30?time:time<55?30:time-20;
    if(p.netName&&CFG.wiringRevision){
     // Flexible loom: HAT solder ends stay on the display; Pico ends follow tray.
     const wire=PARTS.find(w=>w.routePoints?.length&&w.hatPin===p.hatPin),points=wire?.routePoints;
     if(points?.length){const a=points[0],b=points[points.length-1],f=Math.max(0,Math.min(1,(a[1]-v[1])/(a[1]-b[1])));q[2]-=45*(1-smooth((time-45)/3))*f;q[0]+=(horizontalPico?0:6)*(1-smooth((time-48)/2))*f;}
     return q;
    }

    if(p.assemblyStage>=0){
     if(n.startsWith('ElectronicsUSBService')){const u=smooth((time-50)/5);if(n.endsWith('Socket'))q[0]-=12*(1-u);else if(n.endsWith('Plug'))q[1]+=8*(1-u);else q[2]-=18*(1-u);return q;}
     const trayShift=-45*(1-smooth((time-45)/3));
     if(!n.startsWith('ElectronicsCarrierScrew'))q[0]+=(horizontalPico?0:6)*(1-smooth((time-48)/2));
     if(n.startsWith('ElectronicsCarrierScrew'))q[2]-=25*(1-smooth((time-50)/5));
     else if(n==='ElectronicsHarness1')q[2]+=trayShift+18*(1-smooth((time-50)/5));
     else q[2]+=trayShift+(n==='ElectronicsCarrier'?0:22*(1-smooth((time-p.assemblyStage*5)/5)));
     return q;
    }
    const start=n==='InnerCoverPanel'?55:5;
    q[2]-=(n==='InnerCoverPanel'?65:30)*(1-smooth((time-start)/5));return q;
   }

   if(p.purchasedModule==='Waveshare13890'||(CFG.displayModule==='Waveshare13890'&&n==='DisplayBezel')){q[2]-=32*(1-smooth((time-5)/5));return q;}
   const category=partCategory(p);
   const start=n==='InnerCoverPanel'?25:/Screw|Mount/.test(n)&&category==='Fasteners'?20:/^(Display|Button)/.test(n)||n==='ClearWindow'?5:category==='Electronics and power'?10:15;
   const exterior=/^(DisplayBezel|DisplayReference|Button|ClearWindow|WindowScrew)/.test(n),distance=n==='InnerCoverPanel'?65:exterior?30:40;
   q[2]+=(exterior?1:-1)*distance*(1-smooth((time-start)/5));
  }
  return q;
 }
 function pose(v,p,time){
  const playbackTime=time;
  if(assemblyMode==='battery'){
   const q=v.slice(),n=p.name;
   if(n==='BatteryInsulation')return q;
   if(n.startsWith('BatteryStrap')){q[2]-=20*(1-smooth((time-10)/5));return q;}
   if(n==='BatteryAdapterPHPlug')q[0]+=(CFG.roofWiringRevision?6:-6)*(1-smooth((time-15)/5));
   else if(n.startsWith('BatteryAdapterWire')){if(CFG.roofWiringRevision){const end=p.routePoints.at(-1),weight=Math.max(0,1-Math.hypot(v[0]-end[0],v[1]-end[1],v[2]-end[2])/8);q[0]+=6*(1-smooth((time-15)/5))*weight;}else q[0]-=6*(1-smooth((time-15)/5))*Math.max(0,Math.min(1,(v[1]+6)/14.7));}
   else if(n==='BatteryAdapterSocket')return q;
   else {
    if(CFG.orientationRevision)q[2]-=30*(1-smooth((time-5)/5));else if(CFG.mountRevision)q[1]+=60*(1-smooth((time-5)/5));else q[2]-=25*(1-smooth((time-5)/5));
    const u=1-smooth((time-20)/5);
    q[0]+=(CFG.roofWiringRevision?6:-6)*u*factoryPlugWeight(p,v);
   }
   return q;
  }
  if(assemblyMode==='screen'){
   const q=v.slice(),n=p.name;
   if(smallOLED){if(n==='DisplayOLED14657')q[2]-=16*(1-smooth((time-5)/5));else if(n==='DisplayRetainer')q[2]-=22*(1-smooth((time-10)/5));else if(/Screw/.test(n))q[2]-=26*(1-smooth((time-15)/5));return q;}
   if(/^DisplayKeycap/.test(n)||n==='DisplayJoystickCap')q[2]-=14*(1-smooth(time/5));
   else if(p.purchasedModule==='Waveshare13890')q[2]-=30*(1-smooth((time-5)/5));
   else if(/Screw/.test(n))q[2]-=40*(1-smooth((time-10)/5));
   return q;
  }
  if(assemblyMode==='Upper shell'||assemblyMode==='Lower shell')return scopePose(v,p,time);
  // Omit the two motionless preparation holds in the complete hinge sequence.
  if(assemblyMode==='hinges-keeper')time=time<10?time+5:time+10;
  else if(assemblyMode==='hinges')time+=5;
  const sequenceTime=time;
  time=Math.max(0,time-(keeperAssembly?15:0))+(['Hinge','hinges','hinges-keeper'].includes(assemblyMode)?0:preassembledOffset);
  const base=detachable?15:0,local=time-base;
  let a=180,s=STROKE;
  const closing=guarded?25:15;
  if(local>=closing&&local<closing+5)a=180*(1-smooth((local-closing)/5));
  else if(local>=closing+5){a=0;s=STROKE*(1-smooth((local-closing-5)/5));}
  const q=world(v,p,a,s),separate=1-smooth((local-5)/5);
  if(keeperAssembly&&(p.name==='LockKeeper'))q[2]+=26*(1-smooth((sequenceTime-5)/5));
  if(keeperAssembly&&/^LockKeeperScrew/.test(p.name)){
   screwInstallPoint(q,p,(sequenceTime-10)/5,-1,16);
  }
  if(p.group==='FrontCover'){q[0]-=35*separate;q[2]+=24*separate;}
  if(CFG.directMounts && p.name.startsWith('LidHinge')){
   const screw=p.name.includes('Screw');
   q[0]+=(screw?22:14)*(1-smooth((time-(screw?15:10))/5));
   return q;
  }
  if(pinNames.has(p.name)){let direction=CFG.version==='slider15'&&p.name==='UpperPinA'?1:-1;if(guarded)direction*=-1;q[1]+=direction*(p.bounds[4]-p.bounds[1]+10)*(1-smooth((local-10)/5));}
  if(guarded&&(p.name==='HingePinGuard'||/HingeGuardInsert/.test(p.name)))q[2]+=24*(1-smooth((time-30)/5));
  if(guarded&&/HingeGuardInsert/.test(p.name))q[0]+=12*(1-smooth((time-5)/5));
  if(guarded&&/HingeGuardScrew/.test(p.name)){
   screwInstallPoint(q,p,(time-35)/5);
  }
  if(detachable&&/HingeBracket/.test(p.name))q[2]+=20*(1-smooth((time-10)/5));
  if(detachable&&/HingeInsert/.test(p.name)){q[0]+=12*(1-smooth((time-5)/5));q[2]+=20*(1-smooth((time-10)/5));}
  if(detachable&&/HingeScrew/.test(p.name)){
   screwInstallPoint(q,p,['hinges','hinges-keeper'].includes(assemblyMode)&&CFG.version==='slider15'?(playbackTime+(assemblyMode==='hinges'?10:0)-(p.name.startsWith('Lower')?20:23))/2:(time-15)/5);
  }
  return q;
 }
 const view=new ModelView('assemblyCanvas','assembly','assemblyTag');
 const cadMode=()=>['hinges','hinges-keeper'].includes(assemblyMode)&&CFG.version==='slider15';
 const cadTime=()=>t+(assemblyMode==='hinges'?10:0);
 const cadStarts=()=>assemblyMode==='hinges'?CAD_ASSEMBLY.STEP_TIMES.slice(2).map(x=>x-10):CAD_ASSEMBLY.STEP_TIMES;
 const cadFraming=()=>cadMode()&&focus.value==='all';
 const defaultProject=view.project.bind(view);
 view.project=v=>cadFraming()?cadProject(v):defaultProject(v);
 const stepIndex=()=>cadMode()?Math.max(0,cadStarts().findLastIndex(x=>t>=x)):Math.min(steps.length-1,Math.floor(t/5));
 const lid=PARTS.find(p=>p.name==='LidShellFit');
 const integralKnuckles=!CFG.directMounts&&lid&&!PARTS.some(p=>p.name==='LidLowerEar0')&&detachable;
 const hingeContext=()=>integralKnuckles&&(assemblyMode==='Hinge'||!focus.hidden&&focus.value!=='all');
 view.partOpacity=p=>{
  if(p===lid&&hingeContext())return .23;
  if(!cadMode())return undefined;
  const at=cadTime();let fade=0;
  if(['RearShellFit','LidShellFit','ElectronicsCarrier'].includes(p.name))fade=smooth((at-49)/3);
  if(p.name==='RearShellFit')fade=Math.max(fade,smooth(at/2)*(1-smooth((at-10)/2)));
  const base=(p.transparency||0)/100;
  if(p.name==='LockKeeper'){const u=smooth((at-3)/2)*(1-smooth((at-10)/2));return 1-(base*(1-u)+.85*u);}
  return 1-(base*(1-fade)+.90*fade);
 };

 const accessReview=document.createElement('details');accessReview.id='assemblyAccessReview';accessReview.hidden=true;
 accessReview.innerHTML='<summary>Assembly review: revise the mount and insertion path</summary><ul><li>Two screws above the screen frame are covered Pico Cover, should be installed Pico Tighten the screen before doing so; it must also be removed Pico. </li><li>Pico, The current battery, charger and distribution block insertion paths intersect integral supports. Do not force these parts into place as shown. </li><li>Seat the driver board before fitting its strap. Pre-solder the harness outside the enclosure and connect the board end first. Connect the battery last. </li><li>It is recommended that the support to block the loading path be replaced by a disassembly bar; batteries are used to open fixed bands and preset exit locations. Strap anchor strength, print tolerances and hand clearance for connecting and disconnecting plugs still need testing. </li></ul><a href="../output/cad/slider15/installation-access-report.txt" target="_blank" rel="noopener">Check the assembly report</a>';
 host.querySelector('h2+p').after(accessReview);
 let wireFocus=false;
 const wireStarts=new Map();for(const [group,start] of [['Power and ground',35],['SPI Show',40],['I²C Communications',40],['Buttons and joystick',45]]){const members=PARTS.filter(p=>p.routePoints?.length&&p.wiringGroup===group);members.forEach((p,i)=>wireStarts.set(p.hatPin,start+i*5/members.length));}

 const wireButton=document.createElement('button');wireButton.id='assemblyWireFocus';wireButton.textContent=animationText('OLED Connect to close-up');el('assemblyReset').after(wireButton);
 const wireSelect=document.createElement('select');wireSelect.id='assemblyWireSelect';wireSelect.setAttribute('aria-label','OLED Connect Selection');wireSelect.innerHTML='<option value="">All wires</option>'+PARTS.filter(p=>/^ElectronicsOLEDWire/.test(p.name)&&p.routePoints?.length).map(p=>'<option value="'+p.hatPin+'">'+esc(p.netName)+' · '+(smallOLED?'OLED ':'H')+p.hatPin+' → '+esc(p.picoGPIO)+' / P'+p.picoPin+'</option>').join('');wireButton.after(wireSelect);
 wireButton.onclick=()=>{wireFocus=!wireFocus;wireButton.textContent=animationText(wireFocus?'Return shell':'OLED Connect to close-up');view.fit();draw();};wireSelect.onchange=()=>{const p=PARTS.find(p=>/^ElectronicsOLEDWire/.test(p.name)&&p.routePoints?.length&&p.hatPin===wireSelect.value);if(p){const end=p.wiringGroup==='Power and ground'?39.9:['SPI Show','I²C Communications'].includes(p.wiringGroup)?44.9:49.9;t=Math.max(t,end-(assemblyMode==='oled-wiring'?30:0));running=false;}draw();};
 const ports=document.createElement('select');ports.id='assemblyPorts';ports.setAttribute('aria-label','Port Name');ports.innerHTML='<option value="pico">Pico: all 40 pins</option><option value="oled">OLED connector pins</option><option value="off">Hide pin labels</option>';wireSelect.after(ports);ports.onchange=()=>draw();
 const picoPins=['GP0','GP1','GND','GP2','GP3','GP4','GP5','GND','GP6','GP7','GP8','GP9','GND','GP10 / SCK','GP11 / MOSI','GP12 / OLED RST','GP13 / DC','GND','GP14 / CS','GP15 / KEY1','GP16 / KEY2','GP17 / KEY3','GND','GP18 / UP','GP19 / DOWN','GP20 / LEFT','GP21 / RIGHT','GND','GP22 / PRESS','RUN / RESET','GP26 / ADC0','GP27 / ADC1','AGND','GP28 / ADC2','ADC_VREF','3V3 OUT','3V3_EN','GND','VSYS','VBUS / USB 5V'];
 if(smallOLED){picoPins[13]='GP10 / SDA';picoPins[14]='GP11 / SCL';picoPins[15]='GP12';picoPins[16]='GP13';picoPins[18]='GP14';picoPins[19]='GP15';picoPins[20]='GP16';picoPins[21]='GP17';picoPins[23]='GP18';picoPins[24]='GP19';picoPins[25]='GP20';picoPins[26]='GP21';picoPins[28]='GP22';}
 const wiringTable=document.createElement('details');wiringTable.id='oledWiringTable';wiringTable.hidden=true;
 wiringTable.innerHTML='<summary>View All 16 Root Guide Counter Table</summary><table><thead><tr><th>Signal</th><th>OLED HAT Physical Foot</th><th>Pico GPIO / Physical Foot</th></tr></thead><tbody>'+PARTS.filter(p=>/^ElectronicsOLEDWire/.test(p.name)&&p.routePoints?.length).map(p=>'<tr><td>'+esc(p.netName)+'</td><td>P'+esc(p.hatPin)+'</td><td>'+esc(p.picoGPIO)+' / P'+esc(p.picoPin)+'</td></tr>').join('')+'</tbody></table>';
 if(smallOLED)wiringTable.innerHTML=wiringTable.innerHTML.replace('16 Root','4 Root').replace('OLED HAT Physical Foot','OLED Interface').replace(/<td>P(VCC|GND|SDA|SCL)<\/td>/g,'<td>$1</td>');
 el('assemblyCaption').after(wiringTable);

 const peek=document.createElement('button');peek.id='assemblyPeek';peek.textContent=animationText('Internal Perspective: Open');peek.setAttribute('aria-pressed','true');el('assemblyReset').after(peek);let peekOn=true;
 peek.onclick=()=>{peekOn=!peekOn;peek.textContent=animationText('Internal Perspective: '+(peekOn?'On':'Off'));peek.setAttribute('aria-pressed',String(peekOn));draw();};
 const lockCloseup=()=>['hinges','hinges-keeper','shells','shells-keeper'].includes(assemblyMode)&&focus.value==='all'&&(cadMode()?cadTime()>=50&&cadTime()<55:t>=duration-5);
 view.previewOpacity=.08;view.transparentPart=p=>(lockCloseup()&&['LidShellFit','RearShellFit','ElectronicsCarrier'].includes(p.name))||(wireSelect.value&&p.netName&&p.hatPin!==wireSelect.value)||(peekOn&&assemblyMode==='Upper shell'&&CFG.electronicsRevision==='PicoRTCv1'&&(/^(Display|Button|Window)/.test(p.name)||['LidShellFit','InnerCoverPanel','ClearWindow'].includes(p.name))&&(!wireFocus||p.name==='DisplayHATHeader')); 

 view.visible=()=>PARTS.filter(p=>{
  if(p===lid&&hingeContext())return true;
  if(scopeNames&&!scopeNames.has(p.name))return false;
  if(wireFocus&&!/^Electronics(Pico|OLED)|^Display(HAT|Header|OLED)/.test(p.name))return false;
  const wiringSequence=CFG.wiringRevision&&['Upper shell','oled-wiring'].includes(assemblyMode)&&!(CFG.roofWiringRevision&&assemblyMode==='Upper shell');
  if(wiringSequence&&p.netName&&!fitting&&t<(wireStarts.get(p.hatPin)??45)-(assemblyMode==='oled-wiring'?30:0))return false;
  if(focus.value==='all')return assemblyMode==='Lower shell'||!p.name.startsWith('PhoneReference');
  const side=focus.value==='Guard'?'Lower':focus.value;
  return p.name.startsWith('LidHinge'+(side==='Lower'?1:2))||p.name.startsWith('LidHingeBracket'+(side==='Lower'?1:2))||p.name.startsWith(side+'Hinge')||p.name===side+'PinA'||p.name==='Lid'+side+'Ear0'||
   (side==='Lower'&&(p.name==='HingePinGuard'||p.name.startsWith('HingeGuard')));
 });
 focus.onchange=()=>{view.reset();draw();};
 view.point=(v,p,a)=>{if(smallOLED&&wireFocus){const shift=9*(1-smooth(((fitting?a:t)-5)/5));if(p.name==='ElectronicsOLEDPlug')return [v[0]+shift,v[1],v[2]];if(p.routePoints?.length){const first=p.routePoints[0],last=p.routePoints[p.routePoints.length-1],f=Math.max(0,Math.min(1,(v[1]-last[1])/(first[1]-last[1])));return [v[0]+shift*f,v[1],v[2]];}}return wireFocus?v.slice():pose(v,p,fitting?a:t);};
 // Fit all stages once, so the camera does not track or conceal assembly motion.
 view.fit=function(reset=true){if(reset)this.zoom=1;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];fitting=true;for(const time of Array.from({length:duration/2.5+1},(_,i)=>i*2.5))for(const p of this.visible().filter(p=>p!==lid||!hingeContext()))for(const v of fitVertices(p)){const q=this.project(this.point(v,p,time));for(let i=0;i<3;i++){min[i]=Math.min(min[i],q[i]);max[i]=Math.max(max[i],q[i]);}}fitting=false;this.center=min.map((x,i)=>(x+max[i])/2);this.baseScale=.82*Math.min(this.canvas.clientWidth/Math.max(1,max[0]-min[0]),this.canvas.clientHeight/Math.max(1,max[1]-min[1]));this.draw();};
 const wireOverlay=document.createElementNS('http://www.w3.org/2000/svg','svg');wireOverlay.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';view.canvas.after(wireOverlay);
 function drawWireOverlay(){wireOverlay.replaceChildren();if(!wireFocus)return;const w=view.canvas.clientWidth,h=view.canvas.clientHeight,scale=view.baseScale*view.zoom;wireOverlay.setAttribute('viewBox',`0 0 ${w} ${h}`);
  const shown=view.visible().filter(p=>p.routePoints?.length&&(!wireSelect.value||p.hatPin===wireSelect.value));
  for(const p of shown){const points=p.routePoints.map(v=>{const q=view.project(view.point(v,p));return [w/2+(q[0]-view.center[0])*scale,h/2-(q[1]-view.center[1])*scale];});const line=document.createElementNS('http://www.w3.org/2000/svg','polyline');line.setAttribute('points',points.map(v=>v.join(',')).join(' '));line.setAttribute('fill','none');line.setAttribute('stroke',wireSelect.value?'#d25b12':'rgb('+p.colors[0].map(v=>Math.round(v*255)).join(',')+')');line.setAttribute('stroke-width',wireSelect.value?'2.5':'1.2');wireOverlay.append(line);
   if(wireSelect.value)for(const [point,label] of [[points[0],(smallOLED?'OLED ':'HAT P')+p.hatPin],[points[points.length-1],p.picoGPIO+' / Pico P'+p.picoPin]]){const dot=document.createElementNS('http://www.w3.org/2000/svg','circle');dot.setAttribute('cx',point[0]);dot.setAttribute('cy',point[1]);dot.setAttribute('r','4');dot.setAttribute('fill','#d25b12');wireOverlay.append(dot);const text=document.createElementNS('http://www.w3.org/2000/svg','text');text.setAttribute('x',point[0]+7);text.setAttribute('y',point[1]-7);text.setAttribute('font-size','12');text.setAttribute('fill','#163d30');text.setAttribute('paint-order','stroke');text.setAttribute('stroke','#fff');text.setAttribute('stroke-width','3');text.textContent=animationText(label);wireOverlay.append(text);}
  }
 }
 const picoBoard=PARTS.find(p=>p.name==='ElectronicsPicoPCB');
 function picoPort(name){
  if(picoBoard?.portLocations)return picoBoard.portLocations[name];
  const legacy=PARTS.find(p=>p.name===name);
  return legacy&&[0,1,2].map(i=>(legacy.bounds[i]+legacy.bounds[i+3])/2);
 }
 function drawPortLabels(){
  ports.hidden=!wireFocus;view.canvas.parentElement.style.minHeight=wireFocus&&ports.value!=='off'?'480px':'';if(!wireFocus||ports.value==='off')return;
  const w=view.canvas.clientWidth,h=view.canvas.clientHeight,scale=view.baseScale*view.zoom;if(w<1||h<1)return;
  const project=v=>{const q=view.project(v);return [w/2+(q[0]-view.center[0])*scale,h/2-(q[1]-view.center[1])*scale];};
  const svg=(tag,attrs,text)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text)n.textContent=animationText(text);wireOverlay.append(n);return n;};
  const entries=[];
  if(ports.value==='pico'){for(let pin=1;pin<=40;pin++){const point=picoPort('ElectronicsPicoPad'+pin);if(point)entries.push({pin,text:'P'+pin+' · '+picoPins[pin-1],point:project(point),side:pin<=20?0:1});}}
  else for(const p of PARTS.filter(p=>/^ElectronicsOLEDWire/.test(p.name)&&p.routePoints?.length))entries.push({pin:p.hatPin,text:(smallOLED?'OLED ':'HAT P')+p.hatPin+' · '+p.netName,point:project(view.point(p.routePoints[0],p)),side:smallOLED?(['VCC','GND'].includes(p.hatPin)?0:1):Number(p.hatPin)%2?0:1});
  const col=Math.min(210,w*.28),gap=Math.min(19,(h-80)/20);
  for(const side of [0,1]){const list=entries.filter(e=>e.side===side).sort((a,b)=>a.point[1]-b.point[1]);const start=Math.max(48,(h-list.length*gap)/2);list.forEach((e,i)=>{const y=start+i*gap,x=side?w-col-10:10,edge=side?x:x+col;const active=wireSelect.value&&PARTS.some(p=>p.hatPin===wireSelect.value&&(ports.value==='pico'?String(p.picoPin)===String(e.pin):String(p.hatPin)===String(e.pin)));const color=active?'#c05213':'#32614e';svg('path',{d:`M ${e.point[0]} ${e.point[1]} L ${edge} ${y}`,stroke:color,'stroke-width':active?2:.65,opacity:active?1:.45,fill:'none'});svg('circle',{cx:e.point[0],cy:e.point[1],r:active?3.5:2,fill:color});svg('rect',{x,y:y-gap*.48,width:col,height:gap-1,rx:3,fill:active?'#ffead9':'#fffffff0'});svg('text',{x:x+6,y:y+4,'font-size':Math.min(12,gap*.7),fill:color},e.text);});}
  const usb=picoPort('ElectronicsPicoUSB');
  if(ports.value==='pico'&&usb){const q=project(usb);svg('text',{x:Math.max(col+16,Math.min(w-col-190,q[0]-65)),y:Math.max(28,q[1]-24),'font-size':13,fill:'#173f32',stroke:'#fff','stroke-width':4,'paint-order':'stroke'},'Micro-USB · programming / power');}
  svg('text',{x:w/2,y:h-12,'text-anchor':'middle','font-size':11,fill:'#315847'},ports.value==='pico'?'P = physical pin · GP = GPIO number':smallOLED?'4-pin PH2.0 side-entry connector · verify the markings on the module':'OLED Rear female header terminals · Leader lines identify the corresponding solder joints');
 }
 const render=view.draw.bind(view);view.draw=()=>{
  const center=view.center,scale=view.baseScale;
  if(!fitting&&cadFraming()){const camera=cadCameraPose(cadTime());view.center=cadProject(camera.center);view.baseScale=view.canvas.clientHeight/camera.height;}
  else if(!fitting&&lockCloseup()){
   const u=smooth((t-(duration-5))/2),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
   for(const x of [15,46])for(const y of [-68,-43])for(const z of [13,26]){const q=view.project([x,y,z]);for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],q[i]);hi[i]=Math.max(hi[i],q[i]);}}
   const target=lo.map((v,i)=>(v+hi[i])/2),targetScale=.7*Math.min(view.canvas.clientWidth/(hi[0]-lo[0]),view.canvas.clientHeight/(hi[1]-lo[1]));
   view.center=center.map((v,i)=>v+(target[i]-v)*u);view.baseScale=scale+(targetScale-scale)*u;
  }
  try{render();drawWireOverlay();drawPortLabels();
   if(KEYHOLE&&lockCloseup()){
    const w=view.canvas.clientWidth,h=view.canvas.clientHeight,scale=view.baseScale*view.zoom;
    wireOverlay.setAttribute('viewBox',`0 0 ${w} ${h}`);
    const project=p=>{const q=view.project(p);return [w/2+(q[0]-view.center[0])*scale,h/2-(q[1]-view.center[1])*scale];};
    const a=project([44,-61,18]),b=project([44,-47,18]),dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len;
    const svg=(tag,attrs,text)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text)n.textContent=animationText(text);wireOverlay.append(n);};
    svg('path',{d:`M ${a} L ${b} M ${b[0]-9*ux+5*uy},${b[1]-9*uy-5*ux} L ${b} L ${b[0]-9*ux-5*uy},${b[1]-9*uy+5*ux}`,fill:'none',stroke:'#b85d17','stroke-width':3});
    svg('text',{x:b[0]+8,y:b[1]-8,fill:'#733a13','font-size':13,'paint-order':'stroke',stroke:'#fff','stroke-width':3},'On the side wall → Camera · 8 mm');
   }
  }finally{view.center=center;view.baseScale=scale;}
  el('assemblyTag').textContent=animationText(lockCloseup()?'Lock closeup · Transparent shell':wireSelect.value?wireSelect.options[wireSelect.selectedIndex].text:'Assembly preview · '+steps[stepIndex()][0]);
 };
 function assemblyStepCaption(step){
  if(CFG.directMounts&&step[0]!==step[1])return step[1];
  if(step[2])return step[2];
  if(assemblyMode==='battery'||(assemblyMode==='Upper shell'&&CFG.layoutRevision==='InvertedPerf29'))return step[1];
  return animationCaption(step);
 }
 function draw(){const stage=stepIndex();el('assemblySeek').value=t;el('assemblyTime').textContent=animationText(t.toFixed(1)+' / '+duration+' s');el('assemblyCaption').textContent=assemblyStepCaption(steps[stage]);el('assemblyPlay').textContent=animationText(running?'Pause':t>=duration?'Restart':'Play');[...el('assemblySteps').children].forEach((b,i)=>b.classList.toggle('active',i===stage));view.draw();}
 function rebuildSteps(){el('assemblySteps').replaceChildren();steps.forEach((s,i)=>{const b=document.createElement('button');b.textContent=animationText((i+1)+'. '+s[0]);b.onclick=()=>{t=cadMode()?cadStarts()[i]:i*5;running=false;draw();};el('assemblySteps').append(b);});}
 rebuildSteps();
 el('assemblyPlay').onclick=()=>{if(t>=duration)t=0;running=!running;draw();};el('assemblyRestart').onclick=()=>{t=0;running=true;draw();};el('assemblyReset').onclick=()=>{if(CFG.orientationRevision&&['Upper shell','oled-wiring','battery'].includes(assemblyMode)){view.tilt=-1.2;view.yaw=1.35;view.fit();}else view.reset();};el('assemblySeek').oninput=()=>{t=+el('assemblySeek').value;running=false;draw();};
 window.showAssembly=(show,mode='shells',selection)=>{host.hidden=!show;if(show){
  scopeNames=selection?new Set(selection.parts.map(p=>p.name)):null;
  assemblyMode=mode==='scope'?selection.title:mode;focus.hidden=!!selection;
  keeperAssembly=mode==='shells-keeper'||mode==='hinges-keeper';t=0;running=false;focus.value='all';
  steps=keeperAssembly?[
   ['Shells and separate receiver','Keep both shells assembled and in position. Remove only the lower-shell latch receiver and its two screws. The other internal components and hinge brackets are already installed. '],
   ['Locate receiver','Pointing to the bottom of the biased positioning key, decentralising the locks along the back corner of the entrance into the bottom of the slot; automatic alignment of the chute walls on both sides and failure to complete it. Seat the part fully, then fit the screws from inside. '],
   ['Fasten receiver from inside','Crushing two vertical sides from inside the cell cavity M2×4 Countersunk screws threaded into the metal base. We’ll fix the locks, then make a two-fold connection. '],
   ...shellSteps
  ]:shellSteps.slice();
  if(['Hinge','hinges','hinges-keeper'].includes(assemblyMode))steps=[...(keeperAssembly?steps.slice(0,3):[]),...hingeSteps.map(step=>step.slice())];
  if(assemblyMode==='Lower shell')steps=[['Lower shell and receiver','The lower-shell assembly includes the shell, latch receiver, two mounting screws and reference phone. See the hinge assembly section for installation. '],['Seat receiver','Seat the tapped receiver in the lower-shell pocket with the large opening toward USB-C and the narrow slot toward the camera.'],['Fasten from inside','From inside the phone cavity, fit two M2.5 × 4 mm screws through the wall into the tapped receiver.'],['Inspect receiver','Check that the base sits flush, the screw heads are recessed and the button opening is clear before inserting the phone. '],['Check phone clearance','Check clearance using the reference phone after securing the receiver. Remove the actual phone before using tools inside the enclosure.'],['Lower shell complete','The lower-shell components are in position. Join the two shells at the hinge during final assembly.']];
  if(assemblyMode==='Upper shell')steps=[['Upper shell components','The upper-shell parts are shown by module and layer, preserving their positions in the mounting plane. Hinges are listed separately. '],['Position display and controls','Align the display with its viewing window. For the Waveshare version, install the assembled display, buttons, joystick and connector from inside as a single module. Insert the bezel from inside.'],['Position electronics','Position the boards, power components and wiring envelopes. Check the final mounting and connection details against the hardware.'],['Position motor and slider','Move the motor, bracket, eccentric cam, bolt and guide into position as one assembly. Keep its internal connections intact. '],['Install fasteners','Fit each fastener from its accessible side. Confirm the thread, size and tightening torque for the final hardware.'],['Position inner cover','Finally, insert the interior panel to avoid blocking the operating area before internal components are installed. '],['Upper shell complete','Check the module positions before joining the upper shell, hinges and lower shell. ']];
  if(assemblyMode==='Upper shell'&&CFG.electronicsRevision==='PicoRTCv1')steps=[
   ['Bezel and control caps','Disconnect USB and the battery. Fit the bezel, three button caps and joystick cap from inside. The display module retains the caps in the next step. Prepare the headerless Pico, RTC, charger and driver. Set the charger current to the value specified for this circuit.'],
   ['Display and carrier','Install the complete OLED module from inside. Align the joystick and cap without disturbing the solder joints. Check all three buttons, all four joystick directions and the centre press. Each control should release freely. Leave the tray outside the enclosure for wiring.'],
   ['Inspect carrier','Check the tray supports and insulation. Confirm clearance for modules, connectors and wires. Leave the four tray screws out for now. '],
   ['RTC','Fit the RTC module with its CR1220 backup cell in the designated tray position. Keep it clear of the OLED and the 40-pin connector.'],
   ['Pico','Fit the headerless Pico to the tray. Check GPIO numbering against physical pin numbers before soldering. Leave clearance for the Micro-USB extension plug.'],
   ['Charger and driver','Fit the USB-C charger board with the DC barrel jack removed, then fit the complete DRV8838 driver module.'],
   ['Wire and secure','Wire the RTC, display, motor driver and NTC temperature sensor according to the diagram. Insulate and strain-relieve the leads. Check for shorts and correct polarity with power disconnected. The CAD harness represents the space required.'],
   ['Place LiPo battery','Place the nominal 60 × 36 × 7 mm battery on the insulating pad. Leave it disconnected. Check actual clearance for the pouch seams, protection board and leads.'],
   ['Secure battery','Use a removable insulating strap. Leave clearance above the battery, avoid compressing the pouch and keep screws clear of the cell. '],
   ['Install carrier','Stagger the tray internally first 6 mm Lift the top and move it laterally USB-C Place the opening in the side wall, clear of the bolt, hinge and OLED Plugin. '],
   ['Secure and connect service port','Tighten the tray screws first; Micro-USB Extend the parent seat by loading it from its inner side into the right opening and insert a short-line header Pico, Collapse and fix lines. This extension is an optional package, which must be tested in a fixed manner. Inspection USB Data communication and power polarity, final lithium-laying batteries; right Micro-USB Debug, left USB-C charging. '],
   ['Install inner cover','Pack the line and confirm that there is no cord to load it into the inside panel; screens, batteries and control panels are covered without a strung line. '],
   ['Upper shell complete','Keep the top cap on 15 mm. The model shows component envelopes and installation order. Check connectors, wire bend radius, retention strength and temperature rise during charging on the hardware. ']
  ];
  if(assemblyMode==='Upper shell'&&CFG.wiringRevision)steps.splice(6,1,
   ['Identify ports','Disconnect USB With lithium batteries. HAT Interfaces and Pico Both 40 Feet, but not right in. On a physical basis Pin1 positioning. Verify the model pin locations against the hardware. The space is only ready for direct soldering HAT soldertails in the plug. No more male switchboards. '],
   ['Power and ground','Solder the power connections first/Land: Pico P36(3V3) → HAT P1, P17; Pico P38(GND) → HAT P6. HAT P2, P4 Leave disconnected. Select a wire in the menu above to see its endpoints. '],
   ['SPI Show Lines','HAT P23 → GP10/P14; P19 → GP11/P15; P22 → GP12/P16; P18 → GP13/P17; P24 → GP14/P19. Hold 4-wire SPI, SH1106 drivers;no need MISO. '],
   ['Buttons and joystick','HAT P40/P38/P36 → Pico P20/P21/P22; HAT P31/P35/P29/P37/P33 → Pico P24/P25/P26/P27/P29. We’re going to use the grid on every road 10k Pull Up To 3V3, The resistor is in the power distribution area. Its final layout is pending. '],
   ['Inspect insulation','Separately 16 wires for continuity, adjacent joints for shorts, and 3V3/GND. Insulation fixed and residual maintenance left. Just for now Pico USB Light SH1106, Check all eight inputs, then disconnect power before continuing assembly. The model shows flexible line deformation, which cannot be used as a routed chart. ']
  );
  if(assemblyMode==='screen')steps=[['Insert control caps','Turn the frame over and put three button caps and a rocker hat from inside. The pole cap is dented and the detachment side remains inside. '],['Fit complete display module','Whole OLED Approaching the frame from inside; original roller pole into caps, three original button-to-cap. Do not remove internal parts of the module, do not glue rock poles. '],['Secure module and bezel','Install the module and bezel screws from inside. The bezel attaches to the upper shell (Hide the shell in this local view). Avoid strangling and trapping the cap. '],['Check five-way operation','Check the three-key echoes one by one; the roller’s moving in four directions and coming back loose, then check the central pressurization. ±8°Inclination 0.3 mm The pressure is a model to avoid the assumption that real switch processes and official travels will be tested. ']];
  if(assemblyMode==='oled-wiring')steps=[['Identify both boards','Show full only OLED HAT, Raspberry Pi Pico RP2040 Lines. Both plates, though 40 Feet, but not right in. Disconnect the power source, confirm by physical tag Pin 1. '],['Power and common ground','Pico P36 (3V3 OUT)Connection HAT P1, P17; Pico P38 (GND)Connection HAT P6. HAT P2, P4 Leave disconnected. Solder the wires to the existing HAT soldertails and Pico Solder pads. '],['SPI Show Communications','And then you take it CLK, DIN, RST, DC, CS Five lines; using four lines SPI, No, I don’t MISO. Select a single line in the drop-down menu to see physical foot numbers at both ends. '],['Button and joystick inputs','Eight-way connection to the three key and five-way pole. Increase by established circuit 10kΩ Pull Up To 3V3; The pull-up resistor is in the power distribution area under development and is outside this detail view. '],['Inspect before powering on','Test each wire for continuity, check adjacent joints for shorts and verify supply polarity. Insulate and strain-relieve the wires, then use Pico USB Check the display and all eight inputs. Expand the pin table below. Verify pin orientation against the actual hardware. ']];
  if(smallOLED){
   const wireSteps=[['Identify four-pin connector','Waveshare14657 It’s a full stand-alone screen; PH2.0 The plug’s on the side. Press VCC/GND/SDA/SCL Specimetric checks. We can’t use old ones HAT with 40 Foot Number. '],['Insert connector from the side','Power outages, with four core plugs coming up the side of the screen -X Push into parentage;do not press from above display. Plugin key and needle sequence require physical confirmation. '],['Connect power to power with I²C','VCC→Pico P36/3V3, GND→P38; SDA→GP10/P14, SCL→GP11/P15. Use I²C1; Pico Built-in timer, GP0/GP1/GP2 clearance. '],['Insulate and secure','Check solder joint insulation and route the four-core cable with enough slack for bends. Lined paths are closed, and the threads and actual line length will be physically defined. '],['Inspect before powering on','Check short circuits and power polarity. Use it first Pico USB Test SSD1306 128×32; There are no keys or rollers on this edition, and the solids have not materialized yet. ']];
   if(assemblyMode==='oled-wiring')steps=wireSteps;
   if(assemblyMode==='screen')steps=[['Identify bezel','Only narrow screens open the window. The old three keys and the swing hole have been removed. Load a face frame from the top side of the cover. '],['Fit complete display','Whole block Waveshare14657 Entering the locator from the inside, glass facing out, side-plugs reserved. '],['Fit retaining frame','Emplace from inside C Pressure frame, binding PCB Edges, without pressing glass or screen line. '],['Secure the retainer','', 'Drive the two M2 × 2.5 screws from the component side into the carrier to secure the OLED retainer. Check that the frame bears on the PCB edges.'],['Inspect and wire','Check the middle screen, unpressure glass and then check the circuits and power catalogue to see the four-chip interconnector. ']];
   if(assemblyMode==='Upper shell'){steps[0]=['Install narrow display bezel','Load a small frame from the top side; keys and rollers are not set on this version. '];steps[1]=['Install display module','Put in full 14657 Modules, internal side load PCB retaining frame and screws. The module is purchased as one unit. '];steps.splice(6,5,...wireSteps);}
  }
  if(CFG.timerRevision==='PicoTimer-v2'&&assemblyMode==='Upper shell'){
   steps[3]=['Check insulation and supply','No longer install independence RTC and backup batteries; check tray insulation and power lines, Pico It takes a constant power supply to make the clock tick. '];
   steps[4]=['Orient the Pico USB port inward','Install the headerless Pico with its Micro-USB port facing inward toward −Y. Open the inner cover and lift the tray for debugging. This version has no external Pico debug port.'];
   const idx=steps.findIndex(s=>s[0]==='Secure and connect service port');
   if(idx>=0)steps[idx]=['Secure and test power','Secure the tray and route the harness. Check for shorts and verify polarity before connecting the battery last. External USB-C For charging; Micro-USB Use only for inside maintenance. '];
  }
  if(horizontalPico&&assemblyMode==='Upper shell'){
   steps[4]=['Top Pico','Position the Pico on the upper tray with Micro-USB facing left inside the enclosure. Retain the display position and check access to the solder pads and USB plug.'];
   steps[5]=['Prepare charger and driver','Fit the DRV8838 on the left and route its control and motor leads. Reserve the space below the display for distribution. Install the charger after the tray is in the shell, with USB-C facing right.'];
   steps[11]=['Prepare battery','Prepare the AKY0638 pack and the separate SYP-to-PH2 adapter. Disconnect USB and the battery. Verify the 500 mA charger setting and check continuity from battery positive to BAT+ and negative to BAT−.'];
   steps[12]=['Arrange wire harness','Secure and insulate the display, motor and power wiring. Leave space for the charger and install the battery last.'];
   steps[13]=['Install carrier','Insert the tray and Pico from inside the lid. Leave the battery and charger out while checking the supports and four mounting points.'];
   steps[14]=['Install right charger','Offset the charger inward by 6 mm, align it with its supports, then slide USB-C into the right-hand opening and fasten the board. Leave the battery out for now.'];
   steps[15]=['Battery and straps','Seat the AKY0638 pack on insulation with 0.5 mm clearance above it under the strap. Connect the adapter PH2 end to the charger BAT port, stow the slack, then connect the original SYP battery plug. Do not compress or solder directly to the pouch cell.'];
   steps[16]=['Cover and inspection','Make sure the wires aren’t caught. USB-C Charge from Right; Pico Micro-USB Debugging only from the box. '];
  }
  if(CFG.mountRevision?.startsWith('UpperRoof')&&assemblyMode==='Upper shell')steps=[['Check roof mounting points','The skylight is closed and the screen window remains open. Check the upper side support and battery limit slots to remove an independent electronic tray. '],['Top Pico','Pico Horizontally above the upper, raised inner support, USB toward the inside of the box. Pre-solder the leads and check insulation. '],['Slide battery into cradle','Leave the driver and wiring out for now. Slide the battery pack down the groove from the top with its plug disconnected. '],['Secure and fit temperature sensor','Installation of straps and NTC, Keep the amount above the core, and don’t hold it tight. '],['Install display','Full OLED Move down from inner load 6mm Then the display opens and avoids the top Pico and USB Plugin. '],['Driver on the left','Will DRV8838 It’s fixed on the upper support in the center of the left. '],['Charger on the right','First, get to the support height and then we’ll be on our side USB-C Load right opening and fix. '],['Power distribution','Secure the power distribution assembly above the left-hand driver board. Retain the fuse, isolation diode and decoupling. '],['OLED Wiring','Connection VCC, GND, SDA, SCL; Keep it the same GPIO Allocation. '],['Connect driver and supply','Collapse drive, electrical cords and SYP Present PH2 adapter cable. Check polarity and insulation point by point. '],['Connect battery last','USB Disconnect; check no short circuits, final docking SYP Battery plugs. '],['Fit inner cover','Check the parts on the inside side of the top cap, attach a spaceless cord and then load the cell phone. ']];
  if(CFG.orientationRevision==='InwardFaces-v1'&&assemblyMode==='Upper shell')steps=[['Fit display first','Show face outward; first top right angle frame, complete OLED and retaining frame, then tighten the frame screws. '],['Orient the Pico inward','Pico It’s in the middle of the screen Micro-USB toward the inner work area, with the back against the lid supports. Pre-solder the leads outside the enclosure. '],['Driver components face inward','DRV8838 Face the chip and terminals toward the inside of the box, PCB Back to the top plate; fixed belts organized separately. '],['Charger components face inward','Adafruit 4755 Full panel installation, component face-in; thin shell plates to be removed first DC Round hole. Cut it open 1A jumper and solder 0.5A Trail. USB-C Side-to-side opening; BATT Connect the battery adapter cable, OUT Load, no swap. '],['Power distribution location','Mount the power distribution assembly on the lid supports. The block represents reserved space. '],['Connect four display wires','Connect VCC, GND, SDA and SCL to the Pico solder pads. Keep the GPIO assignments shown in the wiring diagram.'],['Arrange power wires','Connect the charger board first PH2 Load and organize the power and control lines, SYP Battery side remains disconnected. '],['Battery label faces inward','Face the battery label inward and lower the whole pack into place from inside. Do not force it through the closed channel. '],['Fit straps and temperature sensor','Installation from the inside to open the straps and NTC, Do not squeeze the core; anchor strength needs to be sampled. '],['Connect battery last','Disconnect USB, Check polarity and insulation, then dock SYP Battery plugs. '],['Install inner cover','Check that the inner cover does not press on solder joints, connectors or wiring. ']];
  if(CFG.roofWiringRevision&&assemblyMode==='Upper shell')steps=[
 ['Disconnect power and pre-solder','USB and battery disconnected. Pre-solder outside the enclosure Pico, DRV8838, charger board and two-pin plug. Check every signal and its polarity. Omit the separate distribution block. '],
 ['Route wires along roof','Put the lead line in the inside top sank, first fix the main power and control lines, then put them on OLED And the temperature line. A small number of cross-sections with different chutes to avoid the steering lines pressing each other; fixed by insulation tape. F1 and D1 As an independent insulation component. '],
 ['Install display','Load first OLED, Face and pressure frame, screw the screen screws; four lines go back to the top Pico. '],
 ['Install Pico','Pico Center the board with its back toward the lid roof and components facing inward. Route leads from the back of the pre-soldered through-holes into the shallow groove, keeping them clear of PCB Between support and support. '],
 ['Install left driver','Mount the DRV8838 on the left when viewed from the component side. Connect GP6 to PH, GP7 to EN, GP8 to SLEEP and 3V3 to VCC. Connect a common ground and use OUT1 and OUT2 for the motor.'],
 ['Install right charger','View by Widget, Adafruit4755 On the right: move in first 6mm, And then get to the holding position, and the last slide USB-C Into new openings. Keep Disassembly DC Plugin and 0.5A Settings. OUT via F1 Split to Driver VIN and D1, D1 Cathodes Pico VSYS. '],
 ['Check routing and insulation','Check OUT and BATT Plugin not reversed; check F1/D1 Insulation of points and duct belts. Driver board VM No, no. The power supply VIN Use plate-mounted back protection. The steering line bends and lines require a physical test. '],
 ['Place battery','Whole package AKY0638 Put it inside; SYP Move the connector into the central opening. Leave it disconnected and keep it clear of the space beneath the charger board and cell. '],
 ['Secure and fit temperature sensor','Load to open the straps, NTC Paste inside battery; NTC The fuses go around the edge of the core and then to the top plate. '],
 ['Connect battery last','Check guide, short circuit, diode direction and polarity; USB Last connection after disconnect SYP. First-time electrically tested temperature rises. '],
 ['Refit inner cover','Check the top-board chute, support and cover sheet for no threads, then complete the open check. Current wiring and assembly icons, with physical confirmation of the outline, curved radius and fuse type. ']];
  if(CFG.carrierRevision&&assemblyMode==='Upper shell')steps=[
 ['Carrier and mounting points','Prepare the 1.2 mm circuit carrier outside the enclosure. Check the four short M2 brass inserts in the lid and the side seal at the USB-C opening. Leave the battery disconnected.'],
 ['Mount display to carrier','Fit the bezel on top. Position the complete OLED on the carrier with its display toward the window and its connector facing the component side. Secure the PCB with its retaining frame.'],
 ['Install Pico','Solder and clean the assembly outside the enclosure, then use two 0.2mm Back insulated film fixed Pico. Avoid holes and components, face to operator, Micro-USB facing inward. '],
 ['Install driver and charger','The drive is left, USB-C Charger board on the right. Pasting of back insulation film to the bottom plate, preservation of plug-in and soldering operating space; replacement of film during maintenance. '],
 ['Wire from component side','Bring wires in from the visible pad side and keep them above the board. Do not route them from PCB Backline. Collapse OUT Branch, Pico Control Line, OLED Four-line and temperature gauges. '],
 ['Inspect and secure wiring','Check the end and polarity, insulation F1/D1 solder joints. Secure the wires with removable insulating tape. Electron wires to the bottom plate and connect. '],
 ['Install complete carrier','Move the preassembled, prewired carrier toward the lid roof from inside. Turn screen to the window, USB-C Enter the open installation slot with a side seal. '],
 ['Tighten from inside','Insert four M2 × 4 mm screws from the component side into the brass inserts in the lid. Connect the two motor leads.'],
 ['Battery and temperature sensor','Place the battery in its seat last. Fit the strap and temperature probe without compressing the pouch cell. '],
 ['Inspect before connecting power','Disconnect USB. Check for shorts, verify polarity and inspect the insulation before connecting the SYP battery plug.'],
 ['Arrange and inspect','Do not install internal protection covers. Secure loose wires. Check joint insulation, phone clearance and lid movement. The enclosure transparency control also shows the circuit carrier. ']];
  if(assemblyMode==='battery')steps=[['Check cradle orientation','The AKY0638 pack is at most 52.5 × 35 × 6.5 mm. Disconnect USB and the battery. Check that the cradle is smooth and verify the adapter polarity.'],['Place battery','Face the battery label inward and retain the original protection board and leads. For the reversed layout, insert the battery from inside and fit the strap afterward. '],['Secure and fit temperature sensor','Fit the strap with 0.5 mm clearance above the battery. Place the temperature probe against the pack without compressing the pouch.'],['Connect charger end','Connect the PH2 end of the separate adapter to the charger BAT port. Leave the SYP battery end disconnected.'],['Connect battery last','Verify that battery positive leads to BAT+ and negative to BAT−. With USB disconnected, connect the original SYP battery plug to its matching adapter. Never force it into the PH2 socket.'],['Arrange and finish','Stow the original lead slack so it does not press against the cell or pull on the connector. Confirm the connector fit and the 500 mA charger setting on the hardware.']];
  if(CFG.layoutRevision==='InvertedPerf29' && assemblyMode==='Upper shell')steps=[
   ['Install transparent windows','Seat the rectangular clear window on the inside ledge. Check the 0.50 mm clearance at each side of the e-paper viewing area.'],
   ['Secure battery','Place the broad side of the EEMB 803448 battery against its insulating pad. Leave slack in the lead and keep the battery disconnected during assembly.'],
   ['Populate the perfboard','Fit the Pico, DRV8835 driver and 6092 charger to the perfboard outside the enclosure. Secure the display module at its four corners with its long edge parallel to the phone.'],
   ['Install the perfboard in the lid','Connect the SPI cable. Face the components and display glass toward the window and the solder side toward the phone. Seat the perfboard on its four bosses and align USB-C with the side opening.'],
   ['Fasten the perfboard from inside','Fit eight M2.5 × 6 mm low-head screws into the tapped lid bosses and display clips. Trim protruding leads, cover them with insulation and check clearance between the glass and the window.'],
   ['Connect and check','Check battery plug polarity and the charging-current setting. Before testing automatic locking, check motor startup current, end-stop detection and wiring on the assembled hardware.']];
  wireFocus=assemblyMode==='oled-wiring';wireSelect.value='';wiringTable.hidden=!wireFocus;wireButton.textContent=animationText('OLED Connect to close-up');wireButton.hidden=!(assemblyMode==='Upper shell'&&CFG.wiringRevision);wireSelect.hidden=!(wireFocus||(assemblyMode==='Upper shell'&&CFG.wiringRevision));
  peek.hidden=!(assemblyMode==='Upper shell'&&CFG.electronicsRevision==='PicoRTCv1');host.classList.toggle('pico-assembly',!peek.hidden);if(!peek.hidden){view.tilt=CFG.orientationRevision?-1.2:1.2;view.yaw=1.35;}
  if(cadMode())steps=CAD_ASSEMBLY.STEPS.slice(assemblyMode==='hinges'?2:0).map(x=>[x,x]);
  else if(assemblyMode==='hinges-keeper')steps=steps.filter((_,i)=>i!==0&&i!==3);
  else if(assemblyMode==='hinges')steps=steps.slice(1);
  if(CFG.reinforcementRevision){
   steps=steps.map(s=>s[0]==='Buckle Guide'?['Engage nested rim','Retract the bolt first. Close the lid slowly. Let the entry chamfers guide the lips into the grooves on the latch side and both ends. Check all three edges are seated and no wires are trapped before moving the bolt. Each rim is printed as part of its shell and needs no separate screws. ']:s[0]==='Open flat'?['Open and inspect rim','Open flat 180°, Check hinge-end clearance and look for rubbing at the mating lip. The outer surface of the two lids remains flat and the top height of the embedded edge is the same; actual defensive strength requires a sample load test. ']:s);
  }
  if(CFG.directMounts){
   const instructions={
    'Insert both hinge pins':['Fit the steel pivots','Insert Ø1.4 mm pins through aligned bores and form the second heads without clamping the printed barrels.'],
    'Fit threaded inserts':['Check the tapped holes','Check the M2.5 threads in the lid and base brackets.'],
    'Position hinge brackets':['Position hinge brackets','Fit two detachable leaves to the lid and two brackets to the lower shell. Align the original pin bores.'],
    'Locate receiver':['Seat the receiver','Lower the tapped receiver into the case, aligning both holes.'],
    'Fasten receiver from inside':['Bolt the receiver','Drive two M2.5 × 4 mm countersunk screws into the tapped receiver from the phone cavity.'],
    'Tighten lower hinge screws':['Secure the long hinge','Drive 3 mm screws from outside the lid and 4 mm screws from inside the base.'],
    'Tighten upper hinge screws':['Secure the short hinge','Use the same 3 mm lid and 4 mm base screws. Tighten only until seated.'],
    'Tighten screws':['Secure both pairs of hinges','Use M2.5 × 3 mm on the lid and M2.5 × 4 mm on the base.'],
    'Secure pin retainer':['Secure side cover','Fit two M2.5 × 4 mm screws through the side wall into the tapped cover.'],
    'Fit pin retainer':['Fit side cover','Seat the side cover in the former guard pocket. The headed pins retain themselves.'],
    'Prepare parts':['Prepare parts','Separate the four hinge brackets, pins, guard and M2.5 hardware.']
   };
   if(CFG.prototypeModel)Object.assign(instructions,{
    'Insert both hinge pins':['Fit the steel pivots','Slide each Ø3 mm shaft outward from the middle. Both heads face the stopper.'],
    'Tighten lower hinge screws':['Secure the long hinge','Install M2.5 × 5 mm PH1 screws from inside both shells.'],
    'Tighten upper hinge screws':['Secure the short hinge','Use M2.5 × 5 mm PH1 screws from inside. Tighten only until seated.'],
    'Tighten screws':['Secure both pairs of hinges','Use M2.5 × 5 mm PH1 screws from inside both shells.'],
    'Secure pin retainer':['Secure side cover','Drive two M2.5 × 5 mm PH1 screws from the phone cavity into the tapped stopper.'],
    'Fit pin retainer':['Fit side cover','Seat the stopper between the two heads after inserting both pins.'],
   });
   steps=steps.map(s=>instructions[s[0]]||s);
  }
  duration=cadMode()?CAD_ASSEMBLY.CAMERA_SHOTS.at(-1)[0]-(assemblyMode==='hinges'?10:0):steps.length*5;el('assemblySeek').max=duration;rebuildSteps();
  host.querySelector('h2').textContent=animationText(keeperAssembly?'Upper and lower shell assembly · Install locks separately':'From full upper and lower shell to assembly');
  host.querySelector('h2+p').textContent=animationText(keeperAssembly?'Full upper and lower shell+Independent lock → Seat receiver → Fasten from inside → Two caps connected → Open inspection':'Full upper and lower shell → Align hinges → Insert hinge pins → Fit the retaining hardware → Open and lock check');
  host.querySelector('.notice').textContent=animationText((keeperAssembly?'The latch receiver and two screws are shown separately. The remaining internal parts stay assembled. ':'Both shells have their internal parts, latch and hinge brackets installed. ')+'Separately installed connecting axes and anti-regression units; mobile phone reference model hidden. '+duration+' Seconds are the duration of a demonstration. ');
  if(selection){host.querySelector('h2').textContent=animationText(selection.title+' · assembly');host.querySelector('h2+p').textContent=animationText('Current Directory: '+selection.title+' · '+selection.parts.length+' parts · Do not show other directory parts');host.querySelector('.brand').textContent=animationText('Lockbox / '+selection.title);host.querySelector('.notice').textContent=animationText((assemblyMode==='Hinge'?'The enclosure is hidden to show hinge preassembly, pin insertion, retainer installation and rotation. ':assemblyMode==='Upper shell'?'Component layer positioning icon; module internal is considered pre-assembly and current path is not a validated process route. ':'Install the latch receiver and screws before inserting the reference phone. ')+'Verify assembly, tolerances and strength on a physical prototype. '+duration+' Seconds are the duration of a demonstration. ');}
  else{host.querySelector('.brand').textContent=animationText('Lockbox / Upper shell · Hinge · Lower shell');host.querySelector('h2+p').textContent=animationText(keeperAssembly?'Shell locks are fixed → Align the upper and lower shells → Insert and retain the hinge pins → The whole thing’s ready for inspection':'Preload and lower shells → Insert and retain the hinge pins → The whole thing’s ready for inspection');}
  if(mode==='hinges'||mode==='hinges-keeper'){
   host.querySelector('h2').textContent=animationText('Lockbox · assembly');
   host.querySelector('h2+p').textContent=animationText('Fit the threaded inserts first → Secure the hinge brackets → Align shells → Insert hinge pins → Secure pin retainer → Open inspection');
   host.querySelector('.notice').textContent=animationText('Keep internal components installed in both shells. Begin with the removable hinge brackets, inserts, screws, pins and retainers separated. The integral hinge lugs stay attached to the upper shell. '+(keeperAssembly?'Set the lock first. ':'')+'The illustrated assembly path is approximate. Verify tolerances and strength on a prototype. ');
  }
  if(assemblyMode==='Hinge'&&integralKnuckles)host.querySelector('.notice').textContent='The transparent lid shows the two integral, bored knuckles that receive the steel pins.';
  if(assemblyMode==='screen'){host.querySelector('h2').textContent=animationText('Screen, key cap and rocker hat · Install');host.querySelector('h2+p').textContent=animationText('Put your hat on the inside → Fit complete display module → Fixed → Check five-way operation');host.querySelector('.notice').textContent=animationText('Show only the current screen directory. The pole cap is a stand-alone printout, with the original roller still being fully purchased module; installation path is indicative and physical verification by pressure, midback, printing official travel. ');view.tilt=.9;view.yaw=.45;}
  if(assemblyMode==='oled-wiring'){host.querySelector('h2').textContent=animationText('OLED Display ↔ Raspberry Pi Pico · Wiring');host.querySelector('h2+p').textContent=animationText('Identify ports → Power and common ground → SPI → Buttons and joystick → Checking for electrical access');host.querySelector('.notice').textContent=animationText('Here’s the main panel Pico RP2040, No, it’s not Raspberry Pi 4/5. This view shows the two selected boards, their wiring and solder joints, and the complete display module. The wires appear in connection order. Check connector positions and wire gauges against the hardware before soldering. ');view.tilt=CFG.orientationRevision?-1.2:1.2;view.yaw=1.35;}
  if(assemblyMode==='battery'){host.querySelector('h2').textContent=animationText('AKY0638 · Battery installation and adapter cable');host.querySelector('h2+p').textContent=animationText('Positioning → Battery → Fixed belt → PH2 Charger-board end → SYP Battery end');view.tilt=CFG.orientationRevision?-.7:.7;view.yaw=.35;}
  if(smallOLED&&assemblyMode==='screen'){host.querySelector('h2').textContent=animationText('0.91″ Independent Screen · Install');host.querySelector('h2+p').textContent=animationText('Face frame → Whole Screen → Internal Pressure Frame → Secure with screws → Inspection');host.querySelector('.notice').textContent=animationText('36×12.5mm is the nominal outline. Check thickness, connector clearance and retaining frame clearance against the actual part. Keys are not created. ');}
  if(smallOLED&&assemblyMode==='oled-wiring'){host.querySelector('h2+p').textContent=animationText('Four core interfaces → Side plug → 3.3V / GND / SDA / SCL → Fixed & Inspection');host.querySelector('.notice').textContent=animationText('Waveshare14657 + Pico I²C1, Four-line connection, no button. Plug-in along the side openings; end sequence, backlink, bend radius subject to physical review. The animation shows placement only. Soldering and harness movement are outside its scope. ');}
  if(CFG.directMounts&&['hinges','hinges-keeper','Hinge'].includes(assemblyMode)){
   host.querySelector('h2+p').textContent='Check threads → Fit removable lid and case hinges → Align shells → Fit pins and guard';
   host.querySelector('.notice').textContent='Use 3 mm screws on the lid from outside and 4 mm screws on the base from inside. The animation shows part order schematically.';
  }
  accessReview.hidden=!(CFG.layoutRevision!=='InvertedPerf29'&&CFG.mountRevision==='UpperRoof-v2-Raised'&&!CFG.orientationRevision&&['Upper shell','screen','battery'].includes(assemblyMode));
  if(!accessReview.hidden){host.querySelector('h2+p').textContent=animationText('Layout · The insertion path intersects the mount. Revise the mount before using the assembly sequence shown');}
  el('craftPanel').hidden=true;const rear=el('rearPrintPanel');if(rear)rear.hidden=true;view.fit();draw();
 }else {running=false;el('craftPanel').hidden=false;}};
 function tick(now){if(now-last<33){requestAnimationFrame(tick);return;}const dt=Math.min((now-last)/1000,.1);last=now;if(running&&!host.hidden&&!document.hidden&&window.activeWorkspaceTab==='process'){t=Math.min(duration,t+dt*+el('assemblySpeed').value);if(t>=duration)running=false;draw();}requestAnimationFrame(tick);}requestAnimationFrame(tick);
})();

// Slider15 lock subassembly: real CAD parts, explicit unresolved retention joints.
(()=>{
 if(CONFIG.version!=='slider15')return;
 const el=id=>document.getElementById(id),host=document.createElement('section');
 host.id='lockAssemblyPanel';host.className='controls';host.hidden=true;
 const receiverSteps=[
  ['Prepare receiver','Take the phone out of the lower shell. Check both M2.5 threads in the metal receiver.'],
  ['Locate receiver','Lower the rectangular receiver into its seat until its base rests on the pocket floor.'],
  ['Fasten receiver from inside','Insert both countersunk screws along the sidewall normal. Seat their heads against the inside of the case.']
 ];
 const guideSteps=[
  ['Prepare roof hardware','Check the M2.5 threads in both metal guide lugs. The carriage and bolt head are loose on the bench.'],
  ['Slide in the bolt head','Feed the shoe into the open outboard end of the cross-slide. Keep the follower facing the guide plate.'],
  ['Engage the eccentric pin','Fit the carriage slot over the integral cam pin along its axis. The cam and pin move as one part.'],
  ['Fit the rail guides','Slide each guide onto the carriage rail from its nearest free end.'],
  ['Capture the follower','Bring the plate up from the phone side and engage its closed slot over the bolt head follower. Align the countersunk mounting holes with the guides.'],
  ['Seat the assembly','Lift the assembled guides and plate into the upper shell with the guide holes aligned to the two roof holes.'],
  ['Clamp plate and guides','Drive two M2.5 × 15 mm countersunk screws from the roof through the guides into the tapped plate.'],
  ['Check the bolt travel','Retract the bolt, then turn the cam to lock. The head first enters the receiver sideways and then slides toward the camera end.']
 ];
 let steps=receiverSteps;
 host.innerHTML=animationHTML(`<div class="brand">The lock / Local installation</div><h2>Latch receiver and sliding bolt · Detailed installation process</h2><p>Lock column position → Tighten the screws from inside → Shell preloading driver → Axis in the direction → It’s a counterweight → Inner fixed → Process Check</p><div class="assembly-stage"><canvas id="lockAssemblyCanvas" aria-label="Lock installation animation"></canvas><span id="lockAssemblyTag"></span></div><div class="playrow"><button id="lockAssemblyPlay" class="primary">Play assembly</button><button id="lockAssemblyRestart">Restart</button><button id="lockAssemblyReset">Reset view</button><label>Focus <select id="lockAssemblyFocus" aria-label="Locks set up observation range"><option value="all">Complete lock</option><option value="keeperMount">Receiver fasteners</option><option value="keeper">Receiver and bolt</option><option value="drive">Drive and guides</option></select></label><label>Speed <select id="lockAssemblySpeed"><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option></select></label><output id="lockAssemblyTime"></output></div><input id="lockAssemblySeek" aria-label="Lock assembly progress" type="range" min="0" max="60" step="0.01" value="0"><div id="lockAssemblySteps" class="craft-steps"></div><p id="lockAssemblyCaption" role="status"></p><p class="notice">Installation sequence, 60 Seconds are not actual hours. Shells, lined and sensor hide; locking uses two inner sides M2×4 The screws thread into the metal base. Threads are schematic. Check printed wall strength and tightening torque. Cam retention and motor clamping are still under development. </p>`);
 el('craftPanel').before(host);
 const receiverNames=new Set(['LockKeeper','LockKeeperScrew1','LockKeeperScrew2']);
 const guideNames=new Set(['LockHead','LockGuideTrack','LockGuideInsert1','LockGuideInsert2','LockSlider','SliderGuide1','SliderGuide2','DriveCam','CamSetScrew','MountScrew3','MountScrew4']);
 window.isLockAssemblyPart=p=>receiverNames.has(p.name)||guideNames.has(p.name);
 let t=0,running=false,last=0,fitting=false;
 let duration=18,scopeNames=null,guideMode=false;
 const smooth=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v);};
 const progress=(time,start)=>smooth((time-start)/6);
 function pose(v,p,time){
  const n=p.name;
  if(!guideMode){
   const q=v.slice();
   if(n==='LockKeeper'){
    q[2]+=18*(1-progress(time,6));
   }
   else screwInstallPoint(q,p,(time-12)/6,-1,16);
   return q;
  }
  const stroke=time<42?0:time<45?STROKE*smooth((time-42)/3):STROKE*(1-smooth((time-45)/3));
  const q=drivePoint(v,p,stroke);
  if(n.startsWith('LockGuideInsert')){q[2]-=6*(1-progress(time,0));return q;}
  // Assemble the stack on the bench, then move it to the inserts as a unit.
  q[2]-=22*(1-progress(time,30));
  if(n==='DriveCam'||n==='CamSetScrew'){q[0]-=12*(1-progress(time,12));return q;}
  if(n==='LockHead')q[0]+=9*(1-progress(time,6));
  if(/^SliderGuide/.test(n))q[1]+=(n==='SliderGuide1'?-16:16)*(1-progress(time,18));
  if(n==='LockGuideTrack')q[2]-=9*(1-progress(time,24));
  if(/^MountScrew[34]$/.test(n)){
   const u=(time-36)/6,approach=smooth(u/.4),engage=smooth((u-.4)/.6);
   const cx=(p.bounds[0]+p.bounds[3])/2,cy=(p.bounds[1]+p.bounds[4])/2;
   const angle=-10*Math.PI*(1-engage),x=q[0]-cx,y=q[1]-cy;
   q[0]=cx+x*Math.cos(angle)-y*Math.sin(angle);q[1]=cy+x*Math.sin(angle)+y*Math.cos(angle);
   q[2]+=16*(1-approach)+2*(1-engage);
  }
  return q;
 }
 const view=new ModelView('lockAssemblyCanvas','lockAssembly','lockAssemblyTag');
 view.visible=()=>PARTS.filter(p=>scopeNames?.has(p.name)&&(guideMode?guideNames:receiverNames).has(p.name));
 view.point=(v,p,time)=>pose(v,p,fitting?time:t);
 view.fit=function(reset=true){if(reset)this.zoom=1;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];fitting=true;for(let time=0;time<=duration;time+=3)for(const p of this.visible())for(const v of fitVertices(p)){const q=this.project(this.point(v,p,time));for(let i=0;i<3;i++){min[i]=Math.min(min[i],q[i]);max[i]=Math.max(max[i],q[i]);}}fitting=false;this.center=min.map((v,i)=>(v+max[i])/2);this.baseScale=.82*Math.min(this.canvas.clientWidth/Math.max(1,max[0]-min[0]),this.canvas.clientHeight/Math.max(1,max[1]-min[1]));this.draw();};
 const render=view.draw.bind(view);view.draw=()=>{render();el('lockAssemblyTag').textContent=animationText('Assembly preview · '+steps[Math.min(steps.length-1,Math.floor(t/6))][0]);};
 function draw(){const stage=Math.min(steps.length-1,Math.floor(t/6));el('lockAssemblySeek').value=t;el('lockAssemblyTime').textContent=animationText(t.toFixed(1)+' / '+duration+' s');el('lockAssemblyCaption').textContent=steps[stage][1];el('lockAssemblyPlay').textContent=animationText(running?'Pause':t>=duration?'Restart':'Play assembly');[...el('lockAssemblySteps').children].forEach((b,i)=>b.classList.toggle('active',i===stage));view.draw();}
 function rebuildLockSteps(){el('lockAssemblySteps').replaceChildren();steps.forEach((s,i)=>{const b=document.createElement('button');b.textContent=animationText((i+1)+'. '+s[0]);b.onclick=()=>{t=i*6;running=false;draw();};el('lockAssemblySteps').append(b);});}
 rebuildLockSteps();
 el('lockAssemblyPlay').onclick=()=>{if(t>=duration)t=0;running=!running;draw();};
 el('lockAssemblyRestart').onclick=()=>{t=0;running=true;draw();};
 el('lockAssemblyReset').onclick=()=>view.reset();el('lockAssemblyFocus').onchange=()=>{view.reset();draw();};
 el('lockAssemblySeek').oninput=()=>{t=+el('lockAssemblySeek').value;running=false;draw();};
 window.showLockAssembly=(show,selection)=>{
  host.hidden=!show;running=false;if(!show)return;
  scopeNames=new Set((selection?.parts||[selection]).filter(Boolean).map(p=>p.name));
  guideMode=scopeNames.has('LockSlider');
  steps=guideMode?guideSteps:receiverSteps;duration=6*steps.length;t=0;
  el('lockAssemblySeek').max=duration;rebuildLockSteps();
  host.querySelector('h2').textContent=guideMode?'Sliding bolt and guide assembly':'Receiver installation';
  host.querySelector('h2+p').textContent=guideMode?'Bolt head → guides → closed-slot plate → shared fasteners':'Seat the receiver and tighten both screws from inside.';
  host.querySelector('.notice').textContent=guideMode?'Fit two M2.5 × 15 mm screws through the roof into the guide plate.':'Drive both M2.5 × 4 mm screws into the receiver from the phone side.';
  el('lockAssemblyFocus').parentElement.hidden=true;
  window.showAssembly(false);el('craftPanel').hidden=true;const rear=el('rearPrintPanel');if(rear)rear.hidden=true;
  view.fit();draw();
 };
 function tick(now){if(now-last<33){requestAnimationFrame(tick);return;}const dt=Math.min((now-last)/1000,.1);last=now;if(running&&!host.hidden&&!document.hidden&&window.activeWorkspaceTab==='process'){t=Math.min(duration,t+dt*+el('lockAssemblySpeed').value);if(t>=duration)running=false;draw();}requestAnimationFrame(tick);}requestAnimationFrame(tick);
})();

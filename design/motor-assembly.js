(()=>{
 if(!PARTS.some(p=>p.name==='CamSetScrew'))return;
 const host=document.createElement('section');host.className='controls';host.id='motorPanel';host.hidden=true;
 host.innerHTML=animationHTML(`<h2>Pololu 992 · Install the motor and eccentric cam</h2><div class="assembly-stage"><canvas id="motorCanvas" aria-label="Motor installation"></canvas><span id="motorTag"></span></div><div class="playrow"><button id="motorPlay" class="primary">Play</button><button id="motorRestart">Restart</button><button id="motorReset">Reset view</button><output id="motorTime"></output></div><input id="motorSeek" aria-label="Motor assembly progress" type="range" min="0" max="36" step="0.05" value="0"><div id="motorSteps" class="craft-steps"></div><details><summary>Mounting dimensions and driver wiring</summary><p>Two at the front end of the power M1.6×3 Secure with screws; 9 mm D The shaft fits into the blind bore of the metal cam. Nominal engagement 5.4 mm, Axis Left Gap 0.2 mm. M2×2 ♪ The top line on the top D Plane. Secure the motor, fit the hub, then tighten the set screw. Machine the eccentric cam and trial-fit the printed mount. </p><p>Pico GP6 → PHASE; GP7 → ENABLE/PWM; GP8 → SLEEP. DRV8838 VCC Answer 3.3V, VIN Power supply SYS, GND Community, OUT1/OUT2 Switch to both ends of the generator. Close when in place ENABLE; The mechanism must hold the latch with power off. Do not rely on a continuously stalled motor. </p></details>`);
 if(CFG.layoutRevision==='InvertedPerf29'){
  host.querySelector('h2').textContent='DFRobot FIT0302 · Install the motor and eccentric cam';
  const [mount,wiring]=host.querySelectorAll('details p');
  mount.textContent='Load 0.65 mm Two gaskets, please M1.6×4 screws to secure the motor and bracket. D Align the shaft and cam, tighten the set screw and check travel by hand 8 mm Bolt travel. ';
  if(CFG.directMounts)mount.textContent='Seat the motor against the shim. Drive two M2.5 × 15 mm screws from the roof into the tapped metal saddle. Tighten the M2.5 set screw in the cam against the shaft flat.';
  if(CFG.tracks)mount.textContent='Fit the saddle studs through the cradle and motor slot. Start both top nuts. Align with the studded lock guide before tightening.';
  wiring.textContent='DRV8835 with MODE Get the power level up, A Channels used PHASE and ENABLE. Logical power supply 3.3 V, Motor VIN Answer 6092 Load output and co-location. Stop if you are in place; test and load action needs to be measured. ';
 }
 document.getElementById('craftPanel').before(host);
 const el=id=>document.getElementById(id),steps=['Prepare motor and cradle','Seat motor','Fit motor face screws','Alignment D face into the eccentric cam','Tighten hub set screw','Check cam and bolt travel'];
 const names=new Set(['MotorBody','MotorGearbox','MotorOutputShaft','MotorCradle','MotorFaceScrew1','MotorFaceScrew2','DriveCam','CamSetScrew','EccentricPin','CamMagnet','LockHead','LockGuideTrack','MountScrew3','MountScrew4','LockGuideInsert1','LockGuideInsert2','LockSlider','SliderGuide1','SliderGuide2']);
 if(CFG.prototypeModel && CFG.tracks){
  names.add('MotorTailPCB');
  steps[0]='Slide the JST-PH board over both motor tabs';
  steps[3]='Align the shaft flat with the cam';
  const [mount,wiring]=host.querySelectorAll('details p');
  mount.textContent='Fit the side-entry header and C4 before soldering the board to the FIT0302 tabs. Insulate the joints. Fit the shim, motor and studded saddle. Align the guide plate before tightening the top nuts.';
  wiring.textContent='Connect the motor to the controller adapter with the two-pin lead after alignment. Check AOUT1 and AOUT2 against the wiring guide. Keep the battery disconnected while checking the 8 mm stroke by hand.';
 }
 names.add('MotorShim');
 if(CFG.directMounts){
  steps[2]='Bolt the motor saddle to the lid';
  for(const p of PARTS)if(/^(MotorSaddle|MotorClamp|MountScrew|TopNut[56])/.test(p.name))names.add(p.name);
 }
 const parts=PARTS.filter(p=>names.has(p.name));let t=0,run=false,last=0,fitting=false;
 const ease=(start)=>{let u=Math.max(0,Math.min(1,(t-start)/6));return u*u*(3-2*u);};
 const view=new ModelView('motorCanvas','motor','motorTag');view.visible=()=>parts;
 view.point=(v,p)=>{
  if(fitting)return v;
  const n=p.name,q=drivePoint(v,p,t>=30?ease(30):0);
  if(['MotorBody','MotorGearbox','MotorOutputShaft','MotorTailPCB'].includes(n))q[KEYHOLE?0:1]+=(KEYHOLE?-22:22)*(1-ease(6));
  if(n==='MotorTailPCB')q[0]-=7*(1-ease(0));
  if(/^(MotorClampScrew|TopNut)/.test(n))q[2]+=12*(1-ease(12));
  if(n==='MotorSaddle')q[2]-=12*(1-ease(12));
  if(n.startsWith('MotorFaceScrew'))q[KEYHOLE?0:1]+=(KEYHOLE?18:-18)*(1-ease(12));
  if(['DriveCam','EccentricPin','CamMagnet','CamSetScrew'].includes(n))q[KEYHOLE?0:1]+=(KEYHOLE?20:-20)*(1-ease(18));
  if(n==='CamSetScrew')q[2]+=9*(1-ease(24));
  return q;
 };
 const render=view.draw.bind(view);view.draw=()=>{render();el('motorTag').textContent=animationText(steps[Math.min(5,Math.floor(t/6))]);};
 const originalFit=view.fit.bind(view);view.fit=(reset=true)=>{fitting=true;originalFit(reset);view.baseScale*=.65;fitting=false;view.draw();};
 function draw(){el('motorTag').textContent=animationText(steps[Math.min(5,Math.floor(t/6))]);el('motorSeek').value=t;el('motorTime').textContent=animationText(t.toFixed(1)+' / 36 s');el('motorPlay').textContent=animationText(run?'Pause':'Play');view.draw();el('motorTag').textContent=animationText(steps[Math.min(5,Math.floor(t/6))]);[...el('motorSteps').children].forEach((b,i)=>b.classList.toggle('primary',i===Math.min(5,Math.floor(t/6))));}
 steps.forEach((s,i)=>{const b=document.createElement('button');b.textContent=animationText((i+1)+'. '+s);b.onclick=()=>{t=i*6;run=false;draw();};el('motorSteps').append(b);});
 el('motorPlay').onclick=()=>{if(t>=36)t=0;run=!run;draw();};el('motorRestart').onclick=()=>{t=0;run=true;draw();};el('motorReset').onclick=()=>view.reset();el('motorSeek').oninput=()=>{t=+el('motorSeek').value;run=false;draw();};
 window.showMotorAssembly=show=>{host.hidden=!show;run=false;if(show){t=0;view.reset();draw();}};
 function tick(now){const dt=Math.min((now-last)/1000,.1);last=now;if(run&&!host.hidden&&!document.hidden&&window.activeWorkspaceTab==='process'){t=Math.min(36,t+dt);if(t>=36)run=false;draw();}requestAnimationFrame(tick);}requestAnimationFrame(tick);
})();

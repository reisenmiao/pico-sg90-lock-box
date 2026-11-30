(()=>{
 if(!PARTS.some(p=>p.name==='CamSetScrew'))return;
 const host=document.createElement('section');host.className='controls';host.id='motorPanel';host.hidden=true;
 host.innerHTML=animationHTML(`<h2>Pololu 992 · Electrical and eccentric wheel installation</h2><div class="assembly-stage"><canvas id="motorCanvas" aria-label="Motor installation"></canvas><span id="motorTag"></span></div><div class="playrow"><button id="motorPlay" class="primary">Play</button><button id="motorRestart">Restart</button><button id="motorReset">Reset view</button><output id="motorTime"></output></div><input id="motorSeek" aria-label="Motor assembly progress" type="range" min="0" max="36" step="0.05" value="0"><div id="motorSteps" class="craft-steps"></div><details><summary>Install Size & Drivers</summary><p>Two at the front end of the power M1.6×3 Screw fixed; 9 mm D Axes in the metallic eccentric wheel blind, nominal bites 5.4 mm, Axis Left Gap 0.2 mm. M2×2 ♪ The top line on the top D Plane. First, fix the power, then load the rims, and finally lock the top wire. Cardiocardial wheels need to be processed and the printer seat needs to be tested. </p><p>Pico GP6 → PHASE; GP7 → ENABLE/PWM; GP8 → SLEEP. DRV8838 VCC Answer 3.3V, VIN Power supply SYS, GND Community, OUT1/OUT2 Switch to both ends of the generator. Close when in place ENABLE; Power outages are maintained to rely on mechanical structures. </p></details>`);
 if(CFG.layoutRevision==='InvertedPerf29'){
  host.querySelector('h2').textContent='DFRobot FIT0302 · Electrical and eccentric wheel installation';
  const [mount,wiring]=host.querySelectorAll('details p');
  mount.textContent='Load 0.65 mm Two gaskets, please M1.6×4 screwdrivers and support racks. D Lock the top of the line when it’s aligned to a eccentric wheel 8 mm Query Process. ';
  wiring.textContent='DRV8835 with MODE Get the power level up, A Channels used PHASE and ENABLE. Logical power supply 3.3 V, Motor VIN Answer 6092 Load output and co-location. Stop if you are in place; test and load action needs to be measured. ';
 }
 document.getElementById('craftPanel').before(host);
 const el=id=>document.getElementById(id),steps=['Prepare motor and cradle','Seat motor','Fit motor face screws','Alignment D Mask to the cardiac wheel','Tighten hub set screw','Check cam and bolt travel'];
 const names=new Set(['MotorBody','MotorGearbox','MotorOutputShaft','MotorCradle','MotorFaceScrew1','MotorFaceScrew2','DriveCam','CamSetScrew','EccentricPin','CamMagnet','LockHead','LockGuideTrack','MountScrew3','MountScrew4','LockGuideInsert1','LockGuideInsert2','LockSlider','SliderGuide1','SliderGuide2']);
 names.add('MotorShim');
 const parts=PARTS.filter(p=>names.has(p.name));let t=0,run=false,last=0,fitting=false;
 const ease=(start)=>{let u=Math.max(0,Math.min(1,(t-start)/6));return u*u*(3-2*u);};
 const view=new ModelView('motorCanvas','motor','motorTag');view.visible=()=>parts;
 view.point=(v,p)=>{
  if(fitting)return v;
  const n=p.name,q=drivePoint(v,p,t>=30?ease(30):0);
  if(['MotorBody','MotorGearbox','MotorOutputShaft'].includes(n))q[KEYHOLE?0:1]+=(KEYHOLE?-22:22)*(1-ease(6));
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

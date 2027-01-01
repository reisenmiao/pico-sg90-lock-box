// The same meshes and joint transforms drive the assembly guide and model viewer.
(() => {
  const panel = document.createElement('section');
  panel.id = 'buildGuide';
  panel.hidden = true;
  panel.innerHTML = `
    <div class="build-index">
      <h2>Assembly sequence</h2>
      <nav aria-label="Assembly steps"></nav>
      <select aria-label="Jump to assembly step"></select>
    </div>
    <div class="build-body">
      <div class="build-heading">
        <div><small id="buildCount"></small><h2 id="buildTitle"></h2></div>
        <label class="build-auto"><input type="checkbox" id="buildAuto"> Play all</label>
        <button id="buildReset">Reset view</button>
      </div>
      <div class="build-scene">
        <canvas id="buildCanvas" aria-label="Assembly detail. Drag to rotate and scroll to zoom."></canvas>
        <span id="buildTag" hidden></span>
        <span class="build-hint">Drag to rotate · Scroll to zoom</span>
      </div>
      <div class="build-controls">
        <button id="buildPrev" aria-label="Previous step">←</button>
        <button id="buildPlay">Play</button>
        <input id="buildSeek" aria-label="Step progress" type="range" min="0" max="1000" value="0">
        <select id="buildSpeed" aria-label="Guide speed"><option value=".5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option></select>
        <button id="buildNext">Next →</button>
      </div>
      <div class="build-notes" aria-live="polite">
        <strong id="buildKit"></strong><p id="buildAction"></p>
        <div id="buildCheck"></div>
      </div>
    </div>`;
  $('craftPanel').before(panel);
  const nav = panel.querySelector('nav'), menu = panel.querySelector('.build-index select');
  const play = $('buildPlay'), seek = $('buildSeek');
  let view, step = 0, progress = 0, running = false, previous, frameId;
  const smooth = (t, start=0, end=1) => {
    const x = Math.max(0, Math.min(1, (t-start)/(end-start)));
    return x*x*(3-2*x);
  };
  const away = (t, a, b) => 1-smooth(t,a,b);
  const move = (v, x=0, y=0, z=0) => [v[0]+x,v[1]+y,v[2]+z];
  const hinge = (long) => ({
    title:long?'Long hinge':'Short hinge',
    kit:long?'Five knuckles · 48 mm span':'Three knuckles · 25.9 mm span',
    action:'Tap each leaf M2.5 × 0.45. Before fitting electronics, drive two BerryBase D7985 M2.5 × 5 mm PH1 screws from inside each shell.',
    check:'Leave the pins out until both shells align. The close-up omits the shells to show the screw directions.',
    filter:long?/^(LowerHinge|LidHinge(Bracket|Screw)1)/:/^(UpperHinge|LidHinge(Bracket|Screw)2)/,
    camera:[long?-1.27:1.16,.43],
    pose(v,p,t){
      const lid=p.name.startsWith('Lid'), sign=lid?1:-1;
      const gap=sign*5*away(t,0,.55);
      if(p.name.includes('Screw'))return move(v,9*away(t,.58,.96),0,gap);
      return move(v,0,0,gap);
    }
  });
  const steps = [
    {
      title:'Check the latch threads', kit:'M2.5 × 0.45 tap · two 4 mm countersunk screws',
      action:'Check both tapped holes in the metal receiver. Line up the two 4 mm screws from the phone side. Set them aside before seating the receiver.',
      check:'Use the overall length including the countersunk head. Use 5 mm pan-head screws for the hinges, measured under the head.',
      filter:/^LockKeeper/,camera:[1.08,.32],
      pose:(v,p,t)=>move(v,p.name.includes('Screw')?-8+5*smooth(t,0,.5)-5*smooth(t,.5,1):0)
    },
    {
      title:'Secure the receiver', kit:'2 × M2.5 × 4 mm countersunk screws',
      action:'Lower the tapped receiver into the lower shell. Tighten both screws from the empty phone cavity.',
      check:'Check that the screw heads sit below the inner wall and the tips stay inside the receiver.',
      filter:/^(RearShellFit|LockKeeper)/, frame:/^LockKeeper/,camera:[1.07,.62],
      pose:(v,p,t)=>p.name.includes('Screw')?move(v,-11*away(t,.47,.94)):move(v,0,0,p.name.startsWith('LockKeeper')?14*away(t,0,.45):0)
    },
    hinge(true),hinge(false),
    {
      title:'Prepare the pin stopper',kit:'M2.5 × 0.45 tap · 2 × M2.5 × 5 mm PH1 screws',
      action:'Tap both holes in the side cover. Set it aside until both headed pins are installed.',
      check:'The Ø5.30 mm cylinder matches the hinge barrels. Its flat ends retain the two pins.',
      filter:/^(HingePinGuard|HingeGuard)/,camera:[1.35,.55],
      pose:(v,p,t)=>move(v,p.name==='HingePinGuard'?0:9,0,0)
    },
    {
      title:'Mount the motor',kit:'2 × 6 mm cradle screws · 2 × 15 mm saddle screws',
      action:'Seat the motor and shim in the cradle. Fit the steel saddle beneath the motor. Drive the M2.5 screws from the roof into the cradle ears and saddle.',
      check:'Keep the factory motor holes unused. Confirm the shaft turns freely before fitting the cam.',
      filter:/^(Motor|MountScrew[12]|PositionSensor)/,camera:[-.65,-.67],
      pose(v,p,t){
        if(/MotorBody|MotorOutput/.test(p.name))return move(v,-11*away(t,0,.35));
        if(p.name==='MotorSaddle')return move(v,0,0,-8*away(t,.32,.6));
        return move(v,0,0,p.name.includes('Screw')?9*away(t,.6,.95):0);
      }
    },
    {
      title:'Install the sliding bolt',kit:'M2.5 × 2 mm set screw · 2 × 15 mm guide screws',
      action:'Fit the bolt head in the slider. Engage the cam pin, seat the guides and align the plate. Tighten the set screw against the shaft flat and fasten the plate from the roof.',
      check:'Move the slider through its 8 mm travel by hand before powering the motor.',
      filter:/^(DriveCam|Cam|LockSlider|LockHead|SliderGuide|LockGuideTrack|MountScrew[34]|MotorOutput)/,camera:[-.63,-.82],
      pose(v,p,t){
        const n=p.name;
        if(n==='LockHead')return move(v,8*away(t,0,.23));
        if(n.startsWith('SliderGuide'))return move(v,0,(n.endsWith('1')?-9:9)*away(t,.24,.48));
        if(n==='LockGuideTrack')return move(v,0,0,-8*away(t,.46,.7));
        if(n==='CamSetScrew'||n.startsWith('MountScrew'))return move(v,0,0,9*away(t,.7,.96));
        return v;
      }
    },
    {
      title:'Prepare the display',kit:'4 display clips · 4 × M2.5 × 6 mm low-head screws',
      action:'Fit the display and edge clips to the component side of the perfboard. Secure the clips from the solder side and route the SPI lead clear of the glass.',
      check:'Inspect the solder side for protruding leads and insulate the metal hardware.',
      filter:/^(Display|ElectronicsPerfboard|ElectronicsPico|ElectronicsCharger|ElectronicsMotorDriver)/,camera:[-.3,.98],
      pose(v,p,t){
        if(p.name.startsWith('DisplayClipScrew'))return move(v,0,0,-12*away(t,.55,.95));
        return move(v,0,0,p.name.startsWith('Display')?17*away(t,0,.52):0);
      }
    },
    {
      title:'Populate the lid',kit:'4 × M2.5 × 6 mm low-head board screws',
      action:'Seat the window and battery pad. Keep the battery disconnected. Orient the display toward the window, seat the board on its bosses and fit the four screws.',
      check:'Check window clearance, lead routing and polarity. Use the wiring view before connecting power.',
      filter:/^(Lid|Battery|Electronics|Display|PerfMount|ClearWindow)/,camera:[-.32,-.88],
      pose(v,p,t){
        if(p.name.startsWith('Lid'))return v;
        const dz=p.name==='ClearWindow'?12*away(t,0,.18):p.name.startsWith('Battery')?17*away(t,.18,.38)
          :p.name.startsWith('PerfMount')?45*away(t,.75,.98):28*away(t,.4,.73);
        return move(v,0,0,-dz);
      }
    },
    {
      title:'Insert the single-head pins',kit:'Ø3 mm steel · 48 and 26 mm under head · Ø3.30 mm bores',
      action:'Align the empty shells closed, with the latch retracted. Slide the pins from the center toward opposite ends, plain tips first.',
      check:'Both Ø4.7 × 1.25 mm heads stay in the middle. Leave the tips plain.',
      filter:/^(LidShellFit|RearShellFit|LowerHinge|UpperHinge|LidHinge|LowerPinA|UpperPinA)/,camera:[1.4,.32],
      pose:(v,p,t)=>move(v,0,p.name==='LowerPinA'?49*away(t,0,.49):p.name==='UpperPinA'?-27*away(t,.5,1):0)
    },{
      title:'Secure the stopper',kit:'2 × M2.5 × 5 mm PH1 screws',
      action:'Seat the cover between the two heads from outside while closed. Hold it in place, open the lid and tighten both screws from the empty phone cavity.',
      check:'Check both heads stay captive with 0.35 mm nominal end play. Remove the cover before pulling either pin inward.',
      filter:/^(LidShellFit|RearShellFit|.*Hinge|LowerPinA|UpperPinA)/,camera:[1.26,.65],
      pose(v,p,t){
       const q=world(v,p,105*smooth(t,.31,.65),STROKE);
       return move(q,p.name==='HingePinGuard'?-12*away(t,0,.3):p.name.startsWith('HingeGuardScrew')?12*away(t,.67,.99):0);
      }
    },{
      title:'Check full travel',kit:'180° opening · 8 mm bolt travel',
      action:'With the box empty, retract the bolt, close the lid, engage the latch and unlock it again. Open slowly while watching both hinges.',
      check:'Stop for binding, cracks or loose screws. The motion preview cannot establish printed hinge life.',
      filter:/^(?!PhoneReference|TPU|TestNut)/,camera:[-.32,.91],
      pose(v,p,t){
        const angle=180*(away(t,0,.33)+smooth(t,.67,1));
        return world(v,p,angle,STROKE*(1-smooth(t,.33,.48)+smooth(t,.52,.67)));
      }
    }
  ];
  if(CFG.tracks){
    const fitStuds=(v,p,t)=>move(v,0,0,p.name==='LidShellFit'?0:
      p.name.startsWith('TopNut')?10*away(t,.56,.98):-18*away(t,0,.54));
    steps.splice(5,4,{
      title:'Fit the motor tail PCB',kit:'FIT0302 · 0.8 mm PCB · S2B-PH-K-S · C4 100 nF (1206)',
      action:'Check the tab spacing on your motor. Fit the side-entry header and C4 to the PCB, then slide the board over both tabs. Solder with the motor outside the case.',
      check:'The socket opens toward the controller. Check both joints and insulate the back before bringing the battery near the motor.',
      filter:/^Motor(Body|OutputShaft|TailPCB)$/,camera:[-2.56,.43],
      pose:(v,p,t)=>p.name==='MotorTailPCB'?move(v,-10*away(t,.08,.82)):v
    },{
      title:'Fit the motor saddle',kit:'Studded saddle · wide cradle ears · motor and shim · 2 top nuts',
      action:'Seat the motor and shim. Feed both saddle studs up through the cradle and the short motor slot. Start both nuts from above.',
      check:'Leave enough play to align the motor and guides together. Keep the drive unpowered.',
      filter:/^(LidShellFit|Motor|TopNut[56])/,camera:[-.53,-.76],pose:fitStuds
    },{
      title:'Align the guide plate',kit:'Offset plate · two pocketed guides · sliding bolt · cam · 2 top nuts',
      action:'Secure the cam on the shaft flat. Fit the guides to the slider and fully retract the bolt. Lift the plate arms into the guide pockets from below. Start both nuts in the right track.',
      check:`The guides share the right board track. Align the four drive nuts in a ${CFG.trackPitch} × 18 mm rectangle. Tighten and check the full 8 mm stroke by hand.`,
      filter:/^(LidShellFit|DriveCam|Cam|LockSlider|LockHead|SliderGuide|LockGuideTrack|TopNut[5-8])/,
      frame:/^(LockGuideTrack|LockSlider|SliderGuide|TopNut[5-8])/,camera:[-.63,-.82],
      pose(v,p,t){
        const dz=p.name==='LockGuideTrack'?-18*away(t,0,.54):/^TopNut[78]$/.test(p.name)?10*away(t,.56,.98):0;
        return move(drivePoint(v,p,STROKE),0,0,dz);
      }
    },{
      title:'Fit the display to the strips',kit:'Waveshare 12956 · Lower and upper PETG strips · 4 × M2 × 6 mm low button heads · SPI cable',
      action:'Tap both Ø1.6 mm pilots on each strip M2 × 0.4. Lay the strips horizontally under the PCB, lower at the SPI plug and upper at the flex ribbon. Start all four M2 screws through the PCB and tighten gently. Connect the SPI plug.',
      check:'Keep pressure off the glass. Check that the ribbon and plug clear the strips and that the leads stay clear of the screw tips.',
      filter:/^Display(?!Track)/,camera:[0,.82],
      pose(v,p,t){
        if(p.name.startsWith('DisplayStrip'))return v;
        if(/^DisplaySPI(Plug|Cable)/.test(p.name))return move(v,0,-17*away(t,.72,.98),0);
        const dz=12*away(t,0,.38)+(p.name.startsWith('DisplayScrew')?8*away(t,.4,.7):0);
        return move(v,0,0,dz);
      }
    },{
      title:'Mount the strips on the tracks',kit:'4 × M2.5 × 8 mm countersunk screws · 4 M2.5 nuts',
      action:'Lift the assembly into the lid from inside. Each strip spans the tracks at X −17.25 and 34.5 mm. Fit the lower screws at Y −6 mm and the upper screws at Y 69 and 62 mm respectively. Start the four nuts from above.',
      check:'Center the active area in the window, hold the screw heads and tighten the nuts evenly. Check that the screen is clear of the lid and the cable stays inside.',
      filter:/^(LidShellFit|Display)/,frame:/^Display/,camera:[0,-.88],
      pose(v,p,t){
        if(p.name==='LidShellFit')return v;
        if(p.name.startsWith('DisplayTrackNut'))return move(v,0,0,9*away(t,.67,.98));
        return move(v,0,0,-14*away(t,0,.38)-(p.name.startsWith('DisplayTrackScrew')?10*away(t,.4,.65):0));
      }
    },{
      title:'Fit the controller adapter',kit:'10 × 13.5 mm PCB · S2B-PH-K-S · four Ø0.60 mm posts',
      action:'Solder the socket to the adapter. Align the posts with the perfboard holes and support the adapter with a temporary 0.8 mm spacer. Solder the posts and remove the spacer.',
      check:'The socket faces the motor. Wire the two columns separately to DRV8835 AOUT1 and AOUT2. Check continuity and isolation with the power disconnected.',
      filter:/^(ElectronicsPerfboard|ElectronicsMotorPH)$/,frame:/^ElectronicsMotorPH$/,camera:[-.35,.7],
      pose:(v,p,t)=>p.name==='ElectronicsMotorPH'?move(v,0,0,6*away(t,.1,.76)):v
    },{
      title:'Check the motor cable',kit:'Two PHR-2 plugs · four crimp contacts · 26 AWG pair',
      action:'Test the cable on the bench before installing the controller. Verify pin order with a meter. Mark both plugs MOTOR, support the boards and seat each plug by its housing.',
      check:'This view shows the seated connectors. Unplug the cable for alignment. Leave slack for service and keep the wires away from the battery and moving cam.',
      filter:/^(MotorBody|MotorOutputShaft|MotorTailPCB|ElectronicsMotorPH|PHMotorHarness)$/,camera:[-.27,1.07],
      pose(v,p,t){
        // Orbit the entire seated harness, keeping both connector ends rigid.
        const a=.74*Math.sin(2*Math.PI*smooth(t)),x=v[0]-15,y=v[1]+38;
        return [15+x*Math.cos(a)-y*Math.sin(a),-38+x*Math.sin(a)+y*Math.cos(a),v[2]];
      }
    },{
      title:'Slide and align the board',kit:'4 headed studs · 4 top nuts · board · 2 battery adhesive strips',
      action:'Keep USB and the battery disconnected. Move the display cable clear and seat the motor end of the lead. Feed the studs through the board and outer slots from inside. Start the four nuts on top.',
      check:'Align the ports, connect the controller end and return the display wires to their route. Move the display cable clear before removing the motor plug. Keep the slots open and all solder joints clear of the cell.',
      filter:/^(LidShellFit|Battery|Electronics|BoardStud|TopNut[1-4])/,camera:[-.32,-.88],pose:fitStuds
    });
    steps.push({
      title:'Fit the phone grips',kit:'Bare iPhone 17 Pro · TPU 95A · two end grips and a 0.50 mm pad',
      action:'Flex the long grip into the side openings and the short grip into the USB-C opening. Lay the pad flat with its rounder corners toward USB-C. Seat the phone under the USB-C lips first, then peel the camera lips back gently to slip the phone in.',
      check:'Check the lips stay on the frame and both audio notches line up with the vents. Test button access from above, then close gently with the bolt retracted.',
      filter:/^(RearShellFit|LockKeeper|TPU)/,camera:[-.12,.87],landscape:true,
      pose(v,p,t){
        if(p.name==='TPUBackPad')return move(v,0,0,24*away(t,.56,.98));
        if(p.name.startsWith('TPU'))return move(v,0,0,14*away(t,.06,.52));
        return v;
      }
    });
    steps.unshift({
      title:'Test the sliding nuts',kit:'M2.5 hex nuts · 5 mm across flats · 2 mm thick',
      action:'With the empty lid face up, slide an M2.5 nut along each of the five open tracks. Align the center pair with the two rows of drive nuts.',
      check:'Remove loose nuts before turning the lid over. Keep fasteners out of the openings above the battery and motor.',
      filter:/^(LidShellFit|TestNut)/,camera:[-.12,1.26],
      pose:(v,p,t)=>p.track?move(v,0,-Math.min(16,p.y-p.low)*away(t,.32,.94),8*away(t,0,.3)):v
    });
  }
  steps.forEach((s,i)=>{
    s.parts=PARTS.filter(p=>s.filter.test(p.name));
    const b=document.createElement('button');
    b.innerHTML=`<span>${String(i+1).padStart(2,'0')}</span>${s.title}`;
    b.onclick=()=>choose(i);
    nav.append(b);
    menu.add(new Option((i+1)+' · '+s.title,i));
  });
  // Keep the manual steps and the continuous sequence on the same timeline.
  function render(){
    seek.value=Math.round(progress*1000);
    view.draw();
  }
  function pause(){
    running=false;
    cancelAnimationFrame(frameId);
    play.textContent=progress===1?'Replay':'Play';
  }
  function reset(){
    [view.yaw,view.tilt]=steps[step].camera;
    if(steps[step].landscape && view.canvas.clientWidth>view.canvas.clientHeight)view.yaw-=Math.PI/2;
    view.fit();
  }
  function choose(i){
    pause();
    step=i;progress=0;
    const s=steps[i];
    menu.selectedIndex=i;
    [...nav.children].forEach((b,j)=>b.setAttribute('aria-current',i===j?'step':'false'));
    $('buildCount').textContent='Step '+(i+1)+' of '+steps.length;
    $('buildTitle').textContent=s.title;
    $('buildAction').textContent=s.action;
    $('buildKit').textContent=s.kit;
    $('buildCheck').textContent=s.check;
    $('buildPrev').disabled=i===0;
    $('buildNext').textContent=i===steps.length-1?'Restart':'Next →';
    seek.value=0;play.textContent='Play';
    reset();
  }
  function init(){
    view=new ModelView('buildCanvas','guide','buildTag');
    view.retainOpaqueGeometry=view.rigidParts=true;
    view.partOpacity=p=>p.name==='ClearWindow' ? .22 : 1;
    view.visible=()=>steps[step].parts;
    view.point=(v,p)=>steps[step].pose(v,p,progress);
    // Keep a fixed camera envelope over each motion, even while scrubbing backwards.
    view.fit=function(resetZoom=true){
      if(!this.canvas.clientWidth||!this.canvas.clientHeight)return;
      if(resetZoom)this.zoom=1;
      const s=steps[step],min=[Infinity,Infinity,Infinity],max=min.map(x=>-x);
      for(const p of s.parts){
        if(s.frame&&!s.frame.test(p.name))continue;
        for(const v of fitVertices(p))for(const t of [0,.08,.16,.24,.33,.5,.67,.85,1]){
          const q=this.project(s.pose(v,p,t));
          for(let k=0;k<3;k++){min[k]=Math.min(min[k],q[k]);max[k]=Math.max(max[k],q[k]);}
        }
      }
      this.center=min.map((x,k)=>(x+max[k])/2);
      this.baseScale=.8*Math.min(this.canvas.clientWidth/(max[0]-min[0]),this.canvas.clientHeight/(max[1]-min[1]));
      this.draw();
    };
    choose(0);
  }
  function tick(now){
    if(!running||document.hidden||panel.hidden||window.activeWorkspaceTab!=='process'){pause();return;}
    progress=Math.min(1,progress+Math.min(now-previous,100)*Number($('buildSpeed').value)/6000);
    previous=now;
    render();
    if(progress===1){
      if(!$('buildAuto').checked || step===steps.length-1){pause();return;}
      choose(step+1);
      running=true;play.textContent='Pause';
    }
    frameId=requestAnimationFrame(tick);
  }
  play.onclick=()=>{
    if(running){pause();return;}
    if(progress===1){
      if($('buildAuto').checked)choose((step+1)%steps.length);
      else progress=0;
    }
    previous=performance.now();running=true;play.textContent='Pause';
    frameId=requestAnimationFrame(tick);
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  seek.oninput=()=>{progress=Number(seek.value)/1000;pause();render();};
  menu.onchange=()=>choose(menu.selectedIndex);
  $('buildReset').onclick=reset;
  $('buildPrev').onclick=()=>choose(step-1);
  $('buildNext').onclick=()=>choose((step+1)%steps.length);
  window.showBuildGuide=show=>{
    panel.hidden=!show;
    if(!show){pause();return;}
    if(!view)init();
    else view.fit(false);
  };
})();

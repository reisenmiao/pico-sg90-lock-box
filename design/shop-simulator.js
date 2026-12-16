// Shop uses the same compiled sketch and LCD glyphs as Pico course chapter 15.
// The sketch owns all lock, clock, debounce and button behavior.
(() => {
  const host = document.getElementById('funding-drawer-preview');
  if (!host) return;
  const get = name => document.getElementById('lock-' + name);
  const lcd = get('lcd');
  const glass = document.createElement('canvas'), screen = lcd.getContext('2d', {alpha:false});
  const toggle = document.getElementById('funding-drawer-toggle');
  const phone = get('handset'), lamp = get('light');
  const shop = document.getElementById('shop');
  const header = document.querySelector('.project-header');
  const tabs=[...get('button-notes').querySelectorAll('button')];
  const tip=get('tip'), stage=host.querySelector('.shop-stage');
  const drawerMs = 280, phoneMs = 760;
  const text = (element, value) => { if (element.textContent !== value) element.textContent = value; };
  let create, board, pressed, timer, frame, loading = false, previous, pixels, lastSecond;
  const movingPhone = () => performance.now() < board.phoneReady;
  const closing = () => performance.now() < board.closedAt;

  window.shopLock = {
    lcd, drawerMs, phoneMs,
    get open() { return !!board?.open; },
    get inside() { return !!board?.inside; },
    get minute() { return board ? Math.floor(board.sim.clock()/60) : -1; },
    get fastForward() { return !!board?.skip; },
    get darkness() { return board?.darkness ?? 0; },
    get skyPhase() { return board?.skyPhase ?? .5; },
    get twilight() { return board?.twilight ?? 0; },
    get paperShade() { return board?.paperShade ?? 0; },
    get paperInk() { return board?.paperInk ?? 0; },
    get locked() { return board?.sim.phase() === 2; },
    get active() { return !!board?.sim.phase(); },
    get pressed() { return pressed?.id || 0; },
    hover, clearHint,
    down: id => press(id, 'model'),
    up: (id, cancelled) => { if (pressed?.id === id) release('model', cancelled); }
  };

  const skip=get('skip'), sync=get('sync');
  const weekday=document.getElementById('shop-weekday'), time=document.getElementById('shop-time');
  const timeline=document.getElementById('shop-time-slider'), useSystem=document.getElementById('shop-time-sync');
  const advanceIcon=skip.querySelector('path').getAttribute('d');
  function setNight(night) {
    shop.classList.toggle('is-night',night);
    lamp.setAttribute('aria-pressed',String(night));
    lamp.title=night?'Switch to day mode':'Switch to night mode';
    lamp.querySelector('path').setAttribute('d',night?icons.Wake:icons.Sleep);
    get('period').querySelector('svg').setAttribute('aria-label',night?'Night':'Day');
    get('period').querySelector('path').setAttribute('d',night?icons.Sleep:icons.Wake);
  }
  function ease(t) {
    t=Math.min(1,Math.max(0,t));
    return t*t*(3-2*t);
  }
  // Two twelve-hour arcs start at 06:00 and 18:00. Midnight is halfway
  // through the night arc, including at the simulator's weekly rollover.
  const twilightSeconds=90*60, previewTwilightShare=.6;
  function skyAt(seconds) {
    const elapsed=(seconds+64800)%86400;
    const night=elapsed>=43200;
    const t=(elapsed%43200)/43200;
    const next=43200-elapsed%43200;
    // Reach daylight at 06:00 and night at 18:00. Keep the table bright
    // through the afternoon and dark while the moon is high.
    const fade=ease(1-next/twilightSeconds);
    return {night,t,next,darkness:night ? 1-fade : fade};
  }
  function fadeLight() {
    board.fade={from:board.darkness,phase:board.skyPhase,start:performance.now()};
  }
  function paintLight() {
    let level=board.override ?? board.sky.darkness;
    let phase=board.sky.t+(board.override ?? Number(board.sky.night));
    if(board.fade) {
      const progress=ease((performance.now()-board.fade.start)/1200);
      level=board.fade.from+(level-board.fade.from)*progress;
      const delta=phase-board.fade.phase;
      const arc=delta < -.999 ? delta+2 : delta>1.001 ? delta-2 : delta;
      phase=(board.fade.phase+arc*progress+2)%2;
      if(progress===1) board.fade=null;
    }
    // Avoid re-rendering the mesh for imperceptible changes at real speed.
    level=Math.round(level*1000)/1000;
    phase=Math.round(phase*1000)/1000;
    const moved=board.skyPhase!==phase;
    board.skyPhase=phase;
    // Low sunlight warms the desk and the phone's horizon together.
    // Only a faint afterglow remains once the moon rises.
    const twilight=(1-Math.abs(Math.sin(Math.PI*phase)))**2*(1-.82*level);
    // Change the ink over a short real-time interval. Basing ink contrast
    // on simulated time alone would leave the arrow unreadable at dusk.
    const paper=ease((level-.12)/.88), target=Number(paper>.6);
    if(board.paperInk==null) board.paperInk=target;
    if((board.inkFade?.target??board.paperInk)!==target) {
      board.inkFade={from:board.paperInk,target,start:performance.now()};
    }
    const ink=board.inkFade;
    if(ink) {
      const t=ease((performance.now()-ink.start)/180);
      board.paperInk=ink.from+(ink.target-ink.from)*t;
      if(t===1) board.inkFade=null;
    }
    if(board.darkness===level && !moved) return !!ink;
    board.darkness=level;
    board.twilight=twilight;
    board.paperShade=paper;
    shop.style.setProperty('--shade',level);
    shop.style.setProperty('--twilight',twilight);
    const tint=(100*paper).toFixed(2)+'%';
    shop.style.setProperty('--paper-shade',tint);
    header.style.setProperty('--paper-shade',tint);
    shop.classList.toggle('low-light',paper>.6);
    shop.classList.toggle('twilight',paper>.25 && paper<.86);
    return true;
  }
  const icons={
    Sleep:'M15 3a9 9 0 1 0 6 13A9 9 0 0 1 15 3Z',
    Wake:'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1'
  };
  function weekTime(now) {
    return (((now.getDay()+6)%7*24+now.getHours())*60+now.getMinutes())*60+now.getSeconds();
  }
  function restart() {
    release();
    const sim=create(), now=new Date();
    // PL15 uses seconds since Monday and daily In/Out times in minutes.
    const seconds=weekTime(now);
    if (!sim.applySchedule({seconds, reminders:[21*60], times:[6*60]})) {
      throw Error('Could not set the overnight schedule');
    }
    sim.advance(now.getMilliseconds());
    board = {sim, skip:null, last:performance.now(), followClock:true, checkAt:0, open:false, closedAt:0, inside:false, phoneReady:0};
    previous = pixels = lastSecond = null;
    draw(true);
  }

  function paintLCD(sim) {
    const cells = new Uint8Array(sim.memory.buffer, sim.rows(), 32);
    const glyphs = new Uint8Array(sim.memory.buffer, sim.glyphs(), 64);
    const cursor = sim.cursor(), awake = !!sim.screen(), lit = !!sim.backlight();
    const signature = lit ? String.fromCharCode(...cells, ...glyphs) + cursor : awake ? 'blink' : 'off';
    if (pixels === signature) return false;
    pixels = signature;
    if (lit) {
      window.drawPicoLCD(glass, cells, glyphs, cursor < 0 ? -1 : 16 + cursor, true);
      // Recolor the course's green dot matrix to match the blue LCD on the drawer.
      if ('filter' in screen) {
        screen.filter = 'grayscale(1) invert(1) contrast(1.7)';
        screen.drawImage(glass, 0, 0);
        screen.filter = 'none';
        screen.globalCompositeOperation = 'lighter';
        screen.fillStyle = '#153b8a';
        screen.fillRect(0, 0, lcd.width, lcd.height);
        screen.globalCompositeOperation = 'source-over';
      } else screen.drawImage(glass, 0, 0);
    } else {
      screen.fillStyle = '#17263a';
      screen.fillRect(0, 0, lcd.width, lcd.height);
    }
    const label = String.fromCharCode(...cells).replace(/[\x00-\x07]/g, ' ').replace(/ +/g,' ').trim();
    lcd.setAttribute('aria-label', awake ? label : 'Screen asleep');
    return true;
  }

  function timeString(seconds) {
    return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
      .map(n=>String(n).padStart(2,'0')).join(':');
  }
  // The paper always shows wall time, even while the LCD counts down or sleeps.
  function paintTime(sim,changed) {
    const seconds=sim.clock();
    if (!changed && lastSecond===seconds) return;
    lastSecond=seconds;
    board.sky=skyAt(seconds);
    const {night}=board.sky;
    const day=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][Math.floor(seconds/86400)];
    if(board.night!==night) {
      board.night=night;
      if(board.override!=null) fadeLight();
      board.override=null;
      setNight(night);
    }
    text(get('period').querySelector('span'),day);
    get('hour').setAttribute('transform','rotate('+seconds%43200/120+')');
    get('minute').setAttribute('transform','rotate('+seconds%3600/10+')');
    get('second').setAttribute('transform','rotate('+seconds%60*6+')');
    text(get('readout'),timeString(seconds%86400));
    const hhmm=timeString(seconds%86400).slice(0,5);
    if(document.activeElement!==time) time.value=hhmm;
    weekday.selectedIndex=Math.floor(seconds/86400);
    timeline.value=Math.floor(seconds/60)%1440;
    timeline.setAttribute('aria-valuetext',hhmm);
  }

  function hint(sim) {
    if (!sim.screen()) return 'Press any button to wake the display.';
    if (sim.phase() === 1) return 'Press any button to cancel before it locks.';
    if (sim.phase() === 2) {
      if (sim.test()) return 'Test mode. Tap the last button 3 times to unlock.';
      if (sim.program() === 2) return 'The drawer unlocks at the next daily release.';
      return 'Add time in ' + ['minutes','hours','days'][sim.field()] + ' or skip to release in three seconds.';
    }
    if (sim.reminding()) return 'Time to put your phone away. Press B1, B2 or B3 to dismiss the reminder.';
    if (board.open) return board.inside ? 'Close the drawer to start the lock.' : 'Tap the phone to put it in the tray.';
    if (closing()) return 'Closing the drawer…';
    if (sim.program() === 1) return 'Set the ' + ['weekday','hour','minute'][sim.field()] + '. Press Save when ready.';
    if (sim.program() === 2) return sim.clock() < 0 ? 'Press Start to set the clock first.' :
      'Phone reminder at 21:00. Daily unlock at ' + Array.from({length:sim.slotCount()}, (_,i) => {
        const m = sim.slot(i);
        return [Math.floor(m/60), m%60].map(n => String(n).padStart(2,'0')).join(':');
      }).join(', ') + '.';
    return (sim.test() ? 'Test mode. ' : '') + ['Minutes','Hours','Days'][sim.field()] + ' selected. Adjust the time and tap Lock.';
  }

  function instruction(id,touch) {
    const {sim}=board, program=sim.program(), phase=sim.phase();
    const click=touch?'Tap':'Click', twice=touch?'Double-tap':'Double-click';
    if(!sim.screen()) return click+' to wake the display.';
    if(phase===1) return click+' to cancel locking.';
    if(phase===3) return 'Storage error.';
    if(sim.reminding() && id!==4) return click+' to dismiss the reminder.';
    const unit=['minute','hour','day'][sim.field()];
    if(phase===2) {
      if(id===3) return click+' to turn off the display.';
      if(id===4 && sim.test()) return click+' three times to unlock in Test mode.';
      if(program===2) return 'Locked until 06:00.';
      if(id===1) return click+' to change the time unit.';
      if(id===2) return click+' to add one '+unit+'.';
      return 'The timer unlocks the box.';
    }
    if(id===1) {
      const single=program===2?'':click+(program===1?' to select the next field.':' to change the time unit.')+'\n';
      return single+twice+' to switch programs.';
    }
    if(id===4) {
      if(program===1) return click+' to save the time and return to Period.';
      if(board.open || closing() || movingPhone()) return 'Close the drawer before locking.';
      return click+' to lock the box in 5 s.';
    }
    if(program===2) return 'Use Normal or Set time to adjust the time.';
    const field=program===1?['day','hour','minute'][sim.field()]:unit;
    return click+(id===2?' to add one ':' to subtract one ')+field+'. Hold to repeat.';
  }

  // Pulling a note out only reveals the instructions. The box owns key presses.
  const touch=matchMedia('(pointer: coarse)');
  function updateNotes() {
    tabs.forEach((tab,i)=>text(tab.nextElementSibling,instruction(i+1,touch.matches)));
  }
  // Pointing at a cap marks its tab without putting away the reader's note.
  let target, timeout;
  function clearHint() {
    clearTimeout(timeout);
    if(typeof target==='number') tabs[target-1].classList.remove('pointed');
    target=null;
    tip.hidden=true;
  }
  function showHint() {
    if(!target || typeof target==='number') return;
    text(tip,target.getAttribute('aria-label'));
    tip.hidden=false;
    window.shopScene.placeHint();
  }
  function hover(key,e) {
    const id=key || e.target.closest('#lock-playback button');
    if(!board || !id || shop.dataset.mode==='edit') return clearHint();
    if(target===id && e.pointerType!=='touch') return;
    clearHint();
    target=id;
    if(key) tabs[key-1].classList.add('pointed');
    else showHint();
    if(e.pointerType==='touch') timeout=setTimeout(clearHint,1800);
  }
  for(const control of [skip,sync]) {
    control.addEventListener('focus',e=>{if(control.matches(':focus-visible')) hover(null,e);});
    control.addEventListener('blur',clearHint);
  }
  stage.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch') clearHint();});
  stage.addEventListener('wheel',clearHint);
  window.addEventListener('resize',clearHint);
  window.addEventListener('blur',clearHint);
  window.addEventListener('keydown',e=>{if(e.key==='Escape') clearHint();});

  function buttonAvailable(id) {
    const {sim} = board;
    if (!sim.screen() || sim.phase() === 1) return true; // Any button wakes or cancels.
    if (id === 4 && sim.program() !== 1) return !board.open && !closing() && !movingPhone();
    if (sim.reminding()) return true;
    if (sim.program() === 2) return id !== 2 && id !== (sim.phase() === 2 ? 1 : 3);
    return true;
  }

  const programNotes = [...get('programs').children];
  get('programs').addEventListener('animationend',e=>{
    if(e.animationName==='turn-sheet') e.target.classList.remove('tucking');
  });
  function guide(program) {
    // The stack starts with Period, then follows B1's program order.
    const count=programNotes.length, index=(program+1)%count;
    if(programNotes[index].hasAttribute('aria-current')) return;
    const animate=!matchMedia('(prefers-reduced-motion: reduce)').matches;
    programNotes.forEach((note,i)=>{
      note.classList.toggle('tucking',animate && note.hasAttribute('aria-current'));
      note.dataset.depth=(i-index+count)%count;
      note.inert=i!==index;
      if(i===index) note.setAttribute('aria-current','true');
      else note.removeAttribute('aria-current');
    });
  }

  function draw(restart=false,frameTime) {
    const {sim, open} = board;
    const phase = sim.phase(), program = sim.program(), awake = !!sim.screen(), locked = phase === 2;
    const changed = paintLCD(sim);
    paintTime(sim,changed);
    const lightChanged=paintLight();
    const state = [phase, program, awake, sim.reminding(), !!board.skip, sim.field(), sim.test(), sim.clock() < 0,
      open, closing(), board.inside, movingPhone(), window.shopLock.minute, pressed?.id].join('|');
    if (!changed && !lightChanged && state === previous) return;
    if (state !== previous) {
      previous = state;
      guide(program);
      updateNotes();

      const status = open ? 'Open' : closing() ? 'Closing…' :
        ['Closed','Locking…','Locked','Storage error'][phase];
      text(get('state'),status);
      text(get('note-label'),status);
      get('note-label').setAttribute('font-size',status.length>9?54:status.length>6?80:96);
      get('state').dataset.phase = phase;
      text(toggle, open ? 'Close drawer' : 'Open drawer');
      toggle.disabled = !!phase || !!pressed || closing() || movingPhone();
      phone.disabled = toggle.disabled;
      text(phone, phase === 2 ? (board.inside ? 'Phone locked' : 'Phone outside') :
        board.inside ? 'Take phone out' : 'Put phone in');
      sync.disabled = Boolean(pressed) || movingPhone() || closing();
      skip.disabled=Boolean(pressed) || phase===1 || phase===3 || program===1;
      skip.toggleAttribute('data-playing',!!board.skip);
      skip.querySelector('path').setAttribute('d',board.skip?'M5 5h14v14H5Z':advanceIcon);
      skip.setAttribute('aria-label',board.skip?'Stop fast-forward':phase===1?'Wait for the box to lock.':
        program===1?'Save the time to use fast-forward.':locked?'Fast-forward to unlock in 3 seconds.':
        'Fast-forward to '+(board.night?'day':'night')+' in 3 seconds.');
      showHint();
      text(get('hint'), hint(sim));
    }
    host.dispatchEvent(new CustomEvent('shop-lock-change',{detail:{lcd:changed,restart,frameTime}}));
  }

  function tick(resumed=false) {
    const {sim,skip:run}=board;
    const now=performance.now();
    if(run) {
      // Interpolate the actual remaining interval against wall time. Rendering
      // delays must neither compound nor run the sketch past the deadline.
      const progress=Math.min(1,(now-run.start)/run.duration);
      // In long previews, pass the extra hours smoothly in the first
      // 40% of the run. The last 60% then covers twilight at a steady
      // rate, so the clock and the light stay together through the fade.
      const fraction=progress+run.extra*(ease(progress/(1-previewTwilightShare))-progress);
      const target=run.origin+Math.floor(run.span*fraction);
      sim.advance(target-sim.now());
      board.last=Math.min(now,run.end);
      if(progress<1) return;
      board.skip=null;
    }
    const elapsed=Math.floor(now-board.last);
    if(elapsed>0) {
      sim.advance(elapsed);
      board.last+=elapsed;
    }
    // A sleeping computer or a time-zone change can separate the monotonic
    // timer from local time. Never undo a manual edit or a time preview.
    if(board.followClock && !pressed && sim.program()!==1 && (resumed || now>=board.checkAt)) {
      board.checkAt=now+30000;
      const local=new Date(), seconds=weekTime(local);
      if(Math.abs(seconds-sim.clock())>1) sim.syncClock(seconds*1000+local.getMilliseconds());
    }
  }

  function edge(id, down) {
    const {sim} = board, before = sim.now();
    const saving=sim.program()===1 && id===4, seconds=sim.clock();
    sim.button(id, down);
    if(saving && sim.program()!==1 && Math.abs(seconds-sim.clock())>1) board.followClock=false;
    board.last += sim.now() - before; // Firmware debounce already advanced the virtual clock.
  }

  function press(id, owner) {
    if (shop.dataset.mode==='edit' || !board || pressed || !buttonAvailable(id) || get('guide').open) return;
    tick();
    board.skip=null;
    pressed = {id,owner};
    edge(id,1);
    draw();
  }
  function release(owner, cancelled = false) {
    if (!pressed || (owner !== undefined && owner !== pressed.owner)) return;
    tick();
    const {id} = pressed;
    pressed = null;
    edge(id,0);
    // A drag off the model or a lost pointer must not leave a pending start.
    if (cancelled && id === 4 && board.sim.phase() === 1) board.sim.tap(4,80);
    draw();
  }
  host.addEventListener('keydown', e => {
    if (shop.dataset.mode==='edit' || e.altKey || e.ctrlKey || e.metaKey ||
        e.target.closest('input,textarea,select,dialog') || get('guide').open) return;
    if (!/^[1-4]$/.test(e.key)) return;
    e.preventDefault();
    if (!e.repeat) press(Number(e.key),e.code);
  });
  window.addEventListener('keyup', e => release(e.code));
  window.addEventListener('blur', () => release(undefined,true));
  toggle.onclick = () => {
    if (!board || pressed) return;
    tick();
    if (board.sim.phase() || closing() || movingPhone()) return draw();
    board.open = !board.open;
    if (!board.open && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      board.closedAt = performance.now() + drawerMs;
    }
    draw();
  };
  phone.onclick = () => {
    if (!board || pressed) return;
    tick();
    if (board.sim.phase() || closing() || movingPhone()) return draw();
    const wait = board.open ? 0 : drawerMs;
    board.open = true;
    board.inside = !board.inside;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      board.phoneReady = performance.now() + wait + phoneMs;
    }
    draw();
  };
  lamp.onclick = () => {
    if(!board) return;
    board.override=board.override==null ? Number(!board.night) : null;
    setNight(Boolean(board.override ?? board.night));
    fadeLight();
  };
  skip.onclick=()=>{
    if(!board || pressed || shop.dataset.mode==='edit') return;
    const running=board.skip;
    tick();
    const {sim}=board;
    if(running) {
      board.skip=null;
    }
    else if(sim.phase()===2 || (sim.phase()===0 && sim.program()!==1)) {
      const span=sim.phase()===2 ? sim.untilRelease() : skyAt(sim.clock()).next*1000;
      const duration=Math.min(3000,span),start=performance.now();
      if(duration>0) {
        if(board.override!=null) {
          board.override=null;
          setNight(board.sky.night);
          fadeLight();
        }
        board.followClock=false;
        const extra=sim.phase()===0 ? Math.max(0,1-twilightSeconds*1000/(previewTwilightShare*span)) : 0;
        board.skip={origin:sim.now(),span,start,duration,end:start+duration,extra};
      }
    }
    draw();
  };
  function setClock(milliseconds,followClock) {
    if(!board || pressed) return;
    tick();
    board.sim.syncClock(milliseconds);
    board.followClock=followClock;
    board.last=performance.now();
    board.skip=null;
    board.night=undefined;
    board.override=null;
    // Scrubbing needs immediate feedback. Only animate an explicit resync.
    if(followClock) fadeLight();
    else board.fade=null;
    lastSecond=null;
    draw();
  }
  sync.onclick=useSystem.onclick=()=>{
    const now=new Date();
    setClock(weekTime(now)*1000+now.getMilliseconds(),true);
  };
  function editTime(minutes) {
    if(shop.dataset.mode==='edit' && weekday.selectedIndex>=0 && Number.isFinite(minutes)) {
      setClock((weekday.selectedIndex*1440+minutes)*60000,false);
    }
  }
  weekday.onchange=timeline.oninput=()=>editTime(timeline.valueAsNumber);
  time.onchange=()=>editTime(time.valueAsNumber/60000);
  time.onblur=()=>{if(board) time.value=timeString(board.sim.clock()%86400).slice(0,5);};
  get('help').onclick = () => get('guide').showModal();
  get('reset').onclick = restart;

  async function load() {
    if (loading || board) return;
    loading = true;
    get('retry').hidden = true;
    try {
      const [{createSimulator}, response] = await Promise.all([
        import('./simulator/engine.js?v=60e2d8bfbc1d'), fetch('simulator/lock.wasm?v=52aca9f75c21'), import('./simulator/sim-lcd.js?v=23edaffce034')
      ]);
      if (!response.ok || !window.drawPicoLCD) throw new Error('Missing simulator assets');
      const module = await WebAssembly.compile(await response.arrayBuffer());
      create = () => createSimulator(module);
      restart();
      get('reset').disabled = false;
      refresh();
    } catch (error) {
      console.error('Shop simulator',error);
      text(get('state'),'Offline');
      host.dispatchEvent(new CustomEvent('shop-lock-change',{detail:{lcd:false}}));
      toggle.hidden = true;
      text(get('hint'),'Could not load the simulator. Check the connection and retry.');
      get('retry').hidden = false;
    } finally { loading = false; }
  }
  // Match fast-forward and lamp fades to the display. Idle clocks use the
  // slower firmware poll so a static scene never needs a render loop.
  function poll(time) {
    // Limit expensive mesh and wallpaper uploads on high-refresh displays.
    if(time!=null && time-board.lastPaint<30) {
      frame=requestAnimationFrame(poll);
      return;
    }
    board.lastPaint=performance.now();
    tick();
    draw(false,time);
    if(board.skip || board.fade || board.inkFade) frame=requestAnimationFrame(poll);
    else timer=setTimeout(poll,50);
  }
  function refresh() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    if (shop.hidden) { get('guide').close(); document.getElementById('shop-terms').close(); }
    if (document.hidden || shop.hidden) {
      clearHint();
      release(undefined,true);
      if(board?.skip) board.skip=null;
      return;
    }
    if (!board) return load();
    tick(true);
    poll();
  }
  get('retry').onclick = load;
  new MutationObserver(refresh).observe(shop,{attributes:true,attributeFilter:['hidden']});
  document.addEventListener('visibilitychange', refresh);
  refresh();
})();

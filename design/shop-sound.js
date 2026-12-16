// The sound follows the phone. An empty drawer never changes its schedule.
(() => {
  const shop = document.getElementById('shop');
  const button = document.getElementById('lock-sound');
  const simulator = window.shopLock;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!button || !simulator) return;

  const key = 'smart-phone-lock.shopMuted';
  const recording = new URL('assets/shop-engine.wav', document.currentScript.src);
  recording.search = new URL(document.currentScript.src).search;
  const intervalMs = 3 * 60_000, unlockSilenceMs = 10 * 60_000;
  let cycleStart, timer, phoneLocked = false;
  let muted = true, audio, gain, filter, analyser, speaker, last, pending = false;
  try { muted = localStorage.getItem(key) !== 'false'; } catch {}

  const note = document.getElementById('lock-note');
  const wave = document.getElementById('lock-wave');
  const pen = wave.getContext('2d');
  const samples = new Float32Array(2048);
  let flipped = false, inView = false, waveTimer;
  function drawWave() {
    clearTimeout(waveTimer);
    if (!flipped || !inView || document.hidden || shop.hidden) return;
    const playing = analyser && audio.state === 'running' && last !== 'off';
    const {width:w, height:h} = wave;
    pen.clearRect(0,0,w,h);
    pen.strokeStyle = '#8193a539';
    pen.lineWidth = 3;
    pen.beginPath();
    for (let x=96; x<w-32; x+=64) {pen.moveTo(x,24);pen.lineTo(x,h-24);}
    for (let y=56; y<h; y+=64) {pen.moveTo(32,y);pen.lineTo(w-32,y);}
    pen.stroke();
    // Show 40 ms of the simulated hum at fixed gain so the change in
    // amplitude is visible as the handset moves into the drawer.
    pen.strokeStyle = getComputedStyle(note).color;
    pen.lineWidth = 7;
    pen.lineCap = pen.lineJoin = 'round';
    pen.beginPath();
    if (playing) {
      analyser.getFloatTimeDomainData(samples);
      const count = Math.min(samples.length, Math.round(audio.sampleRate * .04));
      for (let i=0; i<count; i++) {
        const value = samples[samples.length-count+i];
        pen.lineTo(32+i*(w-64)/(count-1),h/2-Math.max(-156,Math.min(156,value*3400)));
      }
      waveTimer = setTimeout(drawWave, 40);
    } else {
      pen.moveTo(32,h/2);
      pen.lineTo(w-32,h/2);
    }
    pen.stroke();
  }
  function turnOver(e) {
    if (shop.dataset.mode==='edit') return;
    e.preventDefault();
    flipped = !flipped;
    note.setAttribute('aria-pressed',String(flipped));
    drawWave();
  }
  note.oncontextmenu = turnOver;
  note.onclick = e => {
    // Keep touch and keyboard activation while reserving the mouse flip for right-click.
    if (e.pointerType === 'touch' || (e.isTrusted && e.detail === 0)) turnOver(e);
  };
  new IntersectionObserver(([entry])=>{
    inView = entry.isIntersecting;
    drawWave();
  }).observe(note);
  new MutationObserver(drawWave).observe(shop,{attributes:true,attributeFilter:['class']});
  if (!Audio) return;
  button.hidden = false;

  async function loadLoop() {
    // The local remix has a phase-matched join. Keep one loop running through
    // drawer movements so a change in distance never restarts the motor.
    const response = await fetch(recording);
    if (!response.ok) throw new Error('Shop audio unavailable');
    const buffer = await audio.decodeAudioData(await response.arrayBuffer());
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = -3;
    gain = audio.createGain();
    gain.gain.value = 0;
    analyser = audio.createAnalyser();
    analyser.fftSize = samples.length;
    // The note reads the simulated signal before the listener's volume control.
    speaker = audio.createGain();
    speaker.gain.value = muted ? 0 : 1;
    source.connect(filter).connect(gain).connect(analyser).connect(speaker).connect(audio.destination);
    source.start();
  }

  function stopTimer() {
    clearTimeout(timer);
    timer = undefined;
  }

  function lockChanged({detail}) {
    if (detail.restart) {
      stopTimer();
      cycleStart = undefined;
    } else if (phoneLocked && simulator.inside && !simulator.active) {
      // Only a successful unlock with the phone inside delays the next cycle.
      cycleStart = performance.now() + unlockSilenceMs;
    }
    phoneLocked = simulator.inside && simulator.locked;
    update();
  }

  function soundDue() {
    // Measure real elapsed time, independent of the editable simulator clock.
    // Block zero is the first audible interval. Stay silent until it starts.
    const now = performance.now();
    cycleStart ??= now;
    const block = now < cycleStart ? -1 : Math.floor((now - cycleStart) / intervalMs);
    if (timer === undefined) {
      const next = cycleStart + (block + 1) * intervalMs;
      timer = setTimeout(() => {
        timer = undefined;
        update();
      }, Math.ceil(next - now));
    }
    return block % 2 === 0;
  }

  function update() {
    if (!gain) return;
    const active = !document.hidden && !shop.hidden && simulator.minute >= 0 && !phoneLocked;
    if (!active) stopTimer();
    const stage = !active || !soundDue() ? 'off' : !simulator.inside ? 'outside' :
      simulator.open ? 'tray' : 'closed';
    if (last === stage) return;
    const moving = (stage === 'tray' && last === 'outside') || (stage === 'outside' && last === 'tray');
    last = stage;
    const now = audio.currentTime;
    const silent = stage === 'off';
    const duration = silent ? .09 :
      moving ? simulator.phoneMs / 1000 : simulator.drawerMs / 1000;
    function ramp(param, target) {
      const value = param.value;
      param.cancelScheduledValues(now);
      param.setValueAtTime(value, now);
      param.linearRampToValueAtTime(target, now + duration);
    }
    // Keep the drawer muffled through the fade to silence.
    if (!silent) ramp(filter.frequency, stage === 'closed' ? 850 : stage === 'tray' ? 1250 : 4400);
    // The closed box resonates until the lock engages, including during countdown.
    ramp(gain.gain, stage === 'outside' ? .08 : stage === 'tray' ? .04 : stage === 'closed' ? .054 : 0);
    drawWave();
  }

  function showState() {
    const enabled = !muted && (pending || (gain && audio.state === 'running'));
    button.setAttribute('aria-pressed',String(Boolean(enabled)));
    button.title = enabled ? 'Mute electrical hum' : 'Play electrical hum';
  }
  async function start() {
    if (pending || (gain && audio.state === 'running')) return;
    pending = true;
    showState();
    try {
      if (!audio) {
        audio = new Audio();
        audio.onstatechange = () => {showState();drawWave();};
      }
      await audio.resume();
      if (!gain) await loadLoop();
      update();
    } catch {
      // The next gesture can retry a blocked context or interrupted download.
    } finally {
      pending = false;
      showState();
    }
  }
  button.onclick = () => {
    muted = button.getAttribute('aria-pressed') === 'true';
    try { localStorage.setItem(key, String(muted)); } catch {}
    if (speaker) speaker.gain.setTargetAtTime(muted ? 0 : 1, audio.currentTime, .008);
    if (!muted) start();
    showState();
  };
  // Start only from a user gesture, including the link into the Shop.
  for (const event of ['pointerup','click','keydown','contextmenu']) {
    shop.addEventListener(event, e => {
      if (!button.contains(e.target) && e.isTrusted && !e.repeat) start();
    }, true);
  }
  document.addEventListener('click', e => {
    if (e.isTrusted && e.target.closest('a[href="#shop"]')) start();
  });
  document.getElementById('funding-drawer-preview').addEventListener('shop-lock-change',lockChanged);
  new MutationObserver(update).observe(shop,{attributes:true,attributeFilter:['hidden']});
  document.addEventListener('visibilitychange',update);
})();

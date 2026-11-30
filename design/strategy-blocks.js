// Block coordinates are percentages of the printable area inside the card border.
const strategyBlocks = (() => {
  const core = {
    heading: ['Heading', '.focus-card-heading'],
    sticker: ['Sticker', '.focus-card-scene'],
    description: ['Description', '.focus-card-description']
  };
  const labels = {text:'Text', drawing:'Drawing'};
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const svgNS = 'http://www.w3.org/2000/svg';
  const control = id => document.getElementById('block-' + id);

  function initial(card) {
    const bounds = card.getBoundingClientRect();
    const style = getComputedStyle(card);
    const inset = parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth);
    const width = bounds.width - 2 * inset, height = bounds.height - 2 * inset;
    return Object.entries(core).map(([kind, [,selector]]) => {
      const box = card.querySelector(selector).getBoundingClientRect();
      return {id:kind, kind, x:100*(box.left-bounds.left-inset)/width,
        y:100*(box.top-bounds.top-inset)/height, w:100*box.width/width, h:100*box.height/height};
    });
  }

  function position(frame, block) {
    Object.assign(frame.style, {left:block.x+'%', top:block.y+'%', width:block.w+'%', height:block.h+'%'});
  }

  function drawing(block, editable, updated) {
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 1000 1000');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', editable ? 'Draw here with a mouse, pen or touch' : 'Hand-drawn block');
    function path(points) {
      const line = document.createElementNS(svgNS, 'polyline');
      line.setAttribute('points', points);
      line.setAttribute('vector-effect','non-scaling-stroke');
      svg.append(line);
      return line;
    }
    block.strokes.forEach(path);
    if (!editable) return svg;
    let stroke = null;
    function point(e) {
      const r = svg.getBoundingClientRect();
      return Math.round(clamp((e.clientX-r.left)/r.width,0,1)*1000) + ',' +
        Math.round(clamp((e.clientY-r.top)/r.height,0,1)*1000);
    }
    svg.onpointerdown = e => {
      if (!e.isPrimary || e.button !== 0 || stroke) return;
      e.preventDefault();
      const start = point(e);
      stroke = {id:e.pointerId,points:start+' '+start,last:start,line:path(start+' '+start)};
      svg.setPointerCapture(e.pointerId);
    };
    svg.onpointermove = e => {
      if (stroke?.id !== e.pointerId) return;
      const next = point(e);
      if (stroke.last === next) return;
      stroke.points += ' '+next;
      stroke.last = next;
      stroke.line.setAttribute('points',stroke.points);
    };
    svg.onpointerup = e => {
      if (stroke?.id !== e.pointerId) return;
      svg.onpointermove(e);
      block.strokes.push(stroke.points);
      stroke = null;
      updated();
    };
    svg.onlostpointercapture = () => {
      if (stroke) stroke.line.remove();
      stroke = null;
    };
    return svg;
  }

  function mount(card, blocks, editable) {
    const originals = {};
    for (const [kind,[,selector]] of Object.entries(core)) originals[kind] = card.querySelector(selector);
    const stage = document.createElement('div');
    stage.className = 'block-stage';
    card.replaceChildren(stage);
    card.classList.add('with-blocks');
    const frames = new Map();
    let active = blocks[0];
    const name = b => core[b.kind]?.[0] || labels[b.kind];
    function select(block) {
      active = block;
      for (const [id,frame] of frames) frame.classList.toggle('active-block', id === block?.id);
      control('pick').value = block?.id || '';
      control('remove').disabled = !block;
      control('undo').hidden = block?.kind !== 'drawing';
      control('undo').disabled = !block?.strokes?.length;
    }
    function menus() {
      const picker = control('pick'), add = control('add');
      picker.replaceChildren(...blocks.map((b,i)=>new Option((i+1)+'. '+name(b),b.id)));
      picker.disabled = !blocks.length;
      add.replaceChildren(new Option('Add block…',''),new Option('Text','text'),new Option('Drawing','drawing'));
      for (const [kind,[label]] of Object.entries(core)) {
        if (!blocks.some(b=>b.kind===kind)) add.add(new Option(label,kind));
      }
      select(active);
    }
    function handle(frame, b, resize) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'block-handle '+(resize?'size':'move');
      button.textContent = resize?'↘':'✥';
      const label = (resize?'Resize ':'Move ')+name(b)+' block';
      button.setAttribute('aria-label',label);
      button.title = label+' (drag or use arrow keys)';
      function adjust(start, dx, dy) {
        if (resize) {
          b.w = clamp(start.w+dx,12,100-b.x);
          b.h = clamp(start.h+dy,7,100-b.y);
        } else {
          b.x = clamp(start.x+dx,0,100-b.w);
          b.y = clamp(start.y+dy,0,100-b.h);
        }
        position(frame,b);
      }
      let gesture = null;
      button.onpointerdown = e => {
        if (!e.isPrimary || e.button!==0) return;
        gesture = {x:e.clientX,y:e.clientY,start:{...b},id:e.pointerId};
        button.setPointerCapture(e.pointerId);
      };
      button.onpointermove = e => {
        if (gesture?.id!==e.pointerId) return;
        const rect=stage.getBoundingClientRect();
        adjust(gesture.start,100*(e.clientX-gesture.x)/rect.width,100*(e.clientY-gesture.y)/rect.height);
      };
      button.onlostpointercapture = () => { gesture=null; };
      button.onkeydown = e => {
        const delta = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
        if (!delta) return;
        e.preventDefault();
        adjust(b,...delta);
      };
      frame.append(button);
    }
    function insert(b) {
      const frame = document.createElement('div');
      frame.className = 'card-block block-'+b.kind;
      let body = originals[b.kind];
      if (b.kind==='text') {
        body = document.createElement(editable?'textarea':'div');
        if (editable) {
          body.value = b.text;
          body.placeholder = 'Write here…';
          body.setAttribute('aria-label','Text block');
          body.oninput = () => { b.text = body.value; };
        } else body.textContent = b.text;
      } else if (b.kind==='drawing') {
        body = drawing(b,editable,()=>select(b));
      }
      frame.append(body);
      position(frame,b);
      stage.append(frame);
      frames.set(b.id,frame);
      if (!editable) return;
      handle(frame,b,false);
      handle(frame,b,true);
      frame.addEventListener('pointerdown',()=>select(b),true);
      frame.addEventListener('focusin',()=>select(b));
    }
    blocks.forEach(insert);
    if (!editable) return;
    menus();
    control('pick').onchange = e => select(blocks.find(b=>b.id===e.target.value));
    control('add').onchange = e => {
      const kind = e.target.value;
      if (!kind) return;
      const b = {id:core[kind]?kind:crypto.randomUUID(),kind,x:12,y:35,w:76,h:28};
      if (kind==='text') b.text='';
      if (kind==='drawing') b.strokes=[];
      blocks.push(b);
      insert(b);
      active=b;
      menus();
      const frame=frames.get(b.id);
      (frame.querySelector('textarea,input') || frame.querySelector('.move')).focus({preventScroll:true});
    };
    control('remove').onclick = () => {
      if (!active) return;
      const index=blocks.indexOf(active);
      frames.get(active.id).remove();
      frames.delete(active.id);
      blocks.splice(index,1);
      active=blocks[Math.min(index,blocks.length-1)];
      menus();
    };
    control('undo').onclick = () => {
      if (!active?.strokes?.length) return;
      active.strokes.pop();
      frames.get(active.id).querySelector('svg').lastElementChild.remove();
      select(active);
    };
  }
  return {initial,mount};
})();

// The card faces use the deck's own layout and illustrations, painted onto poker-sized meshes.
(() => {
  const ideas = window.posterIdeas = [1,2,3].map(n=>({id:'card-idea-'+n,name:'Idea '+n}));
  const keys = ['card-night', 'card-breath', 'card-rest', ...ideas.map(c=>c.id)];

  // Use the deck's paper and type without creating entries in the user's deck.
  function ideaFace({id,name}) {
    const card = document.getElementById('deck-template').content.firstElementChild.cloneNode(true);
    card.dataset.id = id;
    card.setAttribute('aria-label',name+', blank application card');
    card.querySelector('[data-field=type]').textContent = 'Draft';
    card.querySelector('h1').textContent = name;
    card.querySelector('.focus-card-emblem').innerHTML =
      '<path d="M5 38l3-10L26 6q2-2 6 1t2 5L15 34zM8 28l7 6M24 9l8 6M6 34l3 2M12 30l15-18"/>';
    card.querySelector('figure').innerHTML =
      '<svg aria-hidden="true" viewBox="0 0 300 210" width="100%" height="100%"><path fill="none" stroke="#a5aca6" stroke-width="2" stroke-linecap="round" stroke-dasharray=".1 19.9" d="' +
      Array.from({length:10},(_,i)=>'M10 '+(15+20*i)+'h281').join(' ')+'"/></svg>';
    card.querySelector('.focus-card-description').innerHTML =
      '<svg aria-hidden="true" viewBox="0 0 300 80" width="100%"><path fill="none" stroke="#a5aca6" d="M0 17Q136 15 300 17M0 44Q163 45 300 43M0 71Q100 69 300 70"/></svg>';
    return card;
  }
  window.posterReadingFaces = () => [...window.posterCardFaces(), ...ideas.map(ideaFace)];
  const fileArtURL = new URL('versions/poster-card-art.js', document.currentScript.src);
  const contactQR = new URL('assets/poster-contact-qr.svg', document.currentScript.src);
  fileArtURL.search = contactQR.search = new URL(document.currentScript.src).search;
  let fileArtLoading;

  // Browsers allow a local image in HTML, but disallow its pixels in WebGL.
  // The local-file version loads the same illustrations as embedded data URLs.
  async function prepareFileArt() {
    if (location.protocol !== 'file:' || window.posterCardArt) return;
    if (!fileArtLoading) fileArtLoading = new Promise((resolve,reject) => {
      const script = document.createElement('script');
      script.onload = () => { script.remove(); resolve(); };
      script.onerror = () => { script.remove(); fileArtLoading = null; reject(Error('Could not load the card illustrations.')); };
      script.src = fileArtURL.href;
      document.head.append(script);
    });
    await fileArtLoading;
  }

  function makeCardMeshes(texture, width=63.5, height=88.9, thickness=.55, radius=3) {
    const corners = [];
    const circle = width===height && radius===width/2;
    const steps = circle ? 24 : 6;
    for (let quarter = 0; quarter < 4; quarter++) {
      const cx = (quarter === 0 || quarter === 3 ? 1 : -1) * (width / 2 - radius);
      const cy = (quarter < 2 ? 1 : -1) * (height / 2 - radius);
      for (let i = 0; i < (circle ? steps : steps+1); i++) {
        const angle = (quarter + i / steps) * Math.PI / 2;
        corners.push([cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]);
      }
    }
    const top = [], body = [], uvs = [];
    for (let i = 0; i < corners.length; i++) {
      const a = corners[i], b = corners[(i + 1) % corners.length];
      top.push(0, 0, thickness, ...a, thickness, ...b, thickness);
      uvs.push(.5, .5, a[0]/width + .5, a[1]/height + .5, b[0]/width + .5, b[1]/height + .5);
      body.push(0, 0, 0, ...b, 0, ...a, 0,
        ...a, 0, ...b, 0, ...b, thickness,
        ...a, 0, ...b, thickness, ...a, thickness);
    }
    return [
      {positions: new Float32Array(top), uvs: new Float32Array(uvs),
       colors: new Float32Array(top.length).fill(1), texture},
      {positions: new Float32Array(body), colors: new Float32Array(body.length).fill(.80)}
    ];
  }

  // The Contact panel uses the application cards' paper and inset ink line.
  // Drawing coordinates are tenths of a millimetre.
  function drawPaper(ctx,width,height) {
    ctx.fillStyle = '#fcfcfa';
    ctx.fillRect(0,0,width,height);
    ctx.fillStyle = '#2c2c2b';
    ctx.strokeStyle = '#2c2c2b';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.roundRect(2,2,width-4,height-4,28);
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(32,16);
    ctx.quadraticCurveTo(width*.43,13,width-31,17);
    ctx.quadraticCurveTo(width-16,17,width-16,32);
    ctx.lineTo(width-17,height-32);
    ctx.quadraticCurveTo(width-18,height-15,width-33,height-16);
    ctx.quadraticCurveTo(width*.4,height-13,32,height-17);
    ctx.quadraticCurveTo(16,height-16,16,height-32);
    ctx.lineTo(15,32);
    ctx.quadraticCurveTo(15,17,32,16);
    ctx.stroke();
  }

  function wrapSignText(ctx, text, maxWidth) {
    const rows = [];
    for (const paragraph of text.split('\n')) {
      let line = '';
      for (const word of paragraph.trim().split(/\s+/)) {
        const candidate = line ? line+' '+word : word;
        if (ctx.measureText(candidate).width <= maxWidth) {line=candidate;continue;}
        if (line) rows.push(line);
        line = '';
        for (const char of word) {
          if (line && ctx.measureText(line+char).width > maxWidth) {
            rows.push(line);
            line = '';
          }
          line += char;
        }
      }
      rows.push(line);
    }
    return rows;
  }

  const boardLayouts = {
    heading:  {width:238, height:50, inset:11, maxSize:232, textHeight:337, leading:1.13},
    board:    {width:120, height:36, inset:6, maxSize:112, textHeight:266, leading:1.17},
    caption:  {width:96, height:22, inset:4, maxSize:80, textHeight:168, leading:1.13},
    state:    {width:50, height:22, inset:6, maxSize:96, textHeight:154, leading:1.12},
    title:    {width:340, height:55, inset:7, maxSize:424, textHeight:468, leading:1.08},
    subtitle: {width:340, height:35, inset:7, maxSize:134, textHeight:311, leading:1.16}
  };

  // Each pen line changes direction a little over its length and overlaps at its join.
  const annotationInk = {
    caption: 'M49 18 Q255 14 504 19 T914 15 Q943 14 944 40 L941 179 Q943 202 916 201 Q661 197 464 203 T44 200 Q18 200 17 177 L19 42 Q17 15 53 18 M24 197 Q57 204 105 200',
    state: 'M255 19 C317 17 368 13 405 30 C455 44 483 69 479 114 C474 168 428 192 357 198 C290 203 209 198 139 201 C67 199 21 161 22 107 C25 54 72 26 153 20 Q211 15 265 19 M346 201 Q390 201 416 188'
  };
  // The Shop uses the same pen stroke as a vector at every screen size.
  document.querySelector('#lock-note .status-front path')?.setAttribute('d',annotationInk.state);
  function drawAnnotation(ctx,role,style,width,height) {
    const state = role==='state';
    ctx.fillStyle = style==='sketch' ? '#fffdf5' : '#fcfcfa';
    ctx.fillRect(0,0,width,height);
    ctx.strokeStyle = style==='orange' ? '#ad702f' : style==='sketch' ? '#49463d' : '#777870';
    ctx.lineWidth = style==='sketch' ? (state?4.4:3.4) : 2;
    ctx.lineCap = ctx.lineJoin = 'round';
    if (style==='sketch') {
      ctx.stroke(new Path2D(annotationInk[role]));
    } else {
      ctx.beginPath();
      ctx.roundRect(11,11,width-22,height-22,state ? (height-22)/2 : 20);
      ctx.stroke();
    }
    ctx.fillStyle = '#292821';
  }

  window.createPosterTextBoard = (text, role='board', style='sketch', radius=role==='state' ? 10 : 3) => {
    const layout = Object.hasOwn(boardLayouts,role)?boardLayouts[role]:boardLayouts.board;
    const editorial = role==='title' || role==='subtitle';
    const annotation = role==='caption' || role==='state';
    const {width,height,inset,maxSize,textHeight,leading} = layout;
    const column = (width-2*inset)*10;
    const texture = document.createElement('canvas');
    texture.width = editorial ? 2048 : 1024;
    texture.height = 512;
    const ctx = texture.getContext('2d');
    // Work in ten drawing units per millimetre, independent of the GPU texture's aspect ratio.
    ctx.setTransform(texture.width/(width*10),0,0,texture.height/(height*10),0,0);
    let label;
    function setText(value) {
      label = Array.from(String(value ?? '').replace(/\r\n?/g,'\n')).slice(0,100).join('').trim();
      let face = '"Segoe UI", Arial, sans-serif', weight = 'bold';
      if (role==='heading') {
        const ink=style==='orange'?'#9c500e':style==='sketch'?'#134d82':'#282828';
        ctx.fillStyle=style==='sketch'?'#fffdf4':'#fffefa';
        ctx.fillRect(0,0,width*10,height*10);
        ctx.strokeStyle=ink;
        ctx.lineWidth=7;
        ctx.beginPath();ctx.moveTo(270,419);
        ctx.quadraticCurveTo(1210,392,2110,421);ctx.stroke();
        ctx.fillStyle=ink;
        if(style==='sketch') face='"Ink Free", "Segoe Print", "Bradley Hand", cursive';
        weight='bold';
      } else if (editorial) {
        ctx.fillStyle = style==='sketch' ? '#fffefb' : '#fff';
        ctx.fillRect(0,0,width*10,height*10);
        if (role==='title') {
          face = style==='sketch' ? '"Ink Free", "Bradley Hand", "Segoe Print", cursive' : 'Georgia, serif';
          weight = style==='sketch' ? '600' : '500';
          ctx.fillStyle = style==='orange' ? '#a65905' : '#252525';
        } else {
          weight = '400';
          ctx.fillStyle = style==='orange' ? '#39434b' : '#444741';
        }
      } else if (annotation) {
        drawAnnotation(ctx,role,style,width*10,height*10);
        if (style==='sketch') face = '"Ink Free", "Segoe Print", "Bradley Hand", cursive';
        weight = (style==='sketch' || role==='state') ? '600' : '500';
      } else drawPaper(ctx,width*10,height*10);
      if (!label) return;
      const font = size => weight+' '+size+'px '+face;
      let low = 1, high = maxSize;
      while (low < high) {
        const size = Math.ceil((low+high)/2);
        ctx.font = font(size);
        if (wrapSignText(ctx,label,column).length * size * leading <= textHeight) low=size;
        else high=size-1;
      }
      ctx.font = font(low);
      let rows = wrapSignText(ctx,label,column);
      // Balance a two-line heading while keeping explicit line breaks and whole words.
      if ((editorial || role==='caption') && rows.length===2 && !label.includes('\n')) {
        const words = label.split(/\s+/);
        let best = Infinity;
        for (let i=1; i<words.length; i++) {
          const pair = [words.slice(0,i).join(' '), words.slice(i).join(' ')];
          const [a,b] = pair.map(line=>ctx.measureText(line).width);
          if (Math.max(a,b)<=column && Math.abs(a-b)<best) {
            rows = pair;
            best = Math.abs(a-b);
          }
        }
      }
      const rowHeight = low*leading, metrics = ctx.measureText('Hg');
      const baseline = height*5-(rows.length-1)*rowHeight/2+(metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)/2;
      ctx.textAlign = editorial ? 'left' : 'center';
      const x = editorial ? inset*10 : width*5;
      rows.forEach((row,i)=>ctx.fillText(row,x,baseline+i*rowHeight));
    }
    function setStyle(next) {
      if (style===next) return;
      style = next;
      if (role!=='board') setText(label);
    }
    setText(text);
    return {meshes:makeCardMeshes(texture,width,height,.55,radius),width,height,texture,setText,setStyle};
  };

  window.loadPosterContactPanel = async compact => {
    await prepareFileArt();
    const qr = await imageFrom(contactQR.href);
    const texture = document.createElement('canvas');
    texture.width = texture.height = 1024;
    const ctx = texture.getContext('2d');
    ctx.setTransform(1024/635,0,0,1024/889,0,0);
    drawPaper(ctx,635,889);
    ctx.textAlign = 'center';
    ctx.font = 'bold 78px "Segoe UI", Arial, sans-serif';
    ctx.fillText('Contact',317.5,117,548);
    ctx.beginPath();
    ctx.moveTo(33,171);
    ctx.bezierCurveTo(208,168,383,174,602,170);
    ctx.stroke();
    // The square texture maps onto 5:7 paper. Integral 7:5 pixel blocks
    // become square modules there, including the SVG's four-module quiet zone.
    ctx.resetTransform();
    ctx.imageSmoothingEnabled = false;
    const unit = Math.floor(texture.width*.93/(7*qr.naturalWidth));
    const w=qr.naturalWidth*7*unit, h=qr.naturalHeight*5*unit;
    ctx.drawImage(qr,Math.round((texture.width-w)/2),Math.round(603-h/2),w,h);
    return compact?makeCardMeshes(texture):makeCardMeshes(texture,120,168,1,6);
  };

  // Scale the lettering and QR space together on one round paper note.
  window.createPosterPreorderNote = (label,compact,style) => {
    const diameter = compact ? 82 : 148;
    const texture = document.createElement('canvas');
    texture.width = texture.height = 1024;
    const ctx = texture.getContext('2d');
    const ring = new Path2D('M548 34 C804 42 993 249 989 511 C995 776 787 993 509 988 C238 995 33 787 35 516 C28 250 231 23 555 34 Q611 36 659 52');
    const corners = new Path2D('M248 456 Q246 413 249 366 L340 368 M685 366 L776 365 Q775 412 777 457 M776 802 L775 894 L684 893 M340 893 Q294 895 248 893 L247 802');
    function setStyle(next) {
      const sketch = next==='sketch';
      ctx.fillStyle = sketch ? '#fffdf5' : '#fcfcfa';
      ctx.fillRect(0,0,1024,1024);
      ctx.lineJoin = ctx.lineCap = 'round';
      ctx.strokeStyle = next==='orange' ? '#ad702f' : sketch ? '#49463d' : '#777870';
      ctx.lineWidth = sketch ? 8 : 6;
      ctx.stroke(ring);
      ctx.fillStyle = '#292821';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = sketch ? '600 138px "Ink Free","Segoe Print","Bradley Hand",cursive' : 'bold 118px "Segoe UI", Arial, sans-serif';
      ctx.fillText(label,512,256,730);
      // Leave this square blank until a public preorder URL is available.
      ctx.fillStyle = '#fff';
      ctx.fillRect(248,366,528,528);
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#817d70';
      ctx.stroke(corners);
    }
    setStyle(style);
    return {meshes:makeCardMeshes(texture,diameter,diameter,.55,diameter/2),texture,setStyle};
  };

  async function imageFrom(url) {
    const img = new Image();
    const file = new URL(url, document.baseURI);
    img.src = file.protocol === 'file:' ? window.posterCardArt[file.pathname.split('/').pop()] : url;
    await img.decode();
    return img;
  }

  function cssImage(style) {
    const match = /^url\("(.*)"\)$/.exec(style.backgroundImage);
    return match?.[1];
  }

  // Use browser line breaks and font metrics, including in hand-positioned custom blocks.
  function paintText(ctx, node, origin) {
    if (!node.data.trim()) return;
    const style = getComputedStyle(node.parentElement);
    ctx.font = style.fontStyle + ' ' + style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
    ctx.fillStyle = style.color;
    // Fine pen strokes otherwise disappear when the tabletop reduces the card to a thumbnail.
    ctx.strokeStyle = style.color;
    ctx.lineWidth = Math.min(.5, parseFloat(style.fontSize) / 32);
    ctx.lineJoin = 'round';
    const metrics = ctx.measureText('Mg');
    const baseline = (metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2;
    const range = document.createRange();
    let start = 0, offset = 0, line;
    function write(end) {
      if (!line) return;
      const text = node.data.slice(start,end);
      const x = line.left - origin.left, y = line.top - origin.top + line.height / 2 + baseline;
      ctx.strokeText(text, x, y);
      ctx.fillText(text, x, y);
    }
    for (const char of node.data) {
      range.setStart(node, offset);
      range.setEnd(node, offset + char.length);
      const rect = range.getBoundingClientRect();
      if (rect.width && (!line || Math.abs(rect.top - line.top) > 1)) {
        write(offset);
        line = rect;
        start = offset;
      }
      offset += char.length;
    }
    write(offset);
  }

  async function cardTexture(card) {
    const origin = card.getBoundingClientRect();
    const surface = document.createElement('canvas');
    surface.width = surface.height = 1024;
    const ctx = surface.getContext('2d');
    ctx.scale(surface.width / origin.width, surface.height / origin.height);
    // Use the deck's paper and the same hand-drawn inset frame as the reader.
    const paper = getComputedStyle(card), frame = getComputedStyle(card,'::before');
    const border = parseFloat(paper.borderTopWidth);
    ctx.fillStyle = paper.backgroundColor;
    ctx.strokeStyle = paper.borderTopColor;
    ctx.lineWidth = border;
    ctx.beginPath();
    ctx.roundRect(border/2,border/2,origin.width-border,origin.height-border,origin.width/20-border/2);
    ctx.fill();
    ctx.stroke();
    const frameURL = cssImage(frame);
    if (frameURL) {
      const inset = border + parseFloat(frame.left);
      ctx.drawImage(await imageFrom(frameURL),inset,inset,origin.width-inset*2,origin.height-inset*2);
    }

    async function paintElement(el) {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = rect.left - origin.left, y = rect.top - origin.top;
      const w = rect.width, h = rect.height;
      const style = getComputedStyle(el);
      ctx.save();
      if (style.overflowY !== 'visible') {
        ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      }
      if (style.backgroundColor !== 'rgba(0, 0, 0, 0)') {
        ctx.fillStyle = style.backgroundColor;
        ctx.fillRect(x, y, w, h);
      }
      if (el.matches('.focus-card-heading,.focus-card-description')) {
        const rule = cssImage(style);
        if (rule) ctx.drawImage(await imageFrom(rule), x, el.matches('.focus-card-heading') ? y + h - 5 : y, w, 5);
      }
      if (el instanceof HTMLImageElement) {
        const image = location.protocol === 'file:' ? await imageFrom(el.src) : el;
        await image.decode();
        const scale = Math.min(w/image.naturalWidth,h/image.naturalHeight);
        const iw = image.naturalWidth * scale, ih = image.naturalHeight * scale;
        ctx.globalCompositeOperation = 'multiply';
        ctx.drawImage(image, x + (w - iw)/2, y + (h - ih)/2, iw, ih);
      } else if (el instanceof SVGSVGElement) {
        const clone = el.cloneNode(true);
        clone.setAttribute('color', style.color);
        for (const name of ['fill','stroke','stroke-width','stroke-linecap','stroke-linejoin']) {
          clone.setAttribute(name, style.getPropertyValue(name));
        }
        // Size the embedded vector for the texture, so it remains sharp in close-up.
        clone.setAttribute('width', Math.round(w * surface.width / origin.width));
        clone.setAttribute('height', Math.round(h * surface.height / origin.height));
        const svg = new XMLSerializer().serializeToString(clone);
        const image = await imageFrom('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
        ctx.drawImage(image, x, y, w, h);
      } else {
        for (const child of el.childNodes) {
          if (child.nodeType === Node.TEXT_NODE) paintText(ctx, child, origin);
          else if (child.nodeType === Node.ELEMENT_NODE) await paintElement(child);
        }
      }
      ctx.restore();
    }
    for (const child of card.children) await paintElement(child);
    return surface;
  }

  window.loadPosterCards = async compact => {
    await prepareFileArt();
    const cards = window.posterReadingFaces();
    const stage = document.createElement('div');
    stage.inert = true;
    stage.setAttribute('aria-hidden','true');
    Object.assign(stage.style, {position:'fixed', left:'-2000px', top:'0', width:'340px',
      visibility:'hidden', pointerEvents:'none', fontFamily:'var(--deck-font)'});
    const deckStyle = getComputedStyle(document.getElementById('application-card'));
    for (const prop of ['--deck-paper','--deck-ink','--pen-frame']) {
      stage.style.setProperty(prop, deckStyle.getPropertyValue(prop));
    }
    stage.append(...cards);
    document.body.append(stage);
    try {
      await document.fonts.ready;
      const width=compact?63.5:170;
      return new Map(await Promise.all(cards.map(async (card,i) =>
        [keys[i], makeCardMeshes(await cardTexture(card),width,width*1.4,1,width/20)])));
    } finally { stage.remove(); }
  };
})();

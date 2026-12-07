// Paint settings for the Pico viewer. CAD geometry and electronics layout have independent storage.
function createPicoSurfaceDesign(parts, spec, make, productVersion) {
  const key = 'phone-lock.'+productVersion+'.surface.v1';
  const sourceInk = {darkButtons:'#282828', accent:'#3394ff', light:'#f5f8ff'};
  const defaults = structuredClone(PICO_SURFACE_DEFAULTS[productVersion]);
  const lockStyles = {
    'Warm amber': {
      lock:'#ff903e', inkField:'warmInk', backgroundField:'warmBackground'
    },
    'Simple yellow': {
      lock:'#ffe000', inkField:'yellowInk', backgroundField:'yellowBackground'
    },
    'Orange': {
      lock:'#ff6500', inkField:'orangeInk', backgroundField:'orangeBackground'
    },
    'Warm light': {
      lock:'#ffda9f', badge:'#896737',
      inkField:'warmLightInk', backgroundField:'warmLightBackground'
    }
  };
  const controls = [
    {section:'Colors', id:'shell', label:'Shell', type:'color'},
    {section:'Colors', id:'darkButtons', label:'Dark button bodies', type:'color'},
    {section:'Colors', id:'accent', label:'Accent ink', type:'color'},
    {section:'Colors', id:'light', label:'Light ink', type:'color'},
    {section:'Lock indicator', id:'lockStyle', label:'Lock color style', type:'select', options:['Surface palette',...Object.keys(lockStyles)]},
    {section:'Lock indicator', id:'dialSweep', label:'Dial sweep', type:'range', min:150, max:360, step:1, unit:'°'},
    {section:'Lock indicator', id:'whiteArc', label:'White arc sweep', type:'range', min:0, max:360, step:1, unit:'°'},
    {section:'Lock indicator', id:'whiteArcStyle', label:'White arc style', type:'select', options:['Solid','Dashed']},
    {section:'Lock indicator', id:'arcDash', label:'White dash length', type:'range', min:1, max:90, step:1, unit:'°'},
    {section:'Lock indicator', id:'arcGap', label:'Gap between dashes', type:'range', min:1, max:90, step:1, unit:'°'},
    {section:'Lock indicator', id:'whiteStart', label:'White arc rotation', type:'range', min:0, max:360, step:1, unit:'°'},
    {section:'Lock indicator', id:'showWhiteNeedle', label:'Show white needle', type:'checkbox'},
    {section:'Lock indicator', id:'whiteNeedleOffset', label:'White needle rotation offset', type:'range', min:0, max:360, step:1, unit:'°'},
    {section:'Lock indicator', id:'dashes', label:'Pointer dashes', type:'range', min:1, max:7, step:1, unit:''},
    {section:'Lock indicator', id:'showBlueNeedle', label:'Show blue needle', type:'checkbox'},
    {section:'Lock indicator', id:'marker', label:'Blue marker angle', type:'range', min:0, max:360, step:1, unit:'°'},
    {section:'Lock indicator', id:'tip', label:'Marker shape', type:'select', options:['Arrow','Line','Arc cap']},
    {section:'Lock indicator', id:'reach', label:'Needle length', type:'range', min:4.6, max:7.2, step:.1, unit:' mm'},
    {section:'Lock indicator', id:'showDialLock', label:'Show dial padlock', type:'checkbox'},
    {section:'Lock indicator', id:'lockPosition', label:'Padlock position around dial', type:'range', min:0, max:360, step:1, unit:'°'},
    {section:'Lock indicator', id:'lockRotation', label:'Padlock symbol rotation', type:'range', min:0, max:360, step:1, unit:'°'}
  ];
  const cross = '00000'+'10001'+'01010'+'00100'+'01010'+'10001'+'00000';
  const padlock='01110100011000111111110111101111111';
  const dialPadlock=['0011100','0100010','0100010','1111111','1110111','1100011','1110111','1111111','0111110'].join('');
  const dialPresets = [
    ['Classic padlock', dialPadlock],
    ['Outline padlock', ['0011100','0100010','0100010','1111111','1000001','1001001','1001001','1000001','1111111'].join('')],
    ['Combination lock', ['0011100','0100010','0100010','1111111','1010101','1110111','1011101','1010101','1111111'].join('')],
    ['Phone lock', ['0111110','1000001','1001001','1010101','1011101','1010101','1011101','1000001','0111110'].join('')]
  ];
  const originals=new Map(spec.labels.map(label=>[label.text,label]));
  // Move factory markings with the cable exit and servo. Keep individually placed artwork.
  const priorCenters = new Map();
  const drawerOutletX = new Map([['wide-drawer',-21],['rear-aligned-pico',-27]]);
  if (productVersion === 'pico-lockbox-pcb') {
    const earlierCenters = {
      POWER:[[-8,79.95],[-29.6,75.95],[-23,75.95],[-21,75.95]],
      USB:[[-8,88.45],[-29.6,84.45],[-23,84.45],[-21,84.45]], LOCK:[[35.9,-48.15],[30.85,-67.05]]
    };
    for (const badge of defaults.badges) {
      const current = originals.get(badge.id);
      if (!current) continue;
      priorCenters.set(badge.id,[badge.center,...(earlierCenters[badge.id] || [])]);
      badge.center = [...current.center];
      badge.angle = current.angle;
    }
    defaults.portBadgeLayout = 'adjusted-mainboard-lcd';
  }
  const values = structuredClone(defaults);
  const lidBounds = parts.find(part=>part.id==='LiftOffLid').bounds;
  let saveDesign, redrawDesign;
  const symbols={
    '≡':['Menu','2a2a2a2a2a'], '+':['Plus','08083e0808'], '−':['Minus','0808080808'],
    '×':['Cross','2214081422'], '✓':['Check','1020100804'], '🔒':['Locked','7e7949797e'],
    '🔓':['Unlocked','7e7949797a'], '←':['Left arrow','081c2a0808'], '→':['Right arrow','08082a1c08'],
    '↑':['Up arrow','04027f0204'], '↓':['Down arrow','10207f2010'], '°':['Degrees','0609090600'],
    '⏻':['Power','1c2279221c'], '▶':['Play','7f3e1c0800'], 'Ⅱ':['Pause','007f007f00'],
    '!':['Exclamation','00005f0000'], '?':['Question','0201510906'], '#':['Hash','147f147f14'],
    '/':['Slash','2010080402'], ':':['Colon','0000360000'], '%':['Percent','2313086462']
  };
  function validText(text) {
    return typeof text==='string' && Array.from(text).length<=24 &&
      Array.from(text).every(c=>/^[A-Za-z0-9 .+\-]$/.test(c) || Object.hasOwn(symbols,c));
  }
  const colorValid=color=>typeof color==='string' && /^#[0-9a-f]{6}$/i.test(color);
  const pointValid=p=>Array.isArray(p) && p.length===2 && p.every(Number.isFinite);
  function valid(c, value) {
    if (c.type === 'checkbox') return typeof value === 'boolean';
    if (c.type === 'color') return colorValid(value);
    if (c.type === 'select') return c.options.includes(value);
    return Number.isFinite(value) && value >= c.min && value <= c.max &&
      Math.abs(value/c.step-Math.round(value/c.step)) < .00001;
  }
  function maxWhiteStart() {
    return values.dialSweep===360 ? 360 : values.dialSweep-values.whiteArc;
  }
  function fitDialMarkings() {
    values.whiteArc=Math.min(values.whiteArc,values.dialSweep);
    values.whiteStart=Math.min(values.whiteStart,maxWhiteStart());
    values.marker=Math.min(values.marker,values.dialSweep);
  }
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    for (const c of controls) if (valid(c, saved?.[c.id])) values[c.id] = saved[c.id];
    if (saved && saved.darkButtons===undefined && colorValid(saved.shell)) {
      values.darkButtons=saved.shell;
    }
    // Revert the short-lived white factory shell on the original product once.
    if (!saved?.productVersion && saved?.darkButtons && saved.shell==='#ffffff') values.shell=defaults.shell;
    fitDialMarkings();
    if(saved?.whiteArcStyle==='Dashed' && saved.arcDash===undefined && saved.arcGap===undefined && values.whiteArc>0) {
      // Start older designs near the angular spacing they had before the two sliders.
      const sweep=values.whiteArc, count=Math.max(sweep>=10?2:1,Math.round(sweep/22));
      const period=sweep/(sweep===360?count:count-.35);
      values.arcDash=Math.max(1,Math.round(period*.65));
      values.arcGap=Math.max(1,Math.round(period*.35));
    }
    if (typeof saved?.icon === 'string' && /^[01]{35}$/.test(saved.icon)) values.icon = saved.icon;
    if (typeof saved?.dialIcon === 'string' && /^[01]{63}$/.test(saved.dialIcon)) values.dialIcon=saved.dialIcon;
    if(Array.isArray(saved?.badges)) {
      const ids=new Set();
      values.badges=saved.badges.filter(b=>{
        if(!b || !(originals.has(b.id) || /^badge-[\w-]+$/.test(b.id)) || ids.has(b.id) ||
          !validText(b.text) || !pointValid(b.center) || !Number.isFinite(b.angle) ||
          !(b.ink===null || colorValid(b.ink)) || !(b.background===null || colorValid(b.background))) return false;
        ids.add(b.id);return true;
      });
      if (saved.portBadgeLayout !== defaults.portBadgeLayout) {
        const oldX = productVersion === 'pico-lockbox-pcb' ? drawerOutletX.get(saved.portBadgeLayout) : undefined;
        const oldCenters = oldX === undefined ? priorCenters :
          new Map([['POWER',[[oldX,93.95]]],['USB',[[oldX,102.45]]]]);
        for (const badge of values.badges) {
          const positions = oldCenters.get(badge.id) || [];
          if (positions.some(p=>p.every((v,i)=>Math.abs(v-badge.center[i]) < .001))) {
            const current = originals.get(badge.id);
            badge.center = [...current.center];
            if (badge.angle === 0 || (badge.id === 'LOCK' && badge.angle === -90)) badge.angle = current.angle;
          }
          if (productVersion === 'pico-lockbox-pcb') setCenter(badge,badge.center);
        }
      }
    } else if(saved) {
      values.badges=spec.labels.map(({text,center,angle})=>({id:text,text,center:[...center],angle,ink:null,background:null}));
      for(const b of values.badges) {
        if(validText(saved[b.id])) b.text=saved[b.id];
        const offset=saved[b.id+'Offset'];
        if(pointValid(offset)) b.center=b.center.map((v,i)=>v+offset[i]);
      }
    }
  } catch { /* Use the factory finish when no readable design is available. */ }

  const rgb = hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255);
  // Each CAD paint color is shared by its faces, including the editable button-hole patch.
  const paints = {shell:[], darkButtons:[], accent:[], light:[]};
  const shellParts = ['ReceiverBase','CabinetBody','LiftOffLid','UsbCableGate'];
  const paintedParts = new Set([...shellParts, 'Cap1','Cap2','Cap3','Cap4']);
  for (const part of parts) {
    if (productVersion === 'pico-lockbox-pcb' && part.screwFinish) {
      paints.accent.push(part.screwFinish);
    }
    if (!paintedParts.has(part.id)) continue;
    for (const color of new Set(part.colors)) {
      const hex = '#'+color.map(v => Math.round(255*v).toString(16).padStart(2,'0')).join('');
      // The CAD source uses the same charcoal for the enclosure and button bodies.
      const role = hex===sourceInk.darkButtons && shellParts.includes(part.id)
        ? 'shell' : Object.keys(sourceInk).find(k => sourceInk[k] === hex);
      if (role) paints[role].push(color);
    }
  }
  function applyPalette() {
    for (const [role,refs] of Object.entries(paints)) {
      const next = rgb(values[role]);
      for (const color of refs) color.splice(0,3,...next);
    }
  }

  // Five columns per glyph, with the least significant bit at the top.
  const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 .+-abcdefghijklmnopqrstuvwxyz';
  const patterns = ('7e1111117e 7f49494936 3e41414122 7f4141221c 7f49494941 7f09090901 '+
    '3e4149497a 7f0808087f 00417f4100 204040403f 7f08142241 7f40404040 7f020c027f '+
    '7f0408107f 3e4141413e 7f09090906 3e4151215e 7f09192946 4649494931 01017f0101 '+
    '3f4040403f 1f2040201f 7f2018207f 6314081463 0304780403 6151494543 '+
    '3e5149453e 00427f4000 4261514946 2141454b31 1814127f10 2745454539 3c4a494930 '+
    '0171090503 3649494936 064949291e 0000000000 0060600000 08083e0808 0808080808 '+
    '2054545478 7f48444438 3844444420 384444487f 3854545418 087e090102 '+
    '0c5252523e 7f08040478 00447d4000 2040443d00 7f10284400 00417f4000 7c04180478 '+
    '7c08040478 3844444438 7c14141408 081414187c 7c08040408 4854545420 043f444020 '+
    '3c4040207c 1c2040201c 3c4030403c 4428102844 0c5050503c 4464544c44').split(' ');
  function badgeWidth(b) {
    return Math.max(originals.get(b.id)?.width ?? 9, Math.min(66,3.1*Array.from(b.text).length+3));
  }
  function badgeCorners(b) {
    const w=badgeWidth(b)/2,h=3.8,a=b.angle*Math.PI/180;
    return [[-w,-h],[w,-h],[w,h],[-w,h]].map(([x,y])=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)]);
  }
  function setCenter(b,point) {
    const corners=badgeCorners(b);
    b.center=point.map((v,i)=>{
      const extent=Math.max(...corners.map(p=>p[i]));
      return Math.max(lidBounds[i]+extent+1,Math.min(lidBounds[i+3]-extent-1,v));
    });
  }
  function dialColor(state) {
    if(state==='lock') return lockStyles[values.lockStyle]?.lock ?? values.accent;
    return values.light;
  }
  function badgePaletteRole(b,role) {
    const lightInk=originals.get(b.id)?.lightInk ?? true;
    return (role==='ink')===lightInk?'light':'accent';
  }
  function lockBadgeStyle(b,role) {
    if(b.id!=='LOCK' && b.text.trim().toUpperCase()!=='LOCK') return;
    const custom=b[role];
    if(custom) {
      // A saved badge may reverse its factory colors (blue letters on a white field).
      const [r,g,blue]=rgb(custom);
      if(custom.toLowerCase()===values.light.toLowerCase() || Math.min(r,g,blue)>.9) return;
      if(custom.toLowerCase()!==values.accent.toLowerCase() && !(blue>r+.12 && blue>=g)) return;
    } else if(badgePaletteRole(b,role)!=='accent') return;
    return lockStyles[values.lockStyle];
  }
  function badgeColorField(b,role) {
    return lockBadgeStyle(b,role)?.[role+'Field'] ?? role;
  }
  function badgeColor(b,role) {
    const style=lockBadgeStyle(b,role);
    if(style) {
      const override=b[style[role+'Field']];
      return colorValid(override) ? override : (style.badge ?? style.lock);
    }
    return b[role] ?? values[badgePaletteRole(b,role)];
  }
  function glyphPixels(char,paint) {
    const glyph=symbols[char]?.[1] ?? patterns[characters.indexOf(char)];
    for(let col=0;col<5;col++) {
      const bits=parseInt(glyph.slice(2*col,2*col+2),16);
      for(let row=0;row<7;row++) if(bits & (1<<row)) paint(col,row);
    }
  }
  function dialLockIcon(pivot) {
    if(!values.showDialLock || !values.dialIcon.includes('1')) return [];
    const pitch=.6, half=pitch*.48;
    let radius=Math.max(...spec.dialRadii.map(r=>r[1]))+Math.hypot(3.5,4.5)*pitch+1;
    const bearing=values.lockPosition*Math.PI/180;
    // In the LCD reading orientation, local right is -Y and up is +X.
    const angle=(-90-values.lockRotation)*Math.PI/180, cos=Math.cos(angle), sin=Math.sin(angle);
    if (productVersion === 'pico-lockbox-pcb') {
      // The end-mounted servo places the dial close to the short edge.
      // Keep the full rotated icon on the roof at every selectable bearing.
      const w=3*pitch+half, h=4*pitch+half;
      const margins=[Math.abs(cos)*w+Math.abs(sin)*h,Math.abs(sin)*w+Math.abs(cos)*h];
      for (const [i,direction] of [Math.sin(bearing),Math.cos(bearing)].entries()) {
        if (Math.abs(direction)<1e-8) continue;
        const edge=direction>0?lidBounds[i+3]-margins[i]-.3:lidBounds[i]+margins[i]+.3;
        radius=Math.min(radius,(edge-pivot[i])/direction);
      }
    }
    const x=pivot[0]+radius*Math.sin(bearing), y=pivot[1]+radius*Math.cos(bearing);
    const z=spec.z[1]+.16, vertices=[],faces=[];
    for(let i=0;i<values.dialIcon.length;i++) {
      if(values.dialIcon[i]!=='1') continue;
      const col=i%7, row=Math.floor(i/7);
      const k=vertices.length;
      for(const [dx,dy] of [[-half,-half],[half,-half],[half,half],[-half,half]]) {
        const u=(col-3)*pitch+dx,v=(4-row)*pitch+dy;
        vertices.push([x+u*cos-v*sin,y+u*sin+v*cos,z]);
      }
      faces.push([k,k+1,k+2],[k,k+2,k+3]);
    }
    const xs=vertices.map(p=>p[0]),ys=vertices.map(p=>p[1]);
    return [{id:'LiftOffLid',name:'Dial padlock',vertices,faces,colors:Array(faces.length).fill(rgb(dialColor('lock'))),
      emissiveFaceRange:[0,faces.length],bounds:[Math.min(...xs),Math.min(...ys),z,Math.max(...xs),Math.max(...ys),z]}];
  }
  function lettering() {
    const meshes = [];
    // Older lid meshes include factory engravings. The drawer's display mesh
    // has a plain roof, so its saved badges are the entire lettering layer.
    const unchanged=b=>{
      const orig=originals.get(b.id);
      return orig && orig.text===b.text && orig.angle===b.angle && b.center.every((v,i)=>v===orig.center[i]) &&
        !b.ink && !b.background && !lockBadgeStyle(b,'ink') && !lockBadgeStyle(b,'background');
    };
    let items=values.badges;
    if (spec.labelsInMesh !== false) {
      const native=new Set(values.badges.filter(unchanged).map(b=>b.id));
      items=[...spec.labels.filter(b=>!native.has(b.text)).map(b=>({...b,cover:true})),
        ...values.badges.filter(b=>!native.has(b.id))];
    }
    for (const label of items) {
      const text = label.cover?'':label.text;
      const vertices = [], faces = [], colors = [];
      const center = label.center;
      const a = label.angle*Math.PI/180, cos = Math.cos(a), sin = Math.sin(a);
      const z = spec.z[1], ink=rgb(badgeColor(label,'ink')), field=rgb(badgeColor(label,'background'));
      function polygon(points,height,color) {
        const k = vertices.length;
        for (const [u,v] of points) {
          vertices.push([center[0]+u*cos-v*sin,center[1]+u*sin+v*cos,z+height]);
        }
        for (let i=1;i<points.length-1;i++) { faces.push([k,k+i,k+i+1]); colors.push(color); }
      }
      function rectangle(x,y,w,h,height,color) {
        polygon([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],height,color);
      }
      function rounded(w,h,r,height,color) {
        const points=[];
        for (let corner=0;corner<4;corner++) {
          const x = (corner===0 || corner===3 ? 1:-1)*(w/2-r);
          const y = (corner<2 ? 1:-1)*(h/2-r);
          for(let i=0;i<=5;i++) {
            const a=(corner+i/5)*Math.PI/2;
            points.push([x+r*Math.cos(a),y+r*Math.sin(a)]);
          }
        }
        polygon(points,height,color);
      }
      const totalWidth=label.cover?label.width:badgeWidth(label), width=totalWidth-2.4;
      if(label.cover) {
        rectangle(-label.width/2-.03,-3.83,label.width+.06,7.66,.012,rgb(values.shell));
      } else {
        rounded(totalWidth,7.6,1,.09,ink);
        rounded(totalWidth-1.2,6.4,.4,.12,field);
      }
      const inkStart = faces.length;
      const columns = Math.max(1,6*Array.from(text).length-1), pitch = Math.min(.58,(width-1)/columns);
      for (const [i,char] of Array.from(text).entries()) {
        glyphPixels(char,(col,row)=>
          rectangle((6*i+col-columns/2+.1)*pitch,(2.5-row+.1)*pitch,.8*pitch,.8*pitch,.16,ink));
      }
      const xs=vertices.map(v=>v[0]), ys=vertices.map(v=>v[1]);
      meshes.push({id:'LiftOffLid',name:label.text+' lettering',vertices,faces,colors,
        emissiveFaceRange:[inkStart,faces.length],bounds:[Math.min(...xs),Math.min(...ys),z,Math.max(...xs),Math.max(...ys),z+.16]});
    }
    return meshes;
  }

  function buttonIcon() {
    if (values.icon===cross) return [];
    const cap = parts.find(p=>p.id==='Cap4'), b=cap.bounds;
    const x=(b[0]+b[3])/2, y=(b[1]+b[4])/2, z=b[5]+.03;
    const vertices=[], faces=[], colors=[];
    function square(cx,cy,size,h,color) {
      const k=vertices.length;
      for (const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]) vertices.push([cx+u*size/2,cy+v*size/2,h]);
      faces.push([k,k+1,k+2],[k,k+2,k+3]); colors.push(color,color);
    }
    square(x,y,5.15,z,rgb(values.accent));
    const ink=rgb(values.light);
    for(let i=0;i<35;i++) if(values.icon[i]==='1')
      square(x+(3-Math.floor(i/5))*.89,y+(2-i%5)*.89,.78,z+.04,ink);
    return [{id:'Cap4',name:'Lock button icon',vertices,faces,colors,emissiveFaceRange:[2,faces.length],
      bounds:[x-3.2,y-2.6,z,x+3.2,y+2.6,z+.04]}];
  }

  let activeBadge=values.badges[0]?.id, syncBadges;
  const findBadge=id=>values.badges.find(b=>b.id===id);
  function selectBadge(id) { activeBadge=id; syncBadges(); }
  function deleteBadge(id) {
    const index=values.badges.findIndex(b=>b.id===id);
    if(index<0) return;
    values.badges.splice(index,1);
    selectBadge(values.badges[Math.min(index,values.badges.length-1)]?.id);
    redrawDesign();saveDesign();
  }
  function moveBadge(id,point,commit) {
    const badge=findBadge(id);
    setCenter(badge,point);
    syncBadges();redrawDesign();if(commit) saveDesign();
  }
  function mountBadges(group,update) {
    const list=make('select'),actions=make('div');
    const add=make('button','Add label'),remove=make('button','Delete label');
    list.size=4;list.setAttribute('aria-label','Surface labels');
    actions.className='surface-actions';actions.append(add,remove);
    const library=make('div'),placement=make('div'),colors=make('div');
    library.className='surface-library';placement.className='surface-placement';colors.className='surface-colors';
    library.append(list,actions);group.append(library);
    function field(title,type,parent=group) {
      const row=make('label'),control=make('input');
      control.type=type;row.append(make('span',title),control);parent.append(row);
      return control;
    }
    const content=field('Content','text'),picker=make('div');
    picker.className='surface-symbols';picker.setAttribute('role','group');
    picker.setAttribute('aria-label','Insert special character');
    group.append(picker);
    for(const [char,[name]] of Object.entries(symbols)) {
      const button=make('button',char);
      button.title='Insert '+name;button.setAttribute('aria-label',button.title);
      button.onclick=()=>{
        const text=content.value, start=content.selectionStart, end=content.selectionEnd;
        const next=text.slice(0,start)+char+text.slice(end);
        if(!validText(next)) return;
        content.setRangeText(char,start,end,'end');content.oninput();content.focus();
      };
      picker.append(button);
    }
    group.append(placement,colors);
    const x=field('X position (mm)','number',placement),y=field('Y position (mm)','number',placement),
      angle=field('Rotation (°)','number',placement),ink=field('Lettering color','color',colors),bg=field('Background color','color',colors);
    x.step=y.step='0.1';angle.step='1';
    const inherit=make('button','Use palette colors');colors.append(inherit);
    const controls=[content,x,y,angle,ink,bg,inherit,remove,...picker.children];
    syncBadges=()=>{
      const badge=findBadge(activeBadge);
      list.replaceChildren(...values.badges.map(b=>{
        const opt=make('option',b.text || '(blank label)');opt.value=b.id;return opt;
      }));
      list.value=activeBadge ?? '';
      for(const control of controls) control.disabled=!badge;
      content.setCustomValidity('');
      if(content.value!==(badge?.text ?? '')) content.value=badge?.text ?? '';
      x.value=badge?Number(badge.center[0].toFixed(2)):'';
      y.value=badge?Number(badge.center[1].toFixed(2)):'';
      angle.value=badge?badge.angle:'';
      if(badge) {ink.value=badgeColor(badge,'ink');bg.value=badgeColor(badge,'background');}
    };
    function edit(change) {
      const b=findBadge(activeBadge);if(!b) return;
      change(b);syncBadges();update();
    }
    list.onchange=()=>{selectBadge(list.value);redrawDesign();};
    add.onclick=()=>{
      const b={id:'badge-'+crypto.randomUUID(),text:'LABEL',center:[0,0],angle:-90,ink:null,background:null};
      values.badges.push(b);selectBadge(b.id);update();content.focus();content.select();
    };
    remove.onclick=()=>deleteBadge(activeBadge);
    content.oninput=()=>{
      if(!validText(content.value)) {
        content.setCustomValidity('Use up to 24 letters, digits, spaces, periods, hyphens or symbols from the list.');
        content.reportValidity();return;
      }
      edit(b=>{b.text=content.value;setCenter(b,b.center);});
    };
    content.onblur=()=>{if(!content.validity.valid) syncBadges();};
    for(const [axis,input] of [x,y].entries()) input.onchange=()=>{
      if(Number.isFinite(input.valueAsNumber)) edit(b=>{const point=b.center.slice();point[axis]=input.valueAsNumber;setCenter(b,point);});
      else syncBadges();
    };
    angle.onchange=()=>{
      if(Number.isFinite(angle.valueAsNumber)) edit(b=>{b.angle=angle.valueAsNumber%360;setCenter(b,b.center);});
      else syncBadges();
    };
    ink.oninput=()=>edit(b=>{b[badgeColorField(b,'ink')]=ink.value;});
    bg.oninput=()=>edit(b=>{b[badgeColorField(b,'background')]=bg.value;});
    inherit.onclick=()=>edit(b=>{b[badgeColorField(b,'ink')]=b[badgeColorField(b,'background')]=null;});
    syncBadges();
  }
  function mount(container, onChange) {
    const refresh = [];
    const status = make('output');
    status.setAttribute('aria-live','polite');
    const sectionKey=key+'.sections', sections=new Map();
    let openSections;
    try { openSections=JSON.parse(localStorage.getItem(sectionKey)); } catch {}
    const bar=make('div'),fold=make('button');
    bar.className='surface-toolbar';bar.append(status,fold);container.append(bar);
    status.textContent='Local paint preview';
    function syncFold() {
      fold.textContent=[...sections.values()].some(s=>s.card.open)?'Collapse all':'Expand all';
    }
    function saveSections() {
      syncFold();
      const open=[...sections].filter(([,s])=>s.card.open).map(([name])=>name);
      try { localStorage.setItem(sectionKey,JSON.stringify(open)); } catch {}
    }
    function section(name) {
      const card=make('details'),header=make('summary'),meta=make('span'),body=make('div');
      body.className='surface-section-body';meta.className='surface-meta';meta.setAttribute('aria-hidden','true');
      header.append(make('strong',name),meta);card.append(header,body);container.append(card);
      card.open=Array.isArray(openSections)?openSections.includes(name):name==='Labels and symbols';
      sections.set(name,{card,meta,body});
      header.onclick=e=>{
        e.preventDefault();
        card.open=!card.open;
        saveSections();
      };
      return body;
    }
    fold.onclick=()=>{
      const open=![...sections.values()].some(s=>s.card.open);
      for(const s of sections.values()) s.card.open=open;
      saveSections();
    };
    const labels=section('Labels and symbols'), dial=section('Lock indicator'),
      iconGroup=section('Lock button icon'), paletteBody=section('Colors');
    paletteBody.classList.add('surface-palette');
    const swatches=Object.keys(paints).map(role=>{
      const swatch=make('i');sections.get('Colors').meta.append(swatch);
      return [role,swatch];
    });
    function summaries() {
      const n=values.badges.length;
      sections.get('Labels and symbols').meta.textContent=n+(n===1?' label':' labels');
      sections.get('Lock indicator').meta.textContent=values.dialSweep+'° sweep';
      sections.get('Lock button icon').meta.textContent=values.icon===cross?'Cross':values.icon===padlock?'Padlock':'Custom';
      for(const [role,swatch] of swatches) swatch.style.backgroundColor=values[role];
    }
    syncFold();
    redrawDesign = onChange;
    saveDesign = () => {
      summaries();
      try {
        localStorage.setItem(key,JSON.stringify(values));
        status.textContent = 'Saved in this browser';
      } catch {
        status.textContent = 'Browser storage is unavailable. Edits last for this session.';
      }
    };
    function update() { applyPalette(); onChange(); saveDesign(); }
    mountBadges(labels,update);
    for (const c of controls) {
      const row = make('label'), input = make(c.type==='select'?'select':'input'), caption = make('span',c.label);
      if(c.type==='select') for(const option of c.options) input.append(make('option',option));
      else input.type = c.type;
      input.id = 'pico-surface-'+c.id;
      row.append(caption,input);
      const value = make('span');
      if (c.type === 'range') {
        Object.assign(input,{min:c.min,max:c.max,step:c.step});
        row.append(value);
      }
      function sync() {
        const styled=values.lockStyle!=='Surface palette';
        let label=c.label;
        if(styled) label=label.replace('Blue','Lock').replace('blue','lock');
        caption.textContent=label;
        if(c.id==='arcDash' || c.id==='arcGap') {
          row.hidden=values.whiteArcStyle!=='Dashed';
          input.disabled=values.whiteArc===0;
        }
        if(c.id==='whiteArc' || c.id==='marker') input.max=values.dialSweep;
        if(c.id==='whiteStart') {
          input.max=maxWhiteStart();
          const fullDashedRing=values.whiteArcStyle==='Dashed' && values.dialSweep===360;
          input.disabled=values.whiteArc===0 || (values.whiteArc===values.dialSweep && !fullDashedRing);
        }
        if(c.type==='checkbox') input.checked=values[c.id];
        else input.value=values[c.id];
        if (c.type === 'range') value.textContent = input.value+c.unit;
        input.setCustomValidity('');
      }
      sync();
      refresh.push(sync);
      input.oninput = () => {
        const next = c.type==='checkbox' ? input.checked : c.type==='range' ? input.valueAsNumber : input.value;
        if (!valid(c,next)) return;
        values[c.id] = next;
        if(c.type==='color' || c.id==='lockStyle') syncBadges();
        if(c.id==='dialSweep' || c.id==='whiteArc' || c.id==='whiteArcStyle') {
          fitDialMarkings();
          refresh.forEach(syncControl=>syncControl());
        } else if(c.id==='lockStyle') refresh.forEach(syncControl=>syncControl());
        else sync();
        update();
      };
      (c.section==='Colors'?paletteBody:dial).append(row);
    }
    function mountPixels(parent,key,columns,description,shapes) {
      const grid=make('div'),presets=make('div');
      parent.classList.add('surface-icon-editor');parent.append(grid,presets);
      grid.className='surface-pixels';
      grid.style.gridTemplateColumns='repeat('+columns+', 24px)';
      presets.className='surface-actions surface-icon-presets';
      function syncIcon() {
        Array.from(grid.children).forEach((pixel,i)=>pixel.setAttribute('aria-pressed',String(values[key][i]==='1')));
        Array.from(presets.children).forEach((button,i)=>button.setAttribute('aria-pressed',String(values[key]===shapes[i][1])));
      }
      for(const [name,bits] of shapes) {
        const button=make('button',name);
        const preview=make('span');
        preview.className='surface-icon-sample';
        preview.setAttribute('aria-hidden','true');
        preview.style.gridTemplateColumns='repeat('+columns+', 2px)';
        preview.style.gridTemplateRows='repeat('+bits.length/columns+', 2px)';
        for(let i=0;i<bits.length;i++) {
          if(bits[i]!=='1') continue;
          const dot=make('i');
          dot.style.gridColumn=String(i%columns+1);
          dot.style.gridRow=String(Math.floor(i/columns)+1);
          preview.append(dot);
        }
        button.prepend(preview);
        button.onclick=()=>{values[key]=bits;syncIcon();update();};
        presets.append(button);
      }
      for(let i=0;i<values[key].length;i++) {
        const pixel=make('button');
        pixel.setAttribute('aria-label',description+' row '+(Math.floor(i/columns)+1)+', column '+(i%columns+1));
        pixel.onclick=()=>{
          const bits=values[key];
          values[key]=bits.slice(0,i)+(bits[i]==='1'?'0':'1')+bits.slice(i+1);
          syncIcon();update();
        };
        grid.append(pixel);
      }
      syncIcon();refresh.push(syncIcon);
    }
    const dialEditor=make('details'), dialPixels=make('div');
    dialPixels.className='surface-section-body';
    dialEditor.append(make('summary','Edit dial padlock'),dialPixels);dial.append(dialEditor);
    mountPixels(dialPixels,'dialIcon',7,'Dial padlock',dialPresets);
    mountPixels(iconGroup,'icon',5,'Icon',[['Cross',cross],['Padlock',padlock]]);
    summaries();
    const reset = make('button','Restore factory design');
    reset.onclick = () => {
      Object.assign(values,structuredClone(defaults));
      selectBadge(values.badges[0]?.id);
      refresh.forEach(sync => sync());
      update();
    };
    const footer = make('div');
    footer.className='surface-footer';
    footer.append(make('p','Paint edits are saved in this browser. Downloads use the factory engravings.'),reset);
    container.append(footer);
  }
  applyPalette();
  return {values, dialColor, rgb, lettering, buttonIcon, dialLockIcon, mount,
    findBadge, badgeCorners, selectBadge, moveBadge, deleteBadge, selectedBadge:()=>activeBadge,
    save:()=>saveDesign()};
}

// Project interactive targets with the same camera and lid transform as their paint.
function mountSurfaceHandles(view, lid, surface, isEditing) {
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  svg.classList.add('surface-handles');
  view.canvas.after(svg);
  const targets=new Map();
  let drag;
  function addTarget(id) {
    const path=document.createElementNS(ns,'path');
    path.setAttribute('tabindex','0');
    path.setAttribute('role','button');
    path.dataset.handle=id;
    svg.append(path);targets.set(id,path);
    return path;
  }
  function project(x,y) {
    const p=view.project(view.point([x,y,lockboxWindow.z[1]],lid));
    const s=view.zoom*view.baseScale;
    return [view.canvas.clientWidth/2+(p[0]-view.center[0])*s,
            view.canvas.clientHeight/2-(p[1]-view.center[1])*s];
  }
  function matrix() {
    const [x,y]=project(0,0),[xx,xy]=project(1,0),[yx,yy]=project(0,1);
    const a=xx-x,b=yx-x,c=xy-y,d=yy-y;
    return {a,b,c,d,det:a*d-b*c};
  }
  function move(id,base,dx,dy,m,commit) {
    const x=base[0]+(m.d*dx-m.b*dy)/m.det, y=base[1]+(m.a*dy-m.c*dx)/m.det;
    surface.moveBadge(id,[x,y],commit);
  }
  svg.onpointerdown=e=>{
    const id=e.target.dataset.handle;
    if(!id || e.button!==0 || drag) return;
    const m=matrix();
    if(Math.abs(m.det)<.01) return;
    surface.selectBadge(id);
    e.preventDefault();e.target.focus({preventScroll:true});
    drag={id,base:surface.findBadge(id).center,x:e.clientX,y:e.clientY,m,pointer:e.pointerId,capture:e.target};
    drag.capture.setPointerCapture(e.pointerId);
  };
  svg.onpointermove=e=>{
    if(drag?.pointer===e.pointerId && (e.clientX!==drag.x || e.clientY!==drag.y || drag.moved)) {
      drag.moved=true;
      move(drag.id,drag.base,e.clientX-drag.x,e.clientY-drag.y,drag.m,false);
    }
  };
  svg.onlostpointercapture=()=>{if(drag){drag=null;surface.save();}};
  svg.onpointerup=svg.onpointercancel=e=>{
    if(drag?.pointer===e.pointerId) drag.capture.releasePointerCapture(e.pointerId);
  };
  svg.onkeydown=e=>{
    const id=e.target.dataset.handle;
    if(!id) return;
    if(e.key==='Delete' && surface.findBadge(id)) {
      e.preventDefault();surface.deleteBadge(id);return;
    }
    const delta={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[e.key];
    if(!delta) return;
    const m=matrix();
    if(Math.abs(m.det)<.01) return;
    e.preventDefault();const step=(e.shiftKey?5:1)*view.zoom*view.baseScale;
    move(id,surface.findBadge(id).center,delta[0]*step,delta[1]*step,m,true);
  };
  return function draw() {
    svg.style.display=isEditing()&&matrix().det<-.01?'block':'none';
    if(svg.style.display==='none') return;
    for(const [id,path] of targets) if(!surface.findBadge(id)) {
      path.remove();targets.delete(id);
    }
    for(const label of surface.values.badges) {
      const [cx,cy]=label.center, path=targets.get(label.id) ?? addTarget(label.id);
      const points=surface.badgeCorners(label).map(([x,y])=>project(cx+x,cy+y));
      path.setAttribute('d','M'+points.join(' L')+' Z');
      path.setAttribute('aria-label','Move '+(label.text||'blank')+' label');
      path.setAttribute('aria-pressed',String(label.id===surface.selectedBadge()));
    }
  };
}

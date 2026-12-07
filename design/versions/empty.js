// SG90 in case-centred XY coordinates, with the base at Z = 0 (millimetres).
function makeProjectServo({part,plate,box},kit){
  const drawer = typeof version !== 'undefined' && version === 'pico-lockbox-pcb';
  const shell=part('sg90','SG90 micro servo',kit);
  const detail=part('sg90-detail','SG90 fittings',kit);
  shell.opacity=.55;
  const blue='#164ac5',rim='#122e8c',nylon='#f9f7ec';
  const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
  function quad(mesh,a,b,c,d,color){
    const i=mesh.vertices.length;
    mesh.vertices.push(a,b,c,d);mesh.faces.push([i,i+1,i+2],[i,i+2,i+3]);
    mesh.colors.push(color,color);
  }
  function disc(mesh,x,y,r,z,h,color){
    plate(mesh,'z',x-r,y-r,2*r,2*r,z,z+h,color,r);
  }
  // Skin each strip around its circular apertures, including the inside walls.
  function perforated(mesh,xs,halfWidth,holes,z,h,hex){
    const color=rgb(hex);
    for(const [x,r] of holes)for(let i=0;i<=16;i++)xs.push(x+r*Math.cos(i*Math.PI/16));
    xs.sort((a,b)=>a-b);
    function band(x0,x1,a0,b0,a1,b1){
      const a=[x0,a0,z],b=[x1,a1,z],c=[x1,b1,z],d=[x0,b0,z];
      const top=([x,y])=>[x,y,z+h];
      quad(mesh,a,d,c,b,color);quad(mesh,top(a),top(b),top(c),top(d),color);
      quad(mesh,a,b,top(b),top(a),color);quad(mesh,c,d,top(d),top(c),color);
    }
    for(let i=1;i<xs.length;i++){
      const a=xs[i-1],b=xs[i];if(b-a<1e-6)continue;
      const hole=holes.find(([x,r])=>Math.abs((a+b)/2-x)<r);
      const wa=halfWidth(a),wb=halfWidth(b);
      if(!hole){band(a,b,-wa,wa,-wb,wb);continue;}
      const [x,r]=hole,cut=t=>Math.sqrt(Math.max(0,r*r-(t-x)**2));
      band(a,b,-wa,-cut(a),-wb,-cut(b));band(a,b,cut(a),wa,cut(b),wb);
    }
    for(const x of [xs[0],xs.at(-1)]){
      const w=halfWidth(x);
      quad(mesh,[x,-w,z],[x,w,z],[x,w,z+h],[x,-w,z+h],color);
    }
  }
  // The listing dimensions span the mounting ears and the bare output shaft.
  plate(shell,'z',-11.5,-6,23,12,1.1,16.7,blue,.8);
  plate(shell,'z',-11.5,-6,23,12,16.8,23.5,'#2056cc',.8);
  plate(detail,'z',-11.4,-5.95,22.8,11.9,0,1.1,rim,.8);
  plate(detail,'z',-11.48,-6,22.96,12,16.55,16.85,rim,.7);
  for(const sign of [-1,1]){
    const x=sign*13.8;
    perforated(shell,[sign*11.35,sign*16],()=>5.9,[[x,drawer ? 1.35 : 1.05]],16.9,2.15,blue);
  }
  const shaft=5.5;
  disc(shell,shaft,0,5.65,23.45,4.15,blue);
  disc(shell,-.15,0,2.8,23.46,3.8,'#2047af');
  disc(detail,shaft,0,2.35,27.6,3.4,nylon);
  disc(detail,-5.5,0,4.35,3.1,12.8,'#9ea6b4');
  box(detail,.5,-4.7,3.5,8.5,1.1,10,'#42685a');
  for(const [x,r,z] of [[-5.5,3.1,18],[-1,3.4,19.4],[5.5,4.35,21]]){
    disc(detail,x,0,r,z,1.35,'#e3e1d8');
  }
  // Single arm: 21 mm end to end, 7 mm at the rounded hub, five linkage holes.
  const hubR=3.5,tipR=1.8,tip=shaft-(21-hubR-tipR);
  const outlineX=[];
  for(let i=0;i<=10;i++){
    outlineX.push(tip-tipR*Math.cos(i*Math.PI/20),shaft+hubR*Math.sin(i*Math.PI/20));
  }
  function hornWidth(x){
    if(x<tip)return Math.sqrt(Math.max(0,tipR**2-(x-tip)**2));
    if(x>shaft)return Math.sqrt(Math.max(0,hubR**2-(x-shaft)**2));
    return tipR+(hubR-tipR)*(x-tip)/(shaft-tip);
  }
  const horn=part('sg90-arm','SG90 single-arm horn',kit);
  disc(horn,shaft,0,3.2,28.55,2.5,nylon);
  const armHoles = [0,1,2,3,4].map(i=>[tip+i*2.45,.57]);
  if (drawer) armHoles.push([shaft,1]); // Exposed centre bore under the housing's axial keeper.
  perforated(horn,outlineX,hornWidth,armHoles,31,1.45,nylon);
  if (!drawer) {
    disc(horn,shaft,0,1.55,32.45,.55,'#b5b7b8');
    horn.screwFinish = horn.colors.at(-1);
    box(horn,shaft-1,-.17,32.995,2,.34,.025,'#555966');
    box(horn,shaft-.17,-1,33,.34,2,.025,'#555966');
  }

  // Case label on the long face. Block lettering stays attached when orbiting.
  box(detail,-8.4,-6.08,3,16.8,.1,11,'#161923');
  box(detail,-7.9,-6.15,6,15.8,.09,5.4,'#eee6c9');
  const glyphs=['111100111001111','111100101101111','111101111001111','111101101101111'];
  glyphs.forEach((glyph,j)=>{
    for(let i=0;i<15;i++)if(glyph[i]==='1'){
      box(detail,-5.6+j*3+(i%3)*.72,-6.2,6.8+(4-Math.floor(i/3))*.72,.73,.06,.73,'#242630');
    }
  });
}

function makeTimerControls({part, plate, box}, kit) {
  const lcd = part('lcd1602', 'I²C LCD1602 · 16×2', kit);
  const drawer = typeof version !== 'undefined' && version === 'pico-lockbox-pcb';
  if (drawer) {
    const mountingHoles = [];
    for (const x of [-37.5, 37.5]) for (const y of [-15.5, 15.5]) {
      mountingHoles.push({x, y, drill: 1.5, pad: 1.9});
    }
    pcbLaminate(lcd, [-40,-18,40,18], 6, 7.6, mountingHoles, 1.2, [.098,.51,.298]);
  } else plate(lcd, 'z', -40, -18, 80, 36, 6, 7.6, '#19824c', 1.2);
  plate(lcd, 'z', -36, -13.5, 72, 26, 7.6, 14, '#171a1e', 1);
  plate(lcd, 'z', -32.5, -8.5, 65, 16, 14, 14.15, '#103681', .55);
  plate(lcd, 'z', -32.15, -8.15, 64.3, 15.3, 14.15, 14.2, '#1858c5', .48);

  // The four control icons occupy columns 9, 11, 13 and 15 on the Project 15 LCD.
  const glyphs = {
    L: [16,16,16,16,16,16,31], o: [0,0,14,17,17,17,14],
    c: [0,0,14,17,16,17,14], k: [16,16,18,20,24,20,18],
    e: [0,0,14,17,31,16,14], d: [1,1,13,19,17,17,15],
    U: [17,17,17,17,17,17,14], n: [0,0,22,25,17,17,17],
    l: [12,4,4,4,4,4,14], i: [4,0,12,4,4,4,14], s: [0,0,15,16,14,1,30],
    '≡': [0,31,0,31,0,31,0], '+': [0,4,4,31,4,4,0],
    '-': [0,0,0,31,0,0,0], '🔒': [0,17,10,4,10,17,0],
    0: [14,17,19,21,25,17,14], 9: [14,17,17,15,1,2,12],
    1: [4,12,4,4,4,4,14], 2: [14,17,1,2,4,8,31], 3: [30,1,1,14,1,1,30],
    4: [2,6,10,18,31,2,2], 5: [31,16,30,1,1,17,14], 6: [6,8,16,30,17,17,14],
    7: [31,1,2,4,8,8,8], 8: [14,17,17,14,17,17,14], ':': [0,4,4,0,4,4,0]
  };
  // Scale the photographed cell spacing to the glass, centred at (0, -0.5) mm.
  const lines = ['Locked   ≡ + - 🔒', '  0d 00:09:59'];
  const columns = 16, columnPitch = 3.68, linePitch = 6.44;
  const cellWidth = 3.26, cellHeight = 5.26;
  const dotPitchX = .60, dotPitchY = .63, dotWidth = .54, dotHeight = .57;
  const cellBlue = [.075,.255,.635], white = [1,1,1];
  const glassCenterY = -.5;
  function displayQuad(x, y, width, height, z, color) {
    // The drawer's backpack faces the servo. Turn the simulated pixel grid
    // about the centre of its glass so the text reads along the button row.
    if (drawer) {
      x = -x - width;
      y = 2*glassCenterY - y - height;
    }
    const at = lcd.vertices.length;
    lcd.vertices.push([x,y,z], [x+width,y,z], [x+width,y+height,z], [x,y+height,z]);
    lcd.faces.push([at,at+1,at+2], [at,at+2,at+3]);
    lcd.colors.push(color, color);
  }
  const firstCellFace = lcd.faces.length, firstDotFace = [];
  const liveDisplay = typeof version !== 'undefined' && version.startsWith('pico-lockbox');
  lines.forEach((text, line) => {
    const chars = [...text]; // The padlock takes one LCD cell.
    const cy = glassCenterY + (.5 - line) * linePitch;
    for (let col = 0; col < columns; col++) {
      const cx = (col - (columns - 1) / 2) * columnPitch;
      displayQuad(cx-cellWidth/2, cy-cellHeight/2, cellWidth, cellHeight, 14.215, cellBlue);
      const glyph = glyphs[chars[col]];
      // Centre a 5×8 matrix in each cell; row eight is the blank cursor row.
      firstDotFace.push(lcd.faces.length);
      for (let row = 0; row < 8; row++) {
        const bits = glyph?.[row] ?? 0;
        for (let dot = 0; dot < 5; dot++) {
          const lit = bits & (16 >> dot);
          if (liveDisplay || lit) {
            displayQuad(cx+(dot-2)*dotPitchX-dotWidth/2, cy+(3.5-row)*dotPitchY-dotHeight/2,
              dotWidth, dotHeight, 14.23, lit ? white : cellBlue);
          }
        }
      }
    }
  });
  if (liveDisplay) lcd.writeDisplay = function(rows, cursorColumn) {
    rows.forEach((text, line) => {
      const chars = [...text];
      for (let col = 0; col < columns; col++) {
        const glyph = glyphs[chars[col]];
        let face = firstDotFace[line*columns+col];
        for (let row = 0; row < 8; row++) {
          const bits = row === 7 && line === 1 && col === cursorColumn ? 31 : (glyph?.[row] ?? 0);
          for (let dot = 0; dot < 5; dot++) {
            const color = bits & (16 >> dot) ? white : cellBlue;
            this.colors[face++] = color;
            this.colors[face++] = color;
          }
        }
      }
    });
  };
  lcd.emissiveFaceRange = [firstCellFace, lcd.faces.length];
  if (!drawer) for (const x of [-37.5, 37.5]) for (const y of [-15.5, 15.5]) {
    plate(lcd, 'z', x - 1.5, y - 1.5, 3, 3, 7.6, 7.68, '#d2b777', 1.5);
    plate(lcd, 'z', x - .95, y - .95, 1.9, 1.9, 7.68, 7.71, '#333b37', .95);
  }
  // The PCB drawer appends its photo-based native rear geometry after placement.
  if (!drawer) {
    box(lcd, -38, -.5, 4.1, 43.5, 17.5, 1.6, '#222529');
    box(lcd, -21, 4, 2.3, 10, 6, 1.8, '#1e2125');
    for (let i = 0; i < 8; i++) {
      const x = -20.56 + 1.27 * i;
      for (const y of [2.8, 9.85]) box(lcd, x, y, 3.4, .48, 1.35, .7, '#b5bac0');
    }
    box(lcd, -33, 3, 0, 7, 7, 4.1, '#376fb9');
    plate(lcd, 'z', -31.25, 4.75, 3.5, 3.5, -.02, 0, '#b6bdc1', 1.75);
    lcd.screwFinish = lcd.colors.at(-1);
    box(lcd, -30.8, 6.15, -.03, 2.6, .55, .01, '#40464b');
    box(lcd, -39, 1, 1.5, 4, 10.2, 2.6, '#24292a');
    for (let i = 0; i < 4; i++) box(lcd, -44, 1.9 + 2.54*i, 2.45, 5, .65, .65, '#c9c7b7');
    for (let i = 0; i < 16; i++) {
      const x = -34 + 2.54*i;
      plate(lcd, 'z', x, 14.5, 1.3, 1.3, 7.6, 7.9, '#cac9ab', .65);
      box(lcd, x + .32, 14.82, 5.7, .65, .65, .3, '#b9baba');
      plate(lcd, 'z', x, 14.5, 1.3, 1.3, 3.82, 4.1, '#babdc0', .65);
    }
  }

  const objects = [{id: lcd.name, name: lcd.title, position: [40, 39, 0], partIds: [lcd.name]}];
  const roles = ['Unit', 'Increase', 'Decrease', 'Start', 'Test unlock'];
  roles.forEach((role, i) => {
    const label = 'B' + (i + 1);
    const id = 'button-' + (i + 1), title = label + ' · ' + role;
    objects.push({
      id, name: title, shortLabel: label, mountReference: 'breadboard', partIds: [id],
      position: [-42, -(4 + i*6)*2.54, 6.02]
    });
    // The PCB drawer installs its own sourced switches at the carrier mounts.
    if (drawer) return;
    const button = part(id, title, kit);
    // Project 2 top view, scaled against the breadboard's 2.54 mm grid.
    const bodyHalf = 5.6;
    plate(button, 'z', -bodyHalf, -bodyHalf, 2 * bodyHalf, 2 * bodyHalf, 0, 3.4, '#272326', 1.7);
    const firstPlungerFace = button.faces.length, firstPlungerVertex = button.vertices.length;
    plate(button, 'z', -5, -5, 10, 10, 3.4, 4, '#ad1729', 5);
    plate(button, 'z', -4.55, -4.55, 9.1, 9.1, 4, 5.15, '#e6382b', 4.55);
    button.plungerFaces = [firstPlungerFace, button.faces.length];
    button.plungerVertexRange = [firstPlungerVertex, button.vertices.length];
    for (const side of [-1, 1]) for (const y of [-2.54, 2.54]) {
      const pinX = side * 6.35;
      const outerEdge = 6.35 + .15;
      box(button, side < 0 ? -outerEdge : bodyHalf, y - .24, .3, outerEdge - bodyHalf, .48, .32, '#bdbdbc');
      box(button, pinX - .15, y - .24, -2.5, .3, .48, 3.1, '#bdbdbc');
    }
  });
  return objects;
}

window.PRODUCT_DATA = (()=>{
  const parts=[];
  const geometry=kitGeometry(parts);
  kitBoards(geometry,'Pico starter kit');
  makeProjectServo(geometry,'Pico starter kit');
  const timerControls = makeTimerControls(geometry, 'Pico starter kit');

  const positions={breadboard:[-42,0,0],pico:[-42,25.4,6.02],sg90:[14,-30,0]};
  const names={breadboard:'Breadboard · 830 points',pico:'Raspberry Pi Pico',sg90:'SG90 micro servo'};
  const objects=[
    {id:'empty-object',name:'Electronics Assembly',position:[0,0,0],partIds:[]},
    {id:'breadboard',name:names.breadboard,position:positions.breadboard,partIds:['breadboard'],parent:'empty-object'},
    {id:'pico',name:names.pico,position:positions.pico,partIds:['pico'],parent:'empty-object'},
    {id:'sg90',name:names.sg90,position:positions.sg90,partIds:['sg90','sg90-detail','sg90-arm']},
    ...timerControls.map(control => ({...control, parent:'empty-object'}))
  ];
  for(const part of parts){
    // Only the shared mailbox boards need conversion from upright to face up.
    const upright=part.name==='breadboard'||part.name==='pico';
    const vertices=upright?part.vertices.map(([x,y,z])=>[x,z,-y]):part.vertices;
    const axes=[0,1,2].map(i=>vertices.map(v=>v[i]));
    const low=axes.map(a=>Math.min(...a)),high=axes.map(a=>Math.max(...a));
    const base=upright?[(low[0]+high[0])/2,(low[1]+high[1])/2,low[2]]:[0,0,0];
    const position=objects.find(object=>object.partIds.includes(part.name)).position;
    const shift=(v,i)=>v-base[i]+position[i];
    part.vertices=vertices.map(v=>v.map(shift));
    part.bounds=[...low.map(shift),...high.map(shift)];
    part.id=part.name;part.title=names[part.name]||part.title;
  }
  return {config:{version:'empty',title:'Blank project',description:'Main Object Hierarch',viewerOnly:true},
    scene:{name:'Main Object Hierarch',objects},parts,missing:[]};
})();

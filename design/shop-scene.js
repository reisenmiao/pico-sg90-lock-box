// The Shop uses the Poster editor's millimetre coordinates. The papers are
// projected DOM so the real form fields and buttons stay focusable and live.
window.shopScene=(()=>{
  const root=document.getElementById('shop');
  const stage=root.querySelector('.shop-stage');
  const canvas=document.getElementById('funding-drawer-canvas');
  const get=id=>document.getElementById(id);
  const rad=Math.PI/180, unit=4, clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  const order=root.querySelector('.shop-order'), goals=root.querySelector('.shop-production');
  const programSlip=get('program-slip'), programTab=get('program-tab'), programText=get('program-custom');
  const narrow=matchMedia('(max-width: 950px)');
  // Keep the full tray travel on one row, with the loose phone above it.
  const mobileTop={box:[-114,0],socket:[-245,-42],phone:[137,203],state:[-93,106],clock:[-82,210],buttons:[-26,-140]};
  const items=[
    ['box','Smartphone lock box',-112,30,0,198,97],
    ['phone','Smartphone',59,186,6,74,152],
    ['socket','USB socket',-306,93,0,15,15],
    ['state','Status note',48,-92,-9,104,46,get('lock-note')],
    ['arrow','Drawer sign',149,0,-2,70,43,get('funding-drawer-toggle')],
    ['clock','Clock and time controls',-273,221,0,146,55,root.querySelector('.lock-time')],
    // Keep the Period placement key so saved layouts anchor the entire stack here.
    ['period','Program notes',-83,177,2,162,100,get('lock-programs')],
    ['custom-program','Your program',-255,146,-1,145,72,programSlip],
    ['buttons','Button notes',-213,-90,-1,268,90,get('lock-button-notes')],
    ['order','Preorder',334,116,2,271,184,order],
    ['goals','Preorder goals',352,-100,-1,271,119,goals]
  ];
  const views=[
    {id:'composition',name:'Whole table',projection:'orthographic'},
    {id:'box',name:'Lock box',projection:'perspective'},
    {id:'order',name:'Preorder',projection:'orthographic'},
    {id:'top',name:'Overhead view',projection:'orthographic'}
  ];
  const defaults=()=>({yaw:narrow.matches?0:.010,pitch:narrow.matches?1.4:1.56,zoom:1,panX:0,panY:0,
    projection:'orthographic',frame:null});
  let camera=defaults(), objects=new Map(), selected, callbacks, drag, view, request, editing=false;
  let revision=0, last;
  const refresh=()=>{revision++;request?.();};
  programTab.onclick=()=>{
    const open=programTab.getAttribute('aria-expanded')!=='true';
    programTab.setAttribute('aria-expanded',String(open));
    programTab.setAttribute('aria-label',open?'Tuck away the Pico Lab note':'Draw out the Pico Lab note');
    refresh();
  };
  function groups(make) {
    const all=items.map(([id,name,x,y,r,width,height,el])=>{
      const obj=make(id,name,x,y,r);
      if(el) el.dataset.object=id;
      return Object.assign(obj,{width,height,el});
    });
    return [{name:'Lock box',children:all.slice(0,3)}, {name:'Paper notes',children:all.slice(3,-2)},
      {name:'Preorders',children:all.slice(-2)}];
  }
  // The two large sheets stack below the device on a portrait table.
  function pose(obj,extension) {
    const {id,base}=obj;
    let {x,y,z,rotation,width:w,height:h}=obj;
    let size=1;
    if(id==='order'||id==='goals') {
      if(narrow.matches) {
        size=1.48;
        x+=-28-base.x;y+=(id==='order'?-634:-949)-base.y;
        h=id==='order'?235:157;
      }
    }
    if(narrow.matches && mobileTop[id]) {
      x+=mobileTop[id][0]-base.x;y+=mobileTop[id][1]-base.y;
      if(id==='buttons') size=1.42;
      if(id==='clock') size=1.52;
    }
    if(narrow.matches && id==='period') {
      size=1.55;w=254;h=66;
      x+=-28-base.x;y+=-267-base.y;
      rotation-=base.rotation;
    }
    if(narrow.matches && id==='custom-program') {
      size=1.55;w=232;h=54;
      x+=-28-base.x;y+=-366-base.y;
    }
    if(id==='arrow') {
      const b=pose(objects.get('box'),0);
      // On phones, slide the sign toward the upper corner of the extended tray.
      const lift=narrow.matches?extension*.4:0;
      const [ax,ay]=relative(b,base.x+extension-lift,lift);
      x+=ax-base.x;y+=ay;rotation+=b.rotation;
    }
    return {id,x,y,z,rotation,w:w*size,h:h*size,size,visible:obj.visible};
  }
  function relative(o,x,y) {
    const c=Math.cos(o.rotation*rad),s=Math.sin(o.rotation*rad);
    return [o.x+c*x-s*y,o.y+s*x+c*y];
  }
  function paperBounds(o) {
    // Don't select empty tabletop to the right of a tucked stack.
    if(o?.id!=='buttons' || deck.querySelector('[aria-expanded=true]')) return o;
    const reach=travel*o.size/unit;
    const [x,y]=relative(o,-reach/2,0);
    return {...o,x,y,w:o.w-reach};
  }
  function bounds(poses,extension) {
    const result=[];
    for(const o of poses.values()) {
      if(!o.visible) continue;
      const half=o.w/2;
      for(const x of [o.id==='box'?-133:-half,half+(o.id==='box'?extension:0)]) {
        for(const y of [-o.h/2,o.h/2]) {
          const p=relative(o,x,y);
          result.push([...p,o.z]);
          if(o.id==='box'||o.id==='phone') result.push([...p,o.z+(o.id==='box'?37:o.thickness)]);
        }
      }
    }
    return result;
  }

  function pin(el,o) {
    el.hidden=!o.visible;
    if(!o.visible) return;
    // Orthographic views can paint text directly into the page at display
    // resolution. Flatten elevation along the eye vector before that 2D pass.
    const dz=view.inv?0:o.z/view.E[2];
    el.style.left=unit*(o.x-dz*view.E[0])+'px';el.style.top=-unit*(o.y-dz*view.E[1])+'px';
    el.style.setProperty('--slant',-o.rotation+'deg');
    el.style.setProperty('--note-scale',o.size);
    el.style.setProperty('--height',(view.inv?o.z*unit:0)+'px');
  }
  // Keep the saved placement as the extended position. Only move the paper
  // on screen so pulling it out never changes the camera or the active program.
  function pinProgramSlip(poses) {
    const stack=poses.get('period'), note=poses.get('custom-program');
    const tucked=!editing && stack.visible && programTab.getAttribute('aria-expanded')==='false';
    programText.inert=tucked;
    programTab.hidden=!stack.visible;
    if(!tucked) return pin(programSlip,note);
    // Let the lower left corner of the actual sheet peek out. The wide
    // mobile paper needs less rotation for the same amount of exposed paper.
    const [x,y]=relative(stack,-2*stack.size,-7*stack.size);
    pin(programSlip,{...stack,x,y,rotation:stack.rotation+(narrow.matches?7.5:13.5),visible:note.visible});
  }
  // The clock hint shares the tabletop projection and never follows the cursor.
  function hintPose(o) {
    const size=narrow.matches?1.66:1;
    const [x,y]=relative(o,0,-o.h/2-12-24*size);
    return {x,y,z:o.z,visible:o.visible,rotation:o.rotation+2,size,w:184*size,h:48*size};
  }
  const hint=get('lock-tip');
  function placeHint() {
    if(view && !hint.hidden) pin(hint,hintPose(view.poses.get('clock')));
  }
  // Only custom captions and state tags can link to the box or phone.
  function drawLeaders(poses) {
    const edge=(o,angle)=>{
      const a=angle-o.rotation*rad;
      return 4+Math.min(o.w/2/Math.abs(Math.cos(a)),o.h/2/Math.abs(Math.sin(a)));
    };
    const paths=[];
    for(const obj of objects.values()) {
      if(!obj.visible || !['caption','state'].includes(obj.role)) continue;
      const start=poses.get(obj.id);
      for(const id of obj.targetIds) {
        const end=poses.get(id);
        if(!end?.visible || (id==='phone' && window.shopLock.inside)) continue;
        const dx=end.x-start.x,dy=end.y-start.y,a=Math.atan2(dy,dx);
        const from=edge(start,a),to=Math.hypot(dx,dy)-edge(end,a);
        if(to-from<10) continue;
        const point=(d,n=0)=>[
          unit*(start.x+d*Math.cos(a)-n*Math.sin(a)),
          -unit*(start.y+d*Math.sin(a)+n*Math.cos(a))
        ].join(' ');
        paths.push('M'+point(from)+'Q'+point((from+to)/2,Math.min(14,(to-from)/12))+' '+point(to)+
          'M'+point(to-6,4)+'L'+point(to)+' '+point(to-7,-2));
      }
    }
    get('shop-leaders').firstElementChild.setAttribute('d',paths.join(' '));
  }
  function align(cam,poses,extension) {
    const {R,U,E,scale,cx,cy,inv}=cam;
    const w=canvas.clientWidth,h=canvas.clientHeight, k=scale*w/canvas.width;
    // CSS maps local +Y down. W uses the same camera depth as the vertex shader.
    const m=[];
    for(let i=0;i<3;i++) {
      const sign=(i===1?-1:1)/unit, d=-E[i]*inv;
      m.push((k*R[i]+w/2*d)*sign,(-k*U[i]+h/2*d)*sign,i===2?1:0,d*sign);
    }
    m.push(w/2-k*cx,h/2+k*cy,0,1);
    stage.classList.toggle('is-perspective',!!inv);
    stage.style.setProperty('--table-view',inv?'matrix3d('+m.join(',')+')':
      'matrix('+[m[0],m[1],m[4],m[5],m[12],m[13]].join(',')+')');
    stage.style.setProperty('--grid-line',Math.max(1,unit/k)+'px');
    stage.style.setProperty('--grid-step',narrow.matches?'96px':'64px');
    stage.style.setProperty('--travel',extension*unit+'px');
    for(const obj of objects.values()) {
      if(obj.el===programSlip) pinProgramSlip(poses);
      else if(obj.el) pin(obj.el,poses.get(obj.id));
    }
    drawLeaders(poses);
    const box=poses.get('box'),phone=poses.get('phone');
    pin(get('shop-shadow'),box);
    pin(root.querySelector('.phone-rest'),phone);
    placeHint();
    const focus=get('shop-focus'),obj=paperBounds(poses.get(selected));
    if(editing && obj?.visible) {
      pin(focus,{...obj,size:1});
      focus.style.width=unit*(obj.w+8)+'px';focus.style.height=unit*(obj.h+8)+'px';
    } else focus.hidden=true;
    const button=get('funding-drawer-toggle');
    button.hidden=window.shopLock.active||!poses.get('arrow').visible;
    button.style.height=unit*Math.max(44,40/k)+'px';
  }
  function project(w,h,extension,fullTravel,phoneHeight) {
    const key=[w,h,canvas.clientWidth,canvas.clientHeight,extension,window.shopLock.active,window.shopLock.inside,revision].join('/');
    if(last===key && view) return view;
    last=key;
    const poses=new Map([...objects].map(([id,obj])=>[id,pose(obj,extension)]));
    poses.get('phone').thickness=phoneHeight;
    const {yaw,pitch,projection,zoom,panX,panY,frame}=camera;
    const s=Math.sin(yaw),c=Math.cos(yaw),v=Math.sin(pitch),t=Math.cos(pitch);
    const R=[c,s,0], U=[-s*v,c*v,t], E=[s*t,-c*t,v];
    const inv=projection==='perspective'?1/2200:0;
    const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
    // Fit both ends of the travel up front. Opening the tray must never
    // move the camera, even on a narrow phone screen.
    const fit=new Map(poses);
    fit.set('arrow',pose(objects.get('arrow'),0));
    if(frame) for(const id of fit.keys()) {
      if(frame!==id && !(frame==='orders' && ['order','goals'].includes(id))) fit.delete(id);
    }
    // Reserve room for the open papers without moving the camera on a click.
    if(frame==='box') {
      fit.set('buttons',poses.get('buttons'));
      fit.set('socket',poses.get('socket'));
    }
    if(frame==='clock') fit.set('hint',hintPose(poses.get(frame)));
    const reach=fit.get('box')?.visible && !editing ? fullTravel : 0;
    if(reach && fit.has('arrow')) fit.set('open-arrow',pose(objects.get('arrow'),reach));
    let points=bounds(fit,reach);
    if(!points.length) points=[[-255,-165,0],[500,175,0]];
    const corners=points.map(p=>[dot(p,R),dot(p,U),1-dot(p,E)*inv]);
    const mid=i=>(Math.min(...corners.map(p=>p[i]))+Math.max(...corners.map(p=>p[i])))/2;
    let cx=mid(0),cy=mid(1);
    const span=i=>Math.max(5,...corners.map(p=>Math.abs(p[i]-(i?cy:cx))/p[2]));
    let scale=.46*Math.min(w/span(0),h/span(1))*zoom;
    cx+=panX;cy+=panY;
    if(drag?.id) ({cx,cy,scale}=drag.lock);
    view={cx,cy,scale,poses,R,U,E,inv,revision,yaw,pitch};
    align(view,poses,extension);
    return view;
  }
  // Intersect a pick ray with a sheet's own horizontal plane.
  function point(e,z=0) {
    const rect=canvas.getBoundingClientRect();
    const {R,U,E,inv,scale,cx,cy}=view;
    const dx=((e.clientX-rect.left)/rect.width-.5)*canvas.width/scale;
    const dy=(.5-(e.clientY-rect.top)/rect.height)*canvas.height/scale;
    const origin=R.map((n,i)=>n*(cx+dx)+U[i]*(cy+dy));
    const dir=E.map((n,i)=>n-(R[i]*dx+U[i]*dy)*inv);
    const t=(z-origin[2])/dir[2];
    return origin.map((n,i)=>n+t*dir[i]);
  }
  // Measure a pull in the paper's local pixels, including the camera angle,
  // editor rotation and mobile scale. The simulation only supplies the ink.
  const deck=get('lock-button-notes'), tabs=[...deck.querySelectorAll('button')];
  const travel=parseFloat(getComputedStyle(deck).getPropertyValue('--pull-length'));
  let pull, suppressClick=false;
  function paperX(e) {
    const o=view.poses.get('buttons'), [x,y]=point(e,o.z), a=o.rotation*rad;
    return ((x-o.x)*Math.cos(a)+(y-o.y)*Math.sin(a))*unit/o.size;
  }
  function showPaper(active) {
    for(const tab of tabs) {
      const open=tab===active;
      tab.setAttribute('aria-expanded',String(open));
      tab.nextElementSibling.setAttribute('aria-hidden',String(!open));
    }
  }
  function paperTab(e) {
    return e.target.closest('.button-slip')?.querySelector('button');
  }
  deck.addEventListener('pointerdown',e=>{
    if(!view||editing||pull||!e.isPrimary||e.button!==0) return;
    const tab=paperTab(e);
    if(!tab) return;
    suppressClick=false;
    const sheet=tab.parentElement;
    // Catch a sliding note exactly where it is, even midway through settling.
    const offset=new DOMMatrix(getComputedStyle(sheet).transform).m41;
    const start=paperX(e);
    pull={id:e.pointerId,tab,sheet,start,offset,x:start,time:e.timeStamp,speed:0,
      previous:deck.querySelector('[aria-expanded=true]'),moved:false};
    sheet.style.setProperty('--pull',offset+'px');
    sheet.classList.add('held');
    tab.setPointerCapture(e.pointerId);
  });
  deck.addEventListener('pointermove',e=>{
    if(pull?.id!==e.pointerId) return;
    e.stopPropagation();
    const x=paperX(e), distance=x-pull.start, dt=e.timeStamp-pull.time;
    if(!pull.moved) {
      if(Math.abs(distance)<8) return;
      pull.moved=true;
      showPaper(null);
      pull.tab.classList.add('pulling');
    }
    if(dt>0) pull.speed=(x-pull.x)/dt;
    pull.time=e.timeStamp;
    pull.x=x;
    const extension=clamp(pull.offset+distance,0,travel);
    pull.sheet.style.setProperty('--pull',extension+'px');
  });
  function releasePaper(e) {
    if(!pull || (e?.pointerId!==undefined && e.pointerId!==pull.id)) return;
    const {id,tab,sheet,moved,offset,start,x,speed,time,previous}=pull;
    pull=null;
    suppressClick=moved || e?.type!=='pointerup';
    if(moved) {
      // Project a short flick, but a paused finger always settles to the nearer end.
      const momentum=e?.timeStamp-time<90 ? clamp(speed*65,-travel*.32,travel*.32) : 0;
      const next=offset+x-start+momentum>travel/2 ? tab : null;
      showPaper(e?.type==='pointerup'?next:previous);
    }
    tab.classList.remove('pulling');
    sheet.classList.remove('held');
    sheet.style.removeProperty('--pull');
    if(tab.hasPointerCapture(id)) tab.releasePointerCapture(id);
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture']) deck.addEventListener(name,releasePaper);
  window.addEventListener('blur',releasePaper);
  window.addEventListener('resize',releasePaper);
  window.addEventListener('keydown',e=>{if(e.key==='Escape') releasePaper();});
  deck.addEventListener('click',e=>{
    if(editing || (suppressClick && e.detail)) return;
    const tab=paperTab(e);
    if(tab) showPaper(tab.getAttribute('aria-expanded')==='true'?null:tab);
  });

  function pick(e) {
    const el=e.target.closest('[data-object]');
    if(el) return el.dataset.object;
    // The box and handset are drawn above the notes, including when a user
    // places paper under the drawer.
    const socket=view.poses.get('socket');
    if(socket.visible) {
      const [x,y]=point(e);
      if(Math.hypot(x-socket.x,y-socket.y)<=Math.max(8,12*canvas.width/canvas.clientWidth/view.scale)) return 'socket';
    }
    const stack=[...view.poses.values()].filter(o=>o.id!=='box' && o.id!=='phone').reverse();
    stack.unshift(view.poses.get('box'),view.poses.get('phone'));
    for(const item of stack) {
      if(!item?.visible) continue;
      const o=paperBounds(item);
      const {id}=o;
      const [x,y]=point(e,o.z+(id==='box'?36:o.thickness||0));
      const a=o.rotation*rad, dx=x-o.x,dy=y-o.y;
      const u=dx*Math.cos(a)+dy*Math.sin(a),v=dy*Math.cos(a)-dx*Math.sin(a);
      if(Math.abs(u)<=o.w/2 && Math.abs(v)<=o.h/2) return id;
    }
  }
  function changeCamera(next,manual=true) {
    camera={...camera,...next};
    if(manual) callbacks?.onCameraChange();
    refresh();
  }
  function zoomBy(factor) {
    changeCamera({zoom:clamp(camera.zoom*factor,.18,12)});
  }
  stage.addEventListener('wheel',e=>{
    if(!editing||!view||e.ctrlKey||e.target.closest('input,dialog'))return;
    e.preventDefault();
    zoomBy(Math.exp(-clamp(e.deltaY,-400,400)*.0015));
  },{passive:false});
  stage.addEventListener('contextmenu',e=>{if(editing) e.preventDefault();});
  stage.addEventListener('pointerdown',e=>{
    if(!editing||!view||drag||!e.isPrimary||e.button>2||e.target.closest('.lock-foot')) return;
    const pan=e.shiftKey||e.button===1;
    const rotate=e.button===2||e.pointerType==='touch';
    const id=pan||e.button!==0?null:pick(e);
    e.preventDefault();e.stopPropagation();
    canvas.focus({preventScroll:true});
    stage.setPointerCapture(e.pointerId);
    if(!pan && e.button===0) callbacks.onPick(id);
    const obj=objects.get(id);
    const z=obj?.z||0;
    drag={id,pointer:e.pointerId,x:e.clientX,y:e.clientY,start:point(e,z),z,
      pan,rotate,lock:view,origin:obj&&[obj.x,obj.y],moved:false};
  },true);
  stage.addEventListener('pointermove',e=>{
    if(!editing||!drag||drag.pointer!==e.pointerId) return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved && Math.hypot(dx,dy)<3) return;
    drag.moved=true;
    if(drag.id) {
      const p=point(e,drag.z);
      callbacks.onMove(drag.id,drag.origin[0]+p[0]-drag.start[0],drag.origin[1]+p[1]-drag.start[1],false);
    } else if(drag.pan) {
      const k=canvas.width/(canvas.clientWidth*view.scale);
      changeCamera({panX:camera.panX-dx*k,panY:camera.panY+dy*k});
    } else if(drag.rotate) api.orbit(-dx*.006,dy*.006);
    drag.x=e.clientX;drag.y=e.clientY;
  });
  function drop(e) {
    if(!drag||e.pointerId!==drag.pointer) return;
    const {id,moved,origin}=drag;
    drag=null;
    if(id&&moved) {
      const obj=objects.get(id), ok=e.type==='pointerup';
      callbacks.onMove(id,ok?obj.x:origin[0],ok?obj.y:origin[1],true);
    }
    refresh();
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture']) stage.addEventListener(name,drop);
  stage.addEventListener('click',e=>{
    if(editing&&!e.target.closest('.lock-foot')) {e.preventDefault();e.stopPropagation();}
  },true);
  canvas.addEventListener('keydown',e=>{
    if(!editing) return;
    if(e.key==='Home') api.reset();
    else if(e.key.toLowerCase()==='f') renderer.frame(selected);
    else if(e.key==='+'||e.key==='=') zoomBy(1.2);
    else if(e.key==='-') zoomBy(1/1.2);
    else return;
    e.preventDefault();
  });
  const renderer={
    setObjects(next) {
      objects=new Map(next.map(o=>[o.id,o]));
      const layer=get('shop-board-layer');
      layer.replaceChildren();
      for(const obj of next) if(obj.art) {
        const {texture,width,height}=obj.art;
        obj.el=texture;obj.width=width;obj.height=height;
        texture.className='shop-text-board';
        texture.dataset.object=obj.id;
        texture.style.width=width*unit+'px';texture.style.height=height*unit+'px';
        layer.append(texture);
      }
      refresh();
    },
    setVisible(id,visible){objects.get(id).visible=visible;refresh();},
    setTransform(id,pose){Object.assign(objects.get(id),pose);refresh();},
    refreshTexture:refresh,
    select(id){selected=id;refresh();},
    spaceBeside(id){
      const index=[...objects.values()].filter(o=>o.art).length-1;
      return {x:-25+((index%3)-1)*133,y:245+Math.floor(index/3)*53};
    },
    setStyle(value){root.dataset.style=value;refresh();},
    setView(id){
      const frame=id==='order'?'orders':id==='box'?'box':null;
      changeCamera({...defaults(),frame,projection:camera.projection,
        ...id==='top'?{pitch:Math.PI/2,yaw:0}:id==='box'?{pitch:1,yaw:.18}:{}},false);
    },
    setProjection(projection){changeCamera({projection},false);},
    getCamera(){return {...camera,target:[camera.panX,camera.panY,0]};},
    navigate(x,y,forward) {
      if(!editing || !view) return;
      const span=canvas.height/view.scale;
      changeCamera({panX:camera.panX+x*span,panY:camera.panY+y*span,
        zoom:clamp(camera.zoom*Math.exp(forward),.18,12)});
    },
    setCamera(value){changeCamera({...defaults(),...value},false);},
    frame(id){changeCamera({frame:id,panX:0,panY:0,zoom:id==='socket'?.2:1},false);},
    resize:refresh
  };
  const api={
    groups,views,project,placeHint,
    connect(events){callbacks=events;return renderer;},
    onChange(fn){request=fn;},
    setEditing(value){
      if(drag && !value) drop({pointerId:drag.pointer,type:'pointercancel'});
      editing=value;
      stage.style.cursor='';
      releasePaper();
      window.shopLock.clearHint();
      for(const el of [order,goals,get('lock-playback'),programSlip,get('lock-note'),get('lock-button-notes'),get('funding-drawer-toggle'),get('lock-handset')]) el.inert=value;
      refresh();
    },
    orbit(dx,dy){changeCamera({yaw:camera.yaw+dx,pitch:clamp(camera.pitch+dy,.5,Math.PI/2)});},
    reset(){changeCamera(defaults());}
  };
  narrow.addEventListener('change',refresh);
  return api;
})();

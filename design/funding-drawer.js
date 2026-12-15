// The Shop simulator owns the lock. This view only poses the packed CAD model.
(() => {
  const host = document.getElementById('funding-drawer-preview');
  if (!host) return;
  const canvas = document.getElementById('funding-drawer-canvas');
  const simulator = window.shopLock;
  const toggle = document.getElementById('funding-drawer-toggle');
  const handset = document.getElementById('lock-handset');
  const tag = document.getElementById('lock-state');
  const reset = document.getElementById('funding-drawer-reset');
  const status = document.getElementById('funding-drawer-status');
  const source = new URL('assets/funding-drawer.bin.gz', document.currentScript.src);
  source.search = new URL(document.currentScript.src).search;

  // From the pull end, the LCD reads upright and drawer travel projects right.
  const initialYaw = -Math.PI/2+.065, initialPitch = 1.2;
  let yaw = initialYaw, pitch = initialPitch, open = simulator.open, travel = Number(open);
  let scene, draw, pending, frame, drag, transition, view, flash, flashTimer;
  let lcdDirty = true;
  let inside=simulator.inside, insertion=Number(inside), transfer, phoneMinute;
  const smooth=t=>t*t*(3-2*t);
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

  // CLD1 stores millimetres in assembly coordinates but no part names. Use
  // the raised caps' cylindrical envelopes and the LCD pixel layer, so the
  // rendering does not depend on face numbers or triangle simplification.
  const spacing = 17.78;
  const caps = [1,2,3,4].map(id => ({id, x:-23.15, y:-5.55-(id-1)*spacing, z:19.3}));
  const nearestCap = y => caps[Math.round((caps[0].y-y)/spacing)];
  const lcd = {x:26.19, y:89.4, z:17.7, width:63.5, height:14}; // right = -Y, down = -X
  function fixedPart(p,i) {
    const z=p[i+2];
    if(z>17.66 && z<17.69 && p[i]>13 && p[i]<26 && p[i+1]>28 && p[i+1]<87) {
      if(p[i+5]>17.66 && p[i+5]<17.69 && p[i+8]>17.66 && p[i+8]<17.69) return 'glyphs';
    }
    if(z<9.7 || p[i]<-30.36 || p[i]>-15.94) return 'case';
    const cap=nearestCap(p[i+1]);
    if(!cap) return 'case';
    for(let k=i;k<i+9;k+=3) {
      // Include the narrower switch plunger beneath each hat.
      const radius=p[k+2]<11.7 ? 3.43 : 7.22;
      if(p[k+2]<9.7 || Math.hypot(p[k]-cap.x,p[k+1]-cap.y)>radius) return 'case';
    }
    return cap.id;
  }

  // Continue the 3 mm lead from the end of the packed model. Sweep a round
  // cross-section along a bend with a horizontal entry and a vertical exit.
  function powerLead(x,y,ground) {
    const faces=[], segments=24, jacket=[69,72,75];
    const reach=clamp(Math.hypot(x+19.55,y-133)*.55,15,62);
    let last;
    function ring(cx,cy,cz,r,color,dx=0,dy=0,dz=-1) {
      const length=Math.hypot(dx,dy,dz), side=Math.hypot(dy,dz);
      const uy=-dz/side,uz=dy/side;
      const next=Array.from({length:segments},(_,i)=>{
        const angle=i*2*Math.PI/segments, a=r*Math.cos(angle), b=r*Math.sin(angle)/length;
        return [cx+side*b,cy+uy*a-dx*uz*b,cz+uz*a+dx*uy*b];
      });
      if(last) for(let i=0;i<segments;i++) {
        const j=(i+1)%segments;
        faces.push([last[i],last[j],next[j],color],[last[i],next[j],next[i],color]);
      }
      last=next;
    }
    for(let i=0;i<=24;i++) {
      const t=i/24,u=1-t, blend=t*t*(3-2*t);
      ring(-19.55+(x+19.55)*blend,133+(y-133)*blend+3*reach*u*u*t,
        13.79+(ground+4-13.79)*blend+36*u*t*t,1.5,jacket,
        2*(x+19.55)*u*t,reach*u*u+2*(y-133-reach)*u*t,2*(ground+16-13.79)*u*t-12*t*t);
    }
    // A strain relief, dark inset and bevel at the tabletop.
    ring(x,y,ground+4,1.5,jacket);
    ring(x,y,ground+4,2.1,[47,50,53]);
    ring(x,y,ground+.45,2.7,[59,62,66]);
    ring(x,y,ground+.45,4.6,[24,26,30]);
    ring(x,y,ground+1,5.1,[94,99,104]);
    ring(x,y,ground+1,6.1,[148,152,154]);
    ring(x,y,ground,6.8,[71,75,79]);
    return faces;
  }

  async function loadMesh() {
    const response = await fetch(source.href);
    if (!response.ok) throw Error('Mesh unavailable');
    let bytes = await response.arrayBuffer();
    const magic = new Uint8Array(bytes, 0, 2);
    if (magic[0] === 31 && magic[1] === 139) {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      bytes = await new Response(stream).arrayBuffer();
    }
    const data = new DataView(bytes);
    const count = (bytes.byteLength - 20) / 21, fixed = data.getUint32(4, true);
    if (data.getUint32(0) !== 0x434c4431 || !Number.isInteger(count) || fixed < 1 || fixed >= count) {
      throw Error('Invalid drawer mesh');
    }
    const shift = [8,12,16].map(i => data.getFloat32(i,true));
    // Keep the Poster’s ink oval on a rectangular slip of paper.
    const paper = window.createPosterTextBoard('','state','sketch',1.2);
    const props = {paper,...window.createShopObjects()};
    // Sizes refer to actual pieces of paper on the common ground plane.
    for(const [name,size] of Object.entries({paper:104,open:70,close:70,stop:42})) {
      const obj=props[name], factor=size/obj.width;
      obj.width*=factor;obj.height*=factor;
      for(const {positions} of obj.meshes) {
        for(let i=0;i<positions.length;i++) if(i%3!==2) positions[i]*=factor;
      }
    }
    const lead=powerLead(-7,167,-17);
    const capacity = count + 6 + lead.length + Object.values(props).flatMap(obj=>obj.meshes).reduce((sum,m)=>sum+m.positions.length/9,0);
    const points = new Float32Array(capacity*9), colors = new Uint8Array(capacity*3);
    const bounds = Array.from({length:2}, () => [Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]);
    const groups = [];
    let face=0;
    for (let index = 0, offset = 20; index < count; index++) {
      const start = face * 9, box = bounds[Number(index >= fixed)];
      for (let j = 0; j < 9; j++, offset += 2) {
        const axis = j % 3, value = data.getInt16(offset,true) / 100;
        points[start+j] = value;
        box[axis] = Math.min(box[axis], value);
        box[axis+3] = Math.max(box[axis+3], value);
      }
      // The interactive phone replaces the rectangular CAD fit gauge.
      const gauge=index>=fixed && data.getUint8(offset)===48 && data.getUint8(offset+1)===60 && data.getUint8(offset+2)===67;
      const part=index>=fixed ? 'tray' : fixedPart(points,start);
      if(gauge || part==='glyphs') {offset+=3;continue;}
      const last=groups[groups.length-1];
      if(last?.part===part) last.end++;
      else groups.push({part,start:face,end:face+1});
      const ax=points[start+3]-points[start], ay=points[start+4]-points[start+1], az=points[start+5]-points[start+2];
      const bx=points[start+6]-points[start], by=points[start+7]-points[start+1], bz=points[start+8]-points[start+2];
      const nx=ay*bz-az*by, ny=az*bx-ax*bz, nz=ax*by-ay*bx;
      const light = .71 + .29 * Math.abs(.35*nx-.30*ny+.885*nz) / (Math.hypot(nx,ny,nz) || 1);
      for (let k=0;k<3;k++) colors[face*3+k] = Math.round(data.getUint8(offset++) * light);
      face++;
    }
    const leadStart=face, leadEnd=face+lead.length;
    for(const triangle of lead) colors.set(triangle[3],face++*3);
    groups.push({part:'lead',start:leadStart,end:leadEnd});
    // The socket stays in world space when the case moves or rotates.
    let previousLead;
    function groundLead(box,socket) {
      const pose=[box.x,box.y,box.z,box.rotation,socket.x,socket.y];
      if(previousLead && pose.every((v,i)=>v===previousLead[i])) return;
      previousLead=pose;
      const a=box.rotation*Math.PI/180, c=Math.cos(a), s=Math.sin(a);
      const dx=socket.x-box.x, dy=socket.y-box.y;
      const wire=points.subarray(leadStart*9,leadEnd*9);
      let offset=0;
      const triangles=powerLead(c*dy-s*dx,-c*dx-s*dy,bounds[0][2]-box.z);
      for(const [a,b,c] of triangles) {
        wire.set(a,offset);wire.set(b,offset+3);wire.set(c,offset+6);
        offset+=9;
      }
      return wire;
    }
    function panel(part,x,y,z,width,height) {
      const a=[x,y,z], b=[x,y-width,z], c=[x-height,y-width,z], d=[x-height,y,z];
      points.set([...a,...b,...c,...a,...c,...d],face*9);
      colors.set([245,248,255,245,248,255],face*3);
      groups.push({part,start:face,end:face+2});
      face+=2;
    }
    panel('lcd',lcd.x,lcd.y,lcd.z,lcd.width,lcd.height);
    // Keep the blue 38° reference and show the white simulator needle at
    // 0° or 90° around the servo pivot (30.2, -85.4).
    panel('unlocked',30.62,-78.2,18.86,6.35,.84);
    panel('locked',37.4,-84.98,18.86,.84,6.35);
    // Convert centered prop geometry to the LCD convention. The paper and
    // phone use their own transforms, independent of the CAD part groups.
    for(const obj of Object.values(props)) {
      obj.groups=[];
      for(const mesh of obj.meshes) {
        const start=face, p=mesh.positions;
        for(let i=0;i<p.length;i+=3) {
          const j=start*9+i;
          points[j]=p[i+1];points[j+1]=-p[i];points[j+2]=p[i+2];
        }
        const end=start+p.length/9;
        for(;face<end;face++) colors.set(mesh.color || [195,185,158],face*3);
        obj.groups.push({part:mesh.texture?'surface':'edge',start,end:face});
      }
    }
    return {points,colors,bounds,shift,groups,props,groundLead,count:face};
  }

  function eachPart(render,groups=scene.groups,model=false) {
    if(model && !view.visible) return;
    for(const {part,start,end} of groups) {
      if(part==='lead' && !view.socketVisible) continue;
      if((part==='locked' && !simulator.locked) || (part==='unlocked' && simulator.locked)) continue;
      const pressed=part===(simulator.pressed || drag?.key || flash);
      const offset=part==='tray' ? scene.shift.map(v=>v*travel) : [0,0,pressed ? -.4 : 0];
      if(model) for(let i=0;i<3;i++) offset[i]+=view.offset[i];
      render(start,end,offset,pressed,part==='lcd' || part==='surface');
    }
  }

  function axes(angle,elevation) {
    const c=Math.cos(angle), s=Math.sin(angle), z=Math.sin(elevation), h=Math.cos(elevation);
    return {right:[c,s,0],up:[-s*z,c*z,h],eye:[s*h,-c*h,z]};
  }

  // CAD coordinates map to table coordinates (-Y, X, Z). A single projection
  // covers the moving meshes, flat paper controls and editor hit targets.
  const table=canvas.parentElement;
  const studio=window.shopScene;
  studio.onChange(schedule);
  function camera(width,height) {
    const extension=-scene.shift[1]*travel;
    const world=studio.project(width,height,extension);
    const {poses,scale,cx,cy,inv,revision}=world;
    yaw=world.yaw-Math.PI/2;pitch=world.pitch;
    const box=poses.get('box'), device=poses.get('phone');
    function place(obj,height=0) {
      const a=obj.rotation*Math.PI/180, c=Math.cos(a), s=Math.sin(a);
      return {...axes(yaw-a,pitch),scale,cx,cy,inv,revision,visible:obj.visible,
        offset:[c*obj.y-s*obj.x,-s*obj.y-c*obj.x,obj.z+height]};
    }
    const model=place(box,-scene.bounds[0][2]);
    const socket=poses.get('socket');
    model.socketVisible=socket.visible;
    model.changedLead=scene.groundLead(box,socket);
    model.paper=place(poses.get('state'));
    model.action=place(poses.get('arrow'));
    model.cue=simulator.locked?'stop':open?'close':'open';
    // The phone's resting place is editable. Its destination is always the
    // tray, even after the case is raised, translated or turned in Edit.
    const a=box.rotation*Math.PI/180;
    const t=insertion, across=smooth(clamp((t-.22)/.56,0,1));
    const lift=smooth(clamp(Math.min(t,1-t)/.24,0,1));
    const mix=(from,to)=>from+(to-from)*across;
    model.phone=place({
      x:mix(device.x,box.x+(extension-8)*Math.cos(a)),
      y:mix(device.y,box.y+(extension-8)*Math.sin(a)),
      z:mix(device.z+.12,box.z+4.7)+(54+Math.abs(box.z-device.z))*lift,
      rotation:mix(device.rotation,box.rotation-90),visible:device.visible
    });
    return model;
  }

  // Downsample the controller's LCD only when its contents change. Both
  // paths draw it in the depth buffer so the bezel can obscure the glass.
  const texture=document.createElement('canvas');
  const copy=texture.getContext('2d',{willReadFrequently:true});
  function updateTexture(w,h) {
    if(!lcdDirty && texture.width===w && texture.height===h) return false;
    if(texture.width!==w) texture.width=w;
    if(texture.height!==h) texture.height=h;
    copy.imageSmoothingQuality='high';
    copy.drawImage(simulator.lcd,0,0,w,h);
    lcdDirty=false;
    return true;
  }

  function webglRenderer(gl) {
    function shader(type, sourceCode) {
      const result=gl.createShader(type);
      gl.shaderSource(result,sourceCode);gl.compileShader(result);
      if (!gl.getShaderParameter(result,gl.COMPILE_STATUS)) throw Error('Shader unavailable');
      return result;
    }
    const program=gl.createProgram();
    const vertex=shader(gl.VERTEX_SHADER,`
      attribute vec3 position, color, normal;
      uniform vec3 right, up, eye, offset;
      uniform vec2 center, scale;
      uniform vec4 screen;
      uniform float highlight, light, inverseDistance;
      varying lowp vec3 ink;
      varying mediump vec2 uv;
      void main(){
        vec3 p=position+offset;
        float depth=dot(p,eye);
        gl_Position=vec4((vec2(dot(p,right),dot(p,up))-center)*scale,-depth/8000.,1.-depth*inverseDistance);
        // Soft desk light above the upper left of the tabletop. Keep the
        // LCD and phone screen emissive, independent of the lamp switch.
        vec3 n=vec3(dot(normal,right),dot(normal,up),dot(normal,eye));
        vec3 ray=normalize(vec3(-.72,.92,1.35)-vec3(gl_Position.xy,0.));
        float diffuse=abs(dot(n,ray));
        float gloss=pow(abs(dot(n,normalize(ray+vec3(0.,0.,1.)))),28.);
        vec3 daylight=color*(.66+.48*diffuse)+vec3(1.,.96,.89)*(.085*gloss+.042*diffuse);
        vec3 moonlight=color*vec3(.62,.71,.90)+vec3(.06,.09,.16)*(.35*diffuse+.52*gloss);
        vec3 sunset=vec3(.11,.043,.012)*diffuse*4.*light*(1.-light);
        ink=mix(mix(moonlight,daylight,light)+sunset,vec3(1.),highlight);
        uv=(screen.xy-position.yx)/screen.zw;
      }`);
    const fragment=shader(gl.FRAGMENT_SHADER,`
      precision mediump float;
      varying lowp vec3 ink;
      varying mediump vec2 uv;
      uniform sampler2D pixels;
      uniform bool display;
      uniform float nightPaper, paperInk;
      void main(){
        vec4 texel=display ? texture2D(pixels,uv) : vec4(ink,1.);
        if(display && nightPaper>0.) {
          float tone=texel.r;
          float warmth=4.*nightPaper*(1.-nightPaper);
          texel.gb*=vec2(1.-.12*warmth,1.-.27*warmth);
          texel.rgb=mix(texel.rgb,vec3(.19,.25,.36)*tone,nightPaper);
          texel.rgb+=vec3(.92,.93,.99)*(1.-tone)*paperInk;
        }
        gl_FragColor=texel;
      }`);
    gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error('Renderer unavailable');
    gl.deleteShader(vertex);gl.deleteShader(fragment);gl.useProgram(program);
    function attribute(name, values, type, normalize) {
      const loc=gl.getAttribLocation(program,name);
      const buffer=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,values,gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,type,normalize,0,0);
      return buffer;
    }
    const positions=attribute('position',scene.points,gl.FLOAT,false);
    const vertexColors=new Uint8Array(scene.count*9);
    for(let i=0;i<scene.count;i++) {
      const sourceIndex=i*3, targetIndex=i*9;
      for(let j=0;j<9;j++) vertexColors[targetIndex+j]=scene.colors[sourceIndex+j%3];
    }
    attribute('color',vertexColors,gl.UNSIGNED_BYTE,true);
    const normals=new Int8Array(scene.count*9), p=scene.points;
    function updateNormals(first,last) {
      for(let i=first;i<last;i+=9) {
        const ax=p[i+3]-p[i], ay=p[i+4]-p[i+1], az=p[i+5]-p[i+2];
        const bx=p[i+6]-p[i], by=p[i+7]-p[i+1], bz=p[i+8]-p[i+2];
        const x=ay*bz-az*by, y=az*bx-ax*bz, z=ax*by-ay*bx;
        const m=127/(Math.hypot(x,y,z)||1);
        for(let j=i;j<i+9;j+=3) {
          normals[j]=x*m; normals[j+1]=y*m; normals[j+2]=z*m;
        }
      }
    }
    updateNormals(0,normals.length);
    const normalBuffer=attribute('normal',normals,gl.BYTE,true);
    const params=Object.fromEntries(['right','up','eye','offset','center','scale','screen','highlight','display','light','nightPaper','paperInk','inverseDistance'].map(k=>[k,gl.getUniformLocation(program,k)]));
    function makeTexture() {
      const id=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,id);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      return id;
    }
    function upload(image) {
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    function render(start,end,offset,pressed,display) {
      gl.uniform3fv(params.offset,offset);
      gl.uniform1f(params.highlight,pressed ? .28 : 0);
      gl.uniform1i(params.display,Number(display));
      gl.drawArrays(gl.TRIANGLES,start*3,(end-start)*3);
    }
    const lcdMap=makeTexture();
    const maps=new Map();
    lcdDirty=true;
    gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
    return (w,h,cam,paperChanged,phoneChanged) => {
      function project(pose) {
        for(const key of ['right','up','eye']) gl.uniform3fv(params[key],pose[key]);
        gl.uniform2f(params.center,pose.cx,pose.cy);
        gl.uniform2f(params.scale,2*pose.scale/w,2*pose.scale/h);
      }
      if(cam.changedLead) {
        gl.bindBuffer(gl.ARRAY_BUFFER,positions);
        gl.bufferSubData(gl.ARRAY_BUFFER,cam.changedLead.byteOffset,cam.changedLead);
        const first=cam.changedLead.byteOffset/Float32Array.BYTES_PER_ELEMENT;
        const last=first+cam.changedLead.length;
        updateNormals(first,last);
        gl.bindBuffer(gl.ARRAY_BUFFER,normalBuffer);
        gl.bufferSubData(gl.ARRAY_BUFFER,first,normals.subarray(first,last));
      }
      gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(params.inverseDistance,cam.inv);
      gl.uniform1f(params.light,1-simulator.darkness);
      function prop(name,pose,changed=false) {
        if(!pose.visible) {if(changed && maps.has(name)) {gl.deleteTexture(maps.get(name));maps.delete(name);} return;}
        const obj=scene.props[name];
        if(!maps.has(name)) {
          maps.set(name,makeTexture());
          changed=true;
        }
        gl.bindTexture(gl.TEXTURE_2D,maps.get(name));
        if(changed) upload(obj.texture);
        gl.uniform4f(params.screen,obj.width/2,obj.height/2,obj.width,obj.height);
        project(pose);
        eachPart((start,end,offset,pressed,display)=>
          render(start,end,pose.offset || offset,pressed,display),obj.groups);
      }
      gl.uniform1f(params.paperInk,simulator.paperInk);
      gl.uniform1f(params.nightPaper,simulator.paperShade);
      prop('paper',cam.paper,paperChanged);
      if(cam.cue==='stop') gl.uniform1f(params.nightPaper,0);
      prop(cam.cue,cam.action);
      gl.uniform1f(params.nightPaper,0);
      prop('phone',cam.phone,phoneChanged);
      gl.bindTexture(gl.TEXTURE_2D,lcdMap);
      if(updateTexture(512,128)) upload(texture);
      gl.uniform4f(params.screen,lcd.y,lcd.x,lcd.width,lcd.height);
      project(cam);
      eachPart(render,scene.groups,true);
    };
  }

  // A small depth buffer keeps the same model interactive without hardware 3D.
  function softwareRenderer(ctx) {
    const p=scene.points, ink=scene.colors, px=new Float64Array(3), py=new Float64Array(3), depth=new Float64Array(3);
    const body=scene.groups.filter(({part})=>part==='case' || part==='lead' || part==='tray');
    const controls=scene.groups.filter(group=>!body.includes(group));
    const maps=new Map();
    function texturePixels(obj,changed) {
      if(changed || !maps.has(obj)) {
        const ink=obj.texture.getContext('2d');
        maps.set(obj,ink.getImageData(0,0,obj.texture.width,obj.texture.height));
      }
      return maps.get(obj);
    }
    let pixels, image, zbuffer, baseColors, baseDepth, pose;
    return (w,h,cam,paperChanged,phoneChanged) => {
      if(image?.width!==w || image.height!==h) {
        image=ctx.createImageData(w,h);
        zbuffer=new Float32Array(w*h);
        baseColors=new Uint8ClampedArray(w*h*4);
        baseDepth=new Float32Array(w*h);
        pose=null;
      }
      const rgba=image.data;
      const scale=cam.scale;
      const {darkness,paperShade}=simulator;
      const sunset=4*darkness*(1-darkness);
      const warmth=4*paperShade*(1-paperShade);
      const paleInk=simulator.paperInk;
      function prop(name,projection,changed=false) {
        if(!projection.visible) {maps.delete(scene.props[name]);return;}
        const obj=scene.props[name], map=texturePixels(obj,changed);
        eachPart((start,end,offset,pressed,display)=>
          rasterize(start,end,projection.offset || offset,pressed,display,projection,obj,map),obj.groups);
      }
      const tw=Math.max(1,Math.round(scale*lcd.width)), th=Math.max(1,Math.round(scale*lcd.height));
      if(updateTexture(tw,th)) pixels=copy.getImageData(0,0,tw,th).data;
      // Reuse the enclosure and its depth buffer during timer ticks and holds.
      if(!paperChanged && !phoneChanged && pose && pose.yaw===yaw && pose.pitch===pitch &&
          pose.travel===travel && pose.insertion===insertion && pose.darkness===darkness && pose.paleInk===paleInk && pose.revision===cam.revision &&
          pose.cue===cam.cue && pose.width===canvas.clientWidth) {
        rgba.set(baseColors);zbuffer.set(baseDepth);
      } else {
        rgba.fill(0);zbuffer.fill(-Infinity);
        prop('paper',cam.paper,paperChanged);
        prop(cam.cue,cam.action);
        prop('phone',cam.phone,phoneChanged);
        eachPart(rasterize,body,true);
        baseColors.set(rgba);baseDepth.set(zbuffer);
        pose={yaw,pitch,travel,insertion,darkness,paleInk,revision:cam.revision,cue:cam.cue,width:canvas.clientWidth};
      }
      eachPart(rasterize,controls,true);
      ctx.putImageData(image,0,0);

      function rasterize(start,end,[dx,dy,dz],pressed,display,projection=cam,obj,map) {
        const {right,up,eye,scale}=projection;
        const ox=w/2-projection.cx*scale, oy=h/2+projection.cy*scale;

        for(let face=start;face<end;face++) {
          for(let j=0;j<3;j++){
            const i=9*face+3*j, x=p[i]+dx,y=p[i+1]+dy,z=p[i+2]+dz;
            px[j]=ox+scale*(x*right[0]+y*right[1]);
            py[j]=oy-scale*(x*up[0]+y*up[1]+z*up[2]);
            depth[j]=x*eye[0]+y*eye[1]+z*eye[2];
            if(cam.inv) {
              const divisor=1-depth[j]*cam.inv;
              px[j]=w/2+(px[j]-w/2)/divisor;py[j]=h/2+(py[j]-h/2)/divisor;
            }
          }
          const ax=px[1]-px[0], ay=py[1]-py[0], bx=px[2]-px[0], by=py[2]-py[0], area=ax*by-ay*bx;
          if (Math.abs(area)<.0001) continue;
          const xmin=Math.max(0,Math.ceil(Math.min(px[0],px[1],px[2])-.5)), xmax=Math.min(w-1,Math.floor(Math.max(px[0],px[1],px[2])-.5));
          const ymin=Math.max(0,Math.ceil(Math.min(py[0],py[1],py[2])-.5)), ymax=Math.min(h-1,Math.floor(Math.max(py[0],py[1],py[2])-.5));
          for(let y=ymin;y<=ymax;y++) for(let x=xmin;x<=xmax;x++) {
            const rx=x+.5-px[0], ry=y+.5-py[0], u=(rx*by-ry*bx)/area, v=(ax*ry-ay*rx)/area;
            if(u<0 || v<0 || u+v>1) continue;
            const z=depth[0]+u*(depth[1]-depth[0])+v*(depth[2]-depth[0]), index=y*w+x;
            if(z<zbuffer[index]) continue;
            zbuffer[index]=z;
            const k=index*4,c=face*3;
            if(display && obj) {
              const k0=face*9;
              const s=.5-(p[k0+1]*(1-u-v)+p[k0+4]*u+p[k0+7]*v)/obj.width;
              const t=.5-(p[k0]*(1-u-v)+p[k0+3]*u+p[k0+6]*v)/obj.height;
              const col=clamp(Math.floor(s*map.width),0,map.width-1);
              const row=clamp(Math.floor(t*map.height),0,map.height-1);
              const j=4*(col+map.width*row);
              if(paperShade && obj!==scene.props.phone && obj!==scene.props.stop) {
                const tone=map.data[j]/255;
                const inkLevel=paleInk*(1-tone);
                rgba[k]=map.data[j]*(1-paperShade)+49*tone*paperShade+235*inkLevel;
                rgba[k+1]=map.data[j+1]*(1-.12*warmth)*(1-paperShade)+64*tone*paperShade+237*inkLevel;
                rgba[k+2]=map.data[j+2]*(1-.27*warmth)*(1-paperShade)+92*tone*paperShade+252*inkLevel;
              } else {
                rgba[k]=map.data[j];rgba[k+1]=map.data[j+1];rgba[k+2]=map.data[j+2];
              }
            } else if(display) {
              // Barycentric UVs for the two triangles of the LCD panel.
              const s=face===start ? u+v : u, t=face===start ? v : u+v;
              const j=4*(Math.min(tw-1,Math.floor(s*tw))+tw*Math.min(th-1,Math.floor(t*th)));
              rgba[k]=pixels[j];rgba[k+1]=pixels[j+1];rgba[k+2]=pixels[j+2];
            } else if(pressed) {
              for(let i=0;i<3;i++) rgba[k+i]=ink[c+i]*.72+255*.28;
            } else {
              const daylight=(1.36-.27*x/w-.23*y/h)*(1-darkness);
              rgba[k]=ink[c]*(daylight+.66*darkness)+15*sunset;
              rgba[k+1]=ink[c+1]*(daylight+.66*darkness)+6*sunset;
              rgba[k+2]=ink[c+2]*(daylight+.90*darkness);
            }
            rgba[k+3]=255;
          }
        }
      }
    };
  }

  let hardware=false, visible=false, paperText, phoneShade, phonePhase;
  function slide(time) {
    const t=clamp((time-transition.start)/simulator.drawerMs,0,1);
    travel=transition.from+(Number(open)-transition.from)*t*t*(3-2*t);
    if(t===1) transition=null;
  }
  function schedule() {
    if (frame || !draw || !visible) return;
    frame=requestAnimationFrame(time => {
      frame=0;
      if(!draw || !visible || !canvas.clientWidth || !canvas.clientHeight) return;
      if(transition) slide(time);
      if(transfer) {
        const t=clamp((time-transfer.start)/simulator.phoneMs,0,1);
        insertion=transfer.from+(Number(inside)-transfer.from)*t;
        if(t===1) transfer=null;
      }
      const dpi=!hardware ? Math.min(1.5,900/canvas.clientWidth)
        : simulator.fastForward ? Math.min(devicePixelRatio,1600/canvas.clientWidth)
        : Math.min(2,Math.max(1.6,devicePixelRatio),3200/canvas.clientWidth);
      const w=Math.max(1,Math.round(canvas.clientWidth*dpi)),h=Math.max(1,Math.round(canvas.clientHeight*dpi));
      if(canvas.width!==w) canvas.width=w;
      if(canvas.height!==h) canvas.height=h;
      table.classList.toggle('has-handset',insertion===1);
      table.classList.toggle('is-moving',!!transfer);
      view=camera(w,h);
      const paperChanged=paperText!==tag.textContent;
      if(paperChanged) {
        paperText=tag.textContent;
        scene.props.paper.setText(paperText);
      }
      const phoneChanged=phoneMinute!==simulator.minute || phoneShade!==simulator.darkness ||
        phonePhase!==simulator.skyPhase;
      if(phoneChanged) {
        phoneMinute=simulator.minute;
        phoneShade=simulator.darkness;
        phonePhase=simulator.skyPhase;
        scene.props.phone.paint(phoneMinute,phoneShade,phonePhase);
      }
      draw(w,h,view,paperChanged,phoneChanged);
      if(paperChanged) host.classList.add('has-paper');
      if(transition || transfer) schedule();
      else canvas.removeAttribute('aria-busy');
    });
  }
  function mountRenderer() {
    const gl=canvas.getContext('webgl',{alpha:true,antialias:true});
    hardware=Boolean(gl);
    paperText=phoneMinute=undefined;
    draw=gl ? webglRenderer(gl) : softwareRenderer(canvas.getContext('2d'));
    reset.disabled=false;
    status.textContent='';
    schedule();
  }
  function load() {
    if(draw) {schedule();return;}
    if(pending || !canvas.clientWidth || !canvas.clientHeight) return;
    pending=loadMesh().then(model=>{
      scene=model;
      mountRenderer();
    }).catch(()=>{
      pending=null;status.textContent='Preview unavailable. Use the Full model link.';
    });
  }
  function rotate(dx,dy) {studio.orbit(dx,dy);}
  function hit(e) {
    if(!draw || !view) return null;
    const rect=canvas.getBoundingClientRect();
    const {cx,cy,scale,phone}=view;
    const r=((e.clientX-rect.left)/rect.width-.5)*canvas.width/scale;
    const u=(.5-(e.clientY-rect.top)/rect.height)*canvas.height/scale;
    function trace(pose) {
      const {right,up,inv}=pose;
      const ray=right.map((n,i)=>n*(r+cx)+up[i]*(u+cy)-pose.offset[i]);
      const eye=pose.eye.map((n,i)=>n-inv*(r*right[i]+u*up[i]));
      return {ray,eye};
    }
    const {ray,eye}=trace(view);
    if(view.visible && eye[2]>.15) {
      const t=(caps[0].z-ray[2])/eye[2];
      const x=ray[0]+eye[0]*t, y=ray[1]+eye[1]*t, cap=nearestCap(y);
      if(cap && (Math.hypot(x-cap.x,y-cap.y)<=7.3 ||
        (e.pointerType==='touch' && eye[2]>.5 && Math.abs(x-cap.x)<10))) return cap.id;
    }
    // Compare distances along the picking ray so the closed shell and
    // tray floor hide the phone even when the box is turned upside down.
    function depth(bounds,origin,dir,offset) {
      let near=-Infinity, far=Infinity;
      for(let i=0;i<3;i++){
        const d=origin[i]-offset[i], v=dir[i] || 1e-10;
        const a=(bounds[i]-d)/v, b=(bounds[i+3]-d)/v;
        near=Math.max(near,Math.min(a,b));
        far=Math.min(far,Math.max(a,b));
      }
      return near<=far ? far : -Infinity;
    }
    const shell=view.visible ? depth(scene.bounds[0],ray,eye,[0,0,0]) : -Infinity;
    const tray=view.visible ? depth(scene.bounds[1],ray,eye,scene.shift.map(n=>n*travel)) : -Infinity;
    const local=trace(phone);
    const device=phone.visible ? depth(scene.props.phone.bounds,local.ray,local.eye,[0,0,0]) : -Infinity;
    if(device>shell && (!inside || (open && eye[2]>.2)) && !handset.disabled && !transfer && !transition)
      return 'phone';
    return Math.max(shell,tray)>-Infinity && !toggle.disabled ? 0 : null;
  }
  function releaseKey(cancelled) {
    const {key,held,timer}=drag;
    clearTimeout(timer);
    drag.key=0;
    if(!held && !cancelled) {
      // Even if both edges land in the same frame the cap should visibly move.
      flash=key;
      flashTimer=setTimeout(()=>{flash=0;schedule();},80);
      simulator.down(key);
    }
    if(held || !cancelled) simulator.up(key,cancelled);
    schedule();
  }
  function endGesture(cancelled) {
    if(drag?.key) releaseKey(cancelled);
    else if(!cancelled && drag && !drag.moving) {
      if(drag.target==='phone') handset.click();
      else if(drag.target===0) toggle.click();
    }
    drag=null;
    canvas.style.cursor='';
  }
  // The transparent CAD canvas paints over the paper. Pick the solid meshes
  // first so covered fields can't receive a click through the open drawer.
  table.addEventListener('pointerdown',e=>{
    if(!draw || drag || e.button!==0 || e.defaultPrevented || e.target.closest('.lock-foot,#lock-retry') ||
      document.getElementById('shop').dataset.mode==='edit') return;
    // On a slow frame the timer can finish closing the tray before the
    // last animation frame runs. Pick against the current box position.
    if(transition && performance.now()-transition.start>=simulator.drawerMs) {
      slide(performance.now());
      view=camera(canvas.width,canvas.height);
    }
    const target=hit(e), key=typeof target==='number' ? target : 0;
    simulator.hover(key,e);
    if(e.target.closest('#lock-table') && target===null) return;
    // Keep focus on the canvas after a model press so keys 1–4 keep working.
    if(target!==null) e.preventDefault();
    e.stopPropagation();
    canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
    if(flash) {clearTimeout(flashTimer);flash=0;schedule();}
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,key,target,slop:e.pointerType==='touch' ? 10 : 6};
    canvas.style.cursor=target!==null ? 'pointer' : '';
    if(key) {
      // Show contact immediately, but allow a drag to start on a button
      // without changing the timer. Short taps still send both key edges.
      drag.timer=setTimeout(()=>{drag.held=true;simulator.down(key);},120);
      schedule();
    }
  },true);
  table.addEventListener('pointermove',e=>{
    if(!drag) {
      if(e.pointerType==='touch' || document.getElementById('shop').dataset.mode==='edit') return;
      const target=hit(e);
      table.style.cursor=target!==null ? 'pointer' : '';
      simulator.hover(typeof target==='number'?target:0,e);
      return;
    }
    if(e.pointerId!==drag.id) return;
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    if(!drag.moving && Math.hypot(dx,dy)<drag.slop) return;
    if(!drag.moving) simulator.clearHint();
    drag.moving=true;
    if(drag.key) releaseKey(true);
    canvas.style.cursor='grabbing';
    rotate(-dx*.012,dy*.012);drag.x=e.clientX;drag.y=e.clientY;
  });
  canvas.addEventListener('pointerup',e=>{
    if(e.pointerId!==drag?.id) return;
    endGesture(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>=drag.slop);
    if(e.pointerType==='mouse') {
      const target=hit(e);
      if(target!==null) canvas.style.cursor='pointer';
      simulator.hover(typeof target==='number'?target:0,e);
    }
  });
  for(const name of ['pointercancel','lostpointercapture']) {
    canvas.addEventListener(name,e=>{if(e.pointerId===drag?.id) {simulator.clearHint();endGesture(true);}});
  }
  canvas.addEventListener('contextmenu',e=>{if(drag?.key) e.preventDefault();});
  window.addEventListener('blur',()=>endGesture(true));
  canvas.addEventListener('keydown',e=>{
    const step={ArrowLeft:[-.2,0],ArrowRight:[.2,0],ArrowUp:[0,.16],ArrowDown:[0,-.16]}[e.key];
    if(draw && step) {e.preventDefault();simulator.clearHint();endGesture(true);rotate(...step);}
  });
  host.addEventListener('shop-lock-change',e=>{
    if(e.detail.lcd) lcdDirty=true;
    const animate=draw && !e.detail.restart && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(e.detail.restart) {
      travel=0;insertion=0;transfer=transition=null;
    }
    if(inside!==simulator.inside) {
      inside=simulator.inside;
      if(animate) {
        canvas.setAttribute('aria-busy','true');
        transfer={from:insertion,start:performance.now()+(open ? 0 : simulator.drawerMs)};
      } else insertion=Number(inside);
    }
    if(open!==simulator.open) {
      open=simulator.open;
      if(animate) {
        canvas.setAttribute('aria-busy','true');
        transition={start:performance.now(),from:travel};
      }
      else {transition=null;travel=Number(open);}
    }
    schedule();
  });
  reset.addEventListener('click',()=>{endGesture(true);studio.reset();});
  canvas.addEventListener('webglcontextlost',e=>{
    host.classList.remove('has-paper');
    e.preventDefault();draw=null;endGesture(true);reset.disabled=true;status.textContent='Restoring preview…';
  });
  canvas.addEventListener('webglcontextrestored',()=>{if(scene) mountRenderer();});
  new ResizeObserver(()=>schedule()).observe(canvas);
  new IntersectionObserver(entries=>{
    visible=entries[entries.length-1].isIntersecting;
    if(visible) load();
    else endGesture(true);
  }).observe(canvas);
})();

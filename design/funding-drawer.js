// Isolated CAD preview for the production milestone. No active product globals.
(() => {
  const host = document.getElementById('funding-drawer-preview');
  if (!host) return;
  const canvas = document.getElementById('funding-drawer-canvas');
  const toggle = document.getElementById('funding-drawer-toggle');
  const reset = document.getElementById('funding-drawer-reset');
  const status = document.getElementById('funding-drawer-status');
  const source = new URL('assets/funding-drawer.bin.gz', document.currentScript.src);
  source.search = new URL(document.currentScript.src).search;
  if (matchMedia('(max-width:680px) and (max-height:760px)').matches) host.open = false;

  // From the pull end, the LCD reads upright and drawer travel projects right.
  const initialYaw = -1.22, initialPitch = .62;
  let yaw = initialYaw, pitch = initialPitch, open = false, travel = 0;
  let scene, draw, pending, frame, drag, transition;
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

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
    const points = new Float32Array(count * 9), colors = new Uint8Array(count * 3);
    const bounds = Array.from({length:2}, () => [Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]);
    for (let face = 0, offset = 20; face < count; face++) {
      const start = face * 9, box = bounds[Number(face >= fixed)];
      for (let j = 0; j < 9; j++, offset += 2) {
        const axis = j % 3, value = data.getInt16(offset,true) / 100;
        points[start+j] = value;
        box[axis] = Math.min(box[axis], value);
        box[axis+3] = Math.max(box[axis+3], value);
      }
      const ax=points[start+3]-points[start], ay=points[start+4]-points[start+1], az=points[start+5]-points[start+2];
      const bx=points[start+6]-points[start], by=points[start+7]-points[start+1], bz=points[start+8]-points[start+2];
      const nx=ay*bz-az*by, ny=az*bx-ax*bz, nz=ax*by-ay*bx;
      const light = .71 + .29 * Math.abs(.35*nx-.30*ny+.885*nz) / (Math.hypot(nx,ny,nz) || 1);
      for (let k=0;k<3;k++) colors[face*3+k] = Math.round(data.getUint8(offset++) * light);
    }
    return {points,colors,bounds,shift,fixed,count};
  }

  function camera(width,height) {
    const c=Math.cos(yaw), s=Math.sin(yaw), z=Math.sin(pitch), h=Math.cos(pitch);
    const right=[c,s,0], up=[-s*z,c*z,h], eye=[s*h,-c*h,z];
    let left=Infinity, bottom=Infinity, top=-Infinity, end=-Infinity;
    for (let g=0;g<2;g++) {
      const box=scene.bounds[g], offset=scene.shift.map(n => g*n*travel);
      for(const x of [box[0],box[3]]) for(const y of [box[1],box[4]]) for(const k of [box[2],box[5]]) {
        const a=x+offset[0], b=y+offset[1], d=k+offset[2];
        const px=a*c+b*s, py=a*up[0]+b*up[1]+d*h;
        left=Math.min(left,px);end=Math.max(end,px);bottom=Math.min(bottom,py);top=Math.max(top,py);
      }
    }
    return {right,up,eye,cx:(left+end)/2,cy:(bottom+top)/2,
      scale:.91*Math.min(width/(end-left),height/(top-bottom))};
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
      attribute vec3 position, color;
      uniform vec3 right, up, eye, offset;
      uniform vec2 center, scale;
      varying lowp vec3 ink;
      void main(){
        vec3 p=position+offset;
        gl_Position=vec4((vec2(dot(p,right),dot(p,up))-center)*scale,-dot(p,eye)/800.,1.);
        ink=color;
      }`);
    const fragment=shader(gl.FRAGMENT_SHADER,`
      precision mediump float;
      varying lowp vec3 ink;
      void main(){gl_FragColor=vec4(ink,1.);}`);
    gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error('Renderer unavailable');
    gl.deleteShader(vertex);gl.deleteShader(fragment);gl.useProgram(program);
    function attribute(name, values, type, normalize) {
      const loc=gl.getAttribLocation(program,name);
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,values,gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,type,normalize,0,0);
    }
    attribute('position',scene.points,gl.FLOAT,false);
    const vertexColors=new Uint8Array(scene.count*9);
    for(let i=0;i<scene.count;i++) {
      const sourceIndex=i*3, targetIndex=i*9;
      for(let j=0;j<9;j++) vertexColors[targetIndex+j]=scene.colors[sourceIndex+j%3];
    }
    attribute('color',vertexColors,gl.UNSIGNED_BYTE,true);
    const params=Object.fromEntries(['right','up','eye','offset','center','scale'].map(k=>[k,gl.getUniformLocation(program,k)]));
    gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
    return (w,h,cam) => {
      gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      for(const key of ['right','up','eye']) gl.uniform3fv(params[key],cam[key]);
      gl.uniform2f(params.center,cam.cx,cam.cy);gl.uniform2f(params.scale,2*cam.scale/w,2*cam.scale/h);
      gl.uniform3f(params.offset,0,0,0);gl.drawArrays(gl.TRIANGLES,0,scene.fixed*3);
      gl.uniform3fv(params.offset,scene.shift.map(v=>v*travel));gl.drawArrays(gl.TRIANGLES,scene.fixed*3,(scene.count-scene.fixed)*3);
    };
  }

  // A small depth buffer keeps the same model interactive without hardware 3D.
  function softwareRenderer(ctx) {
    const p=scene.points, ink=scene.colors, px=new Float64Array(3), py=new Float64Array(3), depth=new Float64Array(3);
    return (w,h,cam) => {
      const image=ctx.createImageData(w,h), rgba=image.data;
      const zbuffer=new Float32Array(w*h).fill(-Infinity);
      const {right,up,eye,scale}=cam;
      const ox=w/2-cam.cx*scale, oy=h/2+cam.cy*scale;
      let dx=0,dy=0,dz=0;
      for(let face=0;face<scene.count;face++) {
        if(face===scene.fixed) [dx,dy,dz]=scene.shift.map(n=>n*travel);
        for(let j=0;j<3;j++){
          const i=9*face+3*j, x=p[i]+dx,y=p[i+1]+dy,z=p[i+2]+dz;
          px[j]=ox+scale*(x*right[0]+y*right[1]);
          py[j]=oy-scale*(x*up[0]+y*up[1]+z*up[2]);
          depth[j]=x*eye[0]+y*eye[1]+z*eye[2];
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
          rgba[k]=ink[c];rgba[k+1]=ink[c+1];rgba[k+2]=ink[c+2];rgba[k+3]=255;
        }
      }
      ctx.putImageData(image,0,0);
    };
  }

  let hardware=false;
  function schedule() {
    if (frame || !draw || !host.open || !canvas.clientWidth || !canvas.clientHeight) return;
    frame=requestAnimationFrame(time => {
      frame=0;
      if(!canvas.clientWidth || !canvas.clientHeight) return;
      if(transition) {
        const t=clamp((time-transition.start)/280,0,1);
        travel=transition.from+(Number(open)-transition.from)*t*t*(3-2*t);
        if(t===1) transition=null;
      }
      const dpi=hardware ? Math.min(devicePixelRatio || 1,2) : Math.min(1,520/canvas.clientWidth);
      const w=Math.max(1,Math.round(canvas.clientWidth*dpi)),h=Math.max(1,Math.round(canvas.clientHeight*dpi));
      if(canvas.width!==w) canvas.width=w;
      if(canvas.height!==h) canvas.height=h;
      draw(w,h,camera(w,h));
      if(transition) schedule();
    });
  }
  function mountRenderer() {
    const gl=canvas.getContext('webgl',{alpha:true,antialias:true});
    hardware=Boolean(gl);
    draw=gl ? webglRenderer(gl) : softwareRenderer(canvas.getContext('2d'));
    toggle.disabled=reset.disabled=false;
    status.textContent='';
    schedule();
  }
  function load() {
    if(draw) {schedule();return;}
    if(pending || !host.open || !canvas.clientWidth || !canvas.clientHeight) return;
    pending=loadMesh().then(model=>{scene=model;mountRenderer();}).catch(()=>{
      pending=null;status.textContent='Preview unavailable. Use the Full model link.';
    });
  }
  function rotate(dx,dy) {yaw+=dx;pitch=clamp(pitch+dy,-1.45,1.45);schedule();}
  canvas.addEventListener('pointerdown',e=>{
    if(!draw || drag || e.button!==0) return;
    canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerId!==drag?.id) return;
    rotate(-(e.clientX-drag.x)*.012,(e.clientY-drag.y)*.012);drag.x=e.clientX;drag.y=e.clientY;
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null;});
  canvas.addEventListener('keydown',e=>{
    const step={ArrowLeft:[-.2,0],ArrowRight:[.2,0],ArrowUp:[0,.16],ArrowDown:[0,-.16]}[e.key];
    if(draw && step) {e.preventDefault();rotate(...step);}
  });
  toggle.addEventListener('click',()=>{
    open=!open;
    toggle.textContent=open?'Close drawer':'Open drawer';
    if(hardware && !matchMedia('(prefers-reduced-motion: reduce)').matches) transition={start:performance.now(),from:travel};
    else {transition=null;travel=Number(open);}
    schedule();
  });
  reset.addEventListener('click',()=>{yaw=initialYaw;pitch=initialPitch;schedule();});
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();draw=null;toggle.disabled=reset.disabled=true;status.textContent='Restoring preview…';
  });
  canvas.addEventListener('webglcontextrestored',()=>{if(scene) mountRenderer();});
  new ResizeObserver(()=>schedule()).observe(canvas);
  new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)) load();}).observe(canvas);
  host.addEventListener('toggle',()=>{if(host.open) load();});
})();

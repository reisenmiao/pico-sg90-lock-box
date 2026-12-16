// The poster, camera targets and model vertices share a millimetre, Z-up world.
window.createPosterRenderer = function createPosterRenderer(canvas, callbacks = {}) {
  const gl = canvas.getContext('webgl', {alpha:false, antialias:true, stencil:true});
  if (!gl) throw new Error('WebGL is unavailable');
  const radians = Math.PI / 180;
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const fov = Math.tan(36*radians/2);
  const presets = {poster:[-0.4,90], composition:[8,49], perspective:[34,32], top:[0,90], front:[0,3]};
  let target = [0,0,0], yaw = 8*radians, pitch = 49*radians, distance = 850;
  let projection = 'perspective', style = 'sketch', selection = null, autoFit = true;
  let fitIds = null;
  let sources = [], objects = [], raf = 0, lost = false;
  let program, loc, floor, quad, brackets, idBuffer, pickColor, pickDepth;
  let leaderBuffer, leaderCount=0, leadersDirty=true;
  let solidTexture, textures, derivatives, anisotropy, maxAnisotropy;

  const vertexSource = `
    attribute vec3 aPosition, aNormal, aColor;
    attribute vec2 aUV;
    uniform mat4 uCamera;
    uniform vec4 uPose;
    uniform vec3 uExtent;
    uniform float uMode;
    varying vec3 vWorld, vNormal, vColor;
    varying vec2 vUV;
    void main() {
      vec3 p=aPosition;
      if (uMode==2.0) p.xy*=uExtent.xy;
      float c=cos(uPose.w), s=sin(uPose.w);
      mat2 rot=mat2(c,s,-s,c);
      vWorld=vec3(rot*p.xy,p.z)+uPose.xyz;
      if (uMode==2.0) vWorld.z=-0.76;
      if (uMode==3.0) {
        vWorld.xy+=vec2(.26,-.18)*max(vWorld.z,0.0);
        vWorld.z=-0.49;
      }
      vNormal=vec3(rot*aNormal.xy,aNormal.z);
      vColor=aColor;
      vUV=aUV;
      gl_Position=uCamera*vec4(vWorld,1.0);
    }`;
  function fragmentSource() {
    return (derivatives ? '#extension GL_OES_standard_derivatives : enable\n' : '') + `
      precision highp float;
      varying vec3 vWorld, vNormal, vColor;
      varying vec2 vUV;
      uniform vec3 uEye, uPaper, uPick;
      uniform vec3 uExtent;
      uniform vec2 uPickDepth;
      uniform float uMode, uAlpha, uTextured, uStyle;
      uniform sampler2D uTexture;
      void main() {
        if (uMode==4.0) {
          gl_FragColor=vec4(uPick,(1.0/gl_FragCoord.w-uPickDepth.x)*uPickDepth.y);
          return;
        }
        if (uMode==5.0) {gl_FragColor=vec4(.22,.40,.38,.92);return;}
        if (uMode==6.0) {
          gl_FragColor=vec4(uStyle==2.0 ? vec3(.47,.25,.10) : vec3(.23,.24,.21),1.0);return;
        }
        if (uMode==1.0) {
          vec2 co=vWorld.xy/25.0;
          vec2 width=${derivatives ? 'max(fwidth(co),vec2(.0001))' : 'vec2(.045)'};
          vec2 grid=abs(fract(co+0.5)-0.5)/width;
          float line=(1.0-smoothstep(0.0,1.0,min(grid.x,grid.y)))*exp(-length(vWorld.xy)/650.0);
          float fade=smoothstep(.04,.22,normalize(uEye-vWorld).z);
          gl_FragColor=vec4(mix(uPaper,uPaper-vec3(.11,.10,.08),line*fade),1.0);
          return;
        }
        if (uMode==2.0) {
          vec2 p=vUV*uExtent.xy;
          vec2 q=abs(p)-max(uExtent.xy-vec2(18.0),vec2(1.0));
          float d=uExtent.z>0.0 ? length(p)-uExtent.z+18.0 : length(max(q,0.0))+min(max(q.x,q.y),0.0);
          float alpha=(1.0-smoothstep(-5.0,16.0,d))*.13;
          gl_FragColor=vec4(.17,.18,.16,alpha);return;
        }
        if (uMode==3.0) {gl_FragColor=vec4(.19,.21,.19,.12);return;}
        vec3 n=normalize(vNormal);
        if(dot(n,uEye-vWorld)<0.0) n=-n;
        float light=.66+.35*max(0.0,dot(n,normalize(vec3(-.43,.22,.88))))+.05*max(0.0,n.z);
        vec3 color=vColor;
        if(uTextured>.5) {
          vec4 texel=texture2D(uTexture,vUV);
          if(texel.a<.08) discard;
          color=texel.rgb;
        }
        float lum=dot(color,vec3(.27,.58,.15));
        if(uStyle==1.0) color=mix(vec3(.07,.08,.08),vec3(.99,.99,.97),lum);
        if(uStyle==2.0) {
          float accent=clamp((max(color.r,max(color.g,color.b))-min(color.r,min(color.g,color.b)))*2.2,0.0,1.0);
          vec3 warm=mix(vec3(.29,.12,.04),vec3(1.0,.62,.22),sqrt(lum));
          color=mix(vec3(lum)*vec3(1.0,.985,.955),warm,accent);
        }
        if(uStyle==0.0) {
          color=mix(color,vec3(lum),.23)*vec3(1.0,.995,.975);
          float hatch=smoothstep(.80,.98,fract((gl_FragCoord.x+gl_FragCoord.y*.6)/7.0));
          light-=.035*hatch*(1.0-max(0.0,n.z))*(1.0-uTextured);
        }
        gl_FragColor=vec4(color*light,uAlpha);
      }`;
  }

  function compile(type, source) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    return shader;
  }
  function buffer(data) {
    const result=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,result);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    return result;
  }
  function initialize() {
    derivatives=!!gl.getExtension('OES_standard_derivatives');
    anisotropy=gl.getExtension('EXT_texture_filter_anisotropic');
    maxAnisotropy=anisotropy ? Math.min(8,gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1;
    const vs=compile(gl.VERTEX_SHADER,vertexSource), fs=compile(gl.FRAGMENT_SHADER,fragmentSource());
    program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
    gl.deleteShader(vs);gl.deleteShader(fs);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    loc={};
    for(const n of ['aPosition','aNormal','aColor','aUV']) loc[n]=gl.getAttribLocation(program,n);
    for(const n of ['uCamera','uPose','uExtent','uMode','uEye','uPaper','uPick','uPickDepth','uAlpha','uTextured','uStyle','uTexture']) loc[n]=gl.getUniformLocation(program,n);
    floor=buffer(new Float32Array([-50000,-50000,-1,50000,-50000,-1,50000,50000,-1,-50000,-50000,-1,50000,50000,-1,-50000,50000,-1]));
    quad=buffer(new Float32Array([-1,-1,0, 1,-1,0, 1,1,0, -1,-1,0, 1,1,0, -1,1,0]));
    brackets=gl.createBuffer();
    leaderBuffer=gl.createBuffer();leadersDirty=true;
    textures=new Map();
    solidTexture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,solidTexture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    // A single-sample, one-pixel render target keeps edge blending out of picking.
    idBuffer=gl.createFramebuffer();pickColor=gl.createTexture();pickDepth=gl.createRenderbuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,idBuffer);
    gl.bindTexture(gl.TEXTURE_2D,pickColor);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,pickColor,0);
    gl.bindTexture(gl.TEXTURE_2D,null);
    gl.bindRenderbuffer(gl.RENDERBUFFER,pickDepth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,1,1);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,pickDepth);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  }
  function imageTexture(image,refresh=false) {
    const cached=textures.get(image);
    if(cached && !refresh) return cached;
    const texture=cached || gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    const powerOfTwo = n => n>0 && (n & (n-1))===0;
    if(powerOfTwo(image.width)&&powerOfTwo(image.height)) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      if(anisotropy) gl.texParameterf(gl.TEXTURE_2D,anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,maxAnisotropy);
    } else gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    textures.set(image,texture);
    return texture;
  }
  const emptyBounds=()=>[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
  function extend(b,x,y,z) {
    b[0]=Math.min(b[0],x); b[1]=Math.min(b[1],y); b[2]=Math.min(b[2],z);
    b[3]=Math.max(b[3],x); b[4]=Math.max(b[4],y); b[5]=Math.max(b[5],z);
  }
  function corners(bounds) {
    const points=[];
    for(const x of [bounds[0],bounds[3]]) for(const y of [bounds[1],bounds[4]])
      for(const z of [bounds[2],bounds[5]]) points.push([x,y,z]);
    return points;
  }
  // The two outermost Y values for each mesh X suffice to build its XY convex hull.
  function footprintHull(columns) {
    const xs=Array.from(columns.keys()).sort((a,b)=>a-b);
    function chain(xs,side) {
      const points=[];
      for(const x of xs) {
        const range=columns.get(x),p=[x,range[side],range[side+2]];
        while(points.length>=2) {
          const a=points.at(-2),b=points.at(-1);
          if((b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0])) break;
          points.pop();
        }
        points.push(p);
      }
      return points;
    }
    return chain(xs,0).concat(chain(xs.reverse(),1));
  }
  function updatePose(obj) {
    const b=obj.bounds, c=Math.cos(obj.rotation*radians),s=Math.sin(obj.rotation*radians);
    obj.pose=[obj.x,obj.y,obj.z,obj.rotation*radians];
    obj.world=corners(b).map(([x,y,z])=>[obj.x+c*x-s*y,obj.y+s*x+c*y,obj.z+z]);
    const x=(b[0]+b[3])/2, y=(b[1]+b[4])/2;
    obj.center=[obj.x+c*x-s*y,obj.y+s*x+c*y,obj.z+(b[2]+b[5])/2];
    const trim=(b[4]-(obj.shadowEndY??b[4]))/2;
    obj.shadow=[obj.center[0]+s*trim,obj.center[1]-c*trim,(b[3]-b[0])/2,(b[4]-b[1])/2-trim];
    obj.outline=obj.footprint.map(([x,y,z])=>[obj.x+c*x-s*y,obj.y+s*x+c*y,obj.z+z]);
    leadersDirty=true;
  }
  // Pack once, batching meshes that share opacity and texture. Drawing a frame
  // after a camera move never copies the original CAD triangles.
  function upload(source) {
    const obj={...source,visible:source.visible!==false, x:source.x||0,y:source.y||0,z:source.z||0,
      rotation:source.rotation||0,bounds:emptyBounds(),batches:[]};
    const groups=[],columns=new Map();
    for(const mesh of source.meshes) {
      if(!mesh.positions?.length || mesh.opacity===0) continue;
      if(mesh.shadowEndY!==undefined) obj.shadowEndY=mesh.shadowEndY;
      const alpha=mesh.opacity??1;
      let group=groups.find(g=>g.alpha===alpha && g.image===mesh.texture);
      if(!group) {group={alpha,image:mesh.texture,meshes:[],count:0};groups.push(group);}
      group.meshes.push(mesh);group.count+=mesh.positions.length/3;
    }
    for(const group of groups) {
      // XYZ float32, flat normal int8, RGB uint8 and UV uint16; 24 bytes/vertex.
      const data=new ArrayBuffer(group.count*24), floats=new Float32Array(data);
      const signed=new Int8Array(data), bytes=new Uint8Array(data), shorts=new Uint16Array(data);
      let idx=0;
      for(const {positions:p,colors,uvs} of group.meshes) {
        for(let i=0;i<p.length;i+=9) {
          const ax=p[i+3]-p[i],ay=p[i+4]-p[i+1],az=p[i+5]-p[i+2];
          const bx=p[i+6]-p[i],by=p[i+7]-p[i+1],bz=p[i+8]-p[i+2];
          const nx=ay*bz-az*by, ny=az*bx-ax*bz,nz=ax*by-ay*bx,scale=127/(Math.hypot(nx,ny,nz)||1);
          for(let j=i;j<i+9;j+=3,idx++) {
            const f=idx*6,b=idx*24;
            floats[f]=p[j];floats[f+1]=p[j+1];floats[f+2]=p[j+2];
            extend(obj.bounds,p[j],p[j+1],p[j+2]);
            const column=columns.get(p[j]),y=p[j+1],z=p[j+2];
            if(column) {
              if(y<column[0]) {column[0]=y;column[2]=z;}
              else if(y===column[0]) column[2]=Math.max(column[2],z);
              if(y>column[1]) {column[1]=y;column[3]=z;}
              else if(y===column[1]) column[3]=Math.max(column[3],z);
            } else columns.set(p[j],[y,y,z,z]);
            signed[b+12]=Math.round(nx*scale);signed[b+13]=Math.round(ny*scale);signed[b+14]=Math.round(nz*scale);
            const col=colors?.length===3 ? 0 : j;
            for(let k=0;k<3;k++) bytes[b+16+k]=Math.round(clamp(colors?.[col+k]??1,0,1)*255);
            if(uvs) {
              shorts[idx*12+10]=Math.round(clamp(uvs[j/3*2],0,1)*65535);
              shorts[idx*12+11]=Math.round(clamp(uvs[j/3*2+1],0,1)*65535);
            }
          }
        }
      }
      obj.batches.push({data:buffer(data),count:group.count,alpha:group.alpha,texture:group.image&&imageTexture(group.image)});
    }
    if(!obj.batches.length) obj.bounds=[0,0,0,0,0,0];
    obj.footprint=footprintHull(columns);
    updatePose(obj);
    return obj;
  }
  function basis() {
    const s=Math.sin(yaw),c=Math.cos(yaw),v=Math.sin(pitch),h=Math.cos(pitch);
    return {right:[c,s,0],up:[-s*v,c*v,h],back:[s*h,-c*h,v]};
  }
  function measure() {
    if(!canvas.clientWidth || !canvas.clientHeight) return false;
    const dpr=Math.min(2,Math.max(1.5,window.devicePixelRatio||1),4096/Math.max(canvas.clientWidth,canvas.clientHeight));
    const w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));
    if(w===canvas.width && h===canvas.height) return false;
    canvas.width=w;canvas.height=h;
    if(autoFit) fit();
    return true;
  }
  function sceneCorners(ids) {
    return objects.filter(o=>o.visible && (!ids||ids.includes(o.id))).flatMap(o=>o.world);
  }
  function boundsOf(points) {
    const bounds=emptyBounds();
    for(const p of points) extend(bounds,...p);
    return bounds;
  }
  function fit() {
    const points=sceneCorners(fitIds);
    if(!points.length) return;
    const bounds=boundsOf(points);
    const mid=[0,1,2].map(i=>(bounds[i]+bounds[i+3])/2);
    const {right,up,back}=basis(), aspect=canvas.width/(canvas.height||1),margin=1.12;
    let d=15;
    for(const p of points) {
      const rel=p.map((v,i)=>v-mid[i]);
      const depth=projection==='perspective' ? dot(back,rel) : 0;
      d=Math.max(d,depth+margin*Math.abs(dot(right,rel))/(fov*aspect),depth+margin*Math.abs(dot(up,rel))/fov);
    }
    target=mid;distance=clamp(d,12,25000);
  }
  function cameraMatrix() {
    const {right,up,back}=basis(),eye=target.map((v,i)=>v+back[i]*distance);
    // At the full-poster distance the lid's printed layers are only 0.03 mm
    // apart. Reserve enough depth precision for the letters above the paint.
    const near=Math.max(.15,distance*.05),far=Math.max(5000,distance*6);
    const perspective=projection==='perspective', scale=perspective?1:distance;
    const kx=canvas.height/(canvas.width*fov*scale),ky=1/(fov*scale);
    const kz=perspective?-(far+near)/(far-near):-2/(far-near);
    const tz=perspective?-2*far*near/(far-near):-(far+near)/(far-near);
    const m=new Float32Array(16);
    for(let i=0;i<3;i++) {
      m[4*i]=right[i]*kx;m[4*i+1]=up[i]*ky;m[4*i+2]=back[i]*kz;m[4*i+3]=perspective?-back[i]:0;
    }
    m[12]=-dot(eye,right)*kx;m[13]=-dot(eye,up)*ky;m[14]=-dot(eye,back)*kz+tz;
    m[15]=perspective?dot(eye,back):1;
    gl.uniformMatrix4fv(loc.uCamera,false,m);gl.uniform3fv(loc.uEye,eye);
    return eye;
  }
  const mode=n=>gl.uniform1f(loc.uMode,n);
  function drawSimple(data,count,primitive=gl.TRIANGLES,shadowQuad=false) {
    gl.bindBuffer(gl.ARRAY_BUFFER,data);gl.enableVertexAttribArray(loc.aPosition);
    gl.vertexAttribPointer(loc.aPosition,3,gl.FLOAT,false,0,0);
    gl.disableVertexAttribArray(loc.aNormal);gl.disableVertexAttribArray(loc.aColor);
    if(shadowQuad) {
      gl.enableVertexAttribArray(loc.aUV);gl.vertexAttribPointer(loc.aUV,2,gl.FLOAT,false,12,0);
    } else gl.disableVertexAttribArray(loc.aUV);
    gl.drawArrays(primitive,0,count);
  }
  function drawBatch(o,b) {
    gl.uniform4fv(loc.uPose,o.pose);gl.bindBuffer(gl.ARRAY_BUFFER,b.data);
    gl.enableVertexAttribArray(loc.aPosition);gl.vertexAttribPointer(loc.aPosition,3,gl.FLOAT,false,24,0);
    gl.enableVertexAttribArray(loc.aNormal);gl.vertexAttribPointer(loc.aNormal,3,gl.BYTE,true,24,12);
    gl.enableVertexAttribArray(loc.aColor);gl.vertexAttribPointer(loc.aColor,3,gl.UNSIGNED_BYTE,true,24,16);
    gl.enableVertexAttribArray(loc.aUV);gl.vertexAttribPointer(loc.aUV,2,gl.UNSIGNED_SHORT,true,24,20);
    gl.uniform1f(loc.uTextured,b.texture?1:0);gl.uniform1f(loc.uAlpha,b.alpha);
    gl.bindTexture(gl.TEXTURE_2D,b.texture||solidTexture);
    gl.drawArrays(gl.TRIANGLES,0,b.count);
  }
  function selectionBox(o) {
    const b=o.bounds,lines=[];
    const d=Math.min(11,Math.max(4,Math.min(b[3]-b[0],b[4]-b[1])*.16));
    const box=[b[0]-3,b[1]-3,Math.max(.35,b[2]-2),b[3]+3,b[4]+3,b[5]+2.5];
    for(const corner of corners(box)) for(let i=0;i<3;i++) {
      const end=corner.slice();
      end[i]+=Math.sign((box[i]+box[i+3])/2-corner[i])*Math.min(d,(box[i+3]-box[i])/2);
      lines.push(...corner,...end);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,brackets);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(lines),gl.DYNAMIC_DRAW);
    mode(5);gl.uniform4fv(loc.uPose,o.pose);drawSimple(brackets,lines.length/3,gl.LINES);
  }
  function closestEdge(point,outline) {
    let best=null,distance=Infinity;
    for(let i=0;i<outline.length;i++) {
      const a=outline[i],b=outline[(i+1)%outline.length];
      const dx=b[0]-a[0],dy=b[1]-a[1];
      const t=clamp(((point[0]-a[0])*dx+(point[1]-a[1])*dy)/(dx*dx+dy*dy||1),0,1);
      const x=a[0]+t*dx,y=a[1]+t*dy,ds=(x-point[0])**2+(y-point[1])**2;
      if(ds<distance) {distance=ds;best=[x,y,a[2]+t*(b[2]-a[2])];}
    }
    return best;
  }
  // Triangle ribbons have a physical pen width even when WebGL lines are one pixel wide.
  function inkStroke(vertices,points,radius) {
    let previous;
    for(let i=0;i<points.length;i++) {
      const [x,y,z]=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(i+1,points.length-1)];
      const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)||1;
      const width=radius*(.86+.14*Math.sin(Math.PI*i/(points.length-1)));
      const nx=-dy/length*width,ny=dx/length*width;
      const edges=[[x+nx,y+ny,z],[x-nx,y-ny,z]];
      if(previous) vertices.push(...previous[0],...previous[1],...edges[0],...edges[0],...previous[1],...edges[1]);
      previous=edges;
    }
  }
  function addLeader(vertices,panel,product,arrow=true) {
    let tip=closestEdge(panel.center,product.outline);
    if(!tip) return;
    let tail=closestEdge(tip,panel.outline);
    if(!tail) return;
    // When the heading sits just above the row, curve around its left edge
    // so the arrow still has room between two closely spaced sheets.
    let aroundLeft=false;
    if(panel.role==='heading' && !panel.rotation && !product.rotation) {
      const top=product.y+product.bounds[4], gap=panel.y+panel.bounds[1]-top;
      const x=panel.x+panel.bounds[0], left=product.x+product.bounds[0];
      if(gap>=0 && gap<35 && Math.abs(x-left)<30) {
        tail=[x,panel.center[1],panel.z];
        tip=[left,top-10,product.z];
        aroundLeft=true;
      }
    }
    const dx=tip[0]-tail[0],dy=tip[1]-tail[1],length=Math.hypot(dx,dy);
    // Overlapping stickers have no visible gap to annotate.
    if(!aroundLeft && (length<3 || dx*(tip[0]-panel.center[0])+dy*(tip[1]-panel.center[1])<=0 ||
      dx*(product.center[0]-tip[0])+dy*(product.center[1]-tip[1])<0)) return;
    const ux=dx/length,uy=dy/length;
    const bow=aroundLeft?-Math.min(32,length*.58):Math.min(9,length*.105)*(uy<-.2?-1:1);
    const z0=panel.z+panel.bounds[2]+.9,base=product.z+product.bounds[2];
    // At the rear of a box, the top rim is visible from the collection camera.
    // Closer labels can point directly at the lower, facing edge.
    const yaw=presets.composition[0]*radians;
    const behind=clamp(ux*Math.sin(yaw)-uy*Math.cos(yaw),0,1);
    const z1=base+Math.min(3.2,(product.bounds[5]-product.bounds[2])*.15)+.25+
      behind*Math.max(0,tip[2]-base);
    const gap=Math.min(1.7,length*.10),points=[];
    for(let i=0;i<=10;i++) {
      const t=i/10,run=gap+(length-2*gap)*t;
      const arc=4*t*(1-t)*bow*(1+.11*t);
      points.push([tail[0]+ux*run-uy*arc,tail[1]+uy*run+ux*arc,z0+(z1-z0)*t]);
    }
    const radius=clamp(length*.055,.28,.8);
    inkStroke(vertices,points,radius);
    if(!arrow) return;
    const end=points.at(-1),prev=points.at(-2);
    const ax=end[0]-prev[0],ay=end[1]-prev[1],norm=Math.hypot(ax,ay)||1;
    const tx=ax/norm,ty=ay/norm,tz=(end[2]-prev[2])/norm,head=Math.min(9.5,length*.43);
    for(const side of [-1,1]) {
      const back=head*(side<0?.90:1);
      inkStroke(vertices,[end,
        [end[0]-tx*back*.55-ty*side*back*.21,end[1]-ty*back*.55+tx*side*back*.21,end[2]-tz*back*.55],
        [end[0]-tx*back-ty*side*back*.48,end[1]-ty*back+tx*side*back*.48,end[2]-tz*back]],radius);
    }
  }
  function drawLeaders(visible) {
    if(leadersDirty) {
      const byId=new Map(visible.map(o=>[o.id,o])),vertices=[];
      for(const panel of visible) {
        if(!panel.targetId && !['caption','state','heading'].includes(panel.role)) continue;
        const ids=Array.isArray(panel.targetIds)?panel.targetIds:[panel.targetId];
        // Continue the line through a caption, with the only arrowhead at
        // the lock box. Follow the closest visible card as the layout changes.
        if(panel.sourceIds && ids.some(id=>byId.has(id))) {
          let source,nearest=Infinity;
          for(const id of panel.sourceIds) {
            const card=byId.get(id);
            if(!card) continue;
            const distance=Math.hypot(card.center[0]-panel.center[0],card.center[1]-panel.center[1]);
            if(distance<nearest) {nearest=distance;source=card;}
          }
          if(source) addLeader(vertices,source,panel,false);
        }
        for(const targetId of new Set(ids)) {
          const product=byId.get(targetId);
          if(!product || product===panel) continue;
          if(panel.incomingIds?.includes(targetId)) addLeader(vertices,product,panel);
          else addLeader(vertices,panel,product);
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER,leaderBuffer);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.DYNAMIC_DRAW);
      leaderCount=vertices.length/3;leadersDirty=false;
    }
    if(leaderCount) {
      gl.uniform4f(loc.uPose,0,0,0,0);mode(6);drawSimple(leaderBuffer,leaderCount);
    }
  }
  function draw(overlays) {
    if(lost||!canvas.clientWidth||!canvas.clientHeight) return;
    measure();
    gl.useProgram(program);gl.viewport(0,0,canvas.width,canvas.height);
    gl.bindTexture(gl.TEXTURE_2D,solidTexture);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);
    gl.disable(gl.DITHER);gl.disable(gl.BLEND);gl.disable(gl.STENCIL_TEST);gl.stencilMask(255);
    const paper=style==='sketch'?[.965,.956,.929]:style==='orange'?[.978,.956,.916]:[.955,.956,.949];
    gl.clearColor(...paper,1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);
    gl.uniform3fv(loc.uPaper,paper);gl.uniform1f(loc.uStyle,style==='orange'?2:style==='monochrome'?1:0);
    const eye=cameraMatrix();
    gl.uniform4f(loc.uPose,0,0,0,0);mode(1);drawSimple(floor,6);
    const visible=objects.filter(o=>o.visible);
    gl.enable(gl.BLEND);gl.depthMask(false);mode(2);
    for(const o of visible) {
      const [x,y,w,h]=o.shadow;
      gl.uniform4f(loc.uPose,x+1.5,y-1,0,o.pose[3]);
      gl.uniform3f(loc.uExtent,w+10,h+10,o.roundShadow?w+10:0);
      drawSimple(quad,6,gl.TRIANGLES,true);
    }
    if(gl.getContextAttributes().stencil) {
      mode(3);gl.enable(gl.STENCIL_TEST);gl.stencilMask(255);gl.stencilFunc(gl.EQUAL,0,255);
      gl.stencilOp(gl.KEEP,gl.KEEP,gl.INCR);
      for(const o of visible) for(const b of o.batches) drawBatch(o,b);
      gl.disable(gl.STENCIL_TEST);
    }
    gl.disable(gl.BLEND);gl.depthMask(true);
    drawLeaders(visible);
    mode(0);
    const glass=[];
    for(const o of visible) for(const b of o.batches) {
      if(b.alpha<1) glass.push({o,b,depth:Math.hypot(...o.center.map((v,i)=>v-eye[i]))});
      else drawBatch(o,b);
    }
    gl.enable(gl.BLEND);gl.depthMask(false);
    for(const {o,b} of glass.sort((a,b)=>b.depth-a.depth)) drawBatch(o,b);
    const selected=overlays&&visible.find(o=>o.id===selection);
    if(selected) selectionBox(selected);
    gl.depthMask(true);
  }
  function schedule() {
    if(!raf && !lost) raf=requestAnimationFrame(()=>{raf=0;draw(true);});
  }
  function getCamera() {return {target:target.slice(),yaw,pitch,distance,projection};}
  function cameraChanged(userInput=false) {schedule();callbacks.onCameraChange?.(userInput);}
  function setCamera(state) {
    if(!state||!Array.isArray(state.target)||state.target.length!==3||!state.target.every(Number.isFinite)||
      ![state.yaw,state.pitch,state.distance].every(Number.isFinite)||
      !['perspective','orthographic'].includes(state.projection)) return false;
    target=state.target.map(n=>clamp(n,-25000,25000));yaw=state.yaw%(Math.PI*2);
    pitch=clamp(state.pitch,2*radians,90*radians);distance=clamp(state.distance,12,25000);
    projection=state.projection;autoFit=false;cameraChanged();return true;
  }
  function setView(name,ids=null) {
    if(!Object.hasOwn(presets,name)) return;
    fitIds=ids;
    [yaw,pitch]=presets[name].map(v=>v*radians);fit();autoFit=true;cameraChanged();
  }
  function frame(id=null,manual=false) {fitIds=id?[id]:null;autoFit=!id;fit();cameraChanged(manual);}
  function setProjection(value) {
    if(!['perspective','orthographic'].includes(value)||projection===value) return;
    projection=value;if(autoFit) fit();cameraChanged();
  }
  function pick(clientX,clientY) {
    if(lost) return;
    measure();
    const rect=canvas.getBoundingClientRect();
    const x=Math.floor((clientX-rect.left)*canvas.width/rect.width);
    const y=canvas.height-1-Math.floor((clientY-rect.top)*canvas.height/rect.height);
    gl.bindFramebuffer(gl.FRAMEBUFFER,idBuffer);gl.viewport(-x,-y,canvas.width,canvas.height);
    gl.disable(gl.DITHER);gl.disable(gl.BLEND);gl.disable(gl.STENCIL_TEST);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);mode(4);
    const eye=cameraMatrix(), {back}=basis();
    // Encode the hit's eye-space depth over each object's own range in alpha.
    const ranges=[];
    objects.forEach((o,i)=>{
      if(!o.visible) return;
      const id=i+1;
      const depths=o.world.map(p=>dot(eye,back)-dot(p,back));
      const near=Math.min(...depths), span=Math.max(.001,Math.max(...depths)-near);
      ranges[i]={near,span};
      gl.uniform2f(loc.uPickDepth,near,1/span);
      gl.uniform3f(loc.uPick,(id&15)/15,((id>>4)&15)/15,((id>>8)&15)/15);
      for(const b of o.batches) drawBatch(o,b);
    });
    const pixel=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    const id=Math.round(pixel[0]/17)+16*Math.round(pixel[1]/17)+256*Math.round(pixel[2]/17);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,canvas.width,canvas.height);
    if(!id) return null;
    const {near,span}=ranges[id-1];
    return {object:objects[id-1],depth:projection==='perspective'?near+span*pixel[3]/255:distance};
  }
  function selectHit(hit) {
    selection=hit?.object.id??null;
    callbacks.onPick?.(selection);
    schedule();
  }
  function orbit(dx,dy) {
    yaw-=dx*.007;pitch=clamp(pitch+dy*.007,2*radians,90*radians);autoFit=false;
  }
  function pan(dx,dy) {
    const {right,up}=basis(),scale=2*distance*fov/Math.max(1,canvas.clientHeight);
    target=target.map((v,i)=>clamp(v+scale*(-dx*right[i]+dy*up[i]),-25000,25000));autoFit=false;
  }
  function zoom(factor) {distance=clamp(distance*factor,12,25000);autoFit=false;}
  const pointers=new Map();
  let gesture=null;
  function pair() {
    const [a,b]=pointers.values();
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,length:Math.max(2,Math.hypot(a.x-b.x,a.y-b.y))};
  }
  // Move parallel to the tabletop at the depth of the surface that was grabbed.
  // Limit foreshortening near the horizon so small front-view drags stay usable.
  function moveGrab(x,y,finished=false) {
    const {hit,startX,startY,origin}=gesture;
    const rect=canvas.getBoundingClientRect(), {right,up,back}=basis();
    const scale=2*fov/rect.height;
    const dx=(x-startX)*scale*hit.depth, dy=(startY-y)*scale*hit.depth;
    const u=(x-rect.left-rect.width/2)*scale, v=(rect.top+rect.height/2-y)*scale;
    const ray=back.map((n,i)=>-n+(projection==='perspective'?u*right[i]+v*up[i]:0));
    const alongRay=-(dy*up[2])/Math.min(-.18,ray[2]);
    callbacks.onMove?.(hit.object.id,origin.x+dx*right[0]+dy*up[0]+alongRay*ray[0],
      origin.y+dx*right[1]+dy*up[1]+alongRay*ray[1],finished);
  }
  function cancelGrab() {
    if(gesture?.hit && gesture.moved) {
      callbacks.onMove?.(gesture.hit.object.id,gesture.origin.x,gesture.origin.y,false);
    }
  }
  canvas.addEventListener('contextmenu',e=>{if(callbacks.canEdit?.()!==false) e.preventDefault();});
  canvas.addEventListener('pointerdown',e=>{
    if(lost||pointers.size>=2||e.button>2||(callbacks.canEdit?.()===false && e.button!==0))return;
    e.preventDefault();canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===2) {
      cancelGrab();
      gesture={two:true,last:pair(),moved:true};
    } else {
      const pan=e.button===1||e.shiftKey;
      const rotate=e.button===2||e.pointerType==='touch';
      const hit=pan||e.button!==0?null:pick(e.clientX,e.clientY);
      gesture={pan,rotate,hit,origin:hit && {x:hit.object.x,y:hit.object.y},startX:e.clientX,startY:e.clientY,moved:false};
    }
  });
  canvas.addEventListener('pointermove',e=>{
    const previous=pointers.get(e.pointerId);
    if(!previous||!gesture) return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    // View mode only accepts taps. A drag or a second finger cancels the tap.
    if(callbacks.canEdit?.()===false) {
      if(gesture.two || Math.hypot(e.clientX-gesture.startX,e.clientY-gesture.startY)>4) gesture=null;
      return;
    }
    if(gesture.two && pointers.size===2) {
      const current=pair();
      pan(current.x-gesture.last.x,current.y-gesture.last.y);zoom(gesture.last.length/current.length);gesture.last=current;
    } else {
      if(!gesture.moved) {
        if(Math.hypot(e.clientX-gesture.startX,e.clientY-gesture.startY)<=4) return;
        gesture.moved=true;
        if(gesture.hit) selectHit(gesture.hit);
      }
      if(gesture.hit) {moveGrab(e.clientX,e.clientY);return;}
      const dx=e.clientX-previous.x,dy=e.clientY-previous.y;
      if(gesture.pan||e.shiftKey) pan(dx,dy);
      else if(gesture.rotate) orbit(dx,dy);
      else return;
    }
    cameraChanged(true);
  });
  function finishPointer(e) {
    if(!pointers.has(e.pointerId))return;
    pointers.delete(e.pointerId);
    if(e.type==='pointerup') {
      if(gesture?.hit && gesture.moved && callbacks.canEdit?.()!==false) moveGrab(e.clientX,e.clientY,true);
      else if(gesture && !gesture.moved && !gesture.pan && e.button===0) {
        if(callbacks.canEdit?.()!==false) selectHit(gesture.hit);
        if(gesture.hit) callbacks.onTap?.(gesture.hit.object.id);
      }
    } else cancelGrab();
    if(pointers.size) {
      const remaining=pointers.values().next().value;
      gesture={two:false,pan:false,rotate:true,startX:remaining.x,startY:remaining.y,moved:true};
    } else gesture=null;
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(event,finishPointer);
  canvas.addEventListener('wheel',e=>{
    if(callbacks.canEdit?.()===false) return;
    e.preventDefault();
    if(gesture?.hit) return;
    const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1);
    zoom(Math.exp(clamp(pixels,-600,600)*.0014));cameraChanged(true);
  },{passive:false});
  canvas.addEventListener('dblclick',e=>{
    if(callbacks.canEdit?.()===false) return;
    selectHit(pick(e.clientX,e.clientY));frame(selection,true);
  });
  canvas.addEventListener('keydown',e=>{
    if(callbacks.canEdit?.()===false) return;
    const arrows={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,15],ArrowDown:[0,-15]};
    if(arrows[e.key]) (e.shiftKey?pan:orbit)(...arrows[e.key]);
    else if(e.key==='+'||e.key==='=') zoom(.86);
    else if(e.key==='-') zoom(1/.86);
    else return;
    e.preventDefault();cameraChanged(true);
  });
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();lost=true;cancelAnimationFrame(raf);raf=0;
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    const previous=objects;
    initialize();lost=false;objects=sources.map(upload);
    for(const [i,o] of objects.entries()) {
      const old=previous[i];
      if(old){Object.assign(o,{visible:old.visible,x:old.x,y:old.y,z:old.z,rotation:old.rotation});updatePose(o);}
    }
    schedule();
  });
  function setObjects(next,refit=true) {
    sources=next;leadersDirty=true;
    if(lost) {objects=[];return;}
    const previous=new Map(objects.map(o=>[o.id,o]));
    objects=next.map(source=>{
      const old=previous.get(source.id);
      if(old && old.meshes===source.meshes) {
        previous.delete(source.id);
        Object.assign(old,source);
        updatePose(old);
        return old;
      }
      return upload({...source,visible:source.visible??old?.visible});
    });
    for(const obj of previous.values()) for(const b of obj.batches) gl.deleteBuffer(b.data);
    const inUse=new Set(objects.flatMap(o=>o.batches.map(b=>b.texture)));
    for(const [image,texture] of textures) {
      if(!inUse.has(texture)) {gl.deleteTexture(texture);textures.delete(image);}
    }
    measure();if(autoFit && refit) fit();schedule();
  }
  function setTransform(id,pose) {
    const obj=objects.find(o=>o.id===id);
    if(!obj||!pose) return;
    for(const name of ['x','y','z','rotation']) if(Number.isFinite(pose[name])) obj[name]=pose[name];
    updatePose(obj);schedule();
  }
  // Find room for a new paper panel using the actual rotated tabletop footprints.
  function spaceBeside(id,neighborIds,side='right') {
    const spacing=12;
    const object=objects.find(o=>o.id===id);
    if(!object) return null;
    const panel=boundsOf(object.world);
    const nearby=objects.filter(o=>o.visible && o.id!==id);
    const ids=new Set(Array.isArray(neighborIds)?neighborIds:[neighborIds]);
    const neighbors=nearby.filter(o=>ids.has(o.id));
    const box=boundsOf(neighbors.length?neighbors.flatMap(o=>o.world):object.world);
    const vertical=side==='below'||side==='above',sign=side==='left'||side==='below'?-1:1;
    const halfX=(panel[3]-panel[0])/2,halfY=(panel[4]-panel[1])/2;
    const centerX=(box[0]+box[3])/2,centerY=(box[1]+box[4])/2;
    const offsetX=object.center[0]-object.x,offsetY=object.center[1]-object.y;
    const preferX=vertical?centerX:centerX+sign*((box[3]-box[0])/2+halfX+spacing);
    const sightClearance=side==='above'?(box[5]-box[2])/Math.tan(presets.composition[1]*radians):0;
    const preferY=vertical?centerY+sign*((box[4]-box[1])/2+halfY+spacing+sightClearance):centerY;
    const xs=new Set([preferX,box[0],box[3]]),ys=new Set([preferY,box[1],box[4]]);
    // Project the polygons on both sets of rotated box axes once, then only
    // translate the panel projections for each candidate resting position.
    const occupied=nearby.map(o=>{
      const bounds=boundsOf(o.world),gap=ids.has(o.id)?7:4;
      xs.add(bounds[0]-halfX-gap-1);xs.add(bounds[3]+halfX+gap+1);
      ys.add(bounds[1]-halfY-gap-1);ys.add(bounds[4]+halfY+gap+1);
      const angles=[object.pose[3],o.pose[3]];
      return angles.flatMap(theta=>[[Math.cos(theta),Math.sin(theta)],[-Math.sin(theta),Math.cos(theta)]]).map(([dx,dy])=>{
        const fixed=o.outline.map(([x,y])=>x*dx+y*dy);
        const moving=object.outline.map(([x,y])=>(x-object.center[0])*dx+(y-object.center[1])*dy);
        return {dx,dy,low:Math.min(...fixed)-Math.max(...moving)-gap,
          high:Math.max(...fixed)-Math.min(...moving)+gap};
      });
    });
    let best=null,nearest=Infinity;
    for(const x of xs) for(const y of ys) {
      const lateral=vertical?x-centerX:y-centerY;
      const beyond=Math.max(0,Math.abs(lateral)-(vertical?box[3]-box[0]:box[4]-box[1])/2);
      // Slide along the chosen product edge before trying a different row.
      const distance=4*(vertical?y-preferY:x-preferX)**2+beyond**2+.09*lateral**2;
      if(distance>=nearest || Math.abs(x)>1000 || Math.abs(y)>1000) continue;
      if(occupied.some(axes=>axes.every(({dx,dy,low,high})=>{
        const p=x*dx+y*dy;return low<p && p<high;
      }))) continue;
      best={x:Math.round(x-offsetX),y:Math.round(y-offsetY)};
      if(distance===0) return best;
      nearest=distance;
    }
    return best;
  }
  initialize();measure();schedule();
  return {
    setObjects,setTransform,spaceBeside,frame,setView,setCamera,getCamera,setProjection,
    navigate(x,y,forward) {
      pan(-x*canvas.clientHeight,y*canvas.clientHeight);
      zoom(Math.exp(-forward));
      cameraChanged(true);
    },
    sceneBounds(ids){const points=sceneCorners(ids);return points.length?boundsOf(points):null;},
    refreshTexture(image){if(!lost && textures.has(image)){imageTexture(image,true);schedule();}},
    setVisible(id,visible){const obj=objects.find(o=>o.id===id);if(obj){obj.visible=!!visible;leadersDirty=true;schedule();}},
    select(id){selection=id;schedule();},
    setStyle(next){style=next;schedule();},
    resize(){measure();schedule();},
    render(){draw(true);},
    snapshot(){if(lost)return null;draw(false);const image=canvas.toDataURL('image/png');schedule();return image;}
  };
};

// Tabletop props in millimetres. Each mesh uses local X right, Y up, Z out.
(() => {
  function surface(w,h) {
    const canvas=document.createElement('canvas');
    canvas.width=w; canvas.height=h;
    return canvas;
  }

  function rounded(w,h,r,x=0,y=0) {
    const ring=[];
    for(let i=0;i<4;i++) {
      const cx=x+(i===0 || i===3 ? 1 : -1)*(w/2-r);
      const cy=y+(i<2 ? 1 : -1)*(h/2-r);
      for(let j=0;j<=8;j++) {
        const a=(i+j/8)*Math.PI/2;
        ring.push([cx+r*Math.cos(a),cy+r*Math.sin(a)]);
      }
    }
    return ring;
  }

  function layers() {
    const meshes=[];
    function face(ring,z,color,texture=false,center=[0,0]) {
      const positions=[];
      ring.forEach((v,i)=>positions.push(...center,z,...v,z,...ring[(i+1)%ring.length],z));
      meshes.push({positions,color,texture});
    }
    function rim(lower,z0,upper,z1,color) {
      const positions=[];
      lower.forEach((v,i)=>{
        const j=(i+1)%lower.length;
        positions.push(...v,z0,...lower[j],z0,...upper[j],z1,...v,z0,...upper[j],z1,...upper[i],z1);
      });
      meshes.push({positions,color});
    }
    function solid(ring,z0,z1,color,center) {
      face(ring,z0,color,false,center);
      rim(ring,z0,ring,z1,color);
      face(ring,z1,color,false,center);
    }
    return {meshes,face,rim,solid};
  }

  function phone() {
    const {meshes,face,rim,solid}=layers();
    const alloy=[133,148,159], dark=[21,26,34], silver=[207,218,222];
    const back=rounded(72,150,10), frame=rounded(74,152,11), glass=rounded(72.5,150.5,10.25);
    face(back,2,[69,83,99]);
    rim(back,2,frame,3.2,alloy);
    rim(frame,3.2,frame,9.3,[75,87,98]);
    rim(frame,9.3,glass,10.2,silver);
    face(glass,10.2,dark);
    face(rounded(68,146,8.5),10.27,null,true);
    for(const [x,y,length] of [[37,-2,18],[-37,18,11],[-37,3,11]]) {
      solid(rounded(1.6,length,.7,x,y),5,7.6,alloy,[x,y]);
    }
    // Rear camera island, polished lens rims, glass and flash.
    const island=[17,55];
    solid(rounded(32,34,8,...island),1.2,2.1,[47,57,72],island);
    for(const pos of [[11,62],[23,48]]) {
      solid(rounded(14,14,7,...pos),0,1.3,alloy,pos);
      face(rounded(12,12,6,...pos),-.04,[13,17,25],false,pos);
      face(rounded(7,7,3.5,...pos),-.08,[35,49,71],false,pos);
      const glint=[pos[0]-1.5,pos[1]+1];
      face(rounded(1.8,1.8,.9,...glint),-.12,silver,false,glint);
    }
    face(rounded(5,5,2.5,25,63),1,[255,246,213],false,[25,63]);

    const texture=surface(512,1024), ctx=texture.getContext('2d');
    function paint(minute,shade,phase=.5) {
      // Match the landscape to the table lighting, including a manual preview.
      const sky=ctx.createLinearGradient(0,0,0,1024);
      const angle=Math.PI*phase, altitude=Math.sin(angle), east=Math.cos(angle);
      const dusk=Math.pow(1-Math.abs(altitude),2);
      function blend(day,night,sunset) {
        return 'rgb('+day.map((v,i)=>{
          const base=v+(night[i]-v)*shade;
          return Math.round(base+(sunset[i]-base)*dusk);
        }).join(',')+')';
      }
      sky.addColorStop(0,blend([14,57,120],[13,21,48],[40,40,90]));
      sky.addColorStop(.32,blend([41,122,194],[36,50,87],[138,91,144]));
      sky.addColorStop(.60,blend([204,237,253],[94,98,140],[255,181,119]));
      sky.addColorStop(1,'#143451');
      ctx.fillStyle=sky;ctx.fillRect(0,0,512,1024);
      function disc(x,y,r,color) {
        ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
      }
      function bar(x,y,w,h,r,color) {
        ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
      }
      ctx.globalAlpha=shade*Math.min(1,Math.max(0,.5-altitude*2));
      if(shade) for(let i=1;i<72;i++) disc((i*137)%503,(i*i*31)%475,1+i%3*.45,'#ffffffa6');
      // Opposite arcs keep both bodies moving through the horizon. Paint
      // ridges last so the landscape hides the setting edge.
      function celestial(moon) {
        const side=moon ? -1 : 1, high=side*altitude;
        if(high<-.42) return;
        const x=256-side*193*east, y=596-high*192, r=moon ? 51 : 56;
        // By the end of the three-second preview only the rising body remains.
        ctx.globalAlpha=Math.min(1,Math.max(0,.5+side*east*.5+high*3));
        const halo=ctx.createRadialGradient(x,y,r,x,y,146);
        halo.addColorStop(0,moon?'#b9d6ff40':'#fff7b77d');halo.addColorStop(1,'#ffffff00');
        disc(x,y,146,halo);
        if(!moon) {
          disc(x,y,r,'#fffad9');
          return;
        }
        ctx.save();
        ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.clip();
        ctx.moveTo(x+25+r,y-18);ctx.arc(x+25,y-18,r,0,2*Math.PI);
        ctx.fillStyle='#fffae4';ctx.fill('evenodd');
        ctx.restore();
      }
      celestial(false);
      celestial(true);
      ctx.globalAlpha=1;
      const ranges=[
        ['#6174a0',614,33,0],['#335783',661,54,2.5],['#254568',721,52,4.7],
        ['#153452',778,47,2],['#102740',844,45,5.1],['#091b32',913,40,1.3]
      ];
      for(const [color,y,a,p] of ranges) {
        ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,1024);
        for(let x=0;x<=512;x+=4) ctx.lineTo(x,y+a*Math.sin(x/110+p)+16*Math.sin(x/42+p)+6*Math.sin(x/16+p));
        ctx.lineTo(512,1024);ctx.fill();
      }
      bar(191,19,130,33,17,'#070d14');
      disc(301,35,8,'#1f3047');
      for(let i=0;i<4;i++) bar(375+i*8,43-i*4,5,5+i*4,2,'white');
      bar(418,32,36,16,5,'#fff');bar(455,36,4,8,2,'#fff');
      ctx.strokeStyle='#fff';ctx.lineWidth=5;ctx.beginPath();ctx.arc(256,120,14,Math.PI,0);ctx.lineTo(270,131);ctx.stroke();
      bar(234,120,44,32,7,'white');
      ctx.fillStyle='white';ctx.textAlign='center';ctx.font='500 130px "Segoe UI",sans-serif';
      if(minute>=0) {
        const two=n=>String(n).padStart(2,'0');
        ctx.fillText(two(Math.floor(minute/60)%24)+':'+two(minute%60),256,266);
        ctx.font='500 34px "Segoe UI",sans-serif';
        const day=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'][Math.floor(minute/1440)%7];
        ctx.fillText(day,256,320);
      }
      bar(165,994,182,8,4,'#fff');
      const sheen=ctx.createLinearGradient(0,260,512,755);
      sheen.addColorStop(0,'#ffffff18');sheen.addColorStop(.5,'#ffffff05');sheen.addColorStop(.502,'#ffffff00');
      ctx.fillStyle=sheen;ctx.fillRect(0,0,512,1024);
    }
    return {meshes,width:68,height:146,texture,paint,bounds:[-76,-38,-.12,76,38,10.27]};
  }

  // Paper cutouts use a solid edge and a separate inked upper face.
  function cue(direction) {
    const {meshes,face,rim}=layers();
    const width=direction ? 56 : 34, height=34;
    const ring=direction ? [[-28,-10],[7,-10],[7,-17],[28,0],[7,17],[7,10],[-28,10]].map(([x,y])=>[direction*x,y])
      : rounded(34,34,17);
    const center=[direction*9,0];
    rim(ring,0,ring,.7,[174,164,143]);
    face(ring,.7,null,true,center);
    const texture=surface(512,512), ctx=texture.getContext('2d');
    ctx.fillStyle=direction?'#fffdf5':'#fff';ctx.fillRect(0,0,512,512);
    ctx.scale(512/width,512/height);ctx.translate(width/2,height/2);
    ctx.fillStyle=ctx.strokeStyle='#181917';
    if(direction) {
      ctx.save();ctx.scale(direction,1);ctx.lineJoin='round';ctx.lineWidth=.85;
      ctx.stroke(new Path2D('M-26 -8 Q-9 -8.6 9 -8 L9 -13.6 L25 0 L9 13.5 L9 8 Q-9 7.6 -26 8 Z'));
      ctx.restore();
      ctx.font='bold 9px "Ink Free","Segoe Print",cursive';
      ctx.textAlign='center';ctx.fillText(direction===1?'Open':'Close',-7*direction,3,30);
    } else {
      ctx.beginPath();ctx.arc(0,0,15.8,0,2*Math.PI);ctx.fill();
      ctx.fillStyle='white';ctx.fillRect(-11,-3,22,6);
    }
    return {width,height,texture,meshes};
  }
  window.createShopObjects=()=>({phone:phone(),open:cue(1),close:cue(-1),stop:cue(0)});
})();

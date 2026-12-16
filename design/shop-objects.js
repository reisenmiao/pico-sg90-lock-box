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
    return {meshes,face,rim};
  }

  function phone() {
    const {meshes,face,rim}=layers();
    const width=74, height=152, thickness=1.8;
    const card=rounded(width,height,11);
    face(card,0,[235,225,199]);
    rim(card,0,card,thickness,[178,161,126]);
    face(card,thickness,null,true);

    const texture=surface(512,1024), ctx=texture.getContext('2d');
    const display=new Path2D('M82 23 Q245 20 430 24 Q488 25 489 84 Q486 497 490 938 Q489 1000 429 1001 Q246 999 81 1002 Q23 1000 22 943 Q25 515 22 84 Q23 24 82 23 Z');
    // Keep the print texture fixed on the card while the sky and time change.
    const grain=surface(256,512), fibers=grain.getContext('2d');
    const flecks=fibers.createImageData(grain.width,grain.height);
    const dark=[32,40,44], pale=[255,244,215];
    for(let i=0;i<flecks.data.length;i+=4) {
      const value=Math.random();
      flecks.data.set(value<.5 ? dark : pale,i);
      flecks.data[i+3]=value<.5 ? 22*value : 34*(value-.5);
    }
    fibers.putImageData(flecks,0,0);
    function paint(minute,shade,phase=.5,twilight=0) {
      // Match the landscape to the table lighting, including a manual preview.
      const sky=ctx.createLinearGradient(0,0,0,1024);
      const angle=Math.PI*phase, altitude=Math.sin(angle), east=Math.cos(angle);
      function blend(day,night,sunset) {
        return 'rgb('+day.map((v,i)=>{
          const base=v+(night[i]-v)*shade;
          return Math.round(base+(sunset[i]-base)*twilight);
        }).join(',')+')';
      }
      const paper=blend([255,250,231],[189,198,219],[255,236,206]);
      ctx.fillStyle=paper;
      ctx.fillRect(0,0,512,1024);
      ctx.save();
      ctx.clip(display);
      ctx.translate(22,23);
      ctx.scale(468/512,978/1024);
      sky.addColorStop(0,blend([29,63,97],[21,30,55],[64,51,92]));
      sky.addColorStop(.32,blend([57,113,151],[43,54,94],[142,91,129]));
      sky.addColorStop(.60,blend([206,229,226],[102,111,161],[255,185,118]));
      sky.addColorStop(1,'#143451');
      ctx.fillStyle=sky;ctx.fillRect(0,0,512,1024);
      function disc(x,y,r,color) {
        ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
      }
      function bar(x,y,w,h,r,color) {
        ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
      }
      ctx.globalAlpha=shade*Math.min(1,Math.max(0,.5-altitude*2));
      if(shade) for(let i=1;i<76;i++) {
        const x=(i*137)%503, y=(i*i*31)%560;
        if(y>330 || x<62 || x>450) disc(x,y,1+i%4*.45,'#ffffffbc');
      }
      // Opposite arcs keep both bodies moving through the horizon. Paint
      // ridges last so the landscape hides the setting edge.
      function celestial(moon) {
        const side=moon ? -1 : 1, high=side*altitude;
        if(high<-.42) return;
        const x=256-side*193*east, y=596-high*166;
        // By the end of the three-second preview only the rising body remains.
        ctx.globalAlpha=Math.min(1,Math.max(0,.5+side*east*.5+high*3));
        ctx.save();
        ctx.translate(x,y);
        if(!moon) {
          const r=56;
          disc(0,0,r,'#ffe19a');
          ctx.lineWidth=5;ctx.strokeStyle='#ffedb9';ctx.lineCap='round';
          for(let i=0;i<12;i++) {
            ctx.rotate(Math.PI/6);ctx.beginPath();
            ctx.moveTo(0,r+12);ctx.lineTo(1,r+(i%2 ? 22 : 29));ctx.stroke();
          }
        } else {
          ctx.fillStyle='#fffae4';
          ctx.fill(new Path2D('M-16 -48 A51 51 0 1 0 41 30 A51 51 0 0 1 -16 -48 Z'));
        }
        ctx.restore();
      }
      celestial(false);
      celestial(true);
      ctx.globalAlpha=1;
      const ranges=[
        [blend([103,157,199],[58,74,128],[150,108,139]),614,33,0],
        [blend([60,117,166],[43,54,102],[97,87,126]),661,54,2.5],
        [blend([40,85,134],[30,42,83],[64,69,106]),721,52,4.7],
        ['#294e6b',778,47,2],['#203d56',844,45,5.1],['#152d43',913,40,1.3]
      ];
      for(const [color,y,a,p] of ranges) {
        ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,1024);
        for(let x=0;x<=512;x+=4) ctx.lineTo(x,y+a*Math.sin(x/110+p)+16*Math.sin(x/42+p)+6*Math.sin(x/16+p));
        ctx.lineTo(512,1024);ctx.fill();
      }
      bar(199,20,114,32,16,'#172732');
      disc(294,36,8,'#334859');
      disc(292,34,2,'#839ba9');
      for(let i=0;i<4;i++) bar(347+i*8,42-i*4,5,6+i*4,2,'white');
      ctx.lineWidth=4;ctx.strokeStyle='#fff';
      for(const r of [7,14]) {
        ctx.beginPath();ctx.arc(397,46,r,1.24*Math.PI,1.76*Math.PI);ctx.stroke();
      }
      disc(397,46,2.7,'#fff');
      bar(418,31,36,17,5,'#fff');bar(456,36,3,7,2,'#fff');
      ctx.strokeStyle='#fff';ctx.lineWidth=5;ctx.beginPath();ctx.arc(256,109,13,Math.PI,0);ctx.lineTo(269,120);ctx.stroke();
      bar(236,109,40,29,7,'white');
      ctx.fillStyle='#fffae9';ctx.textAlign='center';ctx.font='600 126px "Segoe UI",sans-serif';
      if(minute>=0) {
        const two=n=>String(n).padStart(2,'0');
        ctx.fillText(two(Math.floor(minute/60)%24)+':'+two(minute%60),256,266);
        ctx.font='bold 42px "Ink Free","Bradley Hand","Segoe Print",cursive';
        const day=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'][Math.floor(minute/1440)%7];
        ctx.fillText(day,256,318);
      }
      bar(165,994,182,8,4,'#fffae9');
      ctx.restore();
      ctx.lineWidth=5;ctx.strokeStyle='#23323e';
      ctx.stroke(display);
      ctx.drawImage(grain,0,0,512,1024);
    }
    return {meshes,width,height,texture,paint,bounds:[-height/2,-width/2,0,height/2,width/2,thickness]};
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

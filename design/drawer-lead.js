// Continue the 3 mm lead from the end of the packed model. Sweep a round
// cross-section along a bend with a horizontal entry and a vertical exit.
window.drawerPowerLead = function(x,y,ground,startY=133,startZ=13.79) {
  const faces=[], segments=24, jacket=[69,72,75];
  const reach=Math.min(62,Math.max(15,Math.hypot(x+19.55,y-startY)*.55));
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
    ring(-19.55+(x+19.55)*blend,startY+(y-startY)*blend+3*reach*u*u*t,
      startZ+(ground+4-startZ)*blend+36*u*t*t,1.5,jacket,
      2*(x+19.55)*u*t,reach*u*u+2*(y-startY-reach)*u*t,2*(ground+16-startZ)*u*t-12*t*t);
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
};

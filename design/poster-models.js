// The poster uses its own projection and instance poses. Loading this archive
// never changes the active product, its viewer camera or its saved layout.
(() => {
  // Refresh the factory lettering, dial and display with the model loader.
  const asset = new URL('assets/poster-meshes.bin', document.currentScript.src);
  asset.search = new URL(document.currentScript.src).search;
  let loading;

  // The archive centers each drawer pose separately. Its cable ends at
  // the largest local Y, 30.79 mm above the tabletop in both poses.
  function tableLead(endY,height=0) {
    const faces=window.drawerPowerLead(13,endY+21,-height,endY,30.79);
    const positions=new Float32Array(faces.length*9),colors=new Float32Array(positions.length);
    let offset=0;
    for(const [a,b,c,color] of faces) {
      for(const point of [a,b,c]) {
        positions.set(point,offset);
        for(let i=0;i<3;i++) colors[offset++]=color[i]/255;
      }
    }
    // The packed lead protrudes 24 mm beyond the shell. Only the shell
    // needs a rectangular contact shadow. The wire casts its own silhouette.
    return {positions,colors,opacity:1,shadowEndY:endY-24,
      height,atHeight:z=>tableLead(endY,z)};
  }

  async function unpack() {
    const records = [{"id": "pico-open", "opacity": 1, "triangles": 110513}, {"id": "pico-clear", "opacity": 1, "triangles": 95931}, {"id": "pico-clear", "opacity": 0.15, "triangles": 14582}, {"id": "rotary-open", "opacity": 1, "triangles": 33682}, {"id": "rotary-open", "opacity": 0.18, "triangles": 3096}, {"id": "rotary-closed", "opacity": 1, "triangles": 34248}, {"id": "rotary-closed", "opacity": 0.18, "triangles": 3096}, {"id": "slider", "opacity": 1, "triangles": 37470}, {"id": "slider", "opacity": 0.21999999999999997, "triangles": 12}];
    const response = await fetch(asset);
    if (!response.ok) throw new Error('Could not load poster models');
    const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
    const source = new DataView(await new Response(stream).arrayBuffer());
    const models = new Map();
    let offset = 0;
    for (const {id, opacity, triangles} of records) {
      const positions = new Float32Array(triangles*9), colors = new Float32Array(triangles*9);
      for (let i=0; i<positions.length; i+=9) {
        for(let d=0;d<9;d++) {
          positions[i+d]=source.getInt16(offset,true)/100;
          offset+=2;
        }
        for(let d=0;d<3;d++) {
          const value=source.getUint8(offset++)/255;
          colors[i+d]=colors[i+3+d]=colors[i+6+d]=value;
        }
      }
      if(!models.has(id)) models.set(id,[]);
      models.get(id).push({positions,colors,opacity});
    }
    if(offset !== source.byteLength) throw new Error('Incomplete poster model data.');
    for(const id of ['pico-open','pico-clear']) {
      const meshes=models.get(id);
      let endY=-Infinity;
      for(const {positions} of meshes) {
        for(let i=1;i<positions.length;i+=3) endY=Math.max(endY,positions[i]);
      }
      meshes.push(tableLead(endY));
    }

    return models;
  }

  window.loadPosterModels = () => {
    if (!loading) loading = unpack().catch(error => { loading = undefined; throw error; });
    return loading;
  };
})();

// The poster uses its own projection and instance poses. Loading this archive
// never changes the active product, its viewer camera or its saved layout.
(() => {
  const asset = new URL('assets/poster-meshes.bin', document.currentScript.src);
  asset.search = new URL(document.currentScript.src).search;
  let loading;

  async function unpack() {
    const records = [{"id": "pico-open", "opacity": 1, "triangles": 104708}, {"id": "pico-clear", "opacity": 1, "triangles": 90126}, {"id": "pico-clear", "opacity": 0.15, "triangles": 14582}, {"id": "rotary-open", "opacity": 1, "triangles": 33682}, {"id": "rotary-open", "opacity": 0.18, "triangles": 3096}, {"id": "rotary-closed", "opacity": 1, "triangles": 34248}, {"id": "rotary-closed", "opacity": 0.18, "triangles": 3096}, {"id": "slider", "opacity": 1, "triangles": 37470}, {"id": "slider", "opacity": 0.21999999999999997, "triangles": 12}];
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

    return models;
  }

  window.loadPosterModels = () => {
    if (!loading) loading = unpack().catch(error => { loading = undefined; throw error; });
    return loading;
  };
})();

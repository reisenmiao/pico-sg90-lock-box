// Procurement view: quantities are per device, not the number of CAD submeshes.
(()=>{
 const panel=document.createElement('section');panel.id='purchaseList';panel.className='controls';panel.hidden=true;
 document.getElementById('craftPanel').after(panel);
 const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 // One unit of each selected product per Slider15. Prices and parcel rates in euro cents.
 const prices={
  PicoRP2040:[499,'Subscriptionable · Business shows delivery'],
  AkygaAKY0638:[1399,'Subscriptionable · Business shows delivery'],
  Pololu2990:[589,'The merchants are marked with goods · Projected 1–3 days'],
  Waveshare14657:[832,'The merchants are marked with goods · Projected 6–8 days'],
  motor:[2850,'The merchants are marked with goods · Projected 8–10 days'],
  Adafruit4755:[1779,'The merchants are marked with goods · Projected 6–8 days']
 };
 const parcel={Conrad:495,Eckstein:650};
 const money=cents=>'€'+(cents/100).toFixed(2);
 const berry='https://www.berrybase.de/';
 const cartRows=[
  ['Adafruit6092','BerryBase','Adafruit BQ25185 · 6092, 3.3 V Buck',960,'66 Annex, 1–3 days','adafruit-bq25185-usb-dc-solar-ladeplatine-3.3v-buck-board-5-18v-eingang-1a-ladestrom','Screenshot selected charging panel. Default 1 A, Changeable 500 mA. Check battery specifications and plugs for polarity first. '],
  ['Pololu2135','BerryBase','Pololu DRV8835 · 2135',590,'49 Annex, 1–3 days','pololu-drv8835-motortreiber-fuer-2-motoren','Use one H Bridge drive is turning back. Low-level installation. '],
  ['DFRobotFIT0302','BerryBase','DFRobot FIT0302 · 30:1 Straight-flow speed reduction',660,'4 Annex, 1–3 days','dfrobot-micro-metal-gearmotor-30-1-700rpm-1.2kgcm-drehmoment-55ma-leerlaufstrom-6v','Keeps the test load 0.65 mm Plates and M1.6×4 Fixed screws, measured tongue load. '],
  ['Waveshare29B','BerryBase','Waveshare 2.9″ (B) Three Colors SPI E-paper display',1790,'34 Annex, 1–3 days','waveshare-2.9inch-epaper-modul-296x128-pixel-spi-interface-dreifarbig-va-1700-26-4mw','3C-EINKM-29; It’s got a drive, the whole thing is placed along the long side of the phone 3.3 V SPI. '],
  ['BerryPerf','BerryBase','PBS-12X18 · One-sided 2.54 mm Perfboard',190,'29 Annex, 1–3 days','lochrasterplatine-12x18cm-mit-einseitiger-kupferauflage','One plate cut straight 74 × 94 mm Rectangle, four-angle pores 69 × 88 mm, Face the components toward the clear window and the solder joints toward the phone. '],
  ['EEMB803448','Amazon.de','EEMB 803448 · 1350 mAh LiPo battery',948,'The screenshot shows the cargo','https://www.amazon.de/dp/B095VLH7HH','3.7 V Single-sectioned package, secured on top of the cover. Check JST Plugin length and polarity. '],
  ['LAFVINKit','Amazon.de','LAFVIN Raspberry Pi Pico Basic package',2299,'The screenshot shows the cargo','https://www.amazon.de/dp/B0DR8TJCGP','Use Pico, Jump and USB Line. kit LCD1602, SG90 And solder-free breadboards. ']
 ].map(([key,seller,title,cents,stock,link,note])=>({key,seller,title,cents,stock,url:seller==='BerryBase'?berry+link:link,note}));
 window.sliderCartPart=key=>cartRows.find(r=>r.key===key);
 const workshop=[
  ['Transparent Window','Transparent PC Snips 0.60 mm, Press 32.66 × 70.50 mm Rectangles 1 (b) Threaded periphery and batteries to remove insulation. '],
  ['Fixedware & Insulation','8 One M2×4（Hole plate and screen clips 4 One）, 2 One M1.6×4 Electric screw, 0.65 mm Gaskets, insulation plates, short wires and solderers. '],
  ['Lock with shell','Continue Slider15 Shells, chains and hardware, tongue locks, stubbles, eccentric wheels and top wires. New top and four screens are modeled. '],
  ['Magnet','1 One Ø1.5 × 1.0 mm Magnetic axle-filled magnetic magnets, glucose hardened in eccentric wheels; actual trigger and release position needs to be tested on stage. '],
  ...slider15WireSupplies
 ];
 function showPerfboardCart(){
  const sums=Object.fromEntries(['BerryBase','Amazon.de'].map(seller=>[seller,cartRows.filter(r=>r.seller===seller).reduce((s,r)=>s+r.cents,0)]));
  const goods=sums.BerryBase+sums['Amazon.de'],known=goods+495;
  panel.append(node('strong','7 Commodities '+money(goods)+', Account BerryBase After freight '+money(known)),
    node('p','German distribution. BerryBase Prices and inventories by commodities page, freight by shipment €4.95. Amazon The price and inventory are based on your shopping van, the freight charge is determined by a bill. The following table shows the breakdown of self-prepared and processed units:. '));
  const exportButton=node('button','Export CSV');panel.append(exportButton);
  const storeKey='phone-lock-purchases:slider15';let checked={};
  try{checked=JSON.parse(localStorage.getItem(storeKey)||'{}')||{};}catch{}
  for(const seller of Object.keys(sums)){
   panel.append(node('h3',seller),node('p',seller==='BerryBase'?'Commodities '+money(sums[seller])+' + Freight €4.95 ＝ '+money(sums[seller]+495):'Commodities '+money(sums[seller])+', Freight pending confirmation'));
   const grid=node('div');grid.className='purchase-grid';panel.append(grid);
   for(const r of cartRows.filter(r=>r.seller===seller)){
    const card=node('article');card.className='purchase-tile';const body=node('div');body.className='purchase-body';card.append(body);
    body.append(node('h4',r.title),node('strong','1 Annex · '+money(r.cents)),node('p',r.stock),node('p',r.note));
    const actions=node('div');actions.className='purchase-actions';
    const label=node('label'),box=node('input');box.type='checkbox';box.checked=!!checked[r.key];
    box.onchange=()=>{checked[r.key]=box.checked;try{localStorage.setItem(storeKey,JSON.stringify(checked));}catch{}};
    label.append(box,node('span','Ready'));const link=node('a','View Commodities');link.href=r.url;link.target='_blank';link.rel='noopener noreferrer';actions.append(label,link);body.append(actions);grid.append(card);
   }
  }
  panel.append(node('h3','Additional material and processing'));
  for(const [name,detail] of workshop)panel.append(node('p',name+'　'+detail));
  exportButton.onclick=()=>{
   const lines=[['Shop','Commodities','Number','Including tax prices','Inventory or freight','Link','Annotations','Ready'],
    ...cartRows.map(r=>[r.seller,r.title,1,money(r.cents),r.stock,r.url,r.note,checked[r.key]?'Yes':'Yes']),
    ['BerryBase','Freight charges, Germany',1,'€4.95'],['BerryBase','Subtotal, including freight','',money(sums.BerryBase+495)],
    ['Amazon.de','Subtotal commodities','',money(sums['Amazon.de']),'Freight to be settled'],
    ['Total','Amounts known','',money(known),'Add Amazon Actual freight costs and alternative materials'],
    ...workshop.map(([name,detail])=>['It’s up to you/Process',name,'','','Pending request for quotation','',detail])];
   const csv=lines.map(row=>row.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n');
   download('Slider15-Purchase lists.csv','\uFEFF'+csv,'text/csv;charset=utf-8');
  };
 }
 function rows(){
  const result=[],modules=new Set(),groups=new Map();
  for(const p of PARTS){
   const n=p.name;
   if(/^Lid(Lower|Upper)Ear/.test(n))continue;
   if(/^PhoneReference/.test(n)||n==='ElectronicsWiringReserve')continue;
   if(n==='ElectronicsRTCCell'){const i=purchaseInfoFor(p);result.push({...i,key:n,qty:'1 individual',category:'Electronic modules',parts:[p]});continue;}
   if(p.purchasedModule){if(modules.has(p.purchasedModule))continue;modules.add(p.purchasedModule);const i=purchaseInfoFor(p);result.push({...i,key:p.purchasedModule,qty:'1 Annex',category:'Electronic modules',parts:PARTS.filter(x=>x.purchasedModule===p.purchasedModule&&x.name!=='ElectronicsRTCCell')});continue;}
   if(n==='ElectronicsOLEDPlug'||/^ElectronicsOLEDWire/.test(n)){if(!groups.has('oledCable'))groups.set('oledCable',{...purchaseInfoFor({name:'ElectronicsOLEDPlug'}),key:'oledCable',qty:'1 Set · Attached to Screen',category:'Wires and accessories',parts:[]});groups.get('oledCable').parts.push(p);continue;}
   const motor=/^(MotorBody|MotorGearbox|MotorOutputShaft|LockMotor)|^LockRotorBearing/.test(n);
   const route=manufacturingRouteFor(p),key=motor?'motor':/^ElectronicsUSBService/.test(n)?'usbService':/Harness/.test(n)?n:n.replace(/\d+$/,'');
   if(!groups.has(key)){
    const info=purchaseInfoFor(p),hardware=/Screw|Insert/.test(n),custom=!motor&&!['buy','wire'].includes(route);
    groups.set(key,{...info,key,title:motor?'The mini-reducing power plant':key==='usbService'?'Micro-USB Data Extension Line Sum':partLabel(p).replace(/\s*\d+$/,''),qty:'',category:hardware?'screws and embedding':custom?'Printing and Processing':motor?'Electric and transmission':'Wires and accessories',status:custom?'Production required / To be confirmed by process':hardware?'Heads, lengths and holes to be checked':info.status,note:custom?'Press Current CAD Production; printing materials and processing methods to be confirmed. The encirclement box is not the same as the purchase specifications. ':info.note,url:custom?'':info.url,parts:[],motor});
   }
   groups.get(key).parts.push(p);
  }
  for(const r of groups.values()){if(!r.qty)r.qty=r.motor||r.key==='usbService'?'1 Set':r.parts.length+' Annex';result.push(r);}
  const approved=new Set(['PicoRP2040','Adafruit3013','Adafruit4755','AkygaAKY0638','Pololu2990','Waveshare14657','ElectronicsRTCCell']);
  const direct=result.filter(r=>approved.has(r.key));
  if(CONFIG.version==='slider15'&&PARTS.some(p=>p.name==='MotorBody'))direct.push({key:'motor',title:'Pololu 992 · 100:1 Gearmotor LP 6V',qty:'1 Set',category:'Electric and transmission',...purchaseInfoFor({name:'MotorBody'}),parts:PARTS.filter(p=>['MotorBody','MotorGearbox','MotorOutputShaft'].includes(p.name))});
  const sellers={'www.conrad.de':'Conrad','eckstein-shop.de':'Eckstein','paradisetronic.com':'Paradisetronic','www.welectron.com':'Welectron'};
  return direct.map(r=>({...r,seller:sellers[new URL(r.url).hostname]}));
 }
 window.showPurchaseList=show=>{
  panel.hidden=!show;if(!show)return;panel.replaceChildren();
  panel.append(node('h2','Purchase lists'));
  if(CONFIG.layoutRevision==='InvertedPerf29'){showPerfboardCart();return;}
  const data=rows(),key='phone-lock-purchases:'+CONFIG.version;let checked={};try{checked=JSON.parse(localStorage.getItem(key)||'{}');}catch{}
  const actions=node('div');actions.className='playrow';const exportButton=node('button','Export CSV');actions.append(exportButton);panel.append(actions);
  const sellers=[...new Set(data.map(r=>r.seller))];
  const quoted=CONFIG.version==='slider15' && data.length>0 && data.every(r=>prices[r.key] && parcel[r.seller]!==undefined);
  const goods=list=>list.reduce((sum,r)=>sum+prices[r.key][0],0);
  const shipping=quoted?sellers.reduce((sum,seller)=>sum+parcel[seller],0):0;
  const orderTotals=quoted?sellers.map(seller=>{
   const subtotal=goods(data.filter(r=>r.seller===seller));
   return [seller,'Total stores','Commodities '+money(subtotal),'Freight for parcels in Germany '+money(parcel[seller]),money(subtotal+parcel[seller])];
  }):[];
  if(quoted){
   panel.append(node('strong','A set of projections '+money(goods(data)+shipping)+' Rise · '+sellers.length+' Home shop'));
   panel.append(node('p','Commodities '+money(goods(data))+'（Including taxes）+ Freight for parcels in Germany '+money(shipping)+' Rise · 2026-11-18 Query, each section 1 Annex. Eckstein Freight is subject to closure of accounts. '));
  }
  exportButton.onclick=()=>{const csv=[['German distributor','Classification','Items','Number','Status','Annotations','Purchase Link','Ready','Including tax unit prices','Inventory / Date of submission'],...data.map(r=>[r.seller,r.category,r.title,r.qty,r.status,r.note,r.url,checked[r.key]?'Yes':'Yes',quoted?money(prices[r.key][0]):'',quoted?prices[r.key][1]:'']),...orderTotals,...(quoted?[['Full projection（Rise）',money(goods(data)+shipping),'2026-11-18']]:[])].map(row=>row.map(v=>'"'+String(v||'').replace(/"/g,'""')+'"').join(',')).join('\r\n');const url=URL.createObjectURL(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'})),a=node('a');a.href=url;a.download=CONFIG.version+'-Purchase lists.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  if(!data.length)panel.append(node('p','Procurement items for which no specific model has been identified in the current version. '));
  for(const seller of new Set(data.map(r=>r.seller))){
   const list=data.filter(r=>r.seller===seller);if(!list.length)continue;panel.append(node('h3',seller));
   if(quoted)panel.append(node('p','Commodities '+money(goods(list))+' + Freight '+money(parcel[seller])+' ＝ '+money(goods(list)+parcel[seller])+(seller==='Eckstein'?' Rise':'')));
   const grid=node('div');grid.className='purchase-grid';panel.append(grid);
   for(const r of list){
    const card=node('article');card.className='purchase-tile';
    const picture=node('div');picture.className='purchase-picture';
    const image=node('img');image.src='assets/products/'+r.key+'.png?v=2';image.alt=r.title+' · Commodity production';image.loading='lazy';image.width=480;image.height=360;picture.append(image);card.append(picture);
    const body=node('div');body.className='purchase-body';body.append(node('h4',r.title));
    const meta=node('div');meta.className='purchase-meta';meta.append(node('strong',r.qty));
    const status=node('span',r.status.startsWith('Scheduled')?'Model Selected':r.status.includes('Attached')?'Attached to Screen':r.category==='Printing and Processing'?'Production required':'To be Selected');status.className='purchase-status';meta.append(status);body.append(meta);
    if(quoted)body.append(node('p',money(prices[r.key][0])+' · '+prices[r.key][1]));
    const label=node('label'),box=node('input');box.type='checkbox';box.checked=!!checked[r.key];box.setAttribute('aria-label','Ready '+r.title);box.onchange=()=>{checked[r.key]=box.checked;try{localStorage.setItem(key,JSON.stringify(checked));}catch{}};label.append(box,node('span','Ready'));
    const controls=node('div');controls.className='purchase-actions';controls.append(label);
    if(r.url){const a=node('a',r.status.includes('Contents')?'View Selection':'View Commodities');a.href=r.url;a.target='_blank';a.rel='noopener noreferrer';controls.append(a);}else controls.append(node('span','Modelled'));body.append(controls);
    const detail=node('details');detail.append(node('summary','Commodity Details'),node('p',r.note),node('p','No spare parts per unit. Merchandise images from merchants, price, inventory and distribution based on the commodities page. Clear model does not equal verified whole machine installation. '),node('p',r.parts.map(partLabel).join(', ')));body.append(detail);card.append(body);grid.append(card);
   }
  }
 };
})();

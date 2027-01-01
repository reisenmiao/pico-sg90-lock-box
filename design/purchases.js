// Procurement view: quantities are per device, not the number of CAD submeshes.
(()=>{
 const panel=document.createElement('section');panel.id='purchaseList';panel.className='controls';panel.hidden=true;
 document.getElementById('craftPanel').after(panel);
 const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 // One unit of each selected product per Slider15. Prices and parcel rates in euro cents.
 const prices={
  PicoRP2040:[499,'Available to order · retailer lists this item as ready to ship'],
  AkygaAKY0638:[1399,'Available to order · retailer lists this item as ready to ship'],
  Pololu2990:[589,'Listed in stock · estimated delivery in 1–3 days'],
  Waveshare14657:[832,'Listed in stock · estimated delivery in 6–8 days'],
  motor:[2850,'Listed in stock · estimated delivery in 8–10 days'],
  Adafruit4755:[1779,'Listed in stock · estimated delivery in 6–8 days']
 };
 const parcel={Conrad:495,Eckstein:650};
 const money=cents=>'€'+(cents/100).toFixed(2);
 const berry='https://www.berrybase.de/';
 const baseCartRows=[
  ['Adafruit6092','BerryBase','Adafruit BQ25185 · 6092, 3.3 V buck',960,'66 in stock · 1–3 days','adafruit-bq25185-usb-dc-solar-ladeplatine-3.3v-buck-board-5-18v-eingang-1a-ladestrom','The selected charger defaults to 1 A and can be configured for 500 mA. Check the battery specifications and connector polarity first.'],
  ['Pololu2135','BerryBase','Pololu DRV8835 · 2135',590,'49 in stock · 1–3 days','pololu-drv8835-motortreiber-fuer-2-motoren','One H-bridge drives the motor in both directions. Mount the board low in the enclosure.'],
  ['DFRobotFIT0302','BerryBase','DFRobot FIT0302 · 30:1 DC gearmotor',660,'4 in stock · 1–3 days','dfrobot-micro-metal-gearmotor-30-1-700rpm-1.2kgcm-drehmoment-55ma-leerlaufstrom-6v','Use the 0.65 mm shim and M1.6 × 4 mm mounting screws from the trial fit. Measure the load on the bolt.'],
  ['Waveshare29B','BerryBase','Waveshare 2.9″ (B) three-colour SPI e-paper display',1790,'34 in stock · 1–3 days','waveshare-2.9inch-epaper-modul-296x128-pixel-spi-interface-dreifarbig-va-1700-26-4mw','The 3C-EINKM-29 includes a driver board. Mount the assembly along the long edge of the phone and use 3.3 V SPI.'],
  ['BerryPerf','BerryBase','PBS-12X18 · single-sided perfboard, 2.54 mm pitch',190,'29 in stock · 1–3 days','lochrasterplatine-12x18cm-mit-einseitiger-kupferauflage','Cut the board to 74 × 94 mm. Space the four corner holes 69 × 88 mm apart. Orient the components toward the window and the solder joints toward the phone.'],
  ['EEMB803448','Amazon.de','EEMB 803448 · 1350 mAh lithium battery',948,'Listed in stock when checked','https://www.amazon.de/dp/B095VLH7HH','Mount the 3.7 V single-cell pouch battery separately in the lid. Check the JST connector pitch and polarity.'],
  ['LAFVINKit','Amazon.de','LAFVIN Raspberry Pi Pico starter kit',2299,'Listed in stock when checked','https://www.amazon.de/dp/B0DR8TJCGP','Use the Pico, jumper wires and USB cable. Keep the LCD1602, SG90 and solderless breadboard as spares.']
 ].map(([key,seller,title,cents,stock,link,note])=>({key,seller,title,cents,stock,url:seller==='BerryBase'?berry+link:link,note}));
 const monoDisplay={
  key:'Waveshare12956',seller:'Waveshare',title:'Waveshare 12956 · 2.9″ black-and-white SPI e-paper module',
  url:'https://www.waveshare.com/2.9inch-e-paper-module.htm',manualUrl:'https://www.waveshare.com/wiki/2.9inch_e-Paper_Module_Manual',
  cents:null,stock:'Check price, availability and shipping with Waveshare.',
  note:'296 × 128 pixels · 89.5 × 38 mm driver board · 66.89 × 29.05 mm active area. Use the supplied eight-wire SPI cable.'
 };
 // The lid variant is selected after this script loads.
 function perfboardCart(){
  if(window.CONFIG?.displayModule!==monoDisplay.key)return baseCartRows;
  return baseCartRows.map(r=>{
   if(r.key==='Waveshare29B')return monoDisplay;
   if(CONFIG.prototypeModel && CONFIG.tracks && r.key==='DFRobotFIT0302')
    return {...r,note:'Choose the bare terminal version. Check tab spacing before fitting the JST-PH tail PCB. Retain the 0.65 mm shim and studded saddle. Leave the two faceplate holes unused.'};
   if(r.key==='BerryPerf')return {...r,note:r.note.replace('toward the window','toward the lid')};
   return r;
  });
 }
 window.sliderCartPart=key=>perfboardCart().find(r=>r.key===key);
 const makeWorkshop=()=>[
  CONFIG.prototypeModel && CONFIG.tracks
   ? ['Display strips','Print two horizontal PETG strips, one lower (SPI plug) and one upper (flex ribbon). Tap the two Ø1.6 mm pilots on each strip M2 × 0.4. Fit four M2 × 6 mm low button-head screws (Ø3.8 × 1.1 mm heads) through the PCB. Attach both strips to the lid with four M2.5 × 8 mm countersunk screws.']
   : CONFIG.tracks?['Display tray','Print one PETG tray and tap the four Ø1.6 mm pilot holes for M2. Fasten the display with four M2 × 6 mm low button-head screws (Ø3.8 × 1.1 mm heads). Use four M2.5 × 8 mm countersunk screws through the ears to mount the tray inside the lid.']:['Clear window','Cut one 32.66 × 70.50 mm window from 0.60 mm clear polycarbonate. Use thin perimeter adhesive and removable insulating tape for the battery.'],
  ['Fasteners and insulation',CONFIG.tracks?`12 M2.5 hex nuts (4 ${CONFIG.prototypeModel?'for the two strips':'tray'}, 4 board, 4 drive), 4 low-head M2.5 board studs with 15 mm shanks and two custom studded plates. Use nuts 5 mm across flats and 2 mm thick. Retain the hinge, latch, cover and cam fasteners.`:'27 M2.5 screws. Countersunk lengths: 3 mm (4), 4 mm (8), 6 mm (2), 15 mm (4). Also use eight 6 mm low-head screws and one 2 mm flat-point set screw. Include two smooth Ø1.4 mm steel pivot pins. Check screw lengths in the model. Include a 0.65 mm shim, insulating sheet, short wires and solder.'],
  ...(CONFIG.tracks ? [['Optional spacing tests','Use four additional loose M2.5 nuts in the grooves. Remove them before turning the lid over.']] : []),
  CONFIG.tracks?['Drive mounts','Use the studded saddle and the offset guide plate with the two matching pocketed guides.']:['Lock and enclosure','Reuse the SlideLock 15 enclosure, hinges, hardware, bolt, bracket, cam and set screw. Make the new lid and four display clips from the model.'],
  ...(CONFIG.prototypeModel && CONFIG.tracks ? [
   ['Motor PCBs','Make one 0.8 mm motor tail PCB and one 1 mm controller adapter. Fit one S2B-PH-K-S side-entry header to each. Use four Ø0.60 mm tinned posts for the adapter. Fit C4 from the filtering list on the motor PCB (100 nF ceramic, 1206 surface mount).'],
   ['Removable motor lead','Use two PHR-2 housings, four SPH-002T-P0.5S contacts and two flexible 26 AWG wires. Label the plugs MOTOR and check pin order before connecting the driver.']
  ] : []),
  ['Magnet','Bond one Ø1.5 × 1.0 mm axially magnetized neodymium magnet into the cam. Check the trigger and release positions on the bench.'],
  ...slider15WireSupplies.map(([title,text])=>[title,CONFIG.prototypeModel && CONFIG.tracks && title==='Wire and connectors'?
   'Use 26 AWG stranded copper up to 1.3 mm overall for the removable motor lead. Use thin-wall wire up to 1 mm for the other runs. Keep the supplied display and battery cables. Verify connector pin order before applying power.':text])
 ];
 function showPerfboardCart(){
  const cartRows=perfboardCart(),displayUnpriced=cartRows.includes(monoDisplay);
  const workshop=makeWorkshop();
  const sums=Object.fromEntries(['BerryBase','Amazon.de'].map(seller=>[seller,cartRows.filter(r=>r.seller===seller).reduce((s,r)=>s+r.cents,0)]));
  const goods=sums.BerryBase+sums['Amazon.de'],known=goods+495;
  const heading=displayUnpriced?
    (cartRows.length-1)+' priced items · '+money(known)+' including BerryBase shipping. Add the Waveshare display and remaining shipping.':
    '7 items: '+money(goods)+', or '+money(known)+' including BerryBase shipping';
  panel.append(node('strong',heading),
    node('p','For delivery in Germany. BerryBase prices and stock were recorded from its listings, with €4.95 shipping. Amazon prices and stock were recorded from the cart. Check shipping at checkout. Additional supplies and fabricated parts are listed below.'));
  const exportButton=node('button','Export CSV');panel.append(exportButton);
  const storeKey='phone-lock-purchases:slider15';let checked={};
  try{checked=JSON.parse(localStorage.getItem(storeKey)||'{}')||{};}catch{}
  const sellers=new Set(cartRows.map(r=>r.seller));
  for(const seller of sellers){
   panel.append(node('h3',seller));
   if(seller in sums)panel.append(node('p',seller==='BerryBase'?'Items: '+money(sums[seller])+' + €4.95 shipping = '+money(sums[seller]+495):'Items: '+money(sums[seller])+', plus shipping at checkout'));
   const grid=node('div');grid.className='purchase-grid';panel.append(grid);
   for(const r of cartRows.filter(r=>r.seller===seller)){
    const card=node('article');card.className='purchase-tile';const body=node('div');body.className='purchase-body';card.append(body);
    const note=node('p',r.note);
    if(r.manualUrl){const manual=node('a','Module manual');manual.href=r.manualUrl;manual.target='_blank';manual.rel='noopener noreferrer';note.append(' ',manual);}
    body.append(node('h4',r.title),node('strong',r.cents==null?'Qty 1':'Qty 1 · '+money(r.cents)),node('p',r.stock),note);
    const actions=node('div');actions.className='purchase-actions';
    const label=node('label'),box=node('input');box.type='checkbox';box.checked=!!checked[r.key];
    box.onchange=()=>{checked[r.key]=box.checked;try{localStorage.setItem(storeKey,JSON.stringify(checked));}catch{}};
    label.append(box,node('span','Ready'));const link=node('a','View product');link.href=r.url;link.target='_blank';link.rel='noopener noreferrer';actions.append(label,link);
    body.append(actions);grid.append(card);
   }
  }
  panel.append(node('h3','Additional supplies and parts to make'));
  for(const [name,detail] of workshop)panel.append(node('p',name+' — '+detail));
  exportButton.onclick=()=>{
   const lines=[['Retailer','Item','Quantity','Price incl. tax','Stock or shipping','Link','Notes','Ready'],
    ...cartRows.map(r=>[r.seller,r.title,1,r.cents==null?'':money(r.cents),r.stock,r.url,r.manualUrl?r.note+' Manual '+r.manualUrl:r.note,checked[r.key]?'Yes':'No']),
    ['BerryBase','Shipping within Germany',1,'€4.95'],['BerryBase','Subtotal incl. shipping','',money(sums.BerryBase+495)],
    ['Amazon.de','Items subtotal','',money(sums['Amazon.de']),'Shipping calculated at checkout'],
    ['Total',displayUnpriced?'Priced items and BerryBase shipping':'Known total','',money(known),displayUnpriced?'Add Waveshare display, remaining shipping and additional supplies':'Add Amazon shipping and additional supplies'],
    ...workshop.map(([name,detail])=>['Supply or fabricate',name,'','','Quote needed','',detail])];
   const csv=lines.map(row=>row.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n');
   download('SlideLock-15-shopping-list.csv','\uFEFF'+csv,'text/csv;charset=utf-8');
  };
 }
 function rows(){
  const result=[],modules=new Set(),groups=new Map();
  for(const p of PARTS){
   const n=p.name;
   if(/^Lid(Lower|Upper)Ear/.test(n))continue;
   if(/^PhoneReference/.test(n)||n==='ElectronicsWiringReserve')continue;
   if(n==='ElectronicsRTCCell'){const i=purchaseInfoFor(p);result.push({...i,key:n,qty:'1',category:'Electronic modules',parts:[p]});continue;}
   if(p.purchasedModule){if(modules.has(p.purchasedModule))continue;modules.add(p.purchasedModule);const i=purchaseInfoFor(p);result.push({...i,key:p.purchasedModule,qty:'1',category:'Electronic modules',parts:PARTS.filter(x=>x.purchasedModule===p.purchasedModule&&x.name!=='ElectronicsRTCCell')});continue;}
   if(n==='ElectronicsOLEDPlug'||/^ElectronicsOLEDWire/.test(n)){if(!groups.has('oledCable'))groups.set('oledCable',{...purchaseInfoFor({name:'ElectronicsOLEDPlug'}),key:'oledCable',qty:'1 set · included with display',category:'Cables and supplies',parts:[]});groups.get('oledCable').parts.push(p);continue;}
   const motor=/^(MotorBody|MotorGearbox|MotorOutputShaft|LockMotor)|^LockRotorBearing/.test(n);
   const route=manufacturingRouteFor(p),key=motor?'motor':/^ElectronicsUSBService/.test(n)?'usbService':/Harness/.test(n)?n:n.replace(/\d+$/,'');
   if(!groups.has(key)){
    const info=purchaseInfoFor(p),hardware=/Screw|Insert/.test(n),custom=!motor&&!['buy','wire'].includes(route);
    groups.set(key,{...info,key,title:motor?'Micro gearmotor assembly':key==='usbService'?'Micro-USB data extension cable assembly':partLabel(p).replace(/\s*\d+$/,''),qty:'',category:hardware?'Screws and inserts':custom?'Printed and machined parts':motor?'Motor and transmission':'Cables and supplies',status:custom?'Fabricate · process to be confirmed':hardware?'Check head style, length and fit':info.status,note:custom?'Make to the current CAD model. Confirm the material and process. The bounding box gives overall dimensions only.':info.note,url:custom?'':info.url,parts:[],motor});
   }
   groups.get(key).parts.push(p);
  }
  for(const r of groups.values()){if(!r.qty)r.qty=r.motor||r.key==='usbService'?'1 set':r.parts.length+' units';result.push(r);}
  const approved=new Set(['PicoRP2040','Adafruit3013','Adafruit4755','AkygaAKY0638','Pololu2990','Waveshare14657','ElectronicsRTCCell']);
  const direct=result.filter(r=>approved.has(r.key));
  if(CONFIG.version==='slider15'&&PARTS.some(p=>p.name==='MotorBody'))direct.push({key:'motor',title:'Pololu 992 · 100:1 LP 6 V gearmotor',qty:'1 set',category:'Motor and transmission',...purchaseInfoFor({name:'MotorBody'}),parts:PARTS.filter(p=>['MotorBody','MotorGearbox','MotorOutputShaft'].includes(p.name))});
  const sellers={'www.conrad.de':'Conrad','eckstein-shop.de':'Eckstein','paradisetronic.com':'Paradisetronic','www.welectron.com':'Welectron'};
  return direct.map(r=>({...r,seller:sellers[new URL(r.url).hostname]}));
 }
 window.showPurchaseList=show=>{
  panel.hidden=!show;if(!show)return;panel.replaceChildren();
  panel.append(node('h2','Shopping list'));
  if(CONFIG.layoutRevision==='InvertedPerf29'){showPerfboardCart();return;}
  const data=rows(),key='phone-lock-purchases:'+CONFIG.version;let checked={};try{checked=JSON.parse(localStorage.getItem(key)||'{}');}catch{}
  const actions=node('div');actions.className='playrow';const exportButton=node('button','Export CSV');actions.append(exportButton);panel.append(actions);
  const sellers=[...new Set(data.map(r=>r.seller))];
  const quoted=CONFIG.version==='slider15' && data.length>0 && data.every(r=>prices[r.key] && parcel[r.seller]!==undefined);
  const goods=list=>list.reduce((sum,r)=>sum+prices[r.key][0],0);
  const shipping=quoted?sellers.reduce((sum,seller)=>sum+parcel[seller],0):0;
  const orderTotals=quoted?sellers.map(seller=>{
   const subtotal=goods(data.filter(r=>r.seller===seller));
   return [seller,'Retailer total','Items: '+money(subtotal),'Shipping within Germany: '+money(parcel[seller]),money(subtotal+parcel[seller])];
  }):[];
  if(quoted){
   panel.append(node('strong','Estimated kit total from '+money(goods(data)+shipping)+' across '+sellers.length+' retailers'));
   panel.append(node('p','Items: '+money(goods(data))+' incl. tax, plus shipping within Germany from '+money(shipping)+'. Prices checked 18 November 2026 for one of each item. Confirm Eckstein shipping at checkout.'));
  }
  exportButton.onclick=()=>{const csv=[['German distributor','Category','Item','Quantity','Status','Notes','Purchase link','Ready','Unit price incl. tax','Stock / lead time'],...data.map(r=>[r.seller,r.category,r.title,r.qty,r.status,r.note,r.url,checked[r.key]?'Yes':'No',quoted?money(prices[r.key][0]):'',quoted?prices[r.key][1]:'']),...orderTotals,...(quoted?[['Estimated minimum kit total',money(goods(data)+shipping),'2026-11-18']]:[])].map(row=>row.map(v=>'"'+String(v||'').replace(/"/g,'""')+'"').join(',')).join('\r\n');const url=URL.createObjectURL(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'})),a=node('a');a.href=url;a.download=CONFIG.version+'-shopping-list.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  if(!data.length)panel.append(node('p','This version has no purchasing entries with a selected part number.'));
  for(const seller of new Set(data.map(r=>r.seller))){
   const list=data.filter(r=>r.seller===seller);if(!list.length)continue;panel.append(node('h3',seller));
   if(quoted)panel.append(node('p','Items: '+money(goods(list))+' + shipping '+money(parcel[seller])+' = '+money(goods(list)+parcel[seller])+(seller==='Eckstein'?' minimum':'')));
   const grid=node('div');grid.className='purchase-grid';panel.append(grid);
   for(const r of list){
    const card=node('article');card.className='purchase-tile';
    const picture=node('div');picture.className='purchase-picture';
    const image=node('img');image.src='assets/products/'+r.key+'.png?v=2';image.alt=r.title+' · retailer photo';image.loading='lazy';image.width=480;image.height=360;picture.append(image);card.append(picture);
    const body=node('div');body.className='purchase-body';body.append(node('h4',r.title));
    const meta=node('div');meta.className='purchase-meta';meta.append(node('strong',r.qty));
    const status=node('span',r.status.startsWith('Selected')?'Model selected':r.status.includes('Included')?'Included with display':r.category==='Printed and machined parts'?'Fabricate':'Selection pending');status.className='purchase-status';meta.append(status);body.append(meta);
    if(quoted)body.append(node('p',money(prices[r.key][0])+' · '+prices[r.key][1]));
    const label=node('label'),box=node('input');box.type='checkbox';box.checked=!!checked[r.key];box.setAttribute('aria-label','Ready: '+r.title);box.onchange=()=>{checked[r.key]=box.checked;try{localStorage.setItem(key,JSON.stringify(checked));}catch{}};label.append(box,node('span','Ready'));
    const controls=node('div');controls.className='purchase-actions';controls.append(label);
    if(r.url){const a=node('a',r.status.includes('Catalogue')?'View options':'View product');a.href=r.url;a.target='_blank';a.rel='noopener noreferrer';controls.append(a);}else controls.append(node('span','Make from CAD'));body.append(controls);
    const detail=node('details');detail.append(node('summary','Product details'),node('p',r.note),node('p','Quantities are per device. Photos come from the retailers. Check current pricing, stock and delivery on each product page. Verify the selected parts fit the assembled device.'),node('p',r.parts.map(partLabel).join('、')));body.append(detail);card.append(body);grid.append(card);
   }
  }
 };
})();

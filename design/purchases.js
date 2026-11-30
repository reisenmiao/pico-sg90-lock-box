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
 const cartRows=[
  ['Adafruit6092','BerryBase','Adafruit BQ25185 · 6092, 3.3 V buck',960,'66 in stock · 1–3 days','adafruit-bq25185-usb-dc-solar-ladeplatine-3.3v-buck-board-5-18v-eingang-1a-ladestrom','The selected charger defaults to 1 A and can be configured for 500 mA. Check the battery specifications and connector polarity first.'],
  ['Pololu2135','BerryBase','Pololu DRV8835 · 2135',590,'49 in stock · 1–3 days','pololu-drv8835-motortreiber-fuer-2-motoren','One H-bridge drives the motor in both directions. Mount the board low in the enclosure.'],
  ['DFRobotFIT0302','BerryBase','DFRobot FIT0302 · 30:1 DC gearmotor',660,'4 in stock · 1–3 days','dfrobot-micro-metal-gearmotor-30-1-700rpm-1.2kgcm-drehmoment-55ma-leerlaufstrom-6v','Use the 0.65 mm shim and M1.6 × 4 mm mounting screws from the trial fit. Measure the load on the bolt.'],
  ['Waveshare29B','BerryBase','Waveshare 2.9″ (B) three-colour SPI e-paper display',1790,'34 in stock · 1–3 days','waveshare-2.9inch-epaper-modul-296x128-pixel-spi-interface-dreifarbig-va-1700-26-4mw','The 3C-EINKM-29 includes a driver board. Mount the assembly along the long edge of the phone and use 3.3 V SPI.'],
  ['BerryPerf','BerryBase','PBS-12X18 · single-sided perfboard, 2.54 mm pitch',190,'29 in stock · 1–3 days','lochrasterplatine-12x18cm-mit-einseitiger-kupferauflage','Cut the board to 74 × 94 mm. Space the four corner holes 69 × 88 mm apart. Orient the components toward the window and the solder joints toward the phone.'],
  ['EEMB803448','Amazon.de','EEMB 803448 · 1350 mAh lithium battery',948,'Listed in stock when checked','https://www.amazon.de/dp/B095VLH7HH','Mount the 3.7 V single-cell pouch battery separately in the lid. Check the JST connector pitch and polarity.'],
  ['LAFVINKit','Amazon.de','LAFVIN Raspberry Pi Pico starter kit',2299,'Listed in stock when checked','https://www.amazon.de/dp/B0DR8TJCGP','Use the Pico, jumper wires and USB cable. Keep the LCD1602, SG90 and solderless breadboard as spares.']
 ].map(([key,seller,title,cents,stock,link,note])=>({key,seller,title,cents,stock,url:seller==='BerryBase'?berry+link:link,note}));
 window.sliderCartPart=key=>cartRows.find(r=>r.key===key);
 const workshop=[
  ['Clear window','Cut one 32.66 × 70.50 mm window from 0.60 mm clear polycarbonate. Use thin perimeter adhesive and removable insulating tape for the battery.'],
  ['Fasteners and insulation','Eight M2 × 4 mm screws (four each for the perfboard and display clips), two M1.6 × 4 mm motor screws, a 0.65 mm shim, insulating sheet, short wires and solder.'],
  ['Lock and enclosure','Reuse the SlideLock 15 enclosure, hinges, hardware, bolt, bracket, cam and set screw. Make the new lid and four display clips from the model.'],
  ['Magnet','Bond one Ø1.5 × 1.0 mm axially magnetized neodymium magnet into the cam. Check the trigger and release positions on the bench.'],
  ...slider15WireSupplies
 ];
 function showPerfboardCart(){
  const sums=Object.fromEntries(['BerryBase','Amazon.de'].map(seller=>[seller,cartRows.filter(r=>r.seller===seller).reduce((s,r)=>s+r.cents,0)]));
  const goods=sums.BerryBase+sums['Amazon.de'],known=goods+495;
  panel.append(node('strong','7 items: '+money(goods)+', or '+money(known)+' including BerryBase shipping'),
    node('p','For delivery in Germany. BerryBase prices and stock were recorded from its listings, with €4.95 shipping. Amazon prices and stock were recorded from the cart. Check shipping at checkout. Additional supplies and fabricated parts are listed below.'));
  const exportButton=node('button','Export CSV');panel.append(exportButton);
  const storeKey='phone-lock-purchases:slider15';let checked={};
  try{checked=JSON.parse(localStorage.getItem(storeKey)||'{}')||{};}catch{}
  for(const seller of Object.keys(sums)){
   panel.append(node('h3',seller),node('p',seller==='BerryBase'?'Items: '+money(sums[seller])+' + €4.95 shipping = '+money(sums[seller]+495):'Items: '+money(sums[seller])+', plus shipping at checkout'));
   const grid=node('div');grid.className='purchase-grid';panel.append(grid);
   for(const r of cartRows.filter(r=>r.seller===seller)){
    const card=node('article');card.className='purchase-tile';const body=node('div');body.className='purchase-body';card.append(body);
    body.append(node('h4',r.title),node('strong','Qty 1 · '+money(r.cents)),node('p',r.stock),node('p',r.note));
    const actions=node('div');actions.className='purchase-actions';
    const label=node('label'),box=node('input');box.type='checkbox';box.checked=!!checked[r.key];
    box.onchange=()=>{checked[r.key]=box.checked;try{localStorage.setItem(storeKey,JSON.stringify(checked));}catch{}};
    label.append(box,node('span','Ready'));const link=node('a','View product');link.href=r.url;link.target='_blank';link.rel='noopener noreferrer';actions.append(label,link);body.append(actions);grid.append(card);
   }
  }
  panel.append(node('h3','Additional supplies and parts to make'));
  for(const [name,detail] of workshop)panel.append(node('p',name+' — '+detail));
  exportButton.onclick=()=>{
   const lines=[['Retailer','Item','Quantity','Price incl. tax','Stock or shipping','Link','Notes','Ready'],
    ...cartRows.map(r=>[r.seller,r.title,1,money(r.cents),r.stock,r.url,r.note,checked[r.key]?'Yes':'No']),
    ['BerryBase','Shipping within Germany',1,'€4.95'],['BerryBase','Subtotal incl. shipping','',money(sums.BerryBase+495)],
    ['Amazon.de','Items subtotal','',money(sums['Amazon.de']),'Shipping calculated at checkout'],
    ['Total','Known total','',money(known),'Add Amazon shipping and additional supplies'],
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

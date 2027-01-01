/* Educational process animations: actual part mesh, schematic equipment, no CAM. */
(()=>{
'use strict';
const el=id=>document.getElementById(id),canvas=el('craftCanvas'),ctx=canvas.getContext('2d');
const routes={
 polycarbonate:{machine:'Sheet cutting and assembly',material:'0.60 mm Transparent polycarbonate (PC)',steps:[['Line','Press Transparency Window CAD The contours are positioned on the protective film, keeping the perimeter to the edge. '],['Cut','When you support a thin piece, pull out the rectangular shape and lighten the edges. '],['Try','Put it in the steps from the top side of the cap to confirm that edges are flat and windows are full displaying a valid display area. '],['Paste','Stick around. Keep the tape out of the display. Close the lid and recheck the glass clearance. ']],note:'The nominal gap between the window and glass in the model is: 0.40 mm. The adhesive thickness and window deflection affect clearance. '},
 liner:{machine:'CNC knife/router + drill',material:'0.8 mm polycarbonate sheet',steps:[['Cut','Press STEP Exterior Decoration PC Thin, without metallic laser cutting parameters. '],['Drilling','Four 1.8mm Hole, light head down 3.2mm. '],['To the stings','Fix the edges and holes, without leaving a sharp edge to contact your phone. '],['Install','Use four M1.6×4 screws. Trial-fit the parts, tighten gently and check for trapped wires. ']],note:'Smash is only for insulation and protection, not for sled load. '},
 print:{machine:'FDM 3D printer',material:'PETG prototype',steps:[['Prepare','Orient the CAD mesh in a slicer; review overhangs, supports and mating faces.'],['Build','The nozzle deposits successive layers. This is a layer-reveal illustration, not a sliced toolpath.'],['Finish','Let the part cool; remove supports and deburr. Ream critical holes only to a reviewed drawing.'],['Inspect','Check fit, warping and hinge/slider clearance before assembly.']],note:'Proposed low-volume printing route. Slicer settings, build orientation and strength need a physical trial.'},
 mill:{machine:'3-axis CNC mill',material:'Stock material to confirm',steps:[['Fixture','Choose stock and datum faces. Design clamping and check tool access.'],['Machine','Rough pockets, then finish contours and holes. Multiple setups may be needed.'],['Finish','Deburr edges and inspect machined surfaces; preserve functional slot radii.'],['Inspect','Measure mating dimensions, hole positions and clearances against the approved drawing.']],note:'Illustrative milling route. No validated stock allowance, cutter diameter, feeds, speeds or collision-free toolpath.'},
 acrylic:{machine:'CNC router',material:'PMMA acrylic stock',steps:[['Fixture','Select acrylic stock, protect visible faces and support it without distortion.'],['Machine','Machine pockets, outline and holes using an acrylic-compatible cutter and fixture.'],['Finish','Deburr and polish appropriate visible surfaces; protect dimensional features.'],['Inspect','Inspect transparency, cracking, hole positions and fit.']],note:'The ClearView Rotary Lock material is an appearance concept. Integral ears and deep features require tool-access and multi-setup review.'},
 sheet:{machine:'Laser cutting + deburring',material:'Metal sheet, grade to confirm',steps:[['Nest','Prepare a reviewed 2D profile with slot and hole geometry; select sheet thickness.'],['Cut','Cut the outline and openings. Shown beam motion is symbolic, not the part contour.'],['Finish','Remove burrs and inspect cut taper; finish critical sliding surfaces if required.'],['Inspect','Measure thickness, flatness, slot width and engagement. Trial-fit with the guide and keeper.']],note:'Candidate sheet process for planar metal features. Small openings may require milling or wire EDM; confirm capability and tolerances.'},
 turn:{machine:'Lathe + drill',material:'Metal bar',steps:[['Clamp','Select bar stock and hold it securely in an appropriate chuck or collet.'],['Turn','Face and turn cylindrical diameters; add holes or secondary features in another setup.'],['Part off','Part off, deburr and finish the ends to the drawing.'],['Inspect','Measure diameter, length, concentricity and fit.']],note:'Candidate route for pins/axles/spacers. Prefer standard dowels or standoffs where possible; no cutting parameters are specified.'},
 gear:{machine:'Precision gear machining',material:'Supplier-selected gear material',steps:[['Specify','Confirm module, pressure angle, tooth count, bore and mating gears.'],['Produce','Commission a gear supplier; select hobbing, shaping or another qualified process for the geometry.'],['Finish','Finish the bore and hub as required; remove burrs without changing tooth form.'],['Inspect','Check runout, backlash and mating contact before installing.']],note:'Custom nominal gear geometry. Compound gears and small teeth need a supplier review; this is not a validated gear-cutting setup.'},
 pcb:{machine:'PCB fabrication + SMT line',material:'FR-4 board + specified components',steps:[['Design','Complete schematic, PCB layout, BOM and manufacturing files. The current CAD board is only an envelope.'],['Fabricate','A PCB supplier fabricates and electrically checks the bare board.'],['Populate','Apply solder paste, place components and reflow according to the actual BOM and process.'],['Test','Inspect joints, perform electrical tests, then load and verify firmware.']],note:'Board fabrication and SMT are separate production stages. Gerbers, circuit design and firmware are not provided by this model.'},
 wire:{machine:'Wire stripper + crimp tool',material:'Specified insulated wire',steps:[['Specify','Choose gauge, insulation, connector and routing from a completed electrical design.'],['Prepare','Cut to measured route length plus service allowance, then strip to terminal requirements.'],['Terminate','Crimp with the terminal-specific tool, or solder only where the connection design requires it.'],['Test','Check continuity, polarity, retention and strain relief before connecting power.']],note:'Wire paths are CAD envelopes. Do not derive harness length or current rating from the animation alone.'},
 buy:{machine:'Assembly bench',material:'Purchased component',steps:[['Specify','Select a compatible supplier part using the required dimensions and electrical/mechanical ratings.'],['Receive','Check the actual component against its datasheet and inspect for damage.'],['Install','Fit the component using the intended mounting and connection method.'],['Verify','Check clearance, orientation and relevant functional behavior in the assembly.']],note:'Purchase and assembly guide: this component is not proposed for in-house fabrication.'},
 reference:{machine:'Inspection bench',material:'Reference envelope only',steps:[['Identify','This object represents a purchased device or an internal component envelope.'],['Compare','Compare with a real supplier drawing or device.'],['Fit','Check space, access and interface clearance in the enclosure.'],['Review','Replace nominal geometry when the actual component is selected.']],note:'Reference geometry only; no fabrication process is implied.'}
};
routes.motorPCB={
 machine:'PCB fabrication and hand soldering',material:'Two-layer FR-4 · plated through holes',
 steps:[
  ['Check','Open the board file and compare the hole pattern to the actual motor tabs or perfboard grid. Check the header orientation.'],
  ['Fabricate','Use the matching Gerber and drill files. Specify 0.8 mm for the motor board and 1 mm for the controller adapter.'],
  ['Populate','Solder one side-entry JST-PH header per board. Fit C4 on the motor board and the four mounting posts on the controller adapter.'],
  ['Test','With the driver disconnected, check that each pin reaches its intended terminal and that the two paths are isolated before fitting the motor.']
 ],
 note:'Find both board packages under Wiring. Keep solder clear of the battery and support each board while plugging in the lead.'
};
function routeFor(p){const n=p.name,slider=CONFIG.driveType==='slider';
 if(CONFIG.layoutRevision==='InvertedPerf29'){
  if(CONFIG.prototypeModel && CONFIG.tracks && /^(MotorTailPCB|ElectronicsMotorPH)$/.test(n))return 'motorPCB';
  if(CONFIG.directMounts && /Screw|TestNut|TopNut|DisplayTrackNut|BoardStud/.test(n))return 'buy';
  if(n==='ClearWindow')return 'polycarbonate';
  if(n.startsWith('BatteryMountPad')||n==='BatteryPlugReserve')return 'reference';
  if(n==='MotorShim'||n==='MotorSaddle')return 'mill';
 }
 if(slider&&n==='InnerCoverPanel')return 'liner';
 if(slider&&/^(PositionSensor[12]|CamMagnet)$/.test(n))return 'reference';
 if(p.purchasedModule)return 'buy';
 if(/^ElectronicsCarrierInsert/.test(n))return 'buy';
 if(n==='BatteryInsulation')return 'print';
 if(n.startsWith('BatteryAdapter'))return 'wire';
 if(/^ElectronicsUSBService/.test(n))return n.endsWith('Cable')?'wire':'buy';
 if(n==='ElectronicsOLEDPlug')return 'buy';
 if(/^ElectronicsOLED/.test(n))return 'wire';
 if(n==='ElectronicsWiringReserve'||n==='ElectronicsInlineFuse')return 'reference';
 if(/^Electronics(BlockingDiode|DiodeBand|OutputPlug|MotorTerminal)/.test(n))return 'buy';
 if(n==='ElectronicsProtectionLeads')return 'wire';
 if(/Harness/.test(n))return 'wire';
 if(/Battery(NTC|Strap|Insulation)|Electronics(Retainer|RTCPad)/.test(n))return 'buy';
 if(/PhoneReference|DriverEnvelope/.test(n))return 'reference';
 if(/Wire/.test(n))return 'wire';
 if(/PCB$/.test(n))return 'pcb';
 if(/Hinge.*Insert|Screw|BatteryAAA|BatteryContact|Connector|DisplayReference|DisplayFFC$|DisplaySwitch|Controller|Electronics(MCU|MotorDriver|Power|BatteryReference)|PositionSensor|CamMagnet|LockMotor(Magnet|Coil|Armature|Commutator|Brush)|LockRotorBearing/.test(n))return 'buy';
 if(/^(MotorBody|MotorGearbox|MotorOutputShaft|LockMotorCan|LockMotorFrontCap|LockMotorRearCap|LockMotorShaft)$/.test(n))return 'buy';
 if(/^LockGear(A|B|Output)$/.test(n))return 'gear';
 if(/Axle|PinA|EccentricPin|Standoff|LockBolt/.test(n))return 'turn';
 if(slider&&['LockSlider','LockHead','LockGuideTrack'].includes(n))return 'mill';
 if(/LockSlider|LockRotaryLatch/.test(n))return 'sheet';
 if(/ClearWindow/.test(n)||(!slider&&/ShellFit|InnerCoverPanel|Ear/.test(n)))return 'acrylic';
 if(/LockKeeper|DriveCam|LockAngleStop|LockGearCarrierPlate/.test(n))return 'mill';
 return 'print';
}
window.manufacturingRouteFor=routeFor;
// Supplier pages checked 2026-11-12. No live price/stock promise.
const purchaseModules={
 Waveshare14657:['Waveshare 14657 · 0.91″ OLED / SSD1306','https://eckstein-shop.de/WaveShare091inchOLEDDisplayModule128x32forArduino2FRaspberryPi','Purchase complete screen module, attached PH2.0 Four cores. 3.3V, GND, SDA, SCL; No buttons. '],
 Waveshare13890:['Waveshare 1.3inch OLED HAT · 13890','https://www.welectron.com/Waveshare-13890-13inch-OLED-HAT','Acquisition of screens, three buttons, rollers and plug-in packages without repurchase of internal devices. '],
 PicoRP2040:['Raspberry Pi Pico · RP2040 No syringe','https://www.conrad.de/de/p/raspberry-pi-pico-mikrocontroller-rp-pico-2348726.html','Buy a complete piece Pico; Chip, USB and solder pads are included on the board. Don’t choose Pico H or Pico 2 Replace Current Model. '],
 Adafruit3013:['Adafruit DS3231 RTC · 3013','https://paradisetronic.com/products/adafruit-ds3231-praezisions-echtzeituhr-rtc-breakout-board','Full RTC modules; back-up CR1220 Check the battery packing list separately. '],
 Adafruit4755:['Adafruit BQ24074 Charger board · 4755','https://eckstein-shop.de/AdafruitUniversalUSB2FDC2FSolarLithiumIon2FPolymercharger','Full module purchase. The current layout needs to be removed from idle DC Round hole, hold on USB-C; Set the charging current according to the circuit design before installation. '],
 Pololu2990:['Pololu DRV8838 Motor driver board · 2990','https://eckstein-shop.de/PololuDRV8838SingleBrushedDCMotorDriverCarrier','Purchase of whole panel, not a single internal drive chip; current layout does not contain syringes. '],
 AkygaAKY0638:['Akyga AKY0638 · LP603450 / 1200mAh','https://www.conrad.de/de/p/akyga-lp603450-akkupack-x-spezial-akku-lipo-3-7-v-1200-mah-3385850.html','3.7V']
};
function purchaseInfoFor(p){
 const n=p.name,entry=(title,url,note,status='To be Selected / Reference commodities')=>({title,url,note,status});
 if(CONFIG.layoutRevision==='InvertedPerf29'){
  if(CONFIG.directMounts && /Screw|TestNut|TopNut|DisplayTrackNut|BoardStud/.test(n))return entry(p.title,CONFIG.nativePath,p.role,'Prototype specification · view CAD');
  const item=window.sliderCartPart?.(p.purchasedModule);
  if(item?.key==='Waveshare12956' && n!=='DisplayEPaper29')return entry(item.title,item.url,'Order the complete display once. '+item.note,'Included with display');
  if(item)return entry(item.title,item.url,item.note,'Selected model');
  if(/^MotorFaceScrew/.test(n))return entry('M1.6×4 Motor faceplate screw','https://www.conrad.de/de/search.html?search=M1.6x4','Two each. Complement 0.65 mm The gasket, physically confirm the screw depth by electric. ','Selected specification');
 }
 if(CONFIG.version==='slider15'&&['MotorBody','MotorGearbox','MotorOutputShaft'].includes(n))return entry('Pololu 992 · 100:1 Micro Metal Gearmotor LP 6V','https://eckstein-shop.de/Pololu-1001-Micro-Metal-Gearmotor-LP-6V-brushed-DC-motor','Sample type: fuselage 10×12×26mm, 3mm D Axis Length 9mm; CAD Officially used 9mm D Axes, metal wheel blinding and top-lined. 6V Empty 130rpm; Test thrust and startup at the lithium battery operating voltage. ','Selected model / Sample Test');
 if(n==='ElectronicsOLEDPlug')return entry('Waveshare 14657 Attach PH2.0 Four cores','https://eckstein-shop.de/WaveShare091inchOLEDDisplayModule128x32forArduino2FRaspberryPi','Use modules to attach plug-in lines; check wiring and polarity, not only by line colour. ','Included with display');
 if(/^ElectronicsUSBService/.test(n))return entry('USB Interface & Line Selection','https://www.conrad.de/de/search.html?search=Micro%20USB%20Verlaengerung','It’s a compact type Micro-USB Data extension package, no matching goods found and confirmed; data must be supported by model spatially calibrated interfaces and liner dimensions to determine fixed mode. ','To be Selected / List of suppliers');
 if(n==='ElectronicsRTCCell')return entry('CR1220 Battery backup','https://www.conrad.de/de/p/varta-knopfzelle-cr1220-3-v-1-st-35-mah-lithium-lithium-coin-cr1220-bli-1-650960.html','separately purchased, non-rechargeable backup battery. Its inclusion in RTC It’s all taken as a copy of the board. ','Selected specification');
 if(purchaseModules[p.purchasedModule])return entry(...purchaseModules[p.purchasedModule],'Selected model');
 if(/Hinge.*Insert/.test(n))return entry('ruthex M2 Brass insert · RX-M2x4','https://www.ruthex.de/collections/gewindeeinsatze/products/ruthex-gewindeeinsatz-m2-70-stuck-rx-m2x4-messing-gewindebuchsen','Quantity of reference commodities 4 mm; The hinge uses a short blind bore. Check insert length and outside diameter and the remaining wall thickness before selecting a replacement. ');
 if(n==='CamSetScrew')return entry('M2×2 Flat-point set screw','https://www.conrad.de/de/search.html?search=M2x2','Specifications are designed and required to be reconciled by the vendor M2×2 Flat-point set screw. ','Goods to be verified');
 if(CONFIG.version==='slider15'&&/^DisplayMountScrew[12]$/.test(n))return entry('M2×2.5 OLED Retaining frame screw','https://www.conrad.de/de/search.html?search=M2x2.5','Two. Secure from the inside OLED Pressure frame to circuit bottom. ','Goods to be verified');
 if(CONFIG.version==='slider15'&&/^MountScrew[12]$/.test(n))return entry('M1.6×5 Motor bracket mounting screw','https://www.conrad.de/de/search.html?search=M1.6x5','Hand-tap the blind hole in the lid. Designed thread engagement 1.7 mm. ','Goods to be verified');
 if(/^MountScrew[34]$/.test(n)&&/M2 x 14/i.test(p.title||''))return entry('M2×14 Countersunk screws','https://www.conrad.de/de/search.html?search=M2x14','Insert each screw from the inside through the slotted plate and guide bracket into the insert in the lid. We’ll share two. ','Goods to be verified');
 if(/^MountScrew[34]$/.test(n)&&['ClosedSidewall-XY-v3','InwardRegular-XY-v4'].includes(CFG.lockRevision))return entry('M2×12 Bracket mounting screw','https://www.conrad.de/de/search.html?search=M2x12','Short M2 Brass insert. Check head style, part number and fastening strength. ','Goods to be verified');
 if(/^MountScrew[34]$/.test(n)&&CFG.lockRevision==='SidewallKeyhole-Y8-v2')return entry('M1.6×12 Guide rail mounting screw','https://www.conrad.de/de/search.html?search=M1.6x12','8 mm Process tracks use long fixed columns; one per location, nominal topsteve 1.7 mm. Specific commodities and tightness to be checked. ','Goods to be verified');
 if(/^MotorFaceScrew/.test(n))return entry('M1.6×3 Motor mounting screws','https://www.conrad.de/de/search.html?search=M1.6x3','Two in the front end, nominal spin 1.1mm; Physical confirmation of length and head size. ','Goods to be verified');
 if(/Screw/.test(n))return entry('M2×4 Countersunk screws','https://www.conrad.de/de/search.html?search=Senkschraube%20M2x4','As & Only M2×4 Candidate countersunk screw. The headers of screens, observation windows and trays are different in size from the selected widgets and not fully usable. ');
 if(/^(MotorBody|MotorGearbox|MotorOutputShaft|LockMotor)/.test(n)||n==='LockRotorBearing')return entry('Pololu Mini-reducing power series','https://exp-tech.de/search?q=Micro+Metal+Gearmotor','Selected catalogues: electric generators, speed-reducing boxes and output axes to be purchased in groups. Voltage, stall current, torque, gear ratio and mounting dimensions are still to be specified. Replacement compatibility is unverified. ','To be Selected / List of suppliers');
 if(/PositionSensor/.test(n))return entry('Adafruit Magnetic Position Sensor Directory','https://www.conrad.de/de/search.html?search=Hallsensor','Check operating voltage, output type, magnetic polarity and sensing distance before choosing the sensor. ','To be Selected / List of suppliers');
 if(n==='CamMagnet')return entry('Magnetic Selection Directory','https://supermagnetic.de/neodym-magnete/quadermagnete/','Press CAD Size, sensor trigger distance and magnetic orientation selection. ','To be Selected / List of suppliers');
 if(n==='BatteryNTC')return entry('10kΩ NTC · German Selection Directory','https://www.conrad.de/de/search.html?search=NTC%2010k%20B3950','Candidates B3950; Verify the resistance curve and temperature thresholds required by the charger. Selection by 10kΩ Replace. ');
 if(/BatteryStrap|ElectronicsRetainer/.test(n))return entry('VELCRO ONE-WRAP Fixed belt','https://www.conrad.de/de/search.html?search=VELCRO%20ONE-WRAP','Plot wide distribution after purchase; thickness, temperature-resilient and battery surplus needs physical confirmation without pressing the core. ');
 if(/BatteryInsulation|ElectronicsRTCPad/.test(n))return entry('Polyamide insulation tape · German Selection Directory','https://www.conrad.de/de/search.html?search=Polyimid%20Klebeband','Candidate insulating material only. Select a separate mounting pad with the thickness and cushioning shown in the model. ');
 return entry('Directory of electronic components suppliers','https://www.conrad.de/','This part is still conceptually in place and has not yet been identified as a match. This link is used for the type selection, not a model that can be replaced by a direct lower order. ','To be Selected / List of suppliers');
}
window.purchaseInfoFor=purchaseInfoFor;
const purchaseBox=document.createElement('section');purchaseBox.id='craftPurchase';purchaseBox.className='purchase-card';purchaseBox.setAttribute('aria-label','Source of purchase');el('craftMachine').after(purchaseBox);
function showPurchase(p){
 purchaseBox.replaceChildren();purchaseBox.hidden=routeFor(p)!=='buy';if(purchaseBox.hidden)return;
 const info=purchaseInfoFor(p),heading=document.createElement('strong'),link=document.createElement('a'),note=document.createElement('p'),stamp=document.createElement('small');
 heading.textContent='Source of purchase · '+info.status;link.textContent=info.title+' ↗';link.href=info.url;link.target='_blank';link.rel='noopener noreferrer';note.textContent=info.note;stamp.textContent='Price, stock and distribution according to commercial page';purchaseBox.append(heading,link,note,stamp);
}
let part=PARTS[0],route=routes[routeFor(part)],time=0,run=false,last=0,triangles=[];
function text(t,x,y,size=15,color='#29483c'){ctx.fillStyle=color;ctx.font=`${size}px system-ui`;ctx.fillText(t,x,y);}
function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
function line(x,y,a,b,color='#718a80',width=3){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke();}
function prep(){const vs=part.vertices.map(v=>[v[0]*.82-v[1]*.57,-v[2]*.9+v[0]*.23+v[1]*.33,v[0]*.3+v[1]*.5+v[2]*.4]);let lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];for(const v of vs)for(let i=0;i<2;i++){lo[i]=Math.min(lo[i],v[i]);hi[i]=Math.max(hi[i],v[i]);}const scale=Math.min(295/Math.max(hi[0]-lo[0],1),205/Math.max(hi[1]-lo[1],1));triangles=part.faces.map((f,i)=>({points:f.map(j=>[650+(vs[j][0]-(lo[0]+hi[0])/2)*scale,230+(vs[j][1]-(lo[1]+hi[1])/2)*scale]),depth:f.reduce((a,j)=>a+vs[j][2],0),color:part.colors[i]||[.4,.6,.5]})).sort((a,b)=>a.depth-b.depth);}
function mesh(alpha=1){ctx.save();ctx.globalAlpha=alpha;for(const f of triangles){ctx.beginPath();f.points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fillStyle='rgb('+f.color.map(c=>Math.round(c*230)).join(',')+')';ctx.fill();}ctx.restore();}
function draw(){if(!ctx)return;const stage=Math.min(3,Math.floor(time/5)),u=(time-stage*5)/5,key=routeFor(part),moving=stage===1;
 ctx.clearRect(0,0,900,420);rect(0,0,900,420,'#e6ebe2');rect(18,18,405,365,'#f7f9f4');rect(438,18,444,365,'#f7f9f4');text('EQUIPMENT',38,48,16);text('ACTUAL CAD PART',458,48,16);text(part.name.length>35?part.name.slice(0,34)+'…':part.name,458,73,13);text('STEP '+(stage+1)+' / 4',38,76,13);line(455,345,862,345,'#c3d1c7',2);
 rect(65,300,305,18,'#779387');rect(80,318,12,35,'#779387');rect(345,318,12,35,'#779387');
 const x=210+(moving?Math.sin(u*Math.PI*6)*95:0);
 if(['print','mill','acrylic','sheet','gear','liner'].includes(key)){
 rect(80,105,16,195,'#9aada4');rect(340,105,16,195,'#9aada4');rect(80,100,276,18,'#789386');rect(100,150,240,10,'#a8bbb1');rect(x-22,143,44,48,'#355d4b');line(x,191,x,222,'#d5a85e',8);rect(130,263,180,35,'#b7c6bb');
 if(key==='print'){for(let i=0;i<(moving?Math.floor(u*12):stage>1?12:1);i++)rect(155,280-i*4,130,3,'#c5964e');line(x,222,x,240,'#d5a85e',3);}
 else if(key==='sheet'){line(x,215,x,264,'#e77047',2);text('CUTTING TABLE',130,291,11);}
 else{rect(115,282,30,18,'#607b70');rect(305,282,30,18,'#607b70');if(moving)for(let i=0;i<7;i++)rect(x+(i-3)*9,237+Math.sin(u*30+i)*14,3,3,'#d7ad67');}
 text(key==='print'?'Layer deposition':key==='gear'?'Supplier process selection':'Symbolic tool motion',102,340,13);
 }else if(key==='turn'){
 rect(60,175,75,110,'#678779');rect(135,198,20,65,'#315b49');rect(155,220,155,23,'#b9c1bd');for(let i=0;i<4;i++)line(150,205+i*13,165,205+i*13,'#e1e6df',2);line(moving?x:250,175,moving?x:250,220,'#d5a85e',10);text('Chuck / bar / turning tool',82,340,13);
 }else if(key==='pcb'||key==='motorPCB'){
 rect(100,245,235,35,'#345e48');for(let i=0;i<6;i++)rect(120+i*32,250,19,12,'#adc9a5');rect(x,135,22,65,'#78958a');line(x+11,200,x+11,246,'#c89c53',4);text(stage<2?'PCB supplier':key==='motorPCB'?'Hand soldering / inspection':'SMT placement / reflow',83,340,13);
 }else if(key==='wire'){
 line(100,245,330,245,'#c4523e',7);line(180,175,210,240,'#779387',10);line(240,175,210,240,'#779387',10);rect(310,235,22,20,'#c5b275');text('Cut / strip / terminate',96,340,13);
 }else{
 rect(120,215,130,80,'#c7b391');line(120,215,185,240,'#9d8865',2);line(250,215,185,240,'#9d8865',2);rect(moving?270:275,180+(moving?u*65:0),40,24,'#4b6a5c');text(key==='reference'?'Reference fit check':'Purchased part / installation',72,340,13);
 }
 // The real mesh remains identifiable throughout; process overlays are conceptual.
 mesh(stage===0?.35:1);
 if(key==='print'&&stage===1){rect(448,87,426,245*(1-u),'#f7f9f4');line(500,332-245*u,800,332-245*u,'#d7a14b',2);text('Layer build illustration',470,369,13);}
 else if(['mill','acrylic','sheet','gear','turn','liner'].includes(key)&&stage===1){ctx.save();ctx.globalAlpha=.18*(1-u);rect(480,120,340,210,'#a7b3a5');ctx.restore();text('Stock → finished geometry (schematic)',460,369,12);}
 else text(stage===3?'Inspect dimensions and assembly fit':'Part geometry shown at display scale',460,369,12);
 if(stage===3){line(500,110,810,110,'#c59b51',2);line(500,100,500,125,'#c59b51',2);line(810,100,810,125,'#c59b51',2);}
 text('Illustrative sequence · 20 s playback ≠ production time · no CAM toolpaths',28,406,13);
 el('craftSeek').value=time;el('craftCaption').textContent=route.steps[stage][1];for(let i=0;i<4;i++)el('craftStep'+i).classList.toggle('active',stage===i);
}
function setPart(p){window.showLockAssembly?.(false);window.showAssembly?.(false);window.updateRearPrint?.(p);part=p;route=routes[routeFor(p)];showPurchase(p);time=0;run=false;el('craftPlay').textContent='Play';el('craftTitle').textContent=p.title+' · Process';el('craftMachine').textContent=route.machine+' — '+route.material;el('craftNote').textContent=p.name==='DisplayTray'?
  'Check the four Ø1.6 mm pilot holes and tap them for M2. Check that the M2.5 screw heads sit flush in the ears. Dry-fit the display and cable before tightening.':route.note;
 el('craftSteps').replaceChildren(...route.steps.map((s,i)=>{const b=document.createElement('button');b.id='craftStep'+i;b.textContent=(i+1)+'. '+s[0];b.onclick=()=>{time=i*5;run=false;el('craftPlay').textContent='Play';draw();};return b;}));prep();draw();}
let currentProcessSelection=selected;
const oldSelector=el('craftPart').parentElement;if(oldSelector.tagName==='LABEL'){const row=document.createElement('div');row.className=oldSelector.className;row.append(...oldSelector.childNodes);oldSelector.replaceWith(row);}
const mode=document.createElement('select');mode.id='processMode';mode.setAttribute('aria-label','Presentation Mode');
const modeText=document.createElement('span');modeText.textContent='Presentation Mode';el('craftPart').after(modeText,mode);el('craftPart').disabled=true;
function hideProcesses(){window.showBuildGuide?.(false);window.showSlider15Wiring?.(false);window.showMotorAssembly?.(false);window.showPurchaseList?.(false);run=false;window.showExploded?.(false);window.showLockAssembly?.(false);window.showAssembly?.(false);window.updateRearPrint?.({name:'none'});el('craftPanel').hidden=true;}
function renderProcess(){const p=currentProcessSelection;hideProcesses();
 if(mode.value==='build')window.showBuildGuide(true);
 else if(mode.value==='motor')window.showMotorAssembly(true);
 else if(mode.value==='purchases')window.showPurchaseList(true);
 else if(mode.value==='wiring')window.showSlider15Wiring(true);
 else if(mode.value==='exploded')window.showExploded(true,p);
 else if(['shells','shells-keeper','hinges','hinges-keeper'].includes(mode.value))window.showAssembly(true,mode.value);
 else if(mode.value==='scope')window.showAssembly(true,'scope',p);
 else if(mode.value==='battery')window.showAssembly(true,'battery',p);
 else if(mode.value==='screen')window.showAssembly(true,'screen',p);
 else if(mode.value==='oled-wiring')window.showAssembly(true,'oled-wiring',p);
 else if(mode.value==='keeper'||mode.value==='slider-guide')window.showLockAssembly(true,p);
 else setPart(p);
 window.syncViewShortcuts?.();
}
window.refreshSelectedProcess=renderProcess;
window.updateCraft=p=>{
 currentProcessSelection=p;
 const option=document.createElement('option');option.value=p.name;option.textContent=p.parts?p.title:partLabel(p);el('craftPart').replaceChildren(option);el('craftPart').value=p.name;
 const choices=p.name==='assembly:product'?(PARTS.some(item=>item.name==='LockKeeperScrew1')?[['hinges','Hinge assembly'],['hinges-keeper','Hinges and latch']]:[['hinges','Hinge assembly']]):p.parts?(['assembly:Upper shell','assembly:Hinge','assembly:Lower shell'].includes(p.name)?[['scope','assembly']]:[['exploded','Split']]):[['part','Production']];
 if(p.name==='assembly:product'&&PARTS.some(p=>p.name==='CamSetScrew'))choices.push(['motor','Install the motor and eccentric cam']);
 if(p.name==='assembly:product')choices.push(['purchases','Purchase lists']);
 if(CONFIG.layoutRevision==='InvertedPerf29')choices.push(['wiring','Wiring diagram']);
 if(p.parts&&CONFIG.displayModule==='Waveshare14657'&&p.title.endsWith('Display'))choices.unshift(['screen','Independent Screen Installer']);
 if(p.parts&&p.title.includes('Display and buttons')&&p.parts.some(item=>item.name==='DisplayJoystickCap'))choices.unshift(['screen','Screen & Operation Hat Install']);
 if(p.name==='assembly:Upper shell/Electronics and power'&&CONFIG.wiringRevision)choices.unshift(['oled-wiring','OLED and Pico Wiring']);
 if(p.name==='assembly:Upper shell/Latch and drive'&&p.parts.some(item=>item.name==='LockGuideTrack')&&p.parts.some(item=>item.name==='MountScrew3'))choices.unshift(['slider-guide','Install the sliding bolt and guide']);
 if(p.parts&&p.parts.length>1&&p.parts.every(item=>item.name.startsWith('LockKeeper'))&&window.showLockAssembly)choices.push(['keeper','Lock-up Installation']);
 if(p.parts?.some(item=>item.name==='BatteryLiPo')&&p.parts.some(item=>item.name==='BatteryAdapterSocket')&&p.parts.every(item=>item.name.startsWith('Battery')))choices.splice(0,choices.length,['battery','Battery setup']);
 if(CONFIG.directMounts && window.showBuildGuide){
  if(p.name==='assembly:product')choices.unshift(['build','Step-by-step assembly']);
  else choices.push(['build','Step-by-step assembly']);
  modeText.textContent='Process';
  mode.setAttribute('aria-label','Process view');
 }
 mode.replaceChildren(...choices.map(([value,label])=>{const o=document.createElement('option');o.value=value;o.textContent=label;return o;}));mode.value=choices[0][0];mode.hidden=choices.length===1;modeText.hidden=mode.hidden;renderProcess();window.ensureProcessAssets?.();
};
window.ensureProcessAssets=()=>{if(window.activeWorkspaceTab==='process'&&currentProcessSelection.name==='RearShellFit'&&!window.updateRearPrint)window.ensureRearPrint?.().catch(error=>{el('craftNote').textContent=error.message+', Reselect Widgets to retry. ';});};
mode.onchange=()=>{renderProcess();window.ensureProcessAssets();};
el('craftPart').onchange=null;
el('craftPlay').onclick=()=>{if(time>=20)time=0;run=!run;el('craftPlay').textContent=run?'Pause':'Play';};
el('craftRestart').onclick=()=>{time=0;run=true;el('craftPlay').textContent='Pause';draw();};
el('craftSeek').oninput=()=>{time=Number(el('craftSeek').value);run=false;el('craftPlay').textContent='Play';draw();};
function tick(now){if(now-last<33){requestAnimationFrame(tick);return;}const dt=Math.min((now-last)/1000,.1);last=now;if(run&&!document.hidden&&(!window.activeWorkspaceTab||window.activeWorkspaceTab==='process')&&!el('craftPanel').hidden){time=Math.min(20,time+dt*Number(el('craftSpeed').value));if(time>=20){run=false;el('craftPlay').textContent='Restart';}draw();}requestAnimationFrame(tick);}
if(CONFIG.layoutRevision==='InvertedPerf29')mountSlider15Wiring();
window.updateCraft(selected);
if(CONFIG.layoutRevision==='InvertedPerf29'){
 const openWiring=()=>{el('tab-process').click();mode.value='wiring';renderProcess();};
 const wiringButton=document.createElement('button');wiringButton.textContent='Wiring diagram';wiringButton.id='openSlider15Wiring';
 wiringButton.onclick=openWiring;el('electronicsView').after(wiringButton);
 const requestedView=new URLSearchParams(location.search).get('view');
 if(requestedView==='process')el('tab-process').click();
 if(requestedView==='wiring')openWiring();
 if(requestedView==='purchases'){el('tab-process').click();mode.value='purchases';renderProcess();}
}
requestAnimationFrame(tick);
})();

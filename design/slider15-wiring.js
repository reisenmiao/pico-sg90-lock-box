// Terminal names are local to each device. Each physical pin occurs on one net.
const slider15Nets = monochrome => [
  ['Power','BAT+',['Battery +','6092 BAT+'],'Plug the battery into the charger using a matching connector.'],
  ['Power','GND',['Battery −','6092 BAT−','6092 − terminal','Pico 38 GND','Driver GND','Display GND','H1.3 GND','H2.3 GND','SW1.B','C1−','C2.2','C3.2'],'The battery negative lead runs through the battery connector. Return the driver and Pico grounds separately to the 6092 negative terminal.'],
  ['Power','SYS',['6092 4.5 V terminal','Driver VIN','D1.A','C1+'],'The system output varies with the power source. Place C1 close to the driver VIN and GND pins.'],
  ['Power','VSYS',['D1.K','Pico 39 VSYS'],'Orient the banded end of D1 toward the Pico so its USB programming cable can also be connected.'],
  ['Power','3V3',['Pico 36 3V3(OUT)','Display VCC','Driver VCC','Driver MODE','H1.1 VCC','H2.1 VCC','R1.1','R2.1','C2.1','C3.1'],'The Pico supplies logic power. Tie MODE high for phase/enable operation. Leave the 6092 3V terminal open.'],
  ['E-paper display','DIN',['Pico 25 GP19','Display DIN'],'Connect SPI0 TX to the display data input for four-wire SPI.'],
  ['E-paper display','CLK',['Pico 24 GP18','Display CLK'],'Connect SPI0 SCK to the display clock.'],
  ['E-paper display','CS',['Pico 22 GP17','Display CS'],'Chip-select output, high when idle.'],
  ['E-paper display','DC',['Pico 26 GP20','Display DC'],'Data/command select output.'],
  ['E-paper display','RST',['Pico 27 GP21','Display RST'],'Reset output.'],
  ['E-paper display','BUSY',['Display BUSY','Pico 29 GP22'],monochrome?
    'Input to the Pico from the display. Match the black-and-white driver to the revision marked on the module.':
    'Input to the Pico from the display. Match the driver to the revision printed on the type B module.'],
  ['Motor','PHASE',['Pico 9 GP6','Driver AIN1/APHASE'],'Direction output. Stop the motor before reversing.'],
  ['Motor','ENABLE',['Pico 10 GP7','Driver AIN2/AENABLE'],'PWM output. The driver inputs have pull-downs that stop the motor during reset.'],
  ['Motor','M1',['Driver AOUT1','FIT0302 terminal 1','C4.1'],'Route the two motor leads as a pair. Place C4 close to the motor terminals.'],
  ['Motor','M2',['Driver AOUT2','FIT0302 terminal 2','C4.2'],'Verify forward and reverse on the bench. Leave channel B disconnected with its input pull-downs in place.'],
  ['Feedback','OPEN',['H1.2 OUT','R1.2','Pico 11 GP8'],'PositionSensor1 goes low at the unlocked end stop. R1 pulls the signal up to 3.3 V.'],
  ['Feedback','LOCKED',['H2.2 OUT','R2.2','Pico 12 GP9'],'PositionSensor2 goes low at the locked end stop. R2 pulls the signal up to 3.3 V.'],
  ['Feedback','LID',['Pico 19 GP14','SW1.A'],'Use the two independent contact groups on the normally open kit button. Enable the internal pull-up. Debounce the input, which reads low when the closed lid presses the button.']
];

const slider15WireSupplies = [
  ['Isolation and filtering','D1 is an SS14 Schottky diode. C1 is a low-profile 100 µF capacitor rated for at least 10 V. Observe its polarity. Use a 100 nF ceramic capacitor across the supply pins of each Hall sensor (C2 and C3) and across the motor terminals (C4).'],
  ['End stops and lid switch','Use a TI DRV5033AJQDBZR (SOT-23) for each Hall sensor, H1 and H2, with a 10 kΩ pull-up on each. The LAFVIN kit can supply R1, R2 and the normally open button SW1. Make the sensor mounts, lid actuator and insulating layers.'],
  ['Wire and connectors','For the motor, SYS and battery extensions, use thin-wall 26 AWG stranded wire, up to 1 mm overall diameter per wire. Use the supplied Waveshare eight-wire cable for the display. Thin-wall 30 AWG wire is suitable for feedback. Check the battery connector and polarity before selecting any adapter. The 6092 takes a two-pin JST-PH connector with a 2.0 mm pitch. Allow for insulation film and harness retainers.']
];

function mountSlider15Wiring(){
  if (!document.querySelector('#processMode') || CONFIG.layoutRevision !== 'InvertedPerf29') return;
  const monochrome=CONFIG.displayModule==='Waveshare12956';
  const nets=slider15Nets(monochrome);
  const ph=CONFIG.prototypeModel && CONFIG.tracks;
  if(ph)for(const i of [1,2]){
    const net=nets.find(row=>row[1]==='M'+i);
    net[2].splice(1,0,'Controller J1.'+(i===1?'1/2':'3/4'),'Controller J2.'+i,'Motor J2.'+i,'Motor J1.'+i);
    net[3]=i===1?'Use a straight-through lead. Match pin numbers at both ends, even when plug orientations differ.':
      'C4 is a single 100 nF 1206 ceramic across the outputs at the motor. Neither pin is ground.';
  }
  const display=monochrome?'Waveshare 12956 2.9″ black-and-white display':'2.9″ three-colour display';
  const make=(tag,t)=>{const el=document.createElement(tag);if(t!==undefined)el.textContent=t;return el;};
  const panel=make('section');panel.className='controls wire-plan';panel.id='slider15Wiring';panel.hidden=true;
  document.getElementById('craftPanel').after(panel);
  panel.append(make('h2','System wiring'),make('p','SlideLock 15 E-Paper uses a Pico, a '+display+' and a FIT0302 motor. Pin numbers refer to physical Pico pins. GP labels are the GPIO numbers used in firmware.'));
  if(ph){
    const root='../output/cad/prototype/motor-ph/';
    const tail='../output/cad/prototype/motor-tail/';
    function link(title,url){
      const a=make('a',title);a.href=url;
      if(url.startsWith('https:')){a.target='_blank';a.rel='noopener';}
      return a;
    }
    const addOn=make('figure'),drawing=make('img'),caption=make('figcaption');
    drawing.src=tail+'SlideLock-Motor-Drive.png?v=drive1';
    drawing.alt='FIT0302 motor with the side-entry tail board, removable leads and controller adapter.';
    const larger=link('',drawing.src);
    larger.style.width='min(100%, 400px)';
    larger.append(drawing);
    const files=make('p'),supplies=make('p');
    files.append(link('Inspect motor and lead','?version=prototype&focus=motor-fit#model'),' · ',
      link('Motor PCB kit',tail+'SlideLock-Motor-Tail-R1.zip?v=drive1'),' · ',
      link('Controller PCB kit',root+'SlideLock-Motor-PH-R1.zip?v=drive1'),' · ',
      link('Installation',tail+'Assembly.txt'),' · ',link('Parts',tail+'BOM.csv'),' · ',
      link('Controller placement',root+'SlideLock-Motor-PH-Placement.svg'));
    supplies.append('Use one ',link('S2B-PH-K-S header','https://www.jst-mfg.com/product/pdf/eng/ePH.pdf'),
      ' on each board. Crimp a 26 AWG pair with PHR-2 plugs, pin 1 to 1 and 2 to 2. Mark both ends MOTOR. Free the display cable before pulling the motor plug. Disconnect the lead before sliding the mounts.');
    caption.append(make('h3','FIT0302 · removable JST-PH motor lead'),
      make('p','Align the 5.5 mm opening over the rear boss and check the 8 mm tab spacing. Fit C4 and the header before soldering the board to the tabs. Insulate the joints facing the battery. On the controller, connect the two columns to DRV8835 AOUT1 and AOUT2.'),
      supplies,files);
    addOn.append(larger,caption);panel.append(addOn,make('h3','Perfboard wiring'));
  }
  const figure=make('figure'),layout=make('img');layout.src='assets/slider15-wiring-layout.svg';layout.alt='Inside view of the lid showing the battery, display, motor and Hall sensor harness routes';figure.append(layout);
  const figureText=make('figcaption');
  const panelSide=monochrome?'lid':'window';
  const route=monochrome?'Guide the eight-wire SPI cable through the lid opening with a gentle bend.':'Fold the display cable back from the lower end of its connector.';
  const keepClear=monochrome?'studs, slots and bolt':'window clips, screws and bolt';
  figureText.append(make('h3','Inverted perfboard wiring'),make('p','Face the components toward the '+panelSide+' and the solder joints toward the phone. Run the battery leads around the outside of the Pico. Route the motor pair flat on the solder side directly back to the driver. '+route+' Route the Hall sensor wires from the display side toward the lock.'),
    make('p','Dots mark wire branches or tie points. Solder outside the housing. Lay both motor wires flat under the board, trim their leads and insulate the joints. Leave enough slack to unplug the display and battery. Keep wires away from the '+keepClear+'.'));
  if(ph)figureText.prepend(make('p','This routing diagram shows the original direct leads. For the JST version, terminate the two driver wires at the four-post adapter and route the Hall wires around the right side of the header.'));
  figure.append(figureText);panel.append(figure);
  const filter=make('select');filter.setAttribute('aria-label','Wiring groups');
  for(const name of ['All','Power','E-paper display','Motor','Feedback'])filter.append(new Option(name,name));
  const bar=make('div');bar.className='playrow';const label=make('label','Show net ');label.append(filter);
  const exp=make('button','Export wiring CSV');bar.append(label,exp);panel.append(bar);
  const table=make('table');table.createCaption().textContent='Point-to-point wiring';
  const header=table.createTHead().insertRow();for(const t of ['Net','Terminals to connect','Assembly notes'])header.append(make('th',t));
  const body=table.createTBody();panel.append(table);
  function refresh(){
    body.replaceChildren();
    for(const [group,name,pins,note] of nets){
      if(filter.value!=='All'&&filter.value!==group)continue;
      const row=body.insertRow();row.insertCell().textContent=name;row.insertCell().textContent=pins.join(' · ');row.insertCell().textContent=note;
    }
  }
  filter.onchange=refresh;refresh();
  exp.onclick=()=>{
    const data=[['Group','Net','Terminals on the same net','Notes'],...nets.map(([g,n,p,s])=>[g,n,p.join(' / '),s])];
    const csv=data.map(r=>r.map(v=>'"'+v.replaceAll('"','""')+'"').join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
    const a=make('a');a.href=url;a.download='SlideLock-15-wiring.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  panel.append(make('h3','Power-up and checks'));
  const list=make('ol');panel.append(list);
  for(const s of [
    'Disconnect both USB cables and the battery. Check continuity, power-to-ground shorts and D1 orientation against the table. Use a voltmeter to check polarity at the battery connector against BAT+ and BAT− on the 6092. Use a matching adapter if the connector or pin order differs.',
    'Keep the 6092 set for one 4.2 V lithium-polymer cell. With power disconnected, cut the charge-current jumper on the back to select 500 mA. The EEMB LP803448 report lists a standard charge current of 270 mA and a pack maximum of 1000 mA. Confirm your specific battery supports at least 500 mA before connecting it.',
    'Disconnect the motor. Power the circuit from the 6092 USB-C port and check for about 3.3 V at Pico pin 36 before connecting the display. Use the '+(monochrome?'black-and-white driver matching the module revision':'type B driver revision on the display label')+' and the SPI and control pins in this table. Refresh a test image and check that BUSY clears. Use the Pico Micro-USB port for programming.',
    'Turn the cam slowly by hand. Only GP9 should read low when locked, and only GP8 when unlocked. Check GP14 by pressing and releasing the lid switch. Inhibit locking when both end stops are active, the position times out or the lid is open. Disable the motor before reversing.',
    'Pulse the unloaded motor with a current limit to confirm direction. Fit the bolt, then test several lock and unlock cycles near the minimum operating battery voltage. Monitor VIN, 3.3 V, starting current and Pico resets. Stop the test before connecting or disconnecting the 6092 USB-C cable to check source switching. Verify reliable unlocking before closing the lid.'
  ])list.append(make('li',s));
  panel.append(make('p','The FIT0302 has a nominal stall current of 0.70 A at 6 V. The DRV8835 is rated for 1.2 A continuous and 1.5 A briefly on one channel. The 6092 system output reaches 4.5 V. The low end in battery mode is about 3 V. Measure the minimum force needed to start moving the bolt.'));
  const routeCheck=monochrome?'The routing diagram is schematic. Confirm clearance at the display plug and lid opening.':'The four main harness routes have been checked against CAD envelopes.';
  panel.append(make('p',routeCheck+' Verify terminal branches, Hall sensor solder mounts, lid switch mounting and switch travel on the actual assembly. Automatic locking and unlocking also require Pico firmware.'));
  const refs=make('p');
  for(const [title,url] of [
    ['6092 terminals and charging settings','https://learn.adafruit.com/adafruit-bq25185-usb-dc-solar-charger-with-3-3v-buck-board/pinouts'],
    ['Pico power and pinout','https://datasheets.raspberrypi.com/pico/pico-datasheet.pdf'],
    monochrome?['Waveshare 12956 manual',window.sliderCartPart(CONFIG.displayModule).manualUrl]:['Waveshare 2.9″ B','https://www.waveshare.com/wiki/2.9inch_e-Paper_Module_(B)_Manual'],
    ['DRV8835 wiring','https://www.pololu.com/product/2135'],
    ['FIT0302 specifications','https://www.dfrobot.com/product-874.html'],
    ...(ph?[['FIT0302 drawing','https://www.dfrobot.com.cn/images/upload/File/20140611123155tqir2b.jpg']]:[]),
    ['Hall sensor pinout','https://www.ti.com/lit/ds/symlink/drv5033.pdf'],
    ['EEMB battery test report','https://jm.pl/gfx-base/s_1/orgs/18/IEC62133-report-LP803448-PCM-NTC-LD.pdf']
  ]){const a=make('a',title);a.href=url;a.target='_blank';a.rel='noopener';refs.append(a,'　');}
  panel.append(refs);
  window.showSlider15Wiring=on=>{panel.hidden=!on;};
}

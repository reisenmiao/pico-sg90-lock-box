// Terminal names are local to each device. Each physical pin occurs on one net.
const slider15Nets = [
  ['Power','BAT+',['Battery +','6092 BAT+'],'Batteries are plugged into the recharge panel. '],
  ['Power','GND',['Battery −','6092 BAT−','6092 Port −','Pico 38 GND','Driver GND','Screen GND','H1.3 GND','H2.3 GND','SW1.B','C1−','C2.2','C3.2'],'Battery negatives are connected with battery plugs. Drivers and Pico ♪ To draw back each other ♪ 6092 with − End. '],
  ['Power','SYS',['6092 Port 4.5V','Driver VIN','D1.A','C1+'],'System output changes with power supply. C1 Approach drive VIN and GND. '],
  ['Power','VSYS',['D1.K','Pico 39 VSYS'],'D1 One end with a ring Pico, Allow simultaneous insertion Pico Programming USB. '],
  ['Power','3V3',['Pico 36 3V3(OUT)','Screen VCC','Driver VCC','Driver MODE','H1.1 VCC','H2.1 VCC','R1.1','R2.1','C2.1','C3.1'],'Pico Provide logical power. MODE High-selection direction/Enabling Mode. 6092 with 3V Left. '],
  ['E-paper display','DIN',['Pico 25 GP19','Screen DIN'],'SPI0 TX → Screen data input, line 4 SPI. '],
  ['E-paper display','CLK',['Pico 24 GP18','Screen CLK'],'SPI0 SCK → Screen Clock. '],
  ['E-paper display','CS',['Pico 22 GP17','Screen CS'],'Script output, free as high. '],
  ['E-paper display','DC',['Pico 26 GP20','Screen DC'],'Command/Data Selection Output. '],
  ['E-paper display','RST',['Pico 27 GP21','Screen RST'],'Revert Output. '],
  ['E-paper display','BUSY',['Screen BUSY','Pico 29 GP22'],'Display → Pico Enter, in kind B Revision Selection Driver. '],
  ['Motor','PHASE',['Pico 9 GP6','Driver AIN1/APHASE'],'Direction Output. Stop it, then switch direction. '],
  ['Motor','ENABLE',['Pico 10 GP7','Driver AIN2/AENABLE'],'PWM Output. Drive input drop-down, stop when reset. '],
  ['Motor','M1',['Driver AOUT1','FIT0302 Welch 1','C4.1'],'Double-lined setup, C4 Close to the two velvets. '],
  ['Motor','M2',['Driver AOUT2','FIT0302 Welch 2','C4.2'],'Platoon marked in reverse. B All channels are empty, follow the input drop-down. '],
  ['Feedback','OPEN',['H1.2 OUT','R1.2','Pico 11 GP8'],'PositionSensor1, Unlock it and pull it down. R1 Pull up to 3.3 V. '],
  ['Feedback','LOCKED',['H2.2 OUT','R2.2','Pico 12 GP9'],'PositionSensor2, Lock it down and pull it down. R2 Pull up to 3.3 V. '],
  ['Feedback','LID',['Pico 19 GP14','SW1.A'],'Reuse two sets of independent contact points with a set of frequent buttons to enable internal pull-up. Put your caps down and read them. Do it. ']
];

const slider15WireSupplies = [
  ['Isolation and filtering','D1 ×1, SS14 Shorty. C1 ×1, 100 µF / ≥10 V Low constriction. Be careful of the polarity. C2, C3, C4 Each 100 nF Ceramic, two power feet across Hall and two solder joints of the electric machine. '],
  ['End & Cover','H1, H2 One each TI DRV5033AJQDBZR（SOT-23）, We’re all in 10 kΩ Pull up. R1, R2 and SW1 Always open the buttons from LAFVIN kit. Hall fixed, capped and insulated layer to be made. '],
  ['Lines and links','Motor, SYS And the battery extends the line thinly insulated 26 AWG Multi-unit line, maximum per diameter 1 mm; Screen Use Waveshare Consisting 8 core lines;results can be insulated thinly 30 AWG. Check the battery plugs and negative poles first. We need to reconnect them, 6092 Two pins at one end JST-PH 2.0. Preparation of insulation membrane and lined fixtures. ']
];

function mountSlider15Wiring(){
  if (!document.querySelector('#processMode') || CONFIG.layoutRevision !== 'InvertedPerf29') return;
  const make=(tag,t)=>{const el=document.createElement(tag);if(t!==undefined)el.textContent=t;return el;};
  const panel=make('section');panel.className='controls wire-plan';panel.id='slider15Wiring';panel.hidden=true;
  document.getElementById('craftPanel').after(panel);
  panel.append(make('h2','The whole plane’s connected'),make('p','Slider15 · Pico, 2.9″ Three-colour ink screens and FIT0302. The needle number is Pico Physical foot numbers on board, GP Used for program GPIO Numbering. '));
  const figure=make('figure'),layout=make('img');layout.src='assets/slider15-wiring-layout.svg';layout.alt='From inside the top, batteries, screens, double wires of electric power and four line-beam paths for Hall’s feedback';figure.append(layout);
  const figureText=make('figcaption');
  figureText.append(make('h3','Tuck in the hole plate'),make('p','Face the components toward the window and the solder joints toward the phone. Battery Lines Pico External side, double-wire holeding plate soldered back to drive; screen line from lower end of the plug and Hale line from side to lock. '),
    make('p','The dot in the middle of the figure is a line or fixed position. Solder outside the enclosure as shown. Lay the motor wires flat side by side under the board, trim the leads and insulate the joints. The screen and battery ends leave the amount to be removed, avoiding window edges, bolts and tongue locks. '));
  figure.append(figureText);panel.append(figure);
  const filter=make('select');filter.setAttribute('aria-label','Connect Group');
  for(const name of ['All','Power','E-paper display','Motor','Feedback'])filter.append(new Option(name,name));
  const bar=make('div');bar.className='playrow';const label=make('label','View Lines ');label.append(filter);
  const exp=make('button','Export connection CSV');bar.append(label,exp);panel.append(bar);
  const table=make('table');table.createCaption().textContent='Points-by-point connector list';
  const header=table.createTHead().insertRow();for(const t of ['Network','Need a connected end','Description of assembly'])header.append(make('th',t));
  const body=table.createTBody();panel.append(table);
  function refresh(){
    body.replaceChildren();
    for(const [group,name,pins,note] of slider15Nets){
      if(filter.value!=='All'&&filter.value!==group)continue;
      const row=body.insertRow();row.insertCell().textContent=name;row.insertCell().textContent=pins.join(' · ');row.insertCell().textContent=note;
    }
  }
  filter.onchange=refresh;refresh();
  exp.onclick=()=>{
    const data=[['Groups','Network','Port（Same network）','Annotations'],...slider15Nets.map(([g,n,p,s])=>[g,n,p.join(' / '),s])];
    const csv=data.map(r=>r.map(v=>'"'+v.replaceAll('"','""')+'"').join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
    const a=make('a');a.href=url;a.download='Slider15-Wiring.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  panel.append(make('h3','Electricity and acceptance'));
  const list=make('ol');panel.append(list);
  for(const s of [
    'Pull two ways out USB And batteries. Checking broken circuits, power-to-ground short circuits and D1 Direction. Use a single voltage slot to measure the battery’s finished plug plus or minus, press 6092 with BAT+/BAT− checking; matching trans-links when the series of plugs or lines are not aligned. ',
    '6092 Keep Single Sections 4.2 V Lithium polymer set, black-out to recharging current jump wires on the back 500 mA. EEMB with LP803448 Test report column general charge 270 mA, Maximum finished package 1000 mA; Confirm that the arrival battery is allowed at least 500 mA Then insert. ',
    'Turn off the power 6092 with USB-C Power supply, survey Pico 36 I’ll make a deal 3.3 V, Reconnect the screen. Click on the back tab to select B Copy drive, put SPI Replace the control foot with this table; update a test map to confirm BUSY Normal release. Pico with Micro-USB For burning. ',
    'Manually slowly turning the tropics. The lock should be only GP9 For low, unlocking should be the only thing GP8 Low. Press and release the covers in turn to check GP14. Locks are prohibited when both ends are valid, time is not in place or covered; the power is disabled before switching to. ',
    'First empty-load limit flow points, determine direction; then lock tongues are installed to try and lock the battery several times as it approaches the minimum working voltage while observing VIN, 3.3 V, Start the current and Pico Reverted. Stop testing and plug in 6092 USB-C Check the power switch; confirm that locks can be unlocked reliably before closing. '
  ])list.append(make('li',s));
  panel.append(make('p','FIT0302 Punctuation 0.70 A（6 V）. DRV8835 Single-channel Quantities 1.2 A, Short 1.5 A. 6092 System end highest 4.5 V, Battery Mode Low End Around 3 V, It’s a matter of measuring the least power that can be generated by tongue locking. '));
  panel.append(make('p','Four main beams are in use CAD Clip check. The end-line, sensor soldering stationary tablets and cover button installation and contact process still require physical verification; automatic locking and unlocking is also required Pico Solid. '));
  const refs=make('p');
  for(const [title,url] of [
    ['6092 End & Charge Settings','https://learn.adafruit.com/adafruit-bq25185-usb-dc-solar-charger-with-3-3v-buck-board/pinouts'],
    ['Pico Power supply and needle feet','https://datasheets.raspberrypi.com/pico/pico-datasheet.pdf'],
    ['Waveshare 2.9″ B','https://www.waveshare.com/wiki/2.9inch_e-Paper_Module_(B)_Manual'],
    ['DRV8835 Wiring','https://www.pololu.com/product/2135'],
    ['FIT0302 Specifications','https://www.dfrobot.com/product-874.html'],
    ['Hall Seal Order','https://www.ti.com/lit/ds/symlink/drv5033.pdf'],
    ['EEMB Battery test report','https://jm.pl/gfx-base/s_1/orgs/18/IEC62133-report-LP803448-PCM-NTC-LD.pdf']
  ]){const a=make('a',title);a.href=url;a.target='_blank';a.rel='noopener';refs.append(a,'　');}
  panel.append(refs);
  window.showSlider15Wiring=on=>{panel.hidden=!on;};
}

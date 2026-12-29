function mountPrototypePrint(toolbar,anchor){
 const root='../output/cad/prototype/';
 const launch=document.createElement('button');
 launch.textContent='Print list';
 launch.setAttribute('aria-haspopup','dialog');
 toolbar.insertBefore(launch,anchor);
 const dialog=document.createElement('dialog');
 dialog.id='prototypePrint';
 dialog.setAttribute('aria-labelledby','protoTitle');
 const groups=Object.entries(window.prototypePrintParts);
 const rows=groups.map(([group,parts])=>`
  <h3>${group}</h3>
  ${Object.entries(parts).map(([label,path])=>`
   <div class="item"><label><input type="checkbox" value="${path}"> ${label}</label>
    <span>1 ×</span><a download href="${root}${path}.stl" aria-label="Download ${label} STL">STL ↓</a></div>`).join('')}`).join('');
 dialog.innerHTML=`
 <style>
 #prototypePrint{width:min(650px,94vw);max-height:92dvh;box-sizing:border-box;border:1px solid #becfc3;border-radius:14px;padding:20px;color:#213e34;background:white;font:14px/1.45 system-ui}
 #prototypePrint::backdrop{background:#122d25a8}
 #prototypePrint h2{font-size:20px;margin:0 auto 0 0}
 #prototypePrint h3{font-size:14px;margin:14px 0 2px;padding:5px 9px;background:#edf3ed;border-radius:5px}
 #prototypePrint .bar,#prototypePrint .item,#prototypePrint label{display:flex;align-items:center;gap:12px}
 #prototypePrint .bar{flex-wrap:wrap}
 #prototypePrint .item{border-bottom:1px solid #e6ece7;padding:5px 9px}
 #prototypePrint label{flex:1;cursor:pointer}
 #prototypePrint input{width:16px;height:16px;accent-color:#305e4c;margin:0}
 #prototypePrint a{color:#235d46;font-weight:600}
 #prototypePrint .zip{background:#305e4c;color:white;border-radius:7px;padding:8px 12px;text-decoration:none}
 #prototypePrint p{margin:8px 0}
 </style>
 <div class="bar"><h2 id="protoTitle">Prototype · Print list</h2><button>Close</button></div>
 <p>SlideLock 15 E-Paper · Print one of each at 100% in mm. Check off parts as you finish.</p>
 <div class="bar"><a class="zip" download href="${root}Prototype-STLs.zip">Download all 11 STLs</a><output aria-live="polite"></output></div>
 ${rows}
 <h3>Optional fit tests</h3>
 <p><a download href="${root}hinge-test/Stopper-plate.stl">Nine-piece hinge test</a> includes both trial pins. Print the stopper upright and support its raised foot.</p>
 <div class="bar"><a download href="${root}hinge-test/Short-plate.stl">Small hinge test</a>
 <a download href="${root}hinge-test/Long-pin.stl">48 mm trial pin</a>
 <a download href="${root}hinge-test/Short-pin.stl">26 mm trial pin</a>
 <a download href="${root}test-lid/M25-track-sample.stl">Nut track sample</a></div>
 <h3>Hinge hardware</h3>
 <p>Install ten M2.5 × 5 mm PH1 screws from inside. Use two Ø3 mm steel pins with 48 mm and 26 mm shafts. Both heads face the stopper. Physical fit remains untested.</p>`;
 document.body.append(dialog);
 const boxes=[...dialog.querySelectorAll('input')];
 const key='prototype.print.v1';
 try{
  const done=JSON.parse(localStorage.getItem(key)||'[]');
  for(const box of boxes)box.checked=done.includes(box.value);
 }catch{}
 function update(){
  const done=boxes.filter(b=>b.checked).map(b=>b.value);
  dialog.querySelector('output').textContent=done.length+' of '+boxes.length+' printed';
  try{localStorage.setItem(key,JSON.stringify(done));}catch{}
 }
 update();
 dialog.onchange=update;
 launch.onclick=()=>dialog.showModal();
 dialog.querySelector('button').onclick=()=>dialog.close();
 if(new URLSearchParams(location.search).get('printList')==='1')dialog.showModal();
}

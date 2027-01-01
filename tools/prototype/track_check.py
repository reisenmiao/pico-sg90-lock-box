"""Reopen the delivered assembly and check component and tool clearances."""
from tracks import *
from epaper import active,mask_z,holes,ears,face_z,taper
from itertools import combinations
from OCP.BRepExtrema import BRepExtrema_DistShapeShape
with zipfile.ZipFile(folder/'SlideLock15-test-lid.FCStd') as src:
 assert src.testzip() is None
 doc=ET.fromstring(src.read('Document.xml'))
 objs=doc.find('Objects')
 assert len(set(q.get('id') for q in objs))==len(objs)
 assembly={q.get('name'):read(src.read(q.get('name')+'.Shape.brp')) for q in objs}
 assert not omit.intersection(assembly)
 checks={n for n in assembly if n.startswith(('BoardStud','TopNut','Display','TestNut','SliderGuide','BatteryMountPad'))}|{lid,'MotorSaddle','MotorCradle','LockGuideTrack'}
 checks.update(('MotorBody','MotorTailPCB','ElectronicsMotorPH','PHMotorHarness'))
 b={n:bounds(q) for n,q in assembly.items()}
 def overlap(a,c):
  return all(a[k]<c[k+3]-1e-5 and c[k]<a[k+3]-1e-5 for k in range(3))
 errors=[]
 def test(n,m,u,v):
  value=vol(common(u,v))
  if value>.0001:
   print('INTERFERENCE',n,m,round(value,5))
   errors.append((n,m))
 for i,(kind,x,y) in enumerate(mounts,1):
  # Measure the actual nut center and check that the plate carries a
  # concentric post. Repeat this on the exported solids, not just the inputs.
  bb=b[f'TopNut{i}']
  assert abs((bb[0]+bb[3])/2-x)<.001 and abs((bb[1]+bb[4])/2-y)<.001
  if kind!='Board':
   plate=assembly['MotorSaddle' if kind=='Motor' else 'LockGuideTrack']
   start=arm_bottom+.01 if kind=='Guide' else 14.6
   post=cyl((x,y,start),Z,1.249,28.99-start)
   assert abs(vol(cut(post,plate)))<.001
  socket=cyl((x,y,nut_z),Z,3.8,10)
  for n,s in assembly.items():
   if n.startswith(('TopNut','BoardStud','MotorSaddle','LockGuideTrack')):continue
   if overlap(b[n],bounds(socket)):test('socket'+str(i),n,socket,s)
 assert sorted(x for x,_,_ in rails)==[-34.5,-17.25,0,17.25,34.5]
 assert {lo for _,lo,_ in rails}=={-72}
 assert sorted(hi for _,_,hi in rails)==[-35,-35,72,72,72]
 # Check the physical nut axes in the reopened document as well as the
 # generated paths. The two lower rows must repeat the same spacing.
 for row in (0,1):
  names=[f'TestNut1{row+1}',f'DisplayTrackNut{row+1}',f'TestNut5{row+1}',f'TopNut{row+5}',f'TopNut{row+7}']
  axes=[(b[n][0]+b[n][3])/2 for n in names]
  assert all(abs(q-p-17.25)<.001 for p,q in zip(axes,axes[1:])),axes
  assert abs(axes[2])<.001
  print('Nut axes (mm)',axes)
 for i,(x,lo,hi) in enumerate(rails,1):
  # A 3 mm wide stem path must pass through the entire printed lid.
  path=box(x-1.5,lo,12,x+1.5,hi,top)
  test('open slot '+str(i),lid,path,assembly[lid])
  for y in (lo,hi):
   test('round end '+str(i),lid,cyl((x,y,12),Z,1.5,16),assembly[lid])
  for pad in ('BatteryMountPad','BatteryMountPad2'):
   test('open slot '+str(i),pad,path,assembly[pad])
  sweep=box(x-2.5,lo-2.89,nut_z,x+2.5,hi+2.89,top+3)
  test('track'+str(i),lid,sweep,assembly[lid])
  for n in assembly:
   if n.startswith('Display') and not n.startswith('DisplayTrack') and overlap(b[n],bounds(sweep)):test('track'+str(i),n,sweep,assembly[n])
 centers=[((b[n][0]+b[n][3])/2,(b[n][1]+b[n][4])/2) for n in ('TopNut5','TopNut6','TopNut7','TopNut8')]
 assert centers==[(17.25,-64),(17.25,-46),(34.5,-64),(34.5,-46)],centers
 for y in drive_rows:
  test('saddle bore','MotorCradle',cyl((motor_x,y,14),Z,1.399,10.8),assembly['MotorCradle'])
  stock=box(motor_x-3,y-3,14,motor_x+3,y+3,24.8)
  support=cut(stock,cyl((motor_x,y,13),Z,1.401,13))
  assert vol(cut(support,assembly['MotorCradle']))<.001,'Missing cradle stock around stud'
 # The board, right feet of both crossbars and guide studs share the right track.
 for n in ('TopNut2','TopNut4','DisplayTrackNut3','DisplayTrackNut4','TopNut7','TopNut8'):
  assert abs((b[n][0]+b[n][3])/2-34.5)<.001,n
 for j,y in enumerate(drive_rows,1):
  bb=b[f'TestNut5{j}']
  assert abs((bb[0]+bb[3])/2)<.001 and abs((bb[1]+bb[4])/2-y)<.001
 for x in (center_x,motor_x):
  web=box(x-3.9,-31.05,24.8,x+3.9,-29.3,top)
  assert vol(cut(web,assembly[lid]))<.001,'Missing roof beside cable recess'
 assert vol(cut(box(27,-71,26.5,30.6,-32,top),assembly[lid]))<.001,'Missing roof at old guide'
 print('Five continuous 3 mm through-slots. Center samples aligned with the two drive rows.')
 print('Drive centers (mm)',centers)
 # Verify the finished CAD, including the mask around the pixel area.
 for n,dims in [('DisplayEPaper29',(38,89.5)),('DisplayGlass',(36.7,79,1.05)),('DisplayActive',(29.05,66.89))]:
  assert all(abs(b[n][i+3]-b[n][i]-d)<.001 for i,d in enumerate(dims)),(n,b[n])
 x,y,u,v=active
 assert b['DisplayActive']==[round(d,4) for d in (x,y,face_z-.04,u,v,face_z)]
 aperture=box(x,y,face_z,u,v,28)
 test('pixel aperture',lid,aperture,assembly[lid])
 mask=cut(box(-9,-17,mask_z,29,73,26.7),aperture)
 assert vol(cut(mask,assembly[lid]))<.001,'Visible PCB, ribbon or margin'
 hood=box(-.45,-29.5,24.8,20.45,-17.35,top)
 assert vol(cut(hood,assembly[lid]))<.001,'Missing cable cover'
 assert not {'DisplayTray','DisplayBackReserve'}.intersection(assembly)
 # Keep the original 70 × 26 × 4.4 mm driver clearance as a gauge only.
 # Verify the same physical module is supplied in CAD and the viewer.
 web=Path('design/versions/prototype-tracks.js').read_text(encoding='utf-8')
 updates=json.loads(web.split('=',1)[1].strip().rstrip(';'))['updates']
 module={n for n,p in updates.items() if p.get('purchasedModule')=='Waveshare12956'}
 assert module=={n for n in assembly if n.startswith('Display') and not n.startswith(('DisplayScrew','DisplayTrack','DisplayStrip'))}
 assert strip_names==('DisplayStripLower','DisplayStripUpper')
 for source in (assembly,updates):
  assert {n for n in source if n.startswith('DisplayStrip')}==set(strip_names)
 # Each horizontal strip must connect both tracks in one printable solid.
 components={n for n in module if n.startswith(('DisplayDriver','DisplaySPI','DisplayFlex'))}
 for rail in strip_names:
  x,y,z,u,v,w=b[rail]
  assert b[rail]==updates[rail]['bounds'],rail
  assert BRepCheck_Analyzer(assembly[rail]).IsValid() and len(list(each(assembly[rail])))==1,rail
  assert x<strip_axes[0] and u>strip_axes[1] and u-x>2*(v-y),(rail,b[rail])
  assert abs(z-19.8)<.001 and abs(w-24.8)<.001
  gap,nearest=min((BRepExtrema_DistShapeShape(assembly[rail],assembly[n]).Value(),n) for n in components)
  print(rail,'XY (mm)',round(u-x,2),round(v-y,2),'nearest component',nearest,round(gap,3),'mm')
  assert gap>=.3-1e-5,(rail,nearest,gap)
 keepout=box(-3,-7,18.6,23,63,23)
 # The end bridges may enter the old empty reserve near the connectors.
 # Keep the middle open through the last capacitor and check the actual
 # end components separately above, including the flex and seated plug.
 driver_end=max(b[n][4] for n in components if n.startswith('DisplayDriver'))
 center=box(-3,0,18.6,23,driver_end,23)
 zone=bounds(keepout)
 rear_volume=0
 for n,s in assembly.items():
  if not overlap(b[n],zone):continue
  if n in module:
   rear_volume+=sum(vol(common(keepout,q)) for q in each(s) if overlap(bounds(q),zone))
  elif n in strip_names:test('open display center',n,center,s)
  else:test('driver clearance',n,keepout,s)
 assert 0<rear_volume<.1*vol(keepout),'Rear components missing or oversized'
 print('Display rear components:',round(rear_volume,2),'mm³ inside the driver clearance')
 strip_volume=sum(vol(assembly[n]) for n in strip_names)
 print('PETG display strips:',round(strip_volume,2),'mm³')
 assert strip_volume<6968.48/2, 'Strips should use less than half the previous tray volume'
 # Fasteners remain numbered by column. Each strip supports a single row.
 assert len(holes)==len(ears)==4
 for i,(x,y) in enumerate(holes,1):
  rail=strip_names[(i-1)%2]
  n=f'DisplayScrew{i}'
  assert b[n]==[round(x-1.9,3),round(y-1.9,3),18.64,round(x+1.9,3),round(y+1.9,3),25.74],b[n]
  assert vol(cut(cyl((x,y,18.65),Z,.799,5.98),assembly[n]))<.001
  test('M2 pilot',rail,cyl((x,y,17),Z,.799,7),assembly[rail])
  thread=cut(cyl((x,y,19.8),Z,1.4,3.2),cyl((x,y,19.79),Z,.801,3.3))
  assert vol(cut(thread,assembly[rail]))<.001,'Incomplete M2 tapping depth'
  land=cut(cyl((x,y,22.55),Z,2.2,.45),cyl((x,y,22.5),Z,.801,.6))
  assert vol(cut(land,assembly[rail]))<.001,'Unsupported PCB corner'
  assert mask_z-b[n][5]>=.4
  for m in ('DisplayGlass','DisplayEndSeal','DisplayFlex'):
   test('M2 driver',m,cyl((x,y,24.64),Z,2,10),assembly[m])
 for i,(x,y) in enumerate(ears,1):
  rail=strip_names[(i-1)%2]
  n=f'DisplayTrackScrew{i}'
  nutname=f'DisplayTrackNut{i}'
  assert b[n][2]==21 and b[n][5]==29
  # The head fits exactly. Advancing another 0.1 mm must hit the seat.
  plug=taper(x,y,21.1,2.4,1.6,.8)
  test('M2.5 head',rail,plug,assembly[rail])
  assert vol(common(taper(x,y,21.2,2.4,1.6,.8),assembly[rail]))>.5,'Loose countersink'
  assert vol(cut(cyl((x,y,21.98),Z,1.249,7.01),assembly[n]))<.001
  bb=b[nutname]
  assert abs((bb[0]+bb[3])/2-x)<.001 and abs((bb[1]+bb[4])/2-y)<.001
  for dx in (-2.5,2.5):
   seat=box(x+dx-.5,y-2,24.7,x+dx+.5,y+2,24.8)
   assert vol(cut(seat,assembly[rail]))<.001,'Unsupported strip foot'
   assert vol(cut(box(x+dx-.5,y-2,24.8,x+dx+.5,y+2,24.9),assembly[lid]))<.001
  for m,q in assembly.items():
   if m in (n,nutname):continue
   socket=cyl((x,y,nut_z),Z,3.8,10)
   if overlap(b[m],bounds(socket)):test('strip nut socket',m,socket,q)
  test('strip driver',rail,cyl((x,y,12),Z,2,9),assembly[rail])
 print('Active area clear. Mask, cable cover, M2 corner supports and M2.5 track mounts verified.')
 def move(n,dy=0,dz=0):
  tr=gp_Trsf();tr.SetTranslation(gp_Vec(0,dy,dz))
  return BRepBuilderAPI_Transform(assembly[n],tr,False).Shape()
 # Settle the board onto its lands, then feed the cable endwise.
 for dz in (.1,.5,1,2,4,6,9):
  for n in assembly:
   if n.startswith('Display') and not n.startswith(('DisplayStrip','DisplayTrack','DisplaySPIPlug','DisplaySPICable')) and b[n][2]+dz<24.8:
    for rail in strip_names:test('seat '+n,rail,move(n,dz=dz),assembly[rail])
 cable={'DisplaySPIPlug','DisplaySPICable'}
 fixed=sorted(module-cable)
 for dy in (-16,-12,-8,-6.2,-4,-2,-1,-.2):
  for n in sorted(cable):
   lead=move(n,dy=dy)
   bb=bounds(lead)
   for m in (*strip_names,*fixed):
    if overlap(bb,b[m]):test('feed '+n,m,lead,assembly[m])
 # Lift both strips and the display from inside, then add the track nuts.
 for dz in (-12,-8,-4,-3,-2,-1,-.5,-.1):
  for n in assembly:
   if n.startswith('Display') and not n.startswith('DisplayTrackNut'):
    test('lift '+n,lid,move(n,dz=dz),assembly[lid])
 print('Board, plug and both mounting strips checked for insertion.')
 print('Checking fitted solids')
 for n,m in combinations(assembly,2):
  if not ({n,m}&checks) or not overlap(b[n],b[m]):continue
  test(n,m,assembly[n],assembly[m])
 print(len(assembly),'parts;',len(errors),'interference pairs')
 assert not errors

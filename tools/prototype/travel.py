"""Check the two linked hardware groups at preview offsets, lid coordinates."""
from tracks import *
import re
with zipfile.ZipFile(folder/'SlideLock15-test-lid.FCStd') as src:
 shapes={n.split('.')[0]:read(src.read(n)) for n in src.namelist() if n.endswith('.Shape.brp')}
# The removable lead is disconnected before sliding either assembly.
shapes.pop('PHMotorHarness')
b={n:bounds(q) for n,q in shapes.items()}
for group,pattern,positions in [
 ('display strips',r'^Display',[-.2,.2]),
 # The upper hinge screw is 0.45 mm from the charger at nominal position.
 ('board',r'^(BoardStud|TopNut[1-4]|Electronics(?!Hall))',[-.5,.3]),
 ('drive',r'^(TopNut[5-8]|Motor|DriveCam|LockSlider|LockHead|LockGuideTrack|SliderGuide|Cam|PositionSensor|ElectronicsHall)',[-3,-2,-1,1,2,3])]:
 names={n for n in shapes if re.match(pattern,n)}
 for dy in positions:
  tr=gp_Trsf();tr.SetTranslation(gp_Vec(0,dy,0))
  hits=[]
  for n in names:
   s=BRepBuilderAPI_Transform(shapes[n],tr,False).Shape()
   q=bounds(s)
   for m,w in shapes.items():
    if m in (base,"LockKeeper","LockKeeperScrew1","LockKeeperScrew2") or m in names or not all(min(q[k+3],b[m][k+3])-max(q[k],b[m][k])>1e-5 for k in range(3)):continue
    v=vol(common(s,w))
    if v>.0001:hits.append((n,m,round(v,4)))
  print(group,dy,hits)
  assert not hits

# Follow the same cam and keyhole motion as the local viewer. Include
# additional samples at the onset of the bolt head's lateral withdrawal.
from OCP.gp import gp_Ax1
samples=sorted({i/2 for i in range(17)} | {7.2,7.3,7.4,7.6,7.7,7.8,7.9})
for dy in samples:
 for n in ('LockSlider','LockHead','DriveCam','CamSetScrew','CamMagnet','MotorOutputShaft'):
  tr=gp_Trsf()
  if n in ('LockSlider','LockHead'):
   dx=-2.3*max(0,(dy-7.2)/.8) if n=='LockHead' else 0
   tr.SetTranslation(gp_Vec(dx,-dy,0))
  else:
   tr.SetRotation(gp_Ax1(P(0,-55,19.5),gp_Dir(-1,0,0)),math.acos(1-dy/4))
  s=BRepBuilderAPI_Transform(shapes[n],tr,False).Shape()
  q=bounds(s)
  for m in ('SliderGuide1','SliderGuide2','LockGuideTrack'):
   if all(min(q[k+3],b[m][k+3])-max(q[k],b[m][k])>1e-5 for k in range(3)):
    v=vol(common(s,shapes[m]))
    assert v<.0001,(n,m,dy,v)
print('Guide clearance passed at',len(samples),'poses from 0 to 8 mm.')

# With the bolt fully retracted the offset arms can enter the printed
# pockets from below. Sweep the entire arm and stud footprints vertically.
for y in drive_rows:
 arm=box(guide_foot_x-1.25,y-1.25,10,guide_x,y+1.25,arm_top)
 sweep=join(arm,cyl((guide_x,y,10),Z,1.25,19))
 for n in ('SliderGuide1','SliderGuide2','MotorCradle','LockSlider','LockHead','DriveCam'):
  tr=gp_Trsf()
  if n in ('LockSlider','LockHead'):
   tr.SetTranslation(gp_Vec(-2.3 if n=='LockHead' else 0,-8,0))
  elif n=='DriveCam':
   tr.SetRotation(gp_Ax1(P(0,-55,19.5),gp_Dir(-1,0,0)),math.pi)
  part=BRepBuilderAPI_Transform(shapes[n],tr,False).Shape()
  assert vol(common(sweep,part))<.0001,('Offset arm insertion',y,n)
print('Both offset arms clear the retracted bolt and seat in the guide pockets.')

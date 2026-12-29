"""Measure rim contact and check the exported E-Paper shells during closure."""
from tracks import *
from OCP.gp import gp_Ax1
with zipfile.ZipFile(folder/'SlideLock15-test-lid.FCStd') as src:
 shapes={n.split('.')[0]:read(src.read(n)) for n in src.namelist() if n.endswith('.Shape.brp')}
def transform(s,tr):
 return BRepBuilderAPI_Transform(s,tr,False).Shape()
def move(s,x,y,z):
 tr=gp_Trsf()
 tr.SetTranslation(gp_Vec(x,y,z))
 return transform(s,tr)
bottom,top_shell=shapes[base],shapes[lid]
assert bounds(bottom)[5]==bounds(top_shell)[2]==12.5
assert vol(common(bottom,top_shell))<.0001
# Overlap the two vertical rim sections by 10 microns to measure bearing area.
contact=common(bottom,move(top_shell,0,0,-.01))
for side,window in {
 'front':(-30,-79,30,-74),'back':(-30,74,30,79),
 'hinge':(-44,-72,-35,72),'latch':(35,-72,45,72)
}.items():
 x,y,u,v=window
 area=vol(common(contact,box(x,y,12,u,v,13)))/.01
 print(side,'rim bearing estimate in mm²',round(area,2))
 assert area>1
# Check the bolt at both ends and intermediate steps against the new rim.
for i in range(17):
 dy=i/2
 for n in ['LockHead','LockSlider']:
  dx=-2.3*max(0,(dy-7.2)/.8) if n=='LockHead' else 0
  t=move(shapes[n],dx,-dy,0)
  assert vol(common(t,bottom))<.0001,(n,dy)
  if dy==8:shapes[n]=t
stationary={n for n in shapes if n in parts and parts[n]['group']=='FixedCase'}
b={n:bounds(shapes[n]) for n in stationary}
for angle in [0,.1,.5,1,2,3,4,*range(5,180,5),176,177,178,179,179.5,179.9,180]:
 tr=gp_Trsf()
 tr.SetRotation(gp_Ax1(P(axis,0,12.25),gp_Dir(0,-1,0)),math.radians(angle))
 for n in shapes.keys()-stationary:
  t=transform(shapes[n],tr)
  q=bounds(t)
  for m,r in b.items():
   if all(min(q[k+3],r[k+3])-max(q[k],r[k])>.00001 for k in range(3)):
    v=vol(common(t,shapes[m]))
    assert v<.0001,(angle,n,m,v)
 print('Clear at',angle)

# At full opening both exterior faces must reach the same plane over
# the whole length, including the two ends next to the pin heads.
opened=transform(top_shell,tr)
assert abs(bounds(opened)[2]-bounds(bottom)[2])<1e-5
assert bounds(opened)[3]==axis==bounds(bottom)[0]
for item,x in [(opened,axis-.5),(bottom,axis)]:
 strip=box(x,-78.005,-3,x+.5,78.005,-.5)
 assert vol(cut(strip,item))<.0001
 for a,b0 in [(-78.005,-77.25),(77.25,78.005)]:
  assert vol(cut(box(x,a,-3,x+.5,b0,9.3),item))<.0001
print('Full-length open seam at X',axis,'mm, common exterior datum Z = -3 mm')
for upper,lower in [('LidHingeBracket1','LowerHingeBracket'),('LidHingeBracket2','UpperHingeBracket')]:
 flat=transform(shapes[upper],tr)
 area=vol(common(move(flat,.01,0,0),shapes[lower]))/.01
 print(upper,'flat contact estimate in mm²',round(area,2))
 assert area>25

# Both pins enter from the central opening with the guard removed.
# Sweep their entire head and shank travel, then test both axial stops.
guard=shapes['HingePinGuard']
for name,shaft,head,direction in [
 ('LowerPinA',(-77,20),(-29,21.25),1),
 ('UpperPinA',(23.5,76.5),(22.25,50.5),-1)]:
 pin=shapes[name]
 sweep=join(barrel(*shaft,1.5),barrel(*head,2.35))
 for n in (base,lid,'LowerHingeBracket','UpperHingeBracket','LidHingeBracket1','LidHingeBracket2'):
  assert vol(common(sweep,shapes[n]))<.0001,(name,'insertion',n)
 assert vol(common(move(pin,0,.35*direction,0),guard))<.0001
 assert vol(common(move(pin,0,.36*direction,0),guard))>.01
 br=shapes[name.replace('PinA','HingeBracket')]
 assert vol(common(move(pin,0,-.01*direction,0),br))>.01
 print(name,'stopped in both directions, 0.35 mm travel')
# Sweep the mounting foot and the entire round body from outside when closed.
body=barrel(-27.4,48.9,2.65)
assert vol(cut(body,guard))<.0001
for path in (box(axis-9,-27,5,-41,.5,11),body,move(body,-9,0,0),
             box(axis-9,-27.4,9.6,axis,48.9,14.9)):
 for n in (base,lid,'LowerPinA','UpperPinA','LowerHingeBracket','UpperHingeBracket','LidHingeBracket1','LidHingeBracket2'):
  assert vol(common(path,shapes[n]))<.0001,('guard entry',n)
for y in (-22,-5):
 assert vol(common(cyl((-39.249,y,8),X,2.6,58),bottom))<.0001
print('Guard insertion and driver paths clear')

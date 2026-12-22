"""Check the seated latch and straight insertion of the tapped receiver."""
from revise import *
from OCP.gp import gp_Trsf
from OCP.BRepBuilderAPI import BRepBuilderAPI_Transform
from OCP.BRepExtrema import BRepExtrema_DistShapeShape
phone=S['PhoneReference_iPhone17Pro']
def distance(a,b):
 return BRepExtrema_DistShapeShape(a,b).Value()
for name in ['LockKeeper','LockKeeperScrew1','LockKeeperScrew2']:
 s=S[name]
 print(name,bounds(s),'phone gap',round(distance(s,phone),3))
 assert distance(s,phone)>0
 if 'Screw' in name:
  assert bounds(s)[3]<bounds(S['LockKeeper'])[3]
  continue
 for step in range(21):
  tr=gp_Trsf();tr.SetTranslation(gp_Vec(0,0,step*.5))
  t=BRepBuilderAPI_Transform(s,tr,False).Shape()
  assert abs(vol(common(t,S[base])))<.001,(step,name)
print('Insertion passed')

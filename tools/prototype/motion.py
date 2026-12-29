from revise import *
from OCP.gp import gp_Ax1,gp_Trsf
from OCP.BRepBuilderAPI import BRepBuilderAPI_Transform
def rotate(s,angle):
 tr=gp_Trsf();tr.SetRotation(gp_Ax1(P(axis,0,12.25),gp_Dir(0,-1,0)),math.radians(angle))
 return BRepBuilderAPI_Transform(s,tr,False).Shape()
for a in range(0,181,5):
 for n in S:
  if not n.startswith('LidHinge') and n!=lid:continue
  t=rotate(S[n],a);b=bounds(t)
  for m in S:
   if not ('Hinge' in m or 'PinA' in m or m==base and n!=lid):continue
   if parts[m]['group']!='FixedCase':continue
   c=bounds(S[m])
   if all(max(b[i],c[i])<min(b[i+3],c[i+3])-.001 for i in range(3)):
    v=vol(common(t,S[m]))
    if v>.001:print(a,n,m,v)
 print('Checked',a)

import json,io,zipfile,math,xml.etree.ElementTree as ET
from pathlib import Path
from OCP.BRepTools import BRepTools
from OCP.BRep import BRep_Builder,BRep_Tool
from OCP.TopoDS import TopoDS_Shape,TopoDS
from OCP.BRepPrimAPI import BRepPrimAPI_MakeBox,BRepPrimAPI_MakeCylinder,BRepPrimAPI_MakePrism,BRepPrimAPI_MakeCone
from OCP.BRepAlgoAPI import BRepAlgoAPI_Cut,BRepAlgoAPI_Fuse,BRepAlgoAPI_Common
from OCP.gp import gp_Pnt as P,gp_Dir,gp_Ax2,gp_Vec
from OCP.Bnd import Bnd_Box
from OCP.BRepBndLib import BRepBndLib
from OCP.TopExp import TopExp_Explorer
from OCP.TopAbs import TopAbs_SOLID,TopAbs_FACE,TopAbs_REVERSED
from OCP.BRepGProp import BRepGProp
from OCP.GProp import GProp_GProps
root=Path('output/cad/slider15')
z=zipfile.ZipFile(root/'PhoneLock-Slider15.FCStd')
data=json.loads(Path('design/versions/slider15.js').read_text().split('=',1)[1].strip().rstrip(';'))
parts={p['name']:p for p in data['parts']}
def read(f):
 s=TopoDS_Shape()
 BRepTools.Read_s(s,io.BytesIO(f),BRep_Builder())
 return s
S={n:read(z.read(n+'.Shape.brp')) for n in parts}
def bounds(s):
 b=Bnd_Box();BRepBndLib.AddOptimal_s(s,b,False,False)
 return [round(x,4) for x in b.CornerMin().Coord()+b.CornerMax().Coord()]
def each(s,t=TopAbs_SOLID):
 e=TopExp_Explorer(s,t)
 while e.More():
  yield e.Current()
  e.Next()
def box(a,b,c,d,e,f):return BRepPrimAPI_MakeBox(P(a,b,c),P(d,e,f)).Shape()
def cut(s,t):return BRepAlgoAPI_Cut(s,t).Shape()
def join(s,t):return BRepAlgoAPI_Fuse(s,t).Shape()
def common(s,t):return BRepAlgoAPI_Common(s,t).Shape()
def vol(s):
 a=GProp_GProps();BRepGProp.VolumeProperties_s(s,a);return a.Mass()
from OCP.BRepBuilderAPI import BRepBuilderAPI_MakePolygon,BRepBuilderAPI_MakeFace
from OCP.BRepCheck import BRepCheck_Analyzer
from copy import deepcopy
lid='LidShellFit'
base='RearShellFit'
changed=set()
for n in list(S):
 if 'Insert' in n or 'MotorFaceScrew' in n:
  del S[n],parts[n]
def update(n,s,desc=None,template=None):
 changed.add(n);S[n]=s
 if template:
  parts[n]=deepcopy(parts[template])
  parts[n].update(name=n,id=str(1+max(int(p['id']) for p in parts.values())))
 if desc:
  parts[n].update(title=desc[0],role=desc[1])
def cyl(o,d,r,h):return BRepPrimAPI_MakeCylinder(gp_Ax2(P(*o),gp_Dir(*d)),r,h).Shape()
NZ=(0,0,-1);X=(1,0,0);Z=(0,0,1);NX=(-1,0,0)
def offset(o,d,t):return tuple(x+y*t for x,y in zip(o,d))
def hexagon(o,d,w,h,phase=0):
 path=BRepBuilderAPI_MakePolygon()
 for i in range(6):
  a=i*math.pi/3+phase;u=w*math.cos(a)/math.sqrt(3);v=w*math.sin(a)/math.sqrt(3)
  path.Add(P(*offset(offset(o,(0,1,0),u),X if d in (Z,NZ) else Z,v)))
 path.Close()
 return BRepPrimAPI_MakePrism(BRepBuilderAPI_MakeFace(path.Wire()).Face(),gp_Vec(*d).Multiplied(h)).Shape()
def bore(n,t):update(n,cut(S[n],t))
def add(n,t):update(n,join(S[n],t))
def fasten(n,o,d,L,seat,targets,style='flat',template=None):
 at=lambda t:offset(o,d,t)
 tool=cyl(at(-.1),d,1.4,L+.3)
 screw=cyl(o,d,1.25,L)
 if style=='flat':
  def taper(t,r,h):return BRepPrimAPI_MakeCone(gp_Ax2(P(*at(t)),gp_Dir(*d)),r,1.25,h).Shape()
  screw=join(screw,taper(0,2.35,1.1))
  tool=join(tool,taper(-.1,2.55,1.3))
 elif style=='low':
  screw=join(screw,cyl(at(-1.2),d,2.05,1.2))
 screw=cut(screw,hexagon(at(-1.3 if style=='low' else -.1),d,1.5,1.0))
 label={'low':'low-head','flat':'countersunk','grub':'set'}[style]
 title=f'M2.5 × {L:g} mm {label} screw · {n}'
 # Model the engaged portion at the tap drill diameter. Seat is the thread entry.
 for target in targets[:-1]:bore(target,tool)
 receiver=targets[-1]
 # Drill through thin mounting webs so the tap can run out beyond the screw tip.
 through=receiver in ('LowerHingeBracket','UpperHingeBracket','HingePinGuard','LockKeeper') or n.startswith('LidHinge')
 bore(receiver,cyl(at(seat-.05),d,1.025,L-seat+(1.35 if through else .45)))
 if seat>0:
  screw=cut(screw,cyl(at(seat),d,1.35,L-seat+.1))
  screw=join(screw,cyl(at(seat-.1),d,1.025,L-seat+.1))
 else:
  screw=common(screw,cyl(o,d,1.025,L))
 update(n,screw,(title,f'Tap {receiver} M2.5 × 0.45. Nominal engagement {L-seat:.2f} mm.'),template)
# Extend bearing length along the original axis without increasing the closed envelope.
axis=-41.85
data['config']['hingeX']=axis
def barrel(a,b,r):
 return cyl((axis,a,12.25),(0,1,0),r,b-a)
def knuckle(a,b,lid_side):
 z0,z1=(12.5,16.9) if lid_side else (7.6,12)
 web=box(axis,a,z0,-40.3 if lid_side else -39,b,z1)
 return cut(join(barrel(a,b,1.5),web),barrel(a-.1,b+.1,.85))
def printed(n,s,title,role,template=None):
 update(n,s,(title,role),template)
 parts[n]['colors']=[[.18,.42,.49]]
# Backfill original bores and the gap between the old bracket and guard seats.
for y in [-70,-46,-31,61,70.5]:
 add(base,cyl((-38.85,y,8),X,2.1,1.95))
add(base,box(-41.85,-39,3.5,-38.7,-37,10))
add(base,box(-41.85,-30,3.5,-38.7,-27,10))
for i,(side,lo,hi,runs,ys,baseys) in enumerate([
 ('Lower',-77,-29,[(-68.7,-57),(-49,-37.3)],[-64,-42],[-71,-35]),
 ('Upper',50.5,76.4,[(60,72.5)],[67.2,73.3],[55,71])],1):
 n=f'LidHingeBracket{i}'
 left,right=min(ys[0]-3.5,runs[0][0]),max(ys[1]+3.5,runs[-1][1])
 # Rebuild a continuous flat shoulder for the full leaf, below the electronics.
 bore(lid,box(-45,left-.1,10,-38.7,right+.1,14.61))
 bore(lid,box(-45,left-.15,14.6,-40.3,right+.15,23.35))
 add(lid,box(-40.3,ys[0]-3.5,14.61,-38.4,ys[1]+3.5,23.2))
 leaf=box(axis,left,14.61,-40.3,right,23.2)
 # Maintain full-width bearing against the shell without covering the USB opening.
 add(lid,box(-40.3,left,14.61,-39.65 if i==1 else -40.05,right,23.2))
 for k in range(len(runs)-1):
  add(lid,box(-40.05,runs[k][1],12.5,-39.6,runs[k+1][0],14.8))
 for a,b in runs:
  leaf=join(leaf,knuckle(a,b,True))
 printed(n,leaf,f'Detachable printed lid hinge {i}','Print with the bore vertical. Finish to 1.70 mm. Use two M2.5 × 3 mm countersunk screws into the tapped shell.',lid)
 bore(lid,leaf)
 for j,y in enumerate(ys,1):
  fasten(f'LidHingeScrew{i}{j}',(axis,y,19),X,3,1.55,[n,lid],template='MountScrew1')
 br=side+'HingeBracket'
 bore(base,box(-45,lo-.15,3.35,-38.85,hi+.15,12.1))
 bracket=cut(box(axis,lo,3.5,-38.85,hi,11),barrel(lo-.5,hi+.5,1.75))
 start=lo
 for a,b in runs:
  bracket=join(bracket,knuckle(start,a-.3,False))
  start=b+.3
 bracket=join(bracket,knuckle(start,hi,False))
 printed(br,bracket,side+' printed base hinge','Extended bearing surfaces with 0.30 mm axial gaps. Tap both mounting holes M2.5.')
 for j,y in enumerate(baseys,1):
  fasten(f'{side}HingeScrew{j}',(-36.9,y,6.75),NX,4,1.95,[base,br])
 pin=join(join(barrel(lo-.3,hi+.3,.7),barrel(lo-.8,lo-.3,1.1)),barrel(hi+.3,hi+.8,1.1))
 update(side+'PinA',pin,(side+' steel pivot · Ø1.4 mm','Smooth stainless pivot with formed heads. Leave 0.3 mm axial clearance at each end.'))
parts[lid].update(title='Upper shell · removable hinges',role='Two recessed hinge leaves and tapped board bosses.')
printed('HingePinGuard',box(axis,-27,5,-38.85,.5,11),'Printed side cover','Closes the remaining guard opening. Tap the two bosses directly.')
for i,y in enumerate([-22,-5],1):
 fasten(f'HingeGuardScrew{i}',(-36.9,y,8),NX,4,1.95,[base,'HingePinGuard'])
# The keeper is tapped from the phone side. Leave the external case wall intact.
for i,y in enumerate([-61,-45],1):
 fasten(f'LockKeeperScrew{i}',(37,y,7.3),X,4,1.3,[base,'LockKeeper'])
for i,(x,y) in enumerate([(24.8,-63.5),(5.8,-46.5),(32.2,-60.6),(30.4,-42)],1):
 if i<=2:
  # Replace the old countersink with solid stock before tapping the ear.
  add('MotorCradle',cyl((x,y,21.5),Z,1.55,3.3))
  fasten(f'MountScrew{i}',(x,y,27.5),NZ,6,2.7,[lid,'MotorCradle'])
 else:
  # The stainless track lugs now receive the screw from the lid exterior.
  add('LockGuideTrack',cyl((x,y,12.5),Z,1.97,2))
  fasten(f'MountScrew{i}',(x,y,27.5),NZ,15,13,[lid,f'SliderGuide{i-2}','LockGuideTrack'])
for i in range(1,5):
 x=(-1 if i%2 else 1)*34.5
 y=-16.5 if i<3 else 71.5
 fasten(f'PerfMountScrew{i}',(x,y,14),Z,6,1,['ElectronicsPerfboard',lid],'low')
 x=-8.1 if i%2 else 34
 y=-12 if i<3 else 67
 fasten(f'DisplayClipScrew{i}',(x,y,14),Z,6,1,['ElectronicsPerfboard',f'DisplayEdgeClip{i}'],'low')
# Saddle avoids enlarging the gearbox's factory tapped holes.
update('MotorSaddle',box(12,-67,12.5,18,-43,14),('Motor clamp','Tapped metal saddle. Clamp the motor with screws from the lid exterior.'),'MotorCradle')
add('MotorSaddle',box(12,-61,14,18,-49,14.5))
for i,y in enumerate([-64,-46],1):
 add('MotorCradle',box(12,y-3,14,18,y+3,24.8))
 fasten(f'MotorClampScrew{i}',(15,y,27.5),NZ,15,13.5,[lid,'MotorCradle','MotorSaddle'],template='MountScrew3')
fasten('CamSetScrew',(31.35,-55,20.5),Z,2,0,['DriveCam'],'grub')
# Continue the tap drill to the curved outer face.
bore('DriveCam',cyl((31.35,-55,20.5),Z,1.025,3))

add(lid,box(12,-60,24.5,18,-50,24.85))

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
root=Path('output/cad/prototype')
z=zipfile.ZipFile(root.parent/'slider15/PhoneLock-Slider15.FCStd')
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
 elif style=='pan':
  # DIN 7985 maximum head envelope, schematic PH1 cross.
  x,y,h=o
  screw=join(screw,cyl(at(-2.12),d,2.5,2.12))
  for a,b in [(1.55,.36),(.36,1.55)]:
   screw=cut(screw,box(x+.85,y-a,h-b,x+2.2,y+a,h+b))
  tool=join(tool,cyl(o,X,2.66,3.3))
  tool=join(tool,cyl(o,NX,1.6,.25))
 if style!='pan':screw=cut(screw,hexagon(at(-1.3 if style=='low' else -.1),d,1.5,1.0))
 label={'pan':'DIN 7985 PH1 pan-head','low':'low-head','flat':'countersunk','grub':'set'}[style]
 title=f'M2.5 × {L:g} mm {label} screw · {n}'
 # Model the engaged portion at the tap drill diameter. Seat is the thread entry.
 for target in targets[:-1]:bore(target,tool)
 receiver=targets[-1]
 # Drill through thin mounting webs so the tap can run out beyond the screw tip.
 through=receiver in ('LowerHingeBracket','UpperHingeBracket','HingePinGuard','LockKeeper') or n.startswith('LidHinge')
 bore(receiver,cyl(at(seat-.05),d,1.025,L-seat+(4 if style=='pan' else 1.35 if through else .45)))
 if seat>0:
  screw=cut(screw,cyl(at(seat),d,1.35,L-seat+.1))
  screw=join(screw,cyl(at(seat-.1),d,1.025,L-seat+.1))
 else:
  screw=common(screw,cyl(o,d,1.025,L))
 update(n,screw,(title,f'Tap {receiver} M2.5 × 0.45. Nominal engagement {L-seat:.2f} mm.'),template)
# Put the extra shank length outside the phone and electronics envelopes.
axis=-46.25
data['config']['hingeX']=axis
def barrel(a,b,r):
 return cyl((axis,a,12.25),(0,1,0),r,b-a)
def knuckle(a,b,lid_side):
 z0,z1=(12.5,15.25) if lid_side else (10.15,12)
 web=box(axis,a,z0,-42.5 if lid_side else -41,b,z1)
 return cut(join(barrel(a,b,2.65),web),barrel(a-.1,b+.1,1.65))
def printed(n,s,title,role,template=None):
 update(n,s,(title,role),template)
 parts[n]['colors']=[[.18,.42,.49]]
# Backfill original bores and the gap between the old bracket and guard seats.
for y in [-70,-46,-31,61,70.5]:
 add(base,cyl((-38.85,y,8),X,2.1,1.95))
add(base,box(-41.85,-39,3.5,-38.7,-37,10))
add(base,box(-41.85,-30,3.5,-38.7,-27,10))
for i,(side,lo,hi,runs,ys,baseys) in enumerate([
 ('Lower',-77,-29,[(-68.7,-57),(-49,-37.3)],[-64,-42],[-59,-35]),
 ('Upper',50.5,76.4,[(60,72.5)],[67.2,73.3],[55,61])],1):
 n=f'LidHingeBracket{i}'
 left,right=min(ys[0]-3.5,runs[0][0]),max(ys[1]+3.5,runs[-1][1])
 leaf_top=23.2 if i==1 else 23.8
 # Rebuild a continuous flat shoulder for the full leaf, below the electronics.
 bore(lid,box(-45,left-.1,10,-38.7,right+.1,14.61))
 bore(lid,box(-45,left-.15,14.6,-40.3,right+.15,leaf_top+.15))
 add(lid,box(-40.3,ys[0]-3.5,14.61,-38.4,ys[1]+3.5,23.2 if i==1 else 24.8))
 add(lid,box(-42.5,left,14.61,-40.25,right,leaf_top))
 if i==2:add(lid,box(-42.5,63.7,13.85,-38.4,69.2,14.7))
 leaf=cut(box(axis,left,14.61,-42.5,right,leaf_top),barrel(left-.1,right+.1,2.95))
 # Maintain full-width bearing against the shell without covering the USB opening.
 add(lid,box(-40.3,left,14.61,-39.65 if i==1 else -40.05,right,leaf_top))
 for k in range(len(runs)-1):
  add(lid,box(-40.05,runs[k][1],12.5,-39.6,runs[k+1][0],14.8))
 for a,b in runs:
  leaf=join(leaf,knuckle(a,b,True))
 printed(n,leaf,f'Detachable printed lid hinge {i}','Print with the bore vertical. Finish to 3.30 mm. Use two M2.5 × 5 mm DIN 7985 PH1 screws from inside the shell into the tapped leaf.',lid)
 bore(lid,leaf)
 # Stack the short pair beside the board foot to leave a straight driver path.
 holes=[(y,19) for y in ys] if i==1 else [(66.45,16.6),(66.45,22.0)]
 for j,(y,h) in enumerate(holes,1):
  fasten(f'LidHingeScrew{i}{j}',(-40.75,y,h),NX,5,1.75,[lid,n],"pan",template='MountScrew1')
 br=side+'HingeBracket'
 bore(base,box(-45,lo-.15,3.35,-38.85,hi+.15,12.1))
 add(base,box(-41,lo,3.5,-38.8,hi,11))
 bracket=cut(box(axis,lo,3.5,-41,hi,11),barrel(lo-.5,hi+.5,2.95))
 start=lo
 for a,b in runs:
  bracket=join(bracket,knuckle(start,a-.3,False))
  start=b+.3
 bracket=join(bracket,knuckle(start,hi,False))
 printed(br,bracket,side+' printed base hinge','Extended bearing surfaces with 0.30 mm axial gaps. Tap both mounting holes M2.5.')
 for j,y in enumerate(baseys,1):
  fasten(f'{side}HingeScrew{j}',(-39.25,y,6.75),NX,5,1.75,[base,br],'pan')
 # One 4.7 x 1.25 head on the center side. No peening of the free tip.
 length=48 if i==1 else 26
 pin=join(barrel(hi-length,hi,1.5),barrel(hi,hi+1.25,2.35)) if i==1 else join(barrel(lo,lo+length,1.5),barrel(lo-1.25,lo,2.35))
 update(side+'PinA',pin,(f'Ø3 × {length} mm single-head pin',f'Smooth steel shaft, {length} mm under head. Ø4.7 × 1.25 mm head faces the center stopper.'))
parts[lid].update(title='Upper shell · removable hinges',role='Two recessed hinge leaves and tapped board bosses.')
# Match the knuckle diameter and retain the original two-screw mounting foot.
stop=join(box(axis,-27,5,-41,.5,11),barrel(-27.4,48.9,2.65))
printed('HingePinGuard',stop,'Cylindrical pin stopper · Ø5.30 × 76.30 mm','Fit after sliding both pins outward. The end faces limit head travel to 0.35 mm. Tap both holes M2.5 × 0.45.')
add(base,box(-41,-27,5,-38.8,.5,11))
for i,y in enumerate([-22,-5],1):
 fasten(f'HingeGuardScrew{i}',(-39.25,y,8),NX,5,1.75,[base,'HingePinGuard'],'pan')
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

# Continue the existing perimeter to the lid datum, leaving the latch throat clear.
rim_face=next(f for f in each(S[base],TopAbs_FACE)
              if bounds(f)[2]==bounds(f)[5]==12 and bounds(f)[1]<-77)
rim=BRepPrimAPI_MakePrism(rim_face,gp_Vec(0,0,.5)).Shape()
rim=cut(rim,box(32,-66,11.9,43,-39,12.6))
add(base,rim)

# Both cheeks terminate on the pivot plane. A half-turn brings their
# bearing faces together from the underside up to the knuckle relief.
from OCP.ShapeUpgrade import ShapeUpgrade_UnifySameDomain
def cheek(name,z0,z1,windows):
 wall=box(axis,-78.005,z0,-41.85,78.005,z1)
 for y0,y1,lo,hi in windows:
  wall=cut(wall,box(axis-.1,y0,lo,-41.75,y1,hi))
 merge=ShapeUpgrade_UnifySameDomain(join(S[name],wall),True,True,False)
 merge.Build()
 update(name,merge.Shape())
cheek(base,-3,10.55,[
 (-77.2,-28.8,3.3,12),(50.3,76.6,3.3,12),
 (-27.2,.7,4.8,12),(1,50,2,12)])
cheek(lid,13.95,27.5,[
 (-68.9,-37.1,13,23.4),(59.8,77,13,24),
 (4.38,16.32,13,24.81),(49,59.5,13,21.2)])

# Continuous pin insertion clearance and flat 180 degree bearing surfaces.
for wall in (base,lid):
 bore(wall,barrel(-79,79,2.95))
bore(base,box(axis-.2,-27.6,9.75,-43.6,49.1,13.8))

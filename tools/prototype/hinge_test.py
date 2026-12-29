"""Cut true-size wall samples from the exported E-Paper assembly."""
from tracks import *
from OCP.gp import gp_Ax1
from epaper import simplify
import shutil
from hinge_layout import layout

dest=root/'hinge-test'
dest.mkdir(exist_ok=True)
with zipfile.ZipFile(folder/'SlideLock15-test-lid.FCStd') as src:
 def part(n):
  return read(src.read(n+'.Shape.brp'))
 # Export both fit gauges first, oriented with the single head on the bed.
 for n,angle,label in [('LowerPinA',-1,'Long'),('UpperPinA',1,'Short')]:
  tr=gp_Trsf()
  tr.SetRotation(gp_Ax1(P(),gp_Dir(*X)),angle*math.pi/2)
  print_stl(BRepBuilderAPI_Transform(part(n),tr,True).Shape(),dest/(label+'-pin.stl'))
 for tag,a,b,fixed,moving in [
   ('Stopper',-79,79,'LowerHingeBracket','LidHingeBracket1'),
   ('Short',49.5,79,'UpperHingeBracket','LidHingeBracket2'),
   ('Long',-79,-28,'LowerHingeBracket','LidHingeBracket1')]:
  dst=dest/tag
  dst.mkdir(exist_ok=True)
  items=layout(tag)
  for n,_,_ in items[2:]:
   source=dest if n.endswith('-pin') else root/'printed-hinges'
   shutil.copyfile(source/(n+'.stl'),dst/(n+'.stl'))
  for n,label in [(base,'Base'),(lid,'Lid')]:
   shell=part(n)
   sample=simplify(common(shell,box(axis-1,a,-4,-30,b,29)))
   print(tag,label,bounds(sample),[vol(q) for q in each(sample)])
   assert BRepCheck_Analyzer(sample).IsValid() and len(list(each(sample)))==1
   if n==lid:
    tr=gp_Trsf()
    tr.SetRotation(gp_Ax1(P(),gp_Dir(*X)),math.pi)
    sample=BRepBuilderAPI_Transform(sample,tr,True).Shape()
   print_stl(sample,dst/(label+'-wall.stl'))
  for name in (fixed,moving):
   for j in ('1','2'):
    screw=part(name.replace('Bracket','Screw')+j)
    x,y,z,u,v,w=bounds(screw)
    wall=part(lid if name==moving else base)
    # Head travel through the empty case, followed by driver reach.
    assert abs(u-x-7.12)<.001 and abs(v-y-5)<.001 and abs(w-z-5)<.001
    assert x-axis>=.50-1e-5
    cy,cz=(y+v)/2,(z+w)/2
    path=cyl((x+5.001,cy,cz),X,2.6,58)
    # Check the free shank to the thread entry, then the whole tap pilot.
    assert vol(common(wall,cyl((x,cy,cz),X,1.35,7)))<.0001
    assert vol(common(part(name),cyl((axis-.1,cy,cz),X,1.02,9)))<.0001
    hit=vol(common(wall,path))
    print(name,j,'access interference',hit)
    assert hit<.0001 and vol(common(screw,wall))<.0001
    assert vol(common(screw,part(name)))<.0001
  # Preserve the individual orientations on a common bed.
  triangles=bytearray()
  for name,dx,dy in items:
   raw=(dst/(name+'.stl')).read_bytes()
   for rec in struct.iter_unpack('<12fH',raw[84:]):
    row=list(rec)
    for k in (3,6,9):
     row[k]+=dx
     row[k+1]+=dy
    triangles.extend(struct.pack('<12fH',*row))
  (dest/(tag+'-plate.stl')).write_bytes(bytes(80)+struct.pack('<I',len(triangles)//50)+triangles)
 print_stl(part(base),folder/'SlideLock15-base.stl')
shutil.make_archive(str(dest),'zip',dest)

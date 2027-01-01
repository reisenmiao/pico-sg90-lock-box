"""Generate the test lid with three long and two short nut tracks."""
from revise import *
from epaper import display_seat,display_parts,display_strips,panel_z,strip_axes,strip_names,track_axes,track_pitch
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.TopLoc import TopLoc_Location
from OCP.TopTools import TopTools_FormatVersion
from OCP.StlAPI import StlAPI_Writer
from OCP.BRepBuilderAPI import BRepBuilderAPI_Transform
from OCP.gp import gp_Trsf
from collections import Counter
import struct
# Common depth leaves room above the charger recess.
top=27.5
nut_z=26.5
left_x,inner_x,center_x,motor_x,guide_x=track_axes
guide_foot_x=30
arm_bottom,arm_top=17.8,20.8
drive_rows=(-64,-46)
long_rails=[(x,-72,72) for x in (left_x,inner_x,guide_x)]
# All lower ends align. The two short slots stop below the cable exit.
short_span=(-72,-35)
rails=[*long_rails,(motor_x,*short_span),(center_x,*short_span)]
def travel(s,x,lo,hi):
 # Rounded through-slot for the stem. No indexing holes.
 s=cut(s,box(x-1.5,lo,12,x+1.5,hi,28))
 for y in (lo,hi):s=cut(s,cyl((x,y,12),Z,1.5,16))
 return s
def slot(s,x,low,high):
 # 7.8 wide allows the top nut and thin-wall socket to turn anywhere.
 s=cut(s,box(x-3.9,low-3.95,nut_z,x+3.9,high+3.95,top+.1))
 return travel(s,x,low,high)
def nut(x,y,z):
 return cut(hexagon((x,y,z),Z,5,2),cyl((x,y,z-.1),Z,1.25,2.2))
def print_stl(shape,path):
 from OCP.Bnd import Bnd_Box
 bb=Bnd_Box();BRepBndLib.AddOptimal_s(shape,bb,False,False)
 tr=gp_Trsf();tr.SetTranslation(gp_Vec(bb.CornerMin(),P()))
 s=BRepBuilderAPI_Transform(shape,tr,True).Shape()
 BRepMesh_IncrementalMesh(s,.02,False,.16,True)
 w=StlAPI_Writer();w.ASCIIMode=False
 assert w.Write(s,str(path))
 edges=Counter()
 for rec in struct.iter_unpack('<12fH',path.read_bytes()[84:]):
  a,b,c=rec[3:6],rec[6:9],rec[9:12]
  edges.update([(a,b),(b,c),(c,a)])
 bad=sum(1 for (a,b),v in edges.items() if a==b or v!=1 or edges[b,a]!=1)
 print(path,len(edges),'edge errors',bad)
 assert bad==0
def web_mesh(s,solid_colors=None):
 BRepMesh_IncrementalMesh(s,.025,False,.18,True)
 vertices=[];faces=[];index={};colors=[]
 def faces_with_colors():
  if solid_colors:
   for component,rgb in zip(each(s),solid_colors,strict=True):
    for f in each(component,TopAbs_FACE):yield f,rgb
  else:
   for f in each(s,TopAbs_FACE):yield f,None
 for f,rgb in faces_with_colors():
  loc=TopLoc_Location()
  t=BRep_Tool.Triangulation_s(TopoDS.Face(f),loc)
  ids=[None]
  for i in range(1,t.NbNodes()+1):
   pt=tuple(round(x,5) for x in t.Node(i).Transformed(loc.Transformation()).Coord())
   if pt not in index:index[pt]=len(vertices);vertices.append(pt)
   ids.append(index[pt])
  for i in range(1,t.NbTriangles()+1):
   face=[ids[j] for j in t.Triangle(i).Get()]
   if f.Orientation()==TopAbs_REVERSED:face.reverse()
   if len(set(face))<3:continue
   faces.append(face)
   heights=[vertices[j][2] for j in face]
   colors.append(rgb or ([.19,.40,.43] if max(heights)<24 else [.115,.205,.24] if min(heights)<27.49 else [.231,.278,.322]))
 return dict(vertices=vertices,faces=faces,colors=colors,bounds=bounds(s))
roof_mounts={'MountScrew1':(24.8,-63.5),'MountScrew2':(5.8,-46.5),
             'MountScrew3':(32.2,-60.6),'MountScrew4':(30.4,-42),
             'MotorClampScrew1':(15,-64),'MotorClampScrew2':(15,-46)}
def blank_roof(shape):
 from OCP.ShapeUpgrade import ShapeUpgrade_UnifySameDomain
 for x,y in roof_mounts.values():
  shape=join(shape,cyl((x,y,24.8),Z,2.85,2.7))
 unify=ShapeUpgrade_UnifySameDomain(shape,True,True,False)
 unify.Build()
 return unify.Shape()
# Stud positions at the nominal lock alignment.
mounts=[('Board',x,y) for y in (-16.5,71.5) for x in (rails[0][0],guide_x)]+[
 (kind,x,y) for kind,x in [('Motor',motor_x),('Guide',guide_x)] for y in drive_rows]
folder=root/'test-lid'
omit=set(roof_mounts)|{'ClearWindow','DisplayBackReserve'}|{name for name in S if name.startswith(('DisplayEdgeClip','DisplayClipScrew','PerfMountScrew'))}
def build():
 from OCP.ShapeUpgrade import ShapeUpgrade_UnifySameDomain
 extras={}
 def setpart(n,s,title,role,color=None,**meta):
  update(n,s,(title,role),None if n in S else lid)
  extras[n]=dict(title=title,role=role,**meta)
  if color:extras[n]['color']=color
 for n in omit:del S[n]
 roof=blank_roof(S[lid])
 # Replace the recessed window and former clip reliefs with stock. Keep
 # the motor and battery bearing surfaces at their original elevations.
 roof=join(roof,box(-38,-72,24.8,38,74.9,top))
 roof=cut(roof,box(-39.1,43.6,24.7,-8.25,64.9,25.75))
 # Allow slight board registration and motor travel while the lid is off.
 roof=cut(roof,box(-39.1,63.4,15.2,-38.3,64.3,17.2))
 # Replace the original X15 bearing pad with one opposite the new saddle.
 roof=cut(roof,box(11.9,-60.1,24.4,18.1,-49.9,24.8))
 x=motor_x
 roof=join(roof,box(x-3,-58,24.5,x+3,-52,24.85))
 update('MotorSaddle',join(box(x-3,-67,12.5,x+3,-43,14),box(x-3,-61,14,x+3,-49,14.5)))
 # Rebuild the cradle ears around the new axis, keeping the motor and
 # output shaft fixed and filling both former clearance holes.
 for y in drive_rows:
  add('MotorCradle',box(12,y-3,14,x+3,y+3,24.8))
  bore('MotorCradle',cyl((x,y,13.8),Z,1.4,11.2))
 cradle=ShapeUpgrade_UnifySameDomain(S['MotorCradle'],True,True,False)
 cradle.Build()
 setpart('MotorCradle',cradle.Shape(),'Motor cradle · widened ears',
         'Use the matching saddle. Its M2.5 studs pass through both Ø2.8 mm bores at X 17.25 mm.')
 # Clear the old guide pads. The spacers now ride with the two guides.
 roof=cut(roof,box(27.5,-69,24,38.5,-39,24.8))
 # The bolt shoe passes under the right rail. Bring the steel plate up
 # inboard of the shoe, then reach across to the board's stud centerline.
 x=guide_foot_x
 for i,y in enumerate(drive_rows,1):
  name='SliderGuide'+str(i)
  oldx,oldy=roof_mounts['MountScrew'+str(i+2)]
  # Fill the obsolete bores and remove the tall portions of the old posts.
  add('LockGuideTrack',cyl((oldx,oldy,12.5),Z,1.3,2))
  bore(name,box(27,-68,15.7,34.3,-39,25))
  add(name,box(oldx-1.9,oldy-1.7,14.5,oldx+1.9,oldy+1.7,15.7))
  # The wider end faces away from the motor. Step around the cradle
  # below X30.15 and retain the original printed fingers around the rail.
  lo,hi=(y-2.8,y+1.45) if i==1 else (y-1.45,y+2.8)
  add(name,box(oldx-1.9,y,14.5,oldx+1.9,oldy,15.7))
  add(name,box(x-2.35,lo,14.5,x+1.9,hi,24.8))
  add(name,box(x+.15,y-2.8,14.5,x+1.9,y+2.8,24.8))
  add(name,box(x+.15,y-2.8,arm_bottom,guide_x+2.9,y+2.8,24.8))
  # The steel arm slides into an open-bottom pocket with the bolt
  # retracted. Its round tip continues upwards as the threaded stud.
  bore(name,box(x-1.45,y-1.45,13,guide_x,y+1.45,arm_top))
  bore(name,cyl((guide_x,y,13),Z,1.45,12))
  if i==1:
   add('LockGuideTrack',box(30.3,y,12.5,33.5,oldy,14.5))
  else:
   add('LockGuideTrack',box(28.5,y,12.5,31.9,oldy,14.5))
  add('LockGuideTrack',box(x-2.35,lo,12.5,x+1.9,hi,14.5))
  add('LockGuideTrack',box(x-1.25,y-1.25,14.5,x+1.65,y+1.25,arm_top))
  add('LockGuideTrack',box(x-1.25,y-1.25,arm_bottom,guide_x,y+1.25,arm_top))
  setpart(name,S[name],f'Sliding guide {i} with offset pocket','Insert the steel arm from below with the bolt retracted. The flat shoulder bears against the underside of the right track.')
 # Sliding feet replace the four round tapped pillars.
 for x in (rails[0][0],guide_x):
  for y in (-16.5,71.5):
   roof=join(roof,box(x-2.45,y-2.18,15,x+2.45,y+2.9,24.9))
 roof=display_seat(roof)
 for args in rails:roof=slot(roof,*args)
 # Keep mounting adhesive on solid material, clear of the two left slots.
 for name,x0,x1 in [('BatteryMountPad',left_x+2.5,inner_x-2.5),('BatteryMountPad2',inner_x+2.5,-5.5)]:
  setpart(name,box(x0,-67,24.2,x1,-21,24.8),f'Battery adhesive strip · {x1-x0:g} × 46 × 0.6 mm',
          'Bond to the solid land between openings. Keep adhesive and fasteners out of the slots over the cell.',[.38,.43,.46])
 for i,(kind,x,y) in enumerate(mounts,1):
  if kind=='Board':
   shank=join(cyl((x,y,12.8),Z,2.05,1.2),cyl((x,y,14),Z,1.25,15))
   setpart('BoardStud'+str(i),shank,'M2.5 headed board stud '+str(i),'Seat the low head against the underside of the board. Hold still during tightening.',[.64,.67,.70])
  else:
   n='MotorSaddle' if kind=='Motor' else 'LockGuideTrack'
   start=arm_bottom if kind=='Guide' else 12.5
   add(n,cyl((x,y,start),Z,1.25,29-start))
   title='Offset guide plate' if kind=='Guide' else 'Motor plate'
   setpart(n,S[n],title+' with two fixed M2.5 studs','Thread the exposed ends M2.5 × 0.45. Keep the stud roots smooth.')
  setpart('TopNut'+str(i),nut(x,y,nut_z),f'{kind} · M2.5 top nut {i}','Tighten from above using a thin-wall socket. Loosen to slide together with the matching studs.',[.93,.62,.16])
 for n in ('SliderGuide1','SliderGuide2','LockGuideTrack'):
  unify=ShapeUpgrade_UnifySameDomain(S[n],True,True,False)
  unify.Build()
  update(n,unify.Shape())
 unify=ShapeUpgrade_UnifySameDomain(roof,True,True,False)
 unify.Build()
 setpart(lid,unify.Shape(),'Upper shell · masked e-paper window',f'Five open tracks on {track_pitch:g} mm centers. Both display strips fit from below. Keep hardware clear of the exposed cell and motor.')
 display_strips(setpart,nut,nut_z)
 display_parts(setpart)
 # FreeCAD exports one compound per replaceable item. Keep the assembly
 # positions and per-solid finishes identical in the viewer and STEP.
 cache=Path(__file__).parent/'__pycache__'
 for name,meta in json.loads((cache/'drive-parts.json').read_text(encoding='utf-8')).items():
  setpart(name,read((cache/(name+'.brp')).read_bytes()),**meta)
 for i,(x,lo,hi) in enumerate(rails,1):
  if x==motor_x or x in strip_axes:continue  # These pairs secure the motor and display.
  # On the left track, park the samples between the two installed studs.
  a,b=(-9,64) if x in (rails[0][0],guide_x) else (lo,hi)
  for j,y in enumerate(drive_rows if x==center_x else (2,35),1):
   setpart(f'TestNut{i}{j}',nut(x,y,nut_z),f'Optional loose M2.5 nut {i}.{j}','Remove before tilting the shell.',[.93,.62,.16],track=i,x=x,y=y,low=a,high=b)
 return extras
def export(print_parts=True):
 extras=build()
 folder.mkdir(exist_ok=True)
 for n,meta in extras.items():
  # A purchased component group may have distinct bodies and metal contacts.
  count=len(meta['solid_colors']) if 'solid_colors' in meta else 1
  assert count and BRepCheck_Analyzer(S[n]).IsValid() and len(list(each(S[n])))==count,n
 if print_parts:
  print_stl(slot(box(-6,-6,24.8,6,36,top),0,0,30),folder/'M25-track-sample.stl')
  print_stl(S[lid],folder/'SlideLock15-test-lid.stl')
  for n in ('SliderGuide1','SliderGuide2',*strip_names,'MotorCradle'):
   print_stl(S[n],folder/(n+'.stl'))
 with zipfile.ZipFile(root/'SlideLock15-M25.FCStd') as src:
  doc=ET.fromstring(src.read('Document.xml'))
  objs,records=doc.find('Objects'),doc.find('ObjectData')
  files={n:src.read(n) for n in src.namelist() if n!='Document.xml'}
  for n in omit:
   for group in [objs,records]:group.remove(group.find(f"Object[@name='{n}']"))
   files.pop(n+'.Shape.brp',None)
  uid=max(int(q.get('id')) for q in objs)
  for n,meta in extras.items():
   record=records.find(f"Object[@name='{n}']")
   if record is None:
    uid+=1
    ET.SubElement(objs,'Object',type='Part::Feature',name=n,id=str(uid))
    record=deepcopy(records.find(f"Object[@name='{lid}']"));record.set('name',n);records.append(record)
   for key,val in [('Label',meta['title']),('Label2',meta['role'])]:
    record.find(f".//Property[@name='{key}']/String").set('value',val)
   fn=n+'.Shape.brp';record.find('.//Part').set('file',fn)
   buf=io.BytesIO()
   BRepTools.Write_s(S[n],buf,False,False,TopTools_FormatVersion.TopTools_FormatVersion_VERSION_1)
   files[fn]=buf.getvalue()
   assert abs(vol(read(files[fn]))-vol(S[n]))<.01
   palette=meta.pop('solid_colors',None)
   mesh=web_mesh(S[n],palette)
   # Copper paths and printing are viewer details. The CAM files remain
   # the source of the board artwork and dimensions.
   art=meta.pop('artwork',None)
   if art:
    start=len(mesh['vertices'])
    mesh['vertices'].extend(art['vertices'])
    mesh['faces'].extend([[idx+start for idx in tri] for tri in art['faces']])
    mesh['colors'].extend(art['colors'])
   if n=='DisplayEPaper29':
    mesh['colors']=[[.79,.81,.82] if max(mesh['vertices'][i][2] for i in f)>panel_z+.01 else meta['color'] for f in mesh['faces']]
   elif n!=lid and not palette:del mesh['colors']
   meta.update(mesh)
  for group in [objs,records]:group.set('Count',str(len(group)))
  ET.indent(doc)
  with zipfile.ZipFile(folder/'SlideLock15-test-lid.FCStd','w',zipfile.ZIP_DEFLATED) as out:
   out.writestr('Document.xml',ET.tostring(doc,encoding='utf-8',xml_declaration=True))
   for n,v in files.items():out.writestr(n,v)
 model=dict(omitted=sorted(omit),updates=extras,trackPitch=track_pitch)
 Path('design/versions/prototype-tracks.js').write_text('window.TEST_LID='+json.dumps(model,separators=(',',':'),ensure_ascii=False)+';\n')
 print('Saved',len(S),'parts.')
if __name__=='__main__':export()

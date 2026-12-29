from revise import *
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.TopLoc import TopLoc_Location
from OCP.TopTools import TopTools_FormatVersion
def mesh(s,n):
 BRepMesh_IncrementalMesh(s,.035,False,.55 if n=='ElectronicsPerfboard' else .23,True)
 verts=[];faces=[];index={}
 for f in each(s,TopAbs_FACE):
  loc=TopLoc_Location()
  t=BRep_Tool.Triangulation_s(TopoDS.Face(f),loc)
  ids=[None]
  for i in range(1,t.NbNodes()+1):
   pt=tuple(round(x,5) for x in t.Node(i).Transformed(loc.Transformation()).Coord())
   if pt not in index:index[pt]=len(verts);verts.append(pt)
   ids.append(index[pt])
  for i in range(1,t.NbTriangles()+1):
   face=[ids[j] for j in t.Triangle(i).Get()]
   if f.Orientation()==TopAbs_REVERSED:face.reverse()
   if len(set(face))==3:faces.append(face)
 return verts,faces
roles={'LockGuideTrack':'Tapped guide lugs receive two M2.5 screws from outside the roof.',
'RearShellFit':'Recessed hinge and guard fasteners. Fit the tapped receiver from the phone side.',
'LockKeeper':'Tap the two mounting holes M2.5 × 0.45. Fasten from the phone cavity with 4 mm countersunk screws.',
'MotorBody':'Stock motor with unused tapped holes. Retained by a removable saddle.',
'MotorCradle':'Saddle supports with tapped M2.5 mounting ears.',
'DriveCam':'M2.5 flat-point screw in a tapped metal hub grips the D shaft.',
'MotorShim':'Spacer at the motor face. Existing face screw holes are unused.'}
for n,p in parts.items():
 if n in roles:p['role']=roles[n]
 if n.startswith('DisplayEdgeClip'):p['role']='Tapped e-paper edge support. Fit from the board side.'
 if n.startswith('SliderGuide'):p['role']='Through-bolted guide post.'
 if n in changed or n in roles:
  p['design']='Detachable lid hinges and M2.5 hardware. Check tolerances on a prototype.'
  p['prompt']=p['title']+' — '+p['role']
  p['interfaces']='Check the fitted parts and tool access before production.'
  p['checks']='Concept hardware. Confirm dimensions and strength before manufacture.'
 if n in changed:
  b=bounds(S[n]);p['bounds']=b
  p['dimensions']=' × '.join(f'{b[i+3]-b[i]:.2f}' for i in range(3))+' mm'
  vs,fs=mesh(S[n],n)
  p.update(vertices=vs,faces=fs,colors=[[round(v,3) for v in p['colors'][0]]]*len(fs))
  assert fs and BRepCheck_Analyzer(S[n]).IsValid(),n
for n,p in parts.items():
 if 'M1.6' in str(p['title']) or 'M2 ' in p['role'] or 'insert' in p['role'].lower():print(n,p['title'],p['role'][:90])
out=root/'SlideLock15-M25.FCStd'
doc=ET.Element('Document',SchemaVersion='4',FileVersion='1',ProgramVersion='1.1')
ET.SubElement(doc,'Properties',Count='0')
objs=ET.SubElement(doc,'Objects',Count=str(len(parts)))
records=ET.SubElement(doc,'ObjectData',Count=str(len(parts)))
files={}
for i,(n,p) in enumerate(parts.items(),1):
 ET.SubElement(objs,'Object',type='Part::Feature',name=n,id=str(i))
 props=ET.SubElement(ET.SubElement(records,'Object',name=n),'Properties',Count='3')
 for key,val in [('Label',p['title']),('Label2',p['role'])]:
  ET.SubElement(ET.SubElement(props,'Property',name=key,type='App::PropertyString'),'String',value=val)
 fn=n+'.Shape.brp'
 ET.SubElement(ET.SubElement(props,'Property',name='Shape',type='Part::PropertyPartShape'),'Part',file=fn)
 buf=io.BytesIO()
 BRepTools.Write_s(S[n],buf,False,False,TopTools_FormatVersion.TopTools_FormatVersion_VERSION_1)
 files[fn]=buf.getvalue()
 assert abs(vol(read(files[fn]))-vol(S[n]))<.01,n
ET.indent(doc)
with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED) as archive:
 archive.writestr('Document.xml',ET.tostring(doc,encoding='utf-8',xml_declaration=True))
 for f,v in files.items():archive.writestr(f,v)
data['config'].update(nativePath='../'+str(out),directMounts=True,description='Printed hinges · 3 mm single-head pins · 27 M2.5 screws · direct threads')
data['parts']=list(parts.values())
# Store a uniform part color once, preserving multicolor face data.
import gzip
for p in data['parts']:
 if p['colors'] and all(rgb==p['colors'][0] for rgb in p['colors']):
  p['color']=p.pop('colors')[0]
payload=json.dumps(data,separators=(',',':'),ensure_ascii=False)
folder=Path('design/versions')
(folder/'prototype-m25.js').write_text('window.PRODUCT_DATA='+payload+';\n')
(folder/'prototype-m25.json.gz').write_bytes(gzip.compress(payload.encode(),compresslevel=6,mtime=0))
print(len(parts),'parts exported')

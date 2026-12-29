"""Export the hinge leaves and matching side cover from the current FreeCAD solids, in mm."""
import io,zipfile,struct
from collections import Counter
from pathlib import Path
from OCP.BRepTools import BRepTools
from OCP.BRep import BRep_Builder
from OCP.TopoDS import TopoDS_Shape
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.StlAPI import StlAPI_Writer
from OCP.BRepBuilderAPI import BRepBuilderAPI_Transform
from OCP.gp import gp_Trsf,gp_Ax1,gp_Pnt,gp_Dir,gp_Vec
from OCP.Bnd import Bnd_Box
from OCP.BRepBndLib import BRepBndLib
import math
folder=Path('output/cad/prototype')
dst=folder/'printed-hinges'
dst.mkdir(exist_ok=True)
archive=zipfile.ZipFile(folder/'SlideLock15-M25.FCStd')
for name in ['LowerHingeBracket','UpperHingeBracket','LidHingeBracket1','LidHingeBracket2','HingePinGuard']:
 s=TopoDS_Shape()
 BRepTools.Read_s(s,io.BytesIO(archive.read(name+'.Shape.brp')),BRep_Builder())
 tr=gp_Trsf()
 tr.SetRotation(gp_Ax1(gp_Pnt(),gp_Dir(1,0,0)),math.pi/2)
 s=BRepBuilderAPI_Transform(s,tr,True).Shape()
 bb=Bnd_Box();BRepBndLib.AddOptimal_s(s,bb,False,False)
 tr.SetTranslation(gp_Vec(bb.CornerMin(),gp_Pnt()))
 s=BRepBuilderAPI_Transform(s,tr,True).Shape()
 BRepMesh_IncrementalMesh(s,.01,False,.12,True)
 path=dst/(name+'.stl')
 w=StlAPI_Writer();w.ASCIIMode=False
 assert w.Write(s,str(path))
 edges=Counter()
 for rec in struct.iter_unpack('<12fH',path.read_bytes()[84:]):
  a,b,c=rec[3:6],rec[6:9],rec[9:12]
  edges.update([(a,b),(b,c),(c,a)])
 bad=sum(1 for (a,b),v in edges.items() if a==b or v!=1 or edges[b,a]!=1)
 print(name,len(edges),bad)
 assert bad==0

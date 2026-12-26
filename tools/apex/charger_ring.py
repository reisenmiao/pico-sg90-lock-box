"""One-piece rim retainer for the Ø56 × 6 puck on the 0.8 mm APEX shim.

The -X notch passes the cable under a continuous rim. Each foot bears on
a diagonal M2.5 track. The charging area stays open through the top.
"""
import math
from OCP.BRepBuilderAPI import BRepBuilderAPI_Transform
from OCP.BRepFilletAPI import BRepFilletAPI_MakeFillet, BRepFilletAPI_MakeChamfer
from OCP.gp import gp_Ax1, gp_Dir, gp_Trsf
from OCP.TopAbs import TopAbs_EDGE
from OCP.TopoDS import TopoDS

if __package__:
    from . import camera_mount as cad
else:
    import camera_mount as cad

STL = '10-Charger-ring-x1.stl'
KIT = 'Charger-ring.3mf'
TEST = 'Charger-ring-test.3mf'
ANGLES = (55, 125, 235, 305)
TOP, LIP = 14., 13.
WALL, OUTER, OPENING = 28.3, 29.9, 26.6
COVER_GAP = .35
SCREW = 40.


def rotate(s, degrees=180):
    axis=gp_Ax1(cad.P(0,0,0),gp_Dir(0,0,1))
    tr=gp_Trsf()
    tr.SetRotation(axis,math.radians(degrees))
    return BRepBuilderAPI_Transform(s,tr,True).Shape()


def ring():
    # Mount at R40 inside each existing 9.6 mm diagonal track.
    # Flat phone side prints down. The head seats are recessed from above.
    base=cad.cyl(0,0,6.2,OUTER,TOP-6.2)
    foot=cad.box((28+SCREW)/2,0,4.2,SCREW-28,8.6,TOP-4.2)
    foot=cad.solid(cad.join(foot,cad.cyl(SCREW,0,4.2,4.3,TOP-4.2)))
    foot=cad.cut(foot,cad.cyl(SCREW,0,4,1.55,3))
    foot=cad.cut(foot,cad.cyl(SCREW,0,6.2,2.7,TOP-6.2+1))
    for angle in ANGLES:
        base=cad.join(base,rotate(foot,angle))
    base=cad.solid(base)
    # Ease the eight roots in the transition from the wall to the lugs.
    blend=BRepFilletAPI_MakeFillet(base)
    for edge in cad.each(base,TopAbs_EDGE):
        x,y,z,u,v,w=cad.bounds(edge)
        if z==6.2 and w==TOP and abs(math.hypot(x,y)-OUTER)<.001 and x==u and y==v:
            blend.Add(1.4,TopoDS.Edge(edge))
    assert blend.NbContours()==8,blend.NbContours()
    body=cad.cut(blend.Shape(),cad.cyl(0,0,3,WALL,LIP-3))
    body=cad.cut(body,cad.cyl(0,0,LIP-.2,OPENING,2))
    # Keep the whole circular lip. Only the underside needs a passage
    # for the Ø4 strain relief. The ring lowers over the installed lead.
    body=cad.cut(body,cad.box(-30,0,3,10,6.4,LIP-3))
    body=cad.solid(body)
    bevel=BRepFilletAPI_MakeChamfer(body)
    for edge in cad.each(body,TopAbs_EDGE):
        x,y,z,u,v,w=cad.bounds(edge)
        if z==w==TOP and x< -26 and u>26:
            bevel.Add(.25,TopoDS.Edge(edge))
        elif z==w==TOP and x < -29.8:
            bevel.Add(.3,TopoDS.Edge(edge))
            break
    return cad.solid(bevel.Shape())


def print_ring(s):
    tris=list(cad.triangles(s))
    xmin=min(pt[0] for face in tris for pt in face)
    ymax=max(pt[1] for face in tris for pt in face)
    cad.stl(STL,[[(x-xmin,ymax-y,TOP-z) for x,y,z in face] for face in tris])


def replace_stops(doc, files):
    """Reuse the first Part::Feature, clearing the obsolete jaw dependencies."""
    for group in ('Objects', 'ObjectData'):
        section=doc.find(group)
        for obj in list(section):
            attr='Name' if obj.tag=='ObjectDeps' else 'name'
            name=obj.get(attr,'')
            # The shim matches the Ø56 puck diameter. Store the finished
            # solid as a feature so recompute cannot restore the old Ø36 extrusion.
            if name=='ShimProfile':
                section.remove(obj)
                continue
            if name=='Shim':
                if obj.tag=='ObjectDeps':
                    obj[:]=[]
                    obj.set('Count','0')
                elif group=='Objects':
                    obj.set('type','Part::Feature')
                else:
                    props=obj.find('Properties')
                    keep={'ExpressionEngine','Label','Label2','Placement','Shape','ShapeMaterial','Visibility'}
                    for field in props.findall('Property'):
                        if field.get('name') not in keep:
                            props.remove(field)
                    props.set('Count',str(len(props.findall('Property'))))
                    expr=props.find('.//ExpressionEngine')
                    expr[:]=[]
                    expr.set('count','0')
                continue
            if not name.startswith('Jaw_'):
                continue
            if name!='Jaw_1':
                section.remove(obj)
                continue
            obj.set(attr,'ChargerRing')
            if obj.tag=='ObjectDeps':
                obj[:]=[]
                obj.set('Count','0')
        section.set('Count',str(len(section.findall('Object'))))
    for f in list(files):
        if f.startswith(('Jaw_', 'ShimProfile.')):
            del files[f]
    deck=doc.find("./ObjectData/Object[@name='Deck']")
    # StopRadius still locates the rear cover at the original 2 mm offset.
    for field, value in (('PuckDiameter',56), ('PuckThickness',6)):
        prop=deck.find(f".//Property[@name='{field}']")
        prop.attrib.update(doc='Fixed size for the Ø56 × 6 mm charger ring.',ro='1')
        assert float(prop.find('Float').get('value'))==value
    deck.find(".//Property[@name='ShimThickness']").set('doc','Fit one 0.8 mm shim below the puck.')
    item=doc.find("./ObjectData/Object[@name='ChargerRing']")
    item.find(".//Property[@name='Shape']/Part").set('file','ChargerRing.Shape.brp')
    expr=item.find('.//ExpressionEngine')
    expr[:]=[]
    expr.set('count','0')
    loc=item.find('.//PropertyPlacement')
    loc.attrib.update(Px='0',Py='0',Pz='0',Q0='0',Q1='0',Q2='0',Q3='1',A='0',Ox='0',Oy='0',Oz='1')
    item.find(".//Property[@name='Label']/String").set('value','Charger ring (Ø56 × 6 mm)')
    item.find(".//Property[@name='Fastener']/String").set('value','4 × M2.5 × 6 mm socket heads and M2.5 nuts below')

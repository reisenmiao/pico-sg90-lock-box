"""APEX hand tool and removable inline socket. Print both keyed faces up.

From the repo root, after printed_screws.py, run this script to build the
STL and STEP. Run driver_kit.py and then this script with --web for the UI.
"""
import argparse
import hashlib
import json
import math
import struct
from OCP.BRepBuilderAPI import BRepBuilderAPI_MakeEdge, BRepBuilderAPI_MakeFace, BRepBuilderAPI_MakePolygon, BRepBuilderAPI_MakeWire
from OCP.BRepOffsetAPI import BRepOffsetAPI_ThruSections
from OCP.BRepPrimAPI import BRepPrimAPI_MakePrism
from OCP.BRepPrimAPI import BRepPrimAPI_MakeCone
from OCP.GC import GC_MakeArcOfCircle
from OCP.BRepFilletAPI import BRepFilletAPI_MakeChamfer
from OCP.IFSelect import IFSelect_RetDone
from OCP.STEPControl import STEPControl_AsIs, STEPControl_Reader, STEPControl_Writer
from OCP.TopAbs import TopAbs_EDGE
from OCP.TopoDS import TopoDS
from OCP.gp import gp_Vec
from camera_mount import P, ROOT, WEB, axis, box, each, join, common, cut, cyl, hex_prism, solid, vol, bounds, stl, print_coords, mesh, write_web, triangles
from cover_track import prism, slot
from printed_screws import DEPTH, LENGTH, WIDTH, FLATS, RADIUS, STL, load_stl

FILE = '07a-Hex-driver-x1.stl'
STEP = '07a-Hex-driver.step'
NOSE = '07d-Inline-socket-x1.stl'
NOSE_STEP = '07d-Inline-socket.step'
SOCKET_H, INSERT = 9., 4.6
KIT = 'Driver-test.3mf'
THICK, AF = 3.6, FLATS+.30
BLADE, REACH = .8, .8
EYE, SPAN = 6.6, 34.
SHOULDER, NECK = 46.6, 5.
SEAT = THICK-2.1
DRIVE = THICK-1.8
KEY_L, KEY_W, KEY_H = 2.4,.76,.76
CHANNEL = THICK-.48


def blank():
    # Two equal round bosses joined by a slim beam. The grip and blade neck
    # are tangent to both the boss arcs and the straight sections.
    outline = BRepBuilderAPI_MakeWire()
    def edge(*args):
        outline.Add(BRepBuilderAPI_MakeEdge(*args).Edge())
    def p(x,y):
        return P(x,y,0)
    def arc(a,m,b):
        edge(GC_MakeArcOfCircle(p(*a),p(*m),p(*b)).Value())
    def elbow(x,halfwidth,r,dx,sign):
        # Return the tangent on the circular boss, a point on the small
        # blend radius, and the tangent on the adjoining straight edge.
        cy=halfwidth+r
        cx=dx*math.sqrt((EYE+r)**2-cy**2)
        theta=math.atan2(cx,cy)/2
        return ((x+cx*EYE/(EYE+r),sign*cy*EYE/(EYE+r)),
                (x+cx-r*math.sin(theta),sign*(cy-r*math.cos(theta))),
                (x+cx,sign*halfwidth))
    for sign in (-1,1):
        a,b,c = elbow(0,4.2,5,1,sign)
        d,e,f = elbow(SPAN,4.2,5,-1,sign)
        g,h,j = elbow(SPAN,2,1.5,1,sign)
        path = [(a,b,c),(c,f),(f,e,d),(d,(SPAN,sign*EYE),g),(g,h,j),(j,(SHOULDER,sign*2))]
        if sign==1:
            edge(p(SHOULDER,-2),p(SHOULDER,2))
            path=[seg[::-1] for seg in reversed(path)]
        for seg in path:
            if len(seg)==3: arc(*seg)
            else: edge(p(*seg[0]),p(*seg[1]))
    arc(a,(-EYE,0),(a[0],-a[1]))
    face = BRepBuilderAPI_MakeFace(outline.Wire()).Face()
    grip = BRepPrimAPI_MakePrism(face,gp_Vec(0,0,THICK)).Shape()
    # Chamfer the continuous outside edge. End the bevel before the blade.
    bevel = BRepFilletAPI_MakeChamfer(grip)
    for z,amount in ((0,.28),(THICK,.64)):
        edge = next(e for e in each(grip,TopAbs_EDGE)
                    if bounds(e)[0]<-6 and bounds(e)[2]==bounds(e)[5]==z)
        bevel.Add(amount,TopoDS.Edge(edge))
    bevel.Build()
    assert bevel.IsDone()
    # The short blade runs in-plane on every layer, all the way to the bed.
    h=BLADE/2
    pts=[(SHOULDER-.1,h+.1),(SHOULDER,h+.1),(SHOULDER+.1,h),
         (SHOULDER+REACH-.08,h),(SHOULDER+REACH,h-.08)]
    tip=prism([(x,-y,0) for x,y in pts]+[(x,y,0) for x,y in pts[::-1]],(0,0,THICK))
    return solid(join(bevel.Shape(),tip))


def socket(x, floor, top=THICK, turn=False):
    # Both sockets open upwards, with a 0.3 mm lead-in.
    loft = BRepOffsetAPI_ThruSections(True,True)
    for z,af in [(floor,AF),(top-.3,AF),(top+.1,AF+.8)]:
        wire = BRepBuilderAPI_MakePolygon()
        for i in range(6):
            a = i*math.pi/3 + (math.pi/2 if turn else 0)
            wire.Add(P(x+af/math.sqrt(3)*math.sin(a),af/math.sqrt(3)*math.cos(a),z))
        wire.Close()
        loft.AddWire(wire.Wire())
    loft.Build()
    assert loft.IsDone()
    return loft.Shape()


def inline_socket():
    # The rear opening fits over the rectangular neck. Stop on its shoulders
    # and keep the fragile blade free inside a separate clearance slot.
    def taper(z,r1,r2,h):
        return BRepPrimAPI_MakeCone(axis(0,0,z),r1,r2,h).Shape()
    shape=taper(0,4.7,5,.3)
    for layer in (cyl(0,0,.3,5,1.3),taper(1.6,5,4.7,.3),
                  cyl(0,0,1.9,4.7,.6),taper(2.5,4.7,5,.3),
                  cyl(0,0,2.8,5,SOCKET_H-3.3),taper(SOCKET_H-.5,5,4.5,.5)):
        shape=join(shape,layer)
    entrance=BRepOffsetAPI_ThruSections(True,True)
    for z,d in [(-.1,.4),(.3,0),(INSERT,0)]:
        rect=BRepBuilderAPI_MakePolygon()
        for i,j in [(1,1),(-1,1),(-1,-1),(1,-1)]:
            rect.Add(P(i*(2.15+d),j*(1.95+d),z))
        rect.Close()
        entrance.AddWire(rect.Wire())
    entrance.Build()
    shape=cut(shape,entrance.Shape())
    shape=cut(shape,box(0,0,INSERT-.1,1.6,3.9,1.2))
    floor=SOCKET_H-(THICK-DRIVE)
    shape=cut(shape,socket(0,floor,SOCKET_H,True))
    shape=solid(join(shape,box(0,0,floor-.1,KEY_W,KEY_L,KEY_H+.1)))
    head=cut(hex_prism(0,0,floor,FLATS,2,rotate=True),box(0,0,floor-.1,WIDTH,LENGTH,DEPTH+.1))
    assert vol(common(shape,head))<1e-6 and floor-INSERT-1.1>=1.49
    assert bounds(shape)==(-5,-5,0,5,5,SOCKET_H)
    assert vol(common(shape,box(0,0,0,4,THICK,INSERT)))<1e-6
    assert vol(common(shape,box(0,0,INSERT,1,THICK,REACH)))<1e-6
    stl(NOSE,list(triangles(shape)))
    step_file(shape,NOSE_STEP)


def build():
    part = cut(blank(),socket(0,DRIVE))
    # Centre key aligned across opposite flats. The key and the socket both
    # contact the nominal head after roughly 6 degrees of relative rotation.
    part = join(part,box(0,0,DRIVE-.1,KEY_L,KEY_W,KEY_H+.1))
    part = cut(part,socket(SPAN,SEAT))
    part = cut(part,cyl(SPAN,0,-.1,2.,THICK+.2))
    part = solid(cut(part,slot(9.,SPAN-9.,0,1.65,CHANNEL,1)))
    assert bounds(part)==(-EYE,-EYE,0,SHOULDER+REACH,EYE,THICK),bounds(part)
    # Check entry, screw clearance, anti-rotation and the bearing ledge.
    nut = hex_prism(SPAN,0,SEAT,5.5,2.4)
    assert vol(common(part,nut))<1e-6
    assert vol(common(part,cyl(SPAN,0,-1,1.55,7)))<1e-6
    assert vol(common(part,hex_prism(SPAN,0,SEAT,5.5,2.4,rotate=True)))>.01
    bearing = cut(hex_prism(SPAN,0,SEAT-.3,5.5,.3),cyl(SPAN,0,0,2.,2))
    assert abs(vol(common(part,bearing))-vol(bearing))<1e-5
    # Drive grips the outer flats and seats the key inside the straight slot.
    assert FLATS < AF < 2*RADIUS
    head = cut(hex_prism(0,0,DRIVE,FLATS,2),box(0,0,DRIVE-.1,LENGTH,WIDTH,DEPTH+.1))
    assert vol(common(part,head))<1e-6 and KEY_H < DEPTH
    assert vol(common(part,hex_prism(0,0,DRIVE,FLATS,2)))>1.
    angle=math.pi/6-math.acos(AF/(2*RADIUS))
    assert abs(KEY_L*math.sin(angle)+KEY_W*math.cos(angle)-WIDTH)<.01
    # Slot fit, floor clearance and 360 degree clearance in the smallest bore.
    assert DEPTH>REACH and LENGTH>THICK and BLADE<WIDTH
    assert math.hypot(THICK,4)<6.7 and NECK>1.4
    stl(FILE,print_coords(part))
    step_file(part,STEP)
    inline_socket()


def step_file(part,filename):
    writer = STEPControl_Writer()
    assert writer.Transfer(part,STEPControl_AsIs)==IFSelect_RetDone
    assert writer.Write(str(ROOT/filename))==IFSelect_RetDone
    reader = STEPControl_Reader()
    assert reader.ReadFile(str(ROOT/filename))==IFSelect_RetDone
    assert reader.TransferRoots()
    check = solid(reader.OneShape())
    assert abs(vol(check)-vol(part))<.001
    print('Driver volume (mm³)', round(vol(part),2), 'bounds',bounds(check))


def drive_section(inline=False):
    """Section the fitted print meshes. Only the viewer gets this cut."""
    import numpy as np
    import manifold3d as m
    def read_part(name,offset):
        triangles = load_stl((ROOT/name).read_bytes())
        v,i = np.unique(triangles.reshape(-1,3),axis=0,return_inverse=True)
        obj = m.Manifold(m.Mesh((v+offset).astype('f4'),i.reshape(-1,3).astype('u4')))
        assert obj.status()==m.Error.NoError and obj.volume()>0
        return obj
    tool = read_part(FILE,[-EYE,-EYE,0])
    screw = read_part(STL[16],[0,0,DRIVE])
    solids = [('DriverCut',tool,'34465a','788fa5')]
    if inline:
        # Rotate the tip so its blade, both keys and the head slot share
        # the same section plane. Sleeve axis is vertical in this view.
        tool = tool.transform(((0,0,1,-THICK/2),(0,-1,0,0),(1,0,0,INSERT-SHOULDER)))
        nose = read_part(NOSE,[0,0,0]).rotate((0,0,-90))
        screw = screw.translate((0,0,SOCKET_H-THICK))
        # Float32 rounding at X=53.2 can move the mating plane by a few
        # millionths of a millimetre. Check the actual contact is planar.
        joint=tool ^ nose
        if not joint.is_empty():
            assert all(abs(joint.bounding_box()[i]-INSERT)<4e-6 for i in (2,5))
        assert (nose ^ screw).volume()<1e-6
        solids = [('TipCut',tool,'273847','536478'),('NoseCut',nose,'536478','a6b6c7')]
        clip = m.Manifold.cube((12,8,15)).translate((-6,0,-2))
    else:
        assert (tool ^ screw).volume()<1e-6
        clip = m.Manifold.cube((16,8,7)).translate((-8,0,0))
    solids.append(('AxialHeadCut' if inline else 'HeadCut',screw,'c3490c','ff761c'))
    result = []
    for name,obj,color,section in solids:
        cutmesh = (obj ^ clip).to_mesh()
        triangles=cutmesh.vert_properties[cutmesh.tri_verts]
        front=np.all(np.abs(triangles[:,:,1])<1e-4,axis=1)
        assert front.any()
        result.append(dict(name=name, family='Section', **mesh([
            (triangles[~front].tolist(),color),(triangles[front].tolist(),section)])))
    return result


def web():
    prefix,text = WEB.read_text().split('window.PRODUCT_DATA=',1)
    data = json.loads(text.rstrip().removesuffix(';'))
    body,bevel,channel,ring,seat,key = [],[],[],[],[],[]
    for rec in struct.iter_unpack('<12fH',(ROOT/FILE).read_bytes()[84:]):
        face = [rec[i:i+3] for i in (3,6,9)]
        if all(abs(z-CHANNEL)<.001 for x,y,z in face):
            channel.append(face)
        elif all(min(abs(z-height) for height in (SEAT,DRIVE))<.001 for x,y,z in face):
            seat.append(face)
        elif all(abs(x-EYE)<=1.21 and abs(y-EYE)<=.4 for x,y,z in face):
            key.append(face)
        elif any(all(math.hypot(x-cx,y-EYE)<4 for x,y,z in face) for cx in (EYE,SPAN+EYE)):
            ring.append(face)
        elif .65<abs(rec[2])<.75:
            bevel.append(face)
        else:
            body.append(face)
    assert body and channel and ring and seat and bevel and key
    driver = dict(name='HexDriver', title='Hex wrench · 5.5 mm / M3',
                  family='PrintedFastener', file=FILE, qty=1,
                  fit=dict(ring=EYE,nut=EYE+SPAN,shoulder=EYE+SHOULDER,
                           center=EYE,seat=SEAT,drive=DRIVE,thickness=THICK),
                  **mesh([(body,'536478'),(bevel,'8594a5'),(channel,'344256'),
                          (ring,'253346'),(seat,'637488'),(key,'b7c5d2')]))
    barrel,lining,tip,edge=[],[],[],[]
    floor=SOCKET_H-THICK+DRIVE
    for rec in struct.iter_unpack('<12fH',(ROOT/NOSE).read_bytes()[84:]):
        face=[rec[i:i+3] for i in (3,6,9)]
        if all(abs(x)<=.4 and abs(y)<=1.21 and z>floor-.01 for x,y,z in face):
            tip.append(face)
        elif all(math.hypot(x,y)<4 for x,y,z in face):
            lining.append(face)
        elif .65<abs(rec[2])<.75:
            edge.append(face)
        else:
            barrel.append(face)
    assert all([barrel,lining,tip,edge])
    nose=dict(name='InlineSocket', title='Vertical socket · 5.5 mm',
              family='PrintedFastener',file=NOSE,qty=1,stlSize=[10,10,9],
              fit=dict(insert=INSERT,floor=floor),
              **mesh([(barrel,'91a2b3'),(lining,'48576c'),(tip,'d1e0ee'),(edge,'b5c5d5')]))
    data['fasteners'] = [driver,nose]+[p for p in data['fasteners'] if p['name'] not in ('HexDriver','InlineSocket')]
    data['driverSection'] = drive_section()
    data['inlineSection'] = drive_section(inline=True)
    for name in (FILE,STEP,NOSE,NOSE_STEP,KIT):
        data['revisions'][name] = hashlib.sha256((ROOT/name).read_bytes()).hexdigest()[:12]
    write_web(prefix,data)


if __name__=='__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('--web',action='store_true')
    if args.parse_args().web:
        web()
    else:
        build()

"""Print and inspect the optional APEX two-socket card and integrated driver.

Run 'python tools/apex/tool_card.py', 'python tools/apex/card_kit.py' and
'python tools/apex/tool_card.py --web' from the repository root.
Z=0 is the card underside. STEP and web share the assembled reference frame.
"""
import argparse
import hashlib
import json
import math
from OCP.BRepBuilderAPI import BRepBuilderAPI_Transform
from OCP.BRepFilletAPI import BRepFilletAPI_MakeChamfer, BRepFilletAPI_MakeFillet
from OCP.BRepPrimAPI import BRepPrimAPI_MakeCone
from OCP.gp import gp_Ax1, gp_Trsf, gp_Dir
from OCP.IFSelect import IFSelect_RetDone
from OCP.STEPControl import STEPControl_AsIs, STEPControl_Reader, STEPControl_Writer
from OCP.TopAbs import TopAbs_EDGE, TopAbs_SOLID
from OCP.TopoDS import TopoDS
from camera_mount import (P, ROOT, WEB, axis, box, each, join, common, cut, cyl, hex_prism,
                          solid, vol, bounds, stl, mesh, write_web, triangles)
from cover_track import translate, slot
from hex_driver import (socket, DRIVE, SEAT, KEY_L, KEY_W, KEY_H, THICK,
                        FLATS, DEPTH, WIDTH, LENGTH)

WIDTH_CARD, HEIGHT = 72., 34.
HEAD, NUT, X = -24., -6.5, 21.1
BEARING_AF, JOURNAL, GROOVE = 13.6, 6.6, 5.5
ROOF, TOP, HEIGHT_DRIVER = 7.6, 13.6, 22.
FLOOR = HEIGHT_DRIVER - (THICK - DRIVE)
NUT_X, CENTER, TIP = 31.75, ROOF/2, 26.9
NAMES = ['ToolCard','Thumbwheel','DialScrew','DialNut']
FILES = ['07e-Tool-card-x1.stl','07f-Thumbwheel-x1.stl']
TITLES = ['Tool card','Gear-style thumbwheel','M2.5 × 10 mm screw','M2.5 nut']
STEP, KIT = 'Tool-card.step','Tool-card.3mf'


def turn(s,deg,x=0,up=True):
    tr=gp_Trsf()
    tr.SetRotation(gp_Ax1(P(x,0,0),gp_Dir(0,0,1) if up else gp_Dir(1,0,0)),math.radians(deg))
    return BRepBuilderAPI_Transform(s,tr,True).Shape()


def cone(x,y,z,r1,r2,h):
    return BRepPrimAPI_MakeCone(axis(x,y,z),r1,r2,h).Shape()


def read_step(file):
    reader=STEPControl_Reader()
    assert reader.ReadFile(str(ROOT/file))==IFSelect_RetDone
    assert reader.TransferRoots()
    return list(each(reader.OneShape(),TopAbs_SOLID))


def plate():
    block=box(0,0,0,WIDTH_CARD,HEIGHT,THICK)
    rounding=BRepFilletAPI_MakeFillet(block)
    for edge in each(block,TopAbs_EDGE):
        b=bounds(edge)
        if b[5]-b[2]>3: rounding.Add(6.,TopoDS.Edge(edge))
    block=rounding.Shape()
    bevel=BRepFilletAPI_MakeChamfer(block)
    for z,amount in ((0,.32),(THICK,.72)):
        e=next(e for e in each(block,TopAbs_EDGE) if bounds(e)[2]==bounds(e)[5]==z)
        bevel.Add(amount,TopoDS.Edge(e))
    block=bevel.Shape()
    # Leave full-height lands at both working mouths. The shallow lower
    # surface between them gives thumb purchase without weakening the seats.
    field=slot(HEAD,NUT,0,9.,THICK-.52,.8)
    for x in (HEAD,NUT):
        field=cut(field,cone(x,0,THICK-.62,7.,6.1,.90))
    block=cut(block,field)
    block=cut(block,socket(HEAD,DRIVE))
    block=join(block,box(HEAD,0,DRIVE-.1,KEY_L,KEY_W,KEY_H+.1))
    block=cut(block,socket(NUT,SEAT))
    block=cut(block,cyl(NUT,0,-.2,2.,4.))
    # Reinforce only the right-hand bearing. The top slot receives a nut
    # before the one-piece driver is dropped in from above.
    housing=box(22.5,0,THICK,25.,23.,ROOF-THICK)
    rounding=BRepFilletAPI_MakeFillet(housing)
    for edge in each(housing,TopAbs_EDGE):
        b=bounds(edge)
        if b[5]-b[2]>3: rounding.Add(10.85 if b[0]<20 else 3.8,TopoDS.Edge(edge))
    housing=rounding.Shape()
    bevel=BRepFilletAPI_MakeChamfer(housing)
    bevel.Add(.6,next(TopoDS.Edge(e) for e in each(housing,TopAbs_EDGE)
                         if bounds(e)[2]==bounds(e)[5]==ROOF))
    block=join(block,bevel.Shape())
    # Six flats locate the round running journal under the radial load of
    # the screw. The corners give clearance for debris and print variation.
    block=cut(block,hex_prism(X,0,-.2,BEARING_AF,ROOF+.4,rotate=True))
    block=cut(block,box(NUT_X,0,.84,2.4,5.2,ROOF))
    block=cut(block,horizontal(cyl(0,0,X+5.,1.5,12.)))
    return solid(block)


def horizontal(shape):
    # Local +Z becomes +X; the nut flats bear against the two Y walls.
    tr=gp_Trsf()
    tr.SetRotation(gp_Ax1(P(0,0,0),gp_Dir(0,1,0)),math.pi/2)
    return translate(BRepBuilderAPI_Transform(shape,tr,True).Shape(),0,0,CENTER)


def gear_grip():
    # The original 07f face has 32 round scallops, half a pitch off the X axis.
    # Build face-down. The assembly flips the dimple to Y=+4.1.
    grip=join(cone(0,0,0,12.25,13.,.75),cyl(0,0,.75,13.,4.2))
    grip=join(grip,cone(0,0,4.95,13.,12.55,.45))
    for j in range(32):
        angle=math.tau*(j+.5)/32
        grip=cut(grip,cyl(13.45*math.cos(angle),13.45*math.sin(angle),-.2,1.05,5.8))
    return cut(grip,cone(6.,-4.1,-.1,4.45,3.15,1.3))


def wheel():
    # Bed face at Z0. The socket and the raised straight key print upwards.
    # Both sides of the screw groove have support-free 45 degree flanks.
    grip=gear_grip()
    hub=[cyl(0,0,5.4,8.35,.6),
         cyl(0,0,6.,JOURNAL,1.05),
         cone(0,0,7.05,JOURNAL,GROOVE,1.1),
         cyl(0,0,8.15,GROOVE,3.3),
         cone(0,0,11.45,GROOVE,JOURNAL,1.1),
         cyl(0,0,12.55,JOURNAL,1.45),
         cone(0,0,14.,JOURNAL,5.,1.60),
         cyl(0,0,15.6,5.,5.9),
         cone(0,0,21.5,5.,4.5,.5)]
    for s in hub: grip=join(grip,s)
    grip=cut(grip,socket(0,FLOOR,HEIGHT_DRIVER,True))
    return solid(join(grip,box(0,0,FLOOR-.1,KEY_W,KEY_L,KEY_H+.1)))


def fasteners():
    # Purchased hardware is included in STEP and preview only. Threads are
    # represented by their major diameter, as in the APEX camera assembly.
    end=TIP+10.
    screw=join(cyl(0,0,TIP,1.25,10.),cyl(0,0,end,2.5,1.45))
    screw=join(screw,cone(0,0,end+1.45,2.5,2.15,.55))
    for w,l in ((.7,3.1),(3.1,.7)):
        screw=cut(screw,box(0,0,end+1.1,w,l,1.))
    nut=cut(hex_prism(0,0,NUT_X-1,5,2,rotate=True),cyl(0,0,NUT_X-1.1,1.25,2.2))
    return solid(horizontal(screw)),solid(horizontal(nut))


def assembly():
    base,dial=plate(),wheel()
    screw,nut=fasteners()
    driver=translate(turn(dial,180,up=False),X,0,TOP)
    parts=[base,driver,screw,nut]
    for i,part in enumerate(parts):
        for j in range(i):
            assert abs(vol(common(part,parts[j])))<1e-6,(i,j)
    head=cut(hex_prism(HEAD,0,DRIVE,FLATS,2),box(HEAD,0,DRIVE-.1,LENGTH,WIDTH,DEPTH+.1))
    seat=hex_prism(NUT,0,SEAT,FLATS,2.4)
    assert vol(common(head,base))<1e-6 and vol(common(seat,base))<1e-6
    assert vol(common(turn(head,30,HEAD),base))>.1 and vol(common(turn(seat,30,NUT),base))>.1
    assert vol(common(cyl(NUT,0,-1.,1.55,7.),base))<1e-6
    assert vol(common(base,cyl(X,0,-.1,JOURNAL,ROOF+.2)))<1e-6
    assert abs(bounds(dial)[5]-HEIGHT_DRIVER)<1e-6
    assert abs(bounds(driver)[2]+8.4)<1e-6
    # Verify top-loading nut access, right-hand screw access and shoulder
    # retention. Back the screw off to withdraw the driver.
    assert vol(common(base,box(NUT_X,0,.85,2.38,5.18,10.)))<1e-6
    assert vol(common(base,horizontal(cyl(0,0,TIP,1.25,18.))))<1e-6
    assert vol(common(translate(driver,0,0,1.8),screw))>.01
    assert TIP-X<JOURNAL and TIP-X>GROOVE
    assert vol(common(translate(screw,-.3,0,0),driver))<1e-6
    assert vol(common(translate(screw,-.4,0,0),driver))>.001
    for name,obj in zip(FILES[:2],[base,dial],strict=True):
        stl(name,list(triangles(obj)))
        print(name,bounds(obj),round(vol(obj),2))
    writer=STEPControl_Writer()
    for part in parts: assert writer.Transfer(part,STEPControl_AsIs)==IFSelect_RetDone
    assert writer.Write(str(ROOT/STEP))==IFSelect_RetDone
    check=read_step(STEP)
    assert len(check)==4
    for i,s in enumerate(check):
        assert abs(vol(solid(s))-vol(parts[i]))<.002
    print('Four STEP solids verified. Two printed parts, M2.5 screw and nut.')


def painted(i,shape):
    groups={}
    for tri in triangles(shape):
        x,y,z=[sum(col)/3 for col in zip(*tri)]
        zs=[v[2] for v in tri]
        r=math.hypot(x-X,y)
        if i==0:
            d=min(max(math.hypot(u-a,v) for u,v,w in tri) for a in (HEAD,NUT))
            c='394c61'
            if abs(z-3.08)<.001: c='233245'
            elif max(zs)-min(zs)>.65 and z>2.8: c='708597'
            if d<3.75 and max(zs)>.01:
                c='233042' if max(zs)-min(zs)>.05 else '586d81'
                if max(abs(x-HEAD),abs(y))<1.24 and z>DRIVE: c='cbd6db'
            elif d<7 and z>=3.08:
                c='7790a4' if z<3.59 else '526a80'
        elif i==1:
            low,high=min(zs),max(zs)
            extent=max(math.hypot(u-X,v) for u,v,w in tri)
            c='de530f'
            if low>TOP-.01: c='fb7826'
            elif math.hypot(x-X-6.,y-4.1)<4.36 and low>12.39: c='ae3c05' if z<12.5 else 'cf490a'
            elif low>TOP-.85: c='ffa454'
            elif low>8.1 and high<8.7: c='c44206'
            elif high<9.: c='e66418'
            if high<5.5 and low>2.: c='a63c0b'
            if extent<4.2 and low<-6.59: c='933609' if extent>1.5 else 'ffb36b'
        elif i==2:
            c='374656' if x<37.95 else '182330' if max(u for u,v,w in tri)>38.88 and abs(y)<1.6 and abs(z-CENTER)<1.6 else '60778c'
        else: c='75889a'
        groups.setdefault(c,[]).append(tri)
    return mesh([(g,c) for c,g in groups.items()])


def web():
    solids=read_step(STEP)
    prefix,text=WEB.read_text().split('window.PRODUCT_DATA=',1)
    data=json.loads(text.rstrip().removesuffix(';'))
    data['toolCard']=dict(axis=[X,0],size=[74.9,HEIGHT,HEIGHT_DRIVER],parts=[
        dict(name=name,title=title,family='ToolCard',**({'file':FILES[i]} if i<2 else {}),
             **painted(i,solids[i])) for i,(name,title) in enumerate(zip(NAMES,TITLES,strict=True))])
    data['revisions'].pop('07g-Retainer-x1.stl',None)
    for name in (*FILES,STEP,KIT):
        data['revisions'][name]=hashlib.sha256((ROOT/name).read_bytes()).hexdigest()[:12]
    write_web(prefix,data)
    print('Updated tool card meshes and download revisions.')


if __name__=='__main__':
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument('--web',action='store_true')
    if args.parse_args().web: web()
    else: assembly()

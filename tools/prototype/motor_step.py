"""Generate the fitted SlideLock motor, two PH boards and removable lead.

Run motor_pcb.py and motor_tail_pcb.py first, then this file with FreeCAD
Python, then tracks.py, phone_grip.py and check_motor_fit.py. All dimensions
in mm. Header pitch/outline and mated length follow JST's ePH drawing.
The plug key and cavity details are mating envelopes, not tooling drawings.
"""
import json
from pathlib import Path
from math import hypot
import FreeCAD as App
import Part
import MeshPart
from FreeCAD import Vector as V
import motor_pcb as controller
import motor_tail_pcb as tail
from fit0302 import block, make_motor, X, Y, Z, steel, graphite, copper

cache=Path(__file__).parent/'__pycache__'
ivory=(.969,.948,.85)
white=(.94,.97,.99)
tin=(.72,.76,.77)
gold=(.93,.7,.25)
green=(.03,.37,.31)
ink=(.04,.18,.27)

def box(x,y,z,w,d,h):
    return Part.makeBox(w,d,h,V(x,-y-d,z))

def pin(x,y,z,d,h):
    return Part.makeCylinder(d/2,h,V(x,-y,z))

def stroke(a,b,width,z):
    x,y=a
    dx,dy=b[0]-x,b[1]-y
    t=width/(2*hypot(dx,dy))
    pts=[V(u+s*dy*t,-w+s*dx*t,z) for (u,w),s in ((a,1),(a,-1),(b,-1),(b,1))]
    return Part.Face(Part.makePolygon(pts+[pts[0]])).extrude(V(0,0,.008))

def connector(depth):
    # Local datum at the drill midpoint. The header opens along -Y.
    s=box(-2.95,-1.35,0,5.9,7.60,4.8)
    s=s.cut(box(-2.43,.35,.48,4.86,6.1,3.61))
    s=s.cut(box(-.58,1.62,4.04,1.16,4.83,1.1))
    for x in (-1,1):
        s=s.cut(box(x-.5,2.55,3.93,1,1.56,1))
        s=s.cut(box(x-.75,-1.45,-.08,1.5,1.74,3.4))
        s=s.cut(pin(x,0,-.08,1.6,.15)) # Relief over the header's plated land
        s=s.cut(box(x-.27,-.30,2.13,.54,1,.54))
        leg=box(x-.25,-.25,-depth,.5,.5,depth+2.65)
        yield leg.fuse(box(x-.25,-.25,2.15,.5,5.64,.5)).removeSplitter(),tin
    yield s,ivory

def plug():
    # 6.85 long, projecting 2.00 beyond the shroud. Two independent contacts.
    plug=box(-2.34,1.40,.56,4.68,4.9,3.46)
    plug=plug.fuse(box(-2.9,6.27,.15,5.8,1.98,4.50))
    plug=plug.fuse(box(-.48,2.1,3.94,.96,4.45,.65))
    for x in (-1,1):
        plug=plug.cut(box(x-.46,1.25,1.94,.92,5.0,.92))
        plug=plug.cut(pin(x,5.2,3.83,.73,1))
        plug=plug.cut(Part.makeCylinder(.69,2.57,V(x,-8.32,2.4),Y))
        contact=box(x-.425,1.5,1.975,.85,4.22,.85)
        contact=contact.cut(box(x-.31,1.47,2.09,.62,4.28,.62))
        yield contact,tin
    yield plug.removeSplitter(),white

def make_board(board):
    motor=board is tail
    t=tail.THICKNESS if motor else 1.
    origin=V(board.X0,board.Y0,board.Z0+(0 if motor else t))
    orient=App.Rotation(V(1,0,1),180) if motor else App.Rotation()
    placement=App.Placement(origin,orient)
    def place(s):
        s.Placement=placement.multiply(s.Placement)
        return s
    def at_header(s):
        s.translate(V(cx,-cy,0))
        return place(s)
    solids,overlay=[],[]
    pcb=box(0,0,-t,board.W,board.H,t)
    for x,y,d in getattr(board,'npth',()):
        pcb=pcb.cut(pin(x,y,-t-.1,d,t+.2))
    for ref,_,pads in board.parts:
        for x,y,net,d,hole in pads:
            if not hole:
                solids.append((place(pin(x,y,0,d,.035)),gold))
                continue
            pcb=pcb.cut(pin(x,y,-t-.1,hole,t+.2))
            for z in (-t-.035,0):
                ring=pin(x,y,z,d,.035).cut(pin(x,y,z-.01,hole,.06))
                solids.append((place(ring),gold))
            if ref=='J1' and not motor:
                solids.append((place(pin(x,y,-3.25,.60,3.85)),tin))
        if ref=='J2':
            cx,cy=pads[0][0]+1,pads[0][1]
    solids.append((place(pcb),ink if motor else green))
    if motor:
        # 1206 bypass directly across the two motor nets, beside the tab pair.
        for u in (2.60,5.25):
            solids.append((place(box(u,13.85,.035,.55,1.6,1.40)),tin))
        solids.append((place(box(3.15,13.88,.07,2.1,1.54,1.33)),(.77,.51,.28)))
    for s,c in connector(t+.4 if motor else 3.40):
        solids.append((at_header(s),c))
    for _,path in board.routes:
        for a,b in zip(path,path[1:]):
            s=stroke(a,b,.8,.002)
            for _,_,pads in board.parts:
                for x,y,n,d,hole in pads:
                    if (x,y) in (a,b):s=s.cut(pin(x,y,-.1,d,.3))
            overlay.append((place(s),(.105,.47,.54) if motor else (.1,.49,.39)))
    legend=cache/('tail-legend.json' if motor else 'motor-legend.json')
    for path in json.loads(legend.read_text()):
        for a,b in zip(path,path[1:]):
            if a!=b:overlay.append((place(stroke(a,b,.15,.016)),ivory))
    leads=[placement.multVec(V(cx+i,-cy-8.25,2.4)) for i in (-1,1)]
    return solids,overlay,[(at_header(s),c) for s,c in plug()],leads

def lead(a,b,i):
    # Leads start and finish tangent to the two shrouds. Separate the bends
    # vertically and give the outer wire a longer arc around the inner one.
    d=2*i-1
    t=V(a.x+3.6,a.y+3.6,a.z)
    u=V(b.x-5.3,b.y-5.3-1.6*i,b.z+d)
    segments=[(a,a+Y*1.988,t-X*1.988,t),
              (t,t+X*5.2,u-X*5.1,u),
              (u,u+X*2.9,b-Y*(2.9+i),b)]
    edges=[]
    for pts in segments:
        bez=Part.BezierCurve()
        bez.setPoles(list(pts))
        edges.append(bez.toShape())
    path=Part.Wire(edges)
    print(f'Lead {i+1} between plug faces {path.Length:.2f} mm, excluding crimps/slack')
    circle=Part.Wire(Part.makeCircle(.65,a,Y))
    return path.makePipeShell([circle],True,False)

def compound(items):
    return Part.makeCompound([s for s,_ in items])

def artwork(paint):
    vertices,faces,colors=[],[],[]
    for shape,color in paint:
        points,tris=MeshPart.meshFromShape(Shape=shape,LinearDeflection=.015,AngularDeflection=.24,Relative=False).Topology
        offset=len(vertices)
        vertices.extend([[round(u,5) for u in p] for p in points])
        faces.extend([[i+offset for i in tri] for tri in tris])
        colors.extend([color]*len(tris))
    return dict(vertices=vertices,faces=faces,colors=colors)

def export_step(path,items):
    compound(items).exportStep(str(path))
    model=Part.read(str(path))
    assert model.isValid() and len(model.Solids)==len(items),(path,len(model.Solids),len(items))

def build():
    motor=make_motor()
    tailparts,tailink,pluga,start=make_board(tail)
    control,ctrlink,plugb,end=make_board(controller)
    wires=[(lead(a,b,i),color) for i,(a,b,color) in enumerate(zip(start,end,[(.92,.17,.055),(.1,.18,.28)]))]
    harness=pluga+plugb+wires
    parts={
        'MotorBody':(motor,[],'DFRobot FIT0302 · 30:1 gearmotor',
            '15 mm motor can, 9 mm gearbox and 8 mm terminal pitch. Gear teeth and tab sections are illustrative. Retain the stock cradle and shim.'),
        'MotorTailPCB':(tailparts,tailink,'FIT0302 terminal PCB · JST-PH',
            '8.4 × 24.5 × 0.8 mm. Seat the Ø5.5 mm opening over the rear boss. Solder J1 to the tabs. J2 faces the controller. C4 is a 100 nF ceramic, 1206.'),
        'ElectronicsMotorPH':(control,ctrlink,'Controller PCB · JST-PH',
            '10 × 13.5 mm. Solder the four posts to isolated perfboard pads. Wire the two columns to AOUT1 and AOUT2 on the DRV8835.'),
        'PHMotorHarness':(harness,[],'Motor lead · two PHR-2 plugs',
            'Connect pin 1 to 1 and pin 2 to 2. Fit with the drive centered. Unplug before adjusting either mount. Wire paths show the nominal fit only.')}
    meta={}
    for name,(items,paint,title,role) in parts.items():
        s=compound(items)
        for j,(q,_) in enumerate(items):
            assert q.isValid() and len(q.Solids)==1 and q.Volume>0,(name,j,len(q.Solids),q.Volume)
        assert s.isValid(),name
        print(name,len(s.Solids),s.optimalBoundingBox(False))
        s.exportBrep(str(cache/(name+'.brp')))
        meta[name]=dict(title=title,role=role,solid_colors=[c for _,c in items],artwork=artwork(paint))
    (cache/'drive-parts.json').write_text(json.dumps(meta,separators=(',',':')),encoding='utf-8')
    export_step(controller.OUT/(controller.NAME+'.step'),control)
    export_step(tail.OUT/(tail.NAME+'.step'),tailparts)
    doc=App.openDocument(str(controller.OUT.parent/'SlideLock15-M25.FCStd'))
    try:
        shaft=doc.getObject('MotorOutputShaft').Shape
        export_step(tail.OUT/'SlideLock-Motor-Drive.step',motor+[(shaft,steel)]+tailparts+control+harness)
    finally:
        App.closeDocument(doc.Name)

if __name__=='__main__':
    build()

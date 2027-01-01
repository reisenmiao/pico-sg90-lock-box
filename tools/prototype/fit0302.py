"""Static FIT0302 reference for the tracked SlideLock. Dimensions in millimeters.

DFRobot https://www.dfrobot.com.cn/images/upload/File/20140611123155tqir2b.jpg
and https://www.dfrobot.com/product-874.html . Keep the installed shaft and cam
axis. The gear profiles, vents, fasteners and terminal sections are illustrative.
"""
from math import cos, sin, tau
import FreeCAD as App
import Part
from FreeCAD import Vector as V

X,Y,Z = V(1,0,0),V(0,1,0),V(0,0,1)
steel=(.64,.69,.74)
brass=(.88,.64,.26)
black=(.105,.13,.16)
graphite=(.23,.27,.31)
copper=(.91,.54,.25)

def block(x,y,z,u,v,w):
    return Part.makeBox(u-x,v-y,w-z,V(x,y,z))

def axle(x,length,r,y=0,z=0):
    return Part.makeCylinder(r,length,V(x,y,z),X)

def gear(x,y,r,width,teeth):
    # A visual spur wheel only. Tooth count does not define the purchased ratio.
    points=[]
    for i in range(teeth):
        for step,dr in ((0,-.22),(.19,-.22),(.31,0),(.72,0),(.84,-.22)):
            t=(i+step)*tau/teeth
            points.append(V(x,y+(r+dr)*cos(t),(r+dr)*sin(t)))
    return Part.Face(Part.makePolygon(points+points[:1])).extrude(X*width)

def make_motor():
    items=[]
    def add(s,color):
        s.translate(V(0,-55,19.5))
        items.append((s,color))
    def barrel(x,length):
        return axle(x,length,6).common(block(x-1,-7,-5,x+length+1,7,5))
    # 15 mm can. The insulating cap, bearing and tabs sit against the tail board.
    cap=barrel(.85,1.15).fuse(axle(-.15,1,2.5))
    cap=cap.cut(axle(-.25,.25,1.08))
    add(cap,black)
    add(axle(-.12,.12,.87),steel)
    for sign in (-1,1):
        y=sign*4
        tab=block(-1.15,y-.18,-.5,.85,y+.18,.5)
        add(tab,copper)
    can=barrel(2,13.85)
    for sign in (-1,1):
        # Paired vents on both flats, folded tabs and two side ports.
        for y in (-2.05,2.05):
            slit=block(8,y-.28,-5.5,11.55,y+.28,5.5)
            for x in (8,11.55):
                slit=slit.fuse(Part.makeCylinder(.28,11,V(x,y,-5.5),Z))
            can=can.cut(slit)
            add(block(7.7,y-.29,sign*4.4-.1,11.85,y+.29,sign*4.4+.1),graphite)
        can=can.cut(block(1.9,-.85,sign*4.97-.25,3.55,.85,sign*4.97+.25))
        add(block(2,-.8,sign*4.84-.12,3.51,.8,sign*4.84+.12),black)
        can=can.cut(Part.makeCylinder(.66,1.5,V(13.7,sign*5,0),Y*sign))
    # Subtract the vent backing pieces from the metal to keep distinct solids.
    for y in (-2.05,2.05):
        for sign in (-1,1):
            can=can.cut(block(7.7,y-.29,sign*4.4-.1,11.85,y+.29,sign*4.4+.1))
    add(can,steel)
    # Three rounded brass plates. Leave the stock front tapped bores unused.
    for x,end in ((15.85,16.7),(19.45,20.15),(23.95,24.85)):
        p=block(x,-6,-5,end,6,5)
        p=p.makeFillet(.68,[e for e in p.Edges if abs(e.tangentAt(0).x)>.99])
        if end==24.85:
            for y in (-4.5,4.5):
                p=p.cut(axle(23.8,1.2,.8,y))
            for sign in (-1,1):
                p=p.cut(axle(24.67,.24,.84,sign*3.8,sign*3.0))
            p=p.fuse(axle(24.85,1,2))
            p=p.cut(axle(25.70,.22,1.54))
        add(p,brass)
    add(axle(25.70,.15,1.52),graphite)
    for sign in (-1,1):
        y,z=sign*3.8,sign*3.0
        for x,end in [(16.7,19.45),(20.15,23.95)]:
            add(axle(x,end-x,1.01,y,z),brass)
        # Recessed cross drive detail on the two gearbox ties.
        head=axle(24.67,.14,.79,y,z)
        head=head.cut(block(24.71,y-.55,z-.10,25.1,y+.55,z+.10))
        head=head.cut(block(24.71,y-.10,z-.55,25.1,y+.10,z+.55))
        add(head,steel)
    for i,(start,end,y,r,n) in enumerate([
        (16.7,17.55,0,1.55,12),(17.55,18.55,1.7,2.5,23),
        (18.55,19.45,-1.45,2.55,23),(20.15,21.2,1.45,2.65,26),
        (21.2,22.4,-1.4,2.7,27),(22.4,23.95,0,3.22,32)]):
        add(gear(start,y,r,end-start,n),steel if i%2 else graphite)
    return items

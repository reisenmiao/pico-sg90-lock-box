"""Slide-in cable cover for APEX / 03 Balance, using the Pico drawer profile.

Coordinates in mm. At the reference 56 mm puck the cover offset is zero.
The matching rail references are ReceiverBase and LiftOffLid from the Pico
drawer FCStd. Mirror their transverse section and invert Z to hang from the
underside of the cover. The wide end at the empty puck seat is the entry.
The 00g coupon comes from the original mesh, hence the manifold3d dependency.
"""
import base64
import math
import struct
import numpy as np
from OCP.BRepBuilderAPI import BRepBuilderAPI_MakeFace, BRepBuilderAPI_MakePolygon, BRepBuilderAPI_Transform
from OCP.BRepFilletAPI import BRepFilletAPI_MakeFillet
from OCP.TopAbs import TopAbs_EDGE
from OCP.TopoDS import TopoDS
from OCP.BRepPrimAPI import BRepPrimAPI_MakePrism
from OCP.gp import gp_Trsf, gp_Vec, gp_Pnt
from OCP.TopLoc import TopLoc_Location
from OCP.BRepCheck import BRepCheck_Analyzer

if __package__:
    from . import camera_mount as cad
    from . import charger_ring
else:
    import camera_mount as cad
    import charger_ring

X, Y = -40.25, 9.1
NUT_ENTRY = 6.6
HALF = 12.5
LO, HI, ENTRY = -2., 8., 30.
RIM, TAIL = 13.8, 9.6
NOSE, LENGTH = -28.25, 56.
END, MID = NOSE-LENGTH, NOSE-LENGTH/2
# The circular shoulder is centered on the same station as the fastener.
RADIUS = 15.
CEILING = [(-27,13.2),(-43.,13.2),(-46,12.85),(-49,11.95),(-51,11.),(-53,9.85),(-56,8.)]
SHOULDER, SEAT, SHAFT = 2.8, 10.3, 10.
BLIND_END = 13.1
RAIL_START, RAIL_END = -70., -50.
MOUTH = -40.75
# (distance from slot axis, Z). 1.33 neck, 0.80 hook, 1.40 lip,
# 1.75 ramp height. Retain the Pico 0.35 mm side and depth allowances.
RUNNER = [(4.32,8.0),(5.65,8.0),(5.65,6.6),(6.45,4.85),(6.45,3.45),(4.32,3.45)]
TRACK = [(5.5,6.6),(6.,6.6),(6.8,4.85),(6.8,3.1),(5.5,3.1)]
DECK, COUPON, COVER = '01-Deck-x1.stl','00g-Charger-seat.stl','12-Cable-cover-x1.stl'

def translate(shape,x=0.,y=0.,z=0.,copy=False):
    tr=gp_Trsf()
    tr.SetTranslation(gp_Vec(x,y,z))
    return BRepBuilderAPI_Transform(shape,tr,copy).Shape()

def prism(points,direction):
    outline=BRepBuilderAPI_MakePolygon()
    for pt in points:
        outline.Add(gp_Pnt(*pt))
    outline.Close()
    face=BRepBuilderAPI_MakeFace(outline.Wire()).Face()
    return BRepPrimAPI_MakePrism(face,gp_Vec(*direction)).Shape()

def section(side,a,b,profile):
    return prism([(a,side*y,z) for y,z in profile],(b-a,0,0))

def slot(a,b,y,r,z,h):
    mid=cad.box((a+b)/2,y,z,b-a,2*r,h)
    for x in (a,b):
        mid=cad.join(mid,cad.cyl(x,y,z,r,h))
    return cad.solid(mid)

def tools():
    for side in (-1,1):
        yield section(side,-72.45,MOUTH+.2,TRACK)
    # This area is above the floor of the old cable slot. With the puck
    # removed it accepts both rails directly from above.
    yield cad.box((MOUTH-19.05)/2,0,3.1,-19.05-MOUTH,13.8,5.2)
    a,b=X+LO-.3,X+HI+.3
    yield slot(a,b,Y,1.55,0,8.5)
    yield slot(a,b,Y,2.6,-.25,SHOULDER+.25)

def mating_radius():
    return charger_ring.OUTER + charger_ring.COVER_GAP

def rounded_body():
    # Build beyond the outline so the same circular drop continues
    # uninterrupted across both flanks of the cover.
    blank=cad.box(MID,0,8,LENGTH+36,44,TAIL-8)
    pad=cad.join(cad.cyl(X,0,TAIL,RADIUS,RIM-TAIL),
                 cad.box(X+12,0,TAIL,24,2*RADIUS,RIM-TAIL))
    body=cad.solid(cad.join(blank,pad))
    blend=BRepFilletAPI_MakeFillet(body)
    for edge in cad.each(body,TopAbs_EDGE):
        x,y,z,u,v,w=cad.bounds(edge)
        if x==X-RADIUS and u==X and z==w:
            blend.Add(2.2 if z==RIM else 1.5,TopoDS.Edge(edge))
    assert blend.NbContours()==2
    body=cad.solid(blend.Shape())
    # Trim the nose concentrically to the ring. Both corner fillets meet
    # the arc and the side walls tangentially, keeping the 56 mm envelope.
    outline=cad.box(MID+2,0,7,LENGTH+4,2*HALF,8)
    radius=mating_radius()
    outline=cad.cut(outline,cad.cyl(0,0,6,radius,10))
    # The fillet centre is (NOSE-r, ±(HALF-r)), at MATING_RADIUS+r
    # from the charger axis. Take the smaller root.
    b=NOSE+HALF+radius
    nose_round=b-math.sqrt(b*b-(NOSE**2+HALF**2-radius**2))
    corners=BRepFilletAPI_MakeFillet(outline)
    for edge in cad.each(outline,TopAbs_EDGE):
        x,y,z,u,v,w=cad.bounds(edge)
        if z!=w:
            corners.Add(6. if x==END else nose_round,TopoDS.Edge(edge))
    body=cad.solid(cad.common(body,corners.Shape()))
    # Roll just the visible border, keeping the deck contact surfaces flat.
    trim=BRepFilletAPI_MakeFillet(body)
    for edge in cad.each(body,TopAbs_EDGE):
        x,y,z,u,v,w=cad.bounds(edge)
        if x==u==END and z==w==TAIL:
            trim.Add(.32,TopoDS.Edge(edge))
            break
    return cad.solid(trim.Shape())


def make_cover(before):
    def cross_section(profile, half_width, bottom):
        edge=[(profile[0][0],bottom),*profile,(profile[-1][0],bottom)]
        return prism([(x,-half_width,z) for x,z in edge],(0,half_width*2,0))
    p=cad.cut(rounded_body(),cross_section(CEILING,4.8,7.9))
    for side in (-1,1):
        p=cad.join(p,section(side,RAIL_START,RAIL_END,RUNNER))
    # Insert the nut into the underside opening, then slide it away
    # from the puck inside the 5.4 mm pocket to the screw center.
    p=cad.cut(p,cad.box(X+NUT_ENTRY,Y,7.9,6.4,5.4,SEAT+2.3-7.9))
    p=cad.cut(p,cad.box(X+NUT_ENTRY/2+.1,Y,SEAT,NUT_ENTRY+6.2,5.4,2.3))
    p=cad.cut(p,cad.cyl(X,Y,7.9,1.55,BLIND_END-7.9))
    # Preserve the original FreeCAD Placement.Base.x expression. The
    # assembly position stored in the original BREP is 2 mm at Ø56.
    p=cad.solid(p)
    local=translate(p,-2,copy=True)
    loc=before.Location()
    assert abs(loc.Transformation().TranslationPart().X()-2)<1e-6
    return local.Located(loc)

def make_hardware():
    screw=cad.join(cad.cyl(X,Y,SHOULDER,1.25,SHAFT),cad.cyl(X,Y,SHOULDER-2.5,2.25,2.5))
    screw=cad.cut(screw,cad.hex_prism(X,Y,SHOULDER-2.6,2.,1.2))
    nut=cad.hex_prism(X,Y,SEAT,5,2,rotate=True)
    nut=cad.cut(nut,cad.cyl(X,Y,SEAT-.1,1.25,2.2))
    return {'CoverScrew':cad.solid(screw),'CoverNut':cad.solid(nut)}

def revise(shapes):
    deck=shapes['Deck']
    for tool in tools():
        deck=cad.cut(deck,tool)
    # Mill both rear rests flush with the 8 mm deck. Leave the slot,
    # runner entrances and six separate adjustable guides intact.
    for side in (-1,1):
        deck=cad.cut(deck,cad.box(-53.5,side*17,8,15,16,7))
    deck=cad.solid(deck)
    cover=make_cover(shapes['CableCover'])
    hardware=make_hardware()
    return {'Deck':deck,'CableCover':cover},hardware

def manifold_from_faces(tris):
    import manifold3d as m
    xyz,ids=np.unique(np.array(tris,dtype=float).reshape(-1,3).round(8),axis=0,return_inverse=True)
    obj=m.Manifold(m.Mesh64(vert_properties=np.ascontiguousarray(xyz),
                          tri_verts=np.ascontiguousarray(ids.reshape(-1,3),dtype=np.uint64)))
    if obj.status()!=m.Error.NoError or obj.is_empty():
        raise ValueError(f'Cannot use mesh for CSG: {obj.status()}')
    return obj

def coupon():
    # The released 00g seat exists only as STL. Keep its contours, stop
    # tracks, air holes, and lead passage and use the exact same tools.
    binary=cad.source(cad.ROOT/COUPON)
    orig=[[rec[i:i+3] for i in (3,6,9)] for rec in struct.iter_unpack('<12fH',binary[84:])]
    import manifold3d as m
    out=manifold_from_faces(orig)
    for tool in tools():
        cutter=manifold_from_faces(cad.translate(cad.triangles(tool),(92,51,0)))
        old=out.volume()
        out=out-cutter
        assert old>out.volume()>old-1000
    # Both track walls must reach the widest puck position on the coupon.
    for y in [Y-2.85,Y+2.85]:
        strip=m.Manifold.cube((15.8,.4,SHOULDER)).translate((92+X+3-7.9,51+y-.2,0))
        assert (strip-out).volume()<1.e-5
    data=out.simplify(1.e-6).to_mesh64()
    return data.vert_properties[data.tri_verts].tolist()

def prints(parts):
    cad.stl(DECK,cad.translate(cad.triangles(parts['Deck']),(122,122,0)))
    cad.stl(COUPON,coupon())
    print_cover(parts['CableCover'])

def print_cover(cover):
    # Print hooks up. Support the low tail from the build plate.
    pts=[[(x-END,HALF-y,RIM-z) for x,y,z in face]
         for face in cad.triangles(cover)]
    cad.stl(COVER,pts)

def validate(parts,hw):
    deck,cover=parts['Deck'],parts['CableCover']
    screw,nut=hw['CoverScrew'],hw['CoverNut']
    assert cad.bounds(deck)==(-122,-122,0,122,122,8)
    assert cad.bounds(cover)==(END,-HALF,3.45,NOSE,HALF,RIM)
    assert abs(cover.Location().Transformation().TranslationPart().X()-2)<1e-6
    assert cad.bounds(screw)[2]>.29 and cad.bounds(screw)[5]<BLIND_END-.19
    assert SHOULDER+SHAFT-(SEAT+2)>.49 and 5<5.4<10/math.sqrt(3)
    # Probe the flats and the circular step on both sides.
    for x,y,z in ((-42,0,RIM),(-63,0,TAIL),(-53,11,TAIL),(-53,-11,TAIL)):
        assert cad.bounds(cad.common(cover,cad.box(x,y,0,.2,.2,15)))[5]==z
    # A continuous 0.6 mm skin above the complete internal channel.
    for (x,z),(u,h) in zip(CEILING,CEILING[1:]):
        x=min(x,-mating_radius()-.32)  # exclude the softened mouth edge
        skin=prism([(x,-4.8,z),(u,-4.8,h),(u,-4.8,h+.6),(x,-4.8,z+.6)],(0,9.6,0))
        assert cad.vol(cad.cut(skin,cover))<1e-6,(x,u)
    def clear(a,b):
        overlap=cad.vol(cad.common(a,b))
        assert abs(overlap)<1.e-5,(cad.bounds(a),cad.bounds(b),overlap)
    clear(cover,screw)
    clear(screw,nut)
    clear(cover,nut)
    # The nut drops into the underside and slides to the aligned bore.
    clear(cover,cad.box(X+NUT_ENTRY,Y,6,6,5,SEAT-6+2))
    clear(cover,cad.box(X+NUT_ENTRY/2,Y,SEAT,NUT_ENTRY+6,5,2))
    for side in (-1,1):
        rim=cad.box(MID,side*(HALF-.35),8,LENGTH-12,.7,TAIL-8-.35)
        assert cad.vol(cad.cut(rim,cover))<1e-6
    # Continuous swept volumes of both undercut runners, vertical loading,
    # screw shank and recessed head from one end to the other.
    for side in (-1,1):
        clear(deck,section(side,RAIL_START+LO,RAIL_END+ENTRY,RUNNER))
        clear(deck,cad.box(-30,side*(4.32+6.45)/2,3.45,20,6.45-4.32,12))
    clear(deck,slot(X+LO,X+HI,Y,1.25,SHOULDER,SHAFT))
    clear(deck,slot(X+LO,X+HI,Y,2.25,SHOULDER-2.75,2.75))
    clear(deck,cad.box(MID+(ENTRY+LO)/2,0,8,LENGTH+ENTRY-LO,2*HALF,5.8))
    # A 4 mm cord stays inside ±2 along the runner span. The Ø4 boot
    # reaches Z13.0. charger_check also sweeps the curved lead under the step.
    clear(cover,cad.box(-35,0,0,14,4,13))
    for delta in np.arange(LO,HI+.1,.5):
        body=translate(cover,float(delta))
        clear(deck,body)
        clear(body,cad.cyl(0,0,6,28-float(delta),8))
        # A lifted cover is stopped by both hooks even with screw removed.
        assert cad.vol(cad.common(deck,translate(body,z=1.5)))>10
    for delta in (LO,0,HI):
        for part in (screw,nut):
            clear(deck,translate(part,delta))
        for dz in (0.,-.25):
            clear(cover,translate(screw,z=dz))
            clear(deck,translate(screw,x=delta,z=dz))
        # Opposite bearing strips above the screw head and below the nut.
        for side in (-1,1):
            pad=cad.box(X+delta,Y+side*1.85,SHOULDER,1.6,.45,.5)
            assert cad.vol(cad.cut(pad,deck))<1e-6
            land=cad.box(X,Y+side*2.,SEAT-.5,1.6,.7,.5)
            assert cad.vol(cad.cut(land,cover))<1e-6
    for delta in (10,15,20,25,30):
        clear(deck,translate(cover,delta))
    print('Cover · 21 working positions, full guide sweep, loading path, clamping lands and captive hooks checked.')

def web(data,hw):
    from xml.etree import ElementTree as ET
    from zipfile import ZipFile
    for key,title,color in [('CoverScrew','Cover screw · M2.5 × 10 mm','728290'),
                            ('CoverNut','Cover nut · M2.5','b8cbd8')]:
        data['extras'].append(dict(name=key,title=title,**cad.mesh([(cad.triangles(hw[key]),color)])))
    with ZipFile(cad.ROOT/'Charger-test.3mf') as src:
        plate=ET.fromstring(src.read('3D/3dmodel.model'))
    if __package__:
        from . import charger_stop as stops
    else:
        import charger_stop as stops
    for i,name in enumerate((COUPON, *([stops.STL]*4), stops.SHIM, COVER)):
        p=data['chargerKit'][i]
        item=plate.find('{*}build')[i]
        obj=plate.find("./{*}resources/{*}object[@id='"+item.get('objectid')+"']")
        p['title']=obj.get('name')
        mat=list(map(float,item.get('transform').split()))
        assert mat[:9]==[1,0,0,0,1,0,0,0,1]
        buf=(cad.ROOT/name).read_bytes()
        tris=[[rec[k:k+3] for k in (3,6,9)] for rec in struct.iter_unpack('<12fH',buf[84:])]
        p.update(cad.mesh([(cad.translate(tris,mat[9:]),p['runs'][0][1])]))
        if i==0:
            # Local coordinates for the 00g + 12 slide demonstration.
            data['slideOrigin']=[mat[9]+92,mat[10]+51,mat[11]]

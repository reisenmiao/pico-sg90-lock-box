"""APEX / 03 Balance, camera mounting revision for BerryBase DBSET-25-NB.
Run from the repo root with cadquery-ocp (or cadquery-ocp-novtk) 8.
Run plates.py, cover_plates.py, assembly_exports.py, printed_screws.py,
then camera_mount.py --web. The deck coupon also needs manifold3d and numpy.
To update only the printed screw previews, run camera_mount.py --screws
after generating the screw STLs and 3MFs.
Rebuild from the imported printed parts to keep the original orientations.
"""
import argparse, base64, hashlib, io, json, math, struct, subprocess, zipfile
from collections import Counter
from pathlib import Path
from xml.etree import ElementTree as ET
from OCP.BRep import BRep_Builder, BRep_Tool
from OCP.BRepAlgoAPI import BRepAlgoAPI_Common, BRepAlgoAPI_Cut, BRepAlgoAPI_Fuse
from OCP.BRepBuilderAPI import BRepBuilderAPI_MakeFace, BRepBuilderAPI_MakePolygon, BRepBuilderAPI_Transform
from OCP.BRepFilletAPI import BRepFilletAPI_MakeFillet
from OCP.STEPControl import STEPControl_Reader
from OCP.gp import gp_Ax1, gp_Trsf
from OCP.TopAbs import TopAbs_EDGE
from OCP.BRepBndLib import BRepBndLib
from OCP.BRepCheck import BRepCheck_Analyzer
from OCP.BRepGProp import BRepGProp
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.BRepPrimAPI import (BRepPrimAPI_MakeBox, BRepPrimAPI_MakeCylinder,
                            BRepPrimAPI_MakeCone, BRepPrimAPI_MakePrism)
from OCP.BRepTools import BRepTools
from OCP.Bnd import Bnd_Box
from OCP.GProp import GProp_GProps
from OCP.gp import gp_Ax2, gp_Dir, gp_Pnt as P, gp_Vec
from OCP.TopAbs import TopAbs_FACE, TopAbs_REVERSED, TopAbs_SOLID
from OCP.TopExp import TopExp_Explorer
from OCP.TopLoc import TopLoc_Location
from OCP.TopoDS import TopoDS, TopoDS_Shape
from OCP.TopTools import TopTools_FormatVersion
from OCP.ShapeUpgrade import ShapeUpgrade_UnifySameDomain

if __package__:
    from . import cover_track, charger_stop, charger_ring
else:
    import cover_track, charger_stop, charger_ring

ROOT = Path('output/APEX-03-Balance')
DOC = ROOT / 'APEX-03-Balance.FCStd'
WEB = Path('design/versions/apex-03-balance.js')
CLAMP_ROWS = (8.56, -11.76)
CENTERS = [(x, y) for y in CLAMP_ROWS for x in (-20.5, 20.5)]
BASE, STOP, TOP = 194., 204.94, 207.94
WIDTH, LENGTH, DEPTH = 5.2, 6.2, 5.2
BORE, RECESS, SHAFT = 5.8, 1.4, 10.
NUT_AF, NUT_H = 5., 2.       # nominal model, check the actual nylon lot
HEAD_D, HEAD_H = 5., 2.     # illustrative pan head, drive pattern is schematic
SEAT, SHOULDER = BASE + DEPTH, TOP - RECESS
TIP = SHOULDER - SHAFT
USB_CENTERS = [(-12.45,-46.1),(12.45,-46.1)]
USB_DEPTH = 2.
USB_SEAT = BASE + USB_DEPTH
USB_POST = 200.764
USB_SHOULDER = 202.436 + 1.  # PCB pad and original 1 mm insulating washer
USB_PAD_W, USB_PAD_L, USB_PAD_H = 8.6, 8.2, 3.2

def source(path):
    return subprocess.check_output(['git', 'show', f'4faf7cc:{path}'])

def read(data):
    s = TopoDS_Shape()
    BRepTools.Read_s(s, io.BytesIO(data), BRep_Builder())
    return s

def brep(s):
    buf = io.BytesIO()
    BRepTools.Write_s(s, buf, False, False, TopTools_FormatVersion.TopTools_FormatVersion_VERSION_1)
    return buf.getvalue()

def each(s, kind=TopAbs_FACE):
    it = TopExp_Explorer(s, kind)
    while it.More():
        yield it.Current()
        it.Next()

def bounds(s):
    b = Bnd_Box()
    BRepBndLib.AddOptimal_s(s,b,False,False)
    return tuple(round(v,5) for v in b.CornerMin().Coord()+b.CornerMax().Coord())

def vol(s):
    p = GProp_GProps()
    BRepGProp.VolumeProperties_s(s,p)
    return p.Mass()

def solid(s):
    op = ShapeUpgrade_UnifySameDomain(s,True,True,False)
    op.Build()
    pieces = list(each(op.Shape(),TopAbs_SOLID))
    assert len(pieces)==1 and BRepCheck_Analyzer(pieces[0]).IsValid()
    return pieces[0]

def axis(x,y,z):
    return gp_Ax2(P(x,y,z),gp_Dir(0,0,1))

def cyl(x,y,z,r,h):
    return BRepPrimAPI_MakeCylinder(axis(x,y,z),r,h).Shape()

def box(x,y,z,w,l,h):
    return BRepPrimAPI_MakeBox(P(x-w/2,y-l/2,z),w,l,h).Shape()

def cut(a,b):
    return BRepAlgoAPI_Cut(a,b).Shape()

def common(a,b):
    return BRepAlgoAPI_Common(a,b).Shape()

def join(a,b):
    return BRepAlgoAPI_Fuse(a,b).Shape()

def hex_prism(x,y,z,af,h,rotate=False):
    polygon = BRepBuilderAPI_MakePolygon()
    for i in range(6):
        a = i * math.pi/3 + (math.pi/2 if rotate else 0)
        r = af/math.sqrt(3)
        polygon.Add(P(x+r*math.sin(a),y+r*math.cos(a),z))
    polygon.Close()
    face = BRepBuilderAPI_MakeFace(polygon.Wire()).Face()
    return BRepPrimAPI_MakePrism(face,gp_Vec(0,0,h)).Shape()

def hardware(x,y,usb=False):
    # Opposing nut flats bear against the straight sides of the rectangle.
    seat = USB_SEAT if usb else SEAT
    nut = hex_prism(x,y,seat-NUT_H,NUT_AF,NUT_H,rotate=usb)
    nut = cut(nut,cyl(x,y,seat-NUT_H-.1,1.25,NUT_H+.2))
    # Retain the purchased fastener drive previews. Only 07b/c have a slot.
    if usb:
        screw = join(cyl(x,y,USB_SHOULDER-SHAFT,1.25,SHAFT),cyl(x,y,USB_SHOULDER,2.25,2.5))
        screw = cut(screw,hex_prism(x,y,USB_SHOULDER+1.4,2.,1.2))
        return solid(screw),solid(nut)
    screw = join(cyl(x,y,TIP,1.25,SHAFT),cyl(x,y,SHOULDER,HEAD_D/2,HEAD_H-.55))
    screw = join(screw,BRepPrimAPI_MakeCone(axis(x,y,SHOULDER+HEAD_H-.55),HEAD_D/2,1.85,.55).Shape())
    for w,l in ((.7,3.1),(3.1,.7)):
        screw = cut(screw,box(x,y,SHOULDER+HEAD_H-.9,w,l,1))
    return solid(screw),solid(nut)

def usb_pad(x,y):
    # The original edge is only 2.75 mm from the axis. Enclose the pocket
    # with a 1.4 mm front rim below the connector. Orient the long walls
    # across the mount to keep the mating face of the port accessible.
    pad = box(x,y,BASE,USB_PAD_W,USB_PAD_L,USB_PAD_H)
    fillet = BRepFilletAPI_MakeFillet(pad)
    for edge in each(pad,TopAbs_EDGE):
        b = bounds(edge)
        if b[5] - b[2] > 3:
            fillet.Add(1.05,TopoDS.Edge(edge))
    # Drop the front lip to the nut seat under the plug overmold.
    return cut(fillet.Shape(),box(0,-50.9,USB_SEAT,24,4,3))

def revise(shapes):
    parts = {k:shapes[k] for k in ('Pendant','Clamp_1','Clamp_2')}
    hardware_parts = {}
    for i,(x,y) in enumerate(CENTERS,1):
        panel = 'Clamp_'+str(1+CLAMP_ROWS.index(y))
        # Restore the walls of the wider 5.4 AF hex before cutting a new
        # rectangular pocket. The plug ends below the original bore.
        parts['Pendant'] = join(parts['Pendant'],box(x,y,BASE,5.6,6.5,1.8))
        parts['Pendant'] = cut(parts['Pendant'],box(x,y,BASE-.2,WIDTH,LENGTH,DEPTH+.2))
        parts[panel] = cut(parts[panel],cyl(x,y,SHOULDER,BORE/2,RECESS+.2))
        hardware_parts[f'ClampScrew{i}'],hardware_parts[f'ClampNut{i}'] = hardware(x,y)
    for i,(x,y) in enumerate(USB_CENTERS,1):
        p = join(parts['Pendant'],usb_pad(x,y))
        p = cut(p,box(x,y,BASE-.2,LENGTH,WIDTH,USB_DEPTH+.2))
        parts['Pendant'] = cut(p,cyl(x,y,BASE-.1,1.5,USB_POST-BASE+.2))
        hardware_parts[f'USBScrew{i}'],hardware_parts[f'USBNut{i}'] = hardware(x,y,usb=True)
    return {k:solid(s) for k,s in parts.items()},hardware_parts

def check(before,parts,fasteners):
    projection = SEAT - NUT_H - TIP
    assert WIDTH < 2*NUT_AF/math.sqrt(3) < LENGTH and WIDTH > NUT_AF
    assert .6 < projection < .7 and TIP > BASE and SHOULDER - STOP > 1.59
    for name,s in parts.items():
        expected = list(bounds(before[name]))
        if name=='Pendant':
            expected[1] = round(USB_CENTERS[0][1] - USB_PAD_L/2,5)
        assert tuple(expected)==bounds(s),(name,bounds(s))
        assert BRepCheck_Analyzer(s).IsValid() and len(list(each(s,TopAbs_SOLID)))==1
    for i,(x,y) in enumerate(CENTERS,1):
        panel = parts['Clamp_'+str(1+CLAMP_ROWS.index(y))]
        support = parts['Pendant']
        screw,nut = fasteners[f'ClampScrew{i}'],fasteners[f'ClampNut{i}']
        assert abs(bounds(screw)[2]-TIP)<.0001 and abs(bounds(nut)[5]-SEAT)<.0001
        # Check the whole insertion path and both seats. Stock must
        # remain below the screw head and above the nut all around.
        assert vol(common(support,box(x,y,BASE-.1,WIDTH,LENGTH,DEPTH+.1)))<1e-5
        assert vol(common(panel,cyl(x,y,SHOULDER,BORE/2,RECESS+.2)))<1e-5
        assert vol(common(panel,cyl(x,y,STOP-.1,1.55,3.2)))<1e-5
        assert vol(common(support,cyl(x,y,BASE-.1,1.55,11.2)))<1e-5
        for s,z,h,r in [(support,SEAT,STOP-SEAT,3.28),(panel,STOP,SHOULDER-STOP,2.9)]:
            ring = cut(cyl(x,y,z,r,h),cyl(x,y,z-.1,1.551,h+.2))
            assert vol(cut(ring,s))<.0001
        assert vol(common(screw,nut))<1e-5
        for p in (panel,support):
            for q in (screw,nut):
                assert vol(common(p,q))<1e-5
        assert vol(common(support,panel))<1e-5
        print(f'Joint {i} at ({x}, {y}) · grip {SHOULDER-SEAT:.2f} mm · beyond nut {projection:.2f} mm')

    check_usb(parts['Pendant'],fasteners)

def check_usb(pendant,fasteners):
    # Put the supplier board model in the assembly frame, lens down.
    reader = STEPControl_Reader()
    reader.ReadFile(str(ROOT/'ESP32-S3-CAM.step'))
    assert reader.TransferRoots()
    tr = gp_Trsf()
    tr.SetRotation(gp_Ax1(P(0,0,0),gp_Dir(0,1,0)),math.pi)
    tr.SetTranslationPart(gp_Vec(0,0,200.8))
    board = BRepBuilderAPI_Transform(reader.OneShape(),tr,False).Shape()
    nearby = []
    for piece in each(board,TopAbs_SOLID):
        a,b,c,d,e,f = bounds(piece)
        if b < -41 and (d>8 or a<-8):
            nearby.append(piece)
    assert len(nearby)>10
    for i,(x,y) in enumerate(USB_CENTERS,1):
        screw,nut = fasteners[f'USBScrew{i}'],fasteners[f'USBNut{i}']
        grip = USB_SHOULDER-USB_SEAT
        extra = SHAFT-grip-NUT_H
        assert .5<extra<.65 and abs(bounds(screw)[2]-(USB_SHOULDER-SHAFT))<1e-5
        assert abs(bounds(nut)[5]-USB_SEAT)<1e-6
        hole = cyl(x,y,BASE-.1,1.5,USB_POST-BASE+.2)
        assert vol(common(pendant,hole))<1e-5
        cavity = box(x,y,BASE-.1,LENGTH,WIDTH,USB_DEPTH+.1)
        assert vol(common(pendant,cavity))<1e-5
        # A continuous 1.2 mm backing plus a closed rim around the nut.
        rim = cut(box(x,y,BASE,LENGTH+.9,WIDTH+.9,USB_DEPTH),cavity)
        backing = cut(box(x,y,USB_SEAT,LENGTH,WIDTH,USB_PAD_H-USB_DEPTH),hole)
        assert vol(cut(rim,pendant))+vol(cut(backing,pendant))<1e-5
        # Probe both ports with a sample 11.4 x 6 mm plug body, up to the
        # metal socket face. A specific user's cable may have a larger boot.
        plug = box(math.copysign(5.7,x),-54.05,196.17,11.4,10,6)
        assert vol(common(plug,pendant))<1e-5
        washer = cut(cyl(x,y,USB_SHOULDER-1,2.5,1),cyl(x,y,USB_SHOULDER-1.1,1.35,1.2))
        washer = cut(washer,box(x-math.copysign(2.65,x),y,USB_SHOULDER-1.1,2,6,1.2))
        for part in (screw,nut,washer):
            assert vol(common(part,pendant))<1e-5
        assert vol(common(screw,nut))+vol(common(screw,washer))<1e-5
        pad = cut(usb_pad(x,y),hole)
        for piece in nearby:
            a,b,c,d,e,f = bounds(piece)
            if a>x+USB_PAD_W/2 or d<x-USB_PAD_W/2: continue
            for part in (pad,screw,washer):
                assert vol(common(part,piece))<1e-5,(bounds(piece),bounds(part))
        print(f'USB {i} at ({x}, {y}) · grip {grip:.3f} mm · beyond nut {extra:.3f} mm')

def export_doc(files,parts):
    doc = ET.fromstring(files['Document.xml'])
    charger_ring.replace_stops(doc,files)
    for name,s in parts.items():
        record = doc.find(f"./ObjectData/Object[@name='{name}']")
        shape = record.find(".//Property[@name='Shape']")
        # These are independent Part::Features. Obsolete face/edge maps
        # would refer to the topology before cutting the new seats.
        ref = shape.find('Part')
        ref.attrib.pop('ElementMap',None)
        ref.attrib.pop('HasherIndex',None)
        for tag in ('ElementMap', 'ElementMap2'):
            if shape.find(tag) is not None:
                shape.remove(shape.find(tag))
        files.pop(name+'.Shape.Map.txt',None)
        files[ref.get('file')] = brep(s)
        if name=='Deck':
            note = 'Flat 8 mm deck beside the cable cover rails. Load the hooks from the charger end.'
            record.find(".//Expression[@path='ShimThickness']").set('expression','0.8 mm')
            record.find(".//Property[@name='ShimThickness']/Float").set('value','0.8')
            record.find(".//Property[@name='Charger']/String").set('value','Ø56 × 6 mm with 0.8 mm shim')
        elif name=='Shim':
            note = 'Ø56 × 0.8 mm spacer. Center it on the deck vent.'
            record.find(".//Property[@name='Label']/String").set('value','Charger shim (Ø56 × 0.8 mm)')
        elif name=='ChargerRing':
            note = 'Ø53.2 mm open face. Lower the underside notch over the cable. Fit four M2.5 × 6 mm screws.'
        elif name=='CableCover':
            note = '56 × 25 mm cover with a 4.2 mm step and 10 mm travel. Align the curved end with the ring, leaving 0.35 mm clearance. Slip the nut into the pocket and fit one M2.5 × 10 mm screw from below.'
            record.find(".//Property[@name='Label']/String").set('value','Cable cover (slide and tighten M2.5)')
        elif name=='Pendant':
            note = f'6 rectangular seats {WIDTH} x {LENGTH} mm. Depth 5.2 mm at panels and 2.0 mm at USB posts.'
            record.find(".//Property[@name='USBFasteners']/String").set('value',
                '2 x M2.5 x 10 mm nylon screws, relieved 1 mm insulating washers and M2.5 nuts')
        else:
            note = 'Head pockets: diameter 5.8 mm, depth 1.4 mm. Print flat with the pockets up.'
            record.find(".//Property[@name='Fastener']/String").set('value','2 x M2.5 x 10 mm nylon screws and M2.5 nuts')
        record.find(".//Property[@name='Label2']/String").set('value',note)
    files['Document.xml'] = ET.tostring(doc, encoding='utf-8', xml_declaration=True)
    buf = io.BytesIO()
    with zipfile.ZipFile(buf,'w',zipfile.ZIP_DEFLATED) as out:
        for name,value in files.items():
            out.writestr(name,value)
    with zipfile.ZipFile(buf) as arc:
        assert arc.testzip() is None
        for name,s in parts.items():
            part = read(arc.read(name+'.Shape.brp'))
            assert abs(vol(part)-vol(s))<1e-5 and BRepCheck_Analyzer(part).IsValid()
    DOC.write_bytes(buf.getvalue())

def build():
    with zipfile.ZipFile(io.BytesIO(source(DOC))) as src:
        files = {f:src.read(f) for f in src.namelist()}
    shapes = {f.split('.')[0]:read(v) for f,v in files.items() if f.endswith('.Shape.brp')}
    parts,fasteners = revise(shapes)
    check(shapes,parts,fasteners)
    rails,lock = cover_track.revise(shapes)
    cover_track.validate(rails,lock)
    parts.update(rails)
    fasteners.update(lock)
    standard=charger_stop.revise(shapes)
    raised=charger_stop.revise(shapes,raised=True)
    return files,parts,fasteners,standard,raised



def triangles(shape):
    mesher = BRepMesh_IncrementalMesh(shape,.018,False,.14,True)
    assert mesher.IsDone()
    for face in each(shape):
        loc = TopLoc_Location()
        data = BRep_Tool.Triangulation_s(TopoDS.Face(face),loc)
        points = [None] + [data.Node(i).Transformed(loc.Transformation()).Coord()
                           for i in range(1,data.NbNodes()+1)]
        for i in range(1,data.NbTriangles()+1):
            a,b,c = data.Triangle(i).Get()
            if face.Orientation()==TopAbs_REVERSED:
                b,c = c,b
            yield points[a],points[b],points[c]

def translate(tris,offset):
    return [tuple(tuple(q+t for q,t in zip(p,offset)) for p in tri) for tri in tris]

def print_coords(shape,dx=0):
    x,y,z = bounds(shape)[:3]
    return translate(triangles(shape),(dx-x,-y,-z))

def stl(name,tris):
    # Test the float32 triangles actually delivered to the slicer.
    data = bytearray(80)+struct.pack('<I',len(tris))
    edges = Counter()
    for tri in tris:
        a,b,c = [struct.unpack('<3f',struct.pack('<3f',*p)) for p in tri]
        normal = gp_Vec(P(*a),P(*b)).Crossed(gp_Vec(P(*a),P(*c))).Normalized()
        data.extend(struct.pack('<12fH',*normal.Coord(),*a,*b,*c,0))
        edges.update(((a,b),(b,c),(c,a)))
    assert all(a!=b and n==1 and edges[b,a]==1 for (a,b),n in edges.items()),name
    (ROOT/name).write_bytes(data)
    print(name,len(tris),'triangles, closed mesh')

def sample(parts):
    # Two short pieces cut from the production geometry, with identical
    # bearing heights, through bore, nut pocket and screw head recess.
    x,y = CENTERS[1]
    foot = solid(common(parts['Pendant'],box(x,y,193,9,10,13)))
    cap = solid(common(parts['Clamp_1'],box(x,y,204,10,10,5)))
    assert bounds(foot)[5]==STOP and bounds(cap)[2]==STOP
    return print_coords(foot),print_coords(cap,13)

def prints(parts):
    stl('05-Pendant-x1.stl',print_coords(parts['Pendant']))
    stl('09-Orange-clamp-x2.stl',print_coords(parts['Clamp_1']))
    foot,cap = sample(parts)
    stl('00h-Panel-fastener-fit.stl',foot+cap)

def highlight_seats(tris,centers,base_color):
    # Give the inside faces contrasting shading only in the print preview.
    # This leaves the assembly and the single-material print meshes unchanged.
    outer,walls,seats = [],[],[]
    for tri in tris:
        z = [p[2] for p in tri]
        if any(abs(max(z)-depth)<.001 and
               all(abs(px-x)<=w/2+.001 and abs(py-y)<=h/2+.001
                   for px,py,_ in tri) for x,y,w,h,depth in centers):
            (seats if max(z)-min(z)<.001 else walls).append(tri)
        else:
            outer.append(tri)
    assert len(walls)>=8*len(centers) and seats
    return [(outer,base_color),(walls,'536879'),(seats,'a6b8c5')]

def mesh(groups):
    vertices,faces,runs = {},[],[]
    for tris,color in groups:
        for tri in tris:
            ids = []
            for p in tri:
                pt = tuple(round(v*100) for v in p)
                ids.append(vertices.setdefault(pt,len(vertices)))
            if len(set(ids))==3:
                faces.append(ids)
        runs.append([len(faces),color])
    def encode(points,fmt):
        return base64.b64encode(b''.join(struct.pack(fmt,*p) for p in points)).decode()
    return dict(xyz=encode(vertices,'<3h'),triangles=encode(faces,'<3H'),runs=runs)

def printed_mesh(path):
    # Rotate the head-down STL so the inspector's -X view faces the head.
    # The slot exits both flats. Classify it by width and depth, since
    # triangles on the slot floor now reach all the way to the outer rim.
    if __package__:
        from . import printed_screws as screw
    else:
        import printed_screws as screw
    body,walls,floor = [],[],[]
    buf = path.read_bytes()
    for rec in struct.iter_unpack('<12fH',buf[84:]):
        tri = [(rec[j+2],rec[j],rec[j+1]) for j in (3,6,9)]
        if all(x<=screw.DEPTH+.001 and abs(z)<=screw.WIDTH/2+screw.LEAD+.001 for x,y,z in tri):
            (floor if len({x for x,y,z in tri})==1 else walls).append(tri)
        else:
            body.append(tri)
    assert walls and floor
    preview = mesh([(body,'ff590a'),(walls,'ad3c08'),(floor,'6b2505')])
    # Measure before rounding the two opposing corners for the web mesh.
    axes = zip(*(point for tri in body for point in tri))
    preview['stlSize'] = [round(max(axis) - min(axis), 2) for axis in axes]
    return preview

def printed_screws(data):
    titles = {'Printed16':'Hex-head leg screw · 16 mm',
              'Printed45':'Hex-head suspension screw · 45 mm',
              'Printed60':'Hex-head suspension screw · 60 mm'}
    if not any(p['name']=='Printed60' for p in data['fasteners']):
        idx=next(i for i,p in enumerate(data['fasteners']) if p['name']=='Printed45')
        data['fasteners'].insert(idx+1,dict(name='Printed60',family='PrintedFastener',qty=3,
                                             file='07g-Printed-screw-60-x3.stl'))
    files = ['Balance-Screws-A1-PETG.3mf','Thread-test.3mf','Plate-C.3mf',
             'Suspension-60.3mf','Suspension-spacers.3mf']
    for p in data['fasteners']:
        if p['name'] not in titles:
            continue
        files.append(p['file'])
        p.update(printed_mesh(ROOT / p['file']),title=titles.pop(p['name']))
    assert not titles
    for f in files:
        data['revisions'][f] = hashlib.sha256((ROOT/f).read_bytes()).hexdigest()[:12]

def write_web(prefix,data):
    WEB.write_text(prefix+'window.PRODUCT_DATA='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n')

def web(parts,hw,standard,raised):
    # Keep independently built accessories and split-deck data.
    original = WEB.read_text()
    prefix,text = original.split('window.PRODUCT_DATA=',1)
    data = json.loads(text.rstrip().removesuffix(';'))
    def byname(section,n):
        return next(p for p in data[section] if p['name']==n)
    for name,s in {**parts,**standard}.items():
        p = byname('parts',name)
        p.update(mesh([(triangles(s),p['runs'][0][1])]))
    printed_screws(data)
    for kind,title,count in [('ClampScrew','Panel screws · M2.5 × 10 mm nylon',4),
                             ('ClampNut','Panel nuts · M2.5 nylon',4),
                             ('USBScrew','USB screws · M2.5 × 10 mm nylon',2),
                             ('USBNut','USB nuts · M2.5 nylon',2)]:
        p = byname('extras',kind+'s')
        p['title'] = title
        p.update(mesh([(triangles(hw[kind+str(i)]),'34383f') for i in range(1,count+1)]))
    # Decode the final build transforms so the modal mirrors the actual plate.
    with zipfile.ZipFile(ROOT/'Camera-mount.3mf') as archive:
        sheet = ET.fromstring(archive.read('3D/3dmodel.model'))
    for p,item in zip(data['cameraKit'],sheet.find('{*}build'),strict=True):
        obj = sheet.find("./{*}resources/{*}object[@id='"+item.get('objectid')+"']")
        assert obj.get('name')==p['title']
        mat = [float(a) for a in item.get('transform').split()]
        assert mat[:9]==[1,0,0,0,1,0,0,0,1]
        points = [tuple(float(q.get(a)) for a in 'xyz') for q in obj.find('./{*}mesh/{*}vertices')]
        tris = [tuple(points[int(q.get(a))] for a in ('v1','v2','v3')) for q in obj.find('./{*}mesh/{*}triangles')]
        color = p['runs'][0][1]
        groups = [(tris,color)]
        if p['title']=='Pendant cradle':
            xmin,ymin = bounds(parts['Pendant'])[:2]
            centers = [(x-xmin,y-ymin,WIDTH,LENGTH,DEPTH) for x,y in CENTERS]
            centers += [(x-xmin,y-ymin,LENGTH,WIDTH,USB_DEPTH) for x,y in USB_CENTERS]
            groups = highlight_seats(tris,centers,color)
        p.update(mesh([(translate(group,mat[9:]),shade) for group,shade in groups]))
    foot,cap = sample(parts)
    seat = highlight_seats(foot,[(4.5,5.,WIDTH,LENGTH,DEPTH)],'222c38')
    data['panelFit'] = [
        dict(name='PanelFit',title='Nut base',**mesh(seat)),
        dict(name='PanelCap',title='Clamp end',**mesh([(cap,'ff590a')]))
    ]
    data['extras'] = [p for p in data['extras'] if p['name'] not in ('CoverScrew','CoverNut')]
    cover_track.web(data,hw)
    charger_stop.web_references(data)
    data.pop('shimSTL',None)
    data['raisedMount']=[]
    for name,s in raised.items():
        p=byname('parts',name)
        p['title']='Charger shim · Ø56 × 0.8 mm' if name=='Shim' else 'Charger stop '+name[-1]+' · M2.5'
        alt=dict(p,name=name+'Raised',title='Charger shim · Ø56 × 7 mm' if name=='Shim' else 'Raised charger stop '+name[-1]+' · M2.5')
        alt.update(mesh([(triangles(s),p['runs'][0][1])]))
        data['raisedMount'].append(alt)
    if __package__:
        from .cover_plates import ring_previews
    else:
        from cover_plates import ring_previews
    data['chargerRing']=dict(name='ChargerRing',family='ChargerRing',title='Charger ring cover',
                             **mesh([(triangles(charger_ring.ring()),'ff590a')]))
    colors=('222c38','ff590a','8296a6','222c38')
    data['ringKit']=[dict(name=f'RingTest{i+1}',title=title,**mesh([(tris,color)]))
                     for i,((title,tris),color) in enumerate(zip(ring_previews(ROOT),colors,strict=True))]
    byname('extras','Charger')['title'] = 'Wireless charger · Ø56 × 6 mm'
    for f in (*data['revisions'],charger_ring.STL,charger_ring.KIT,charger_ring.TEST,
              charger_stop.STL,charger_stop.SHIM,charger_stop.HIGH_STL,
              charger_stop.HIGH_SHIM,'Charger-raised.3mf',cover_track.COVER,cover_track.DECK,cover_track.COUPON,
              'Charger-mount.3mf','Charger-test.3mf','Plate-A.3mf','05-Pendant-x1.stl','09-Orange-clamp-x2.stl','00h-Panel-fastener-fit.stl',
              'Camera-mount.3mf','Plate-B.3mf','Conversion-B.3mf','Test-prints.pdf',
              'APEX-03-Balance.FCStd','APEX-03-Balance.step','APEX-03-Balance-preview.glb'):
        data['revisions'][f] = hashlib.sha256((ROOT/f).read_bytes()).hexdigest()[:12]
    write_web(prefix,data)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--hardware',type=Path,default=Path('/private/tmp/apex03-parts'))
    export = parser.add_mutually_exclusive_group()
    export.add_argument('--web',action='store_true')
    export.add_argument('--screws',action='store_true',help='Only refresh the printed screw previews and download revisions')
    args=parser.parse_args()
    if args.screws:
        prefix,text = WEB.read_text().split('window.PRODUCT_DATA=',1)
        data = json.loads(text.rstrip().removesuffix(';'))
        printed_screws(data)
        write_web(prefix,data)
        return
    files,parts,fasteners,standard,raised = build()
    if args.web:
        web(parts,fasteners,standard,raised)
    else:
        if __package__:
            from . import charger_check
        else:
            import charger_check
        fit = {**parts, **{f'Stop_{i}':read(files[f'Stop_{i}.Shape.brp']) for i in range(1,7)}}
        charger_check.validate({**fit,**standard})
        charger_check.validate({**fit,**raised},raised=True)
        mounting = dict(ChargerRing=charger_ring.ring(),Shim=standard['Shim'])
        charger_check.validate_ring({**fit,**mounting})
        export_doc(files,{**parts,**mounting})
        cover_track.prints(parts)
        charger_ring.print_ring(mounting['ChargerRing'])
        args.hardware.mkdir(parents=True,exist_ok=True)
        for name,part in fasteners.items():
            (args.hardware/(name+'.brp')).write_bytes(brep(part))
        prints(parts)
        charger_stop.prints(standard,raised)

if __name__=='__main__':
    main()

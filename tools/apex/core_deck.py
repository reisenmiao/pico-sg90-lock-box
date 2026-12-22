"""Additional split deck for the 250 x 220 mm CORE One+.
Run after camera_mount.py. Use --web after core_plates.py and camera_mount.py --web.
All dimensions are in the assembled deck frame. Z0 is the desk.
"""
import argparse, hashlib, json, struct, zipfile
from OCP.STEPControl import STEPControl_AsIs, STEPControl_Writer, STEPControl_Reader
from OCP.IFSelect import IFSelect_RetDone
from OCP.TopAbs import TopAbs_SOLID
from OCP.BRepCheck import BRepCheck_Analyzer
from OCP.TopoDS import TopoDS_Compound
from OCP.BRep import BRep_Builder
import camera_mount as cad
from cover_track import prism, translate
from camera_mount import box,cyl,cut,common,solid,vol,bounds,ROOT,WEB

SEAM=65.5
ROWS=(-40.5,40.5)
KEYS=(-82.,0.,82.)
SX=(-8.5,8.5)
STLS=['01a-Deck-main-x1.stl','01b-Deck-arc-x1.stl','01c-Deck-link-x2.stl']
STEP='Core-One-Plus-deck.step'
JOBS=['Core-One-Plus-A.3mf','Core-One-Plus-B.3mf']

def clear(a,b):
    v=vol(common(a,b))
    assert abs(v)<1e-5,(v,bounds(a),bounds(b))

def dovetail(y, socket=False):
    # Offset each angled wall normal to its face. Entry is vertical.
    margin=.25 if socket else 0
    x0=SEAM-.1
    k=2.5/7
    profile=[]
    for dx,sign in [(-1,-1),(7+margin,-1),(7+margin,1),(-1,1)]:
        half=5.5+k*dx+margin*(1+k*k)**.5
        profile.append((x0+dx,y+sign*half,-1))
    return prism(profile,(0,0,17))

def split(src):
    deck=src['Deck']
    keyside=box(SEAM-.1-125,0,-1,250,260,17)
    arc=common(deck,box(SEAM+.1+60,0,-1,120,260,17))
    for y in KEYS:
        keyside=cad.join(keyside,dovetail(y))
        arc=cut(arc,dovetail(y,True))
    # Keep the original engravings on the outer two keys.
    main=common(deck,solid(keyside))
    link=box(0,0,4.6,28,14,4.4)
    for dx in SX:
        link=cut(link,box(dx,0,6.3,6.4,5.4,3))
        link=cut(link,cyl(dx,0,4.5,1.55,2))
    link=solid(link)
    links=[]
    for y in ROWS:
        pocket=box(SEAM,y,4.6,28.5,14.5,4)
        assert abs(vol(cut(box(SEAM,y,0,28.5,14.5,8),deck)))<1e-6
        main,arc=cut(main,pocket),cut(arc,pocket)
        links.append(translate(link,SEAM,y,copy=True))
        for dx in SX:
            x=SEAM+dx
            piece=main if dx<0 else arc
            piece=cut(piece,cyl(x,y,-.1,2.7,2.9))
            piece=cut(piece,cyl(x,y,2.7,1.55,2.1))
            if dx<0: main=piece
            else: arc=piece
    main,arc=solid(main),solid(arc)
    clear(main,arc)
    # Downward installation, before installing the links.
    for dz in [1,4,7]:
        clear(main,translate(arc,z=dz))
    for y,plate in zip(ROWS,links):
        for part in (main,arc,*[v for k,v in src.items() if k.startswith(('Stop_', 'Strut_', 'Jaw_'))]):
            clear(plate,part)
        for dx in SX:
            x=SEAM+dx
            screw=solid(cad.join(cyl(x,y,.3,2.25,2.5),cyl(x,y,2.8,1.25,6.)))
            nut=cut(cad.hex_prism(x,y,6.3,5,2,rotate=True),cyl(x,y,6.2,1.25,2.2))
            for part in (plate,main,arc):
                clear(part,screw)
                clear(part,nut)
            clear(screw,nut)
            assert bounds(screw)[2]==.3 and bounds(screw)[5]==8.8 and bounds(nut)[5]==8.3
            # Verify complete bearing lands underneath the nut and above the head.
            for body,z,rad in [(plate,5.9,2.5),(main if dx<0 else arc,2.8,2.25)]:
                ring=cut(cyl(x,y,z,rad,.4),cyl(x,y,z-.1,1.55,.6))
                assert abs(vol(cut(ring,body)))<1.e-6
    print('Split deck: three vertical dovetails, both link seats, four nuts and four 6 mm screws checked.')
    return [main,arc,*links]

def write_step(parts):
    body=TopoDS_Compound()
    builder=BRep_Builder()
    builder.MakeCompound(body)
    for part in parts: builder.Add(body,part)
    out=STEPControl_Writer()
    assert out.Transfer(body,STEPControl_AsIs)==IFSelect_RetDone
    assert out.Write(str(ROOT/STEP))==IFSelect_RetDone
    reader=STEPControl_Reader()
    assert reader.ReadFile(str(ROOT/STEP))==IFSelect_RetDone
    reader.TransferRoots()
    loaded=list(cad.each(reader.OneShape(),TopAbs_SOLID))
    assert len(loaded)==4
    for part,original in zip(loaded,parts,strict=True):
        assert BRepCheck_Analyzer(part).IsValid()
        assert abs(vol(part)-vol(original))<.1
        assert max(abs(a-b) for a,b in zip(bounds(part),bounds(original)))<.01

def web():
    prefix,raw=WEB.read_text().split('window.PRODUCT_DATA=')
    data=json.loads(raw.strip().rstrip(';'))
    data['coreDeck']=[]
    for path,title,label in zip(STLS,['Deck main','Deck arc','Deck link'],['CoreMain','CoreArc','CoreLink']):
        raw=(ROOT/path).read_bytes()
        tris=[[r[j:j+3] for j in (3,6,9)] for r in struct.iter_unpack('<12fH',raw[84:])]
        data['coreDeck'].append(dict(name=label,title=title,**cad.mesh([(tris,'37485d' if label!='CoreLink' else 'ff590a')])))
    for f in [*STLS,*JOBS,STEP]:
        data['revisions'][f]=hashlib.sha256((ROOT/f).read_bytes()).hexdigest()[:12]
    WEB.write_text(prefix+'window.PRODUCT_DATA='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n')

def build():
    with zipfile.ZipFile(cad.DOC) as z:
        src={n.split('.')[0]:cad.read(z.read(n)) for n in z.namelist() if n.endswith('.Shape.brp')}
    parts=split(src)
    for i,(piece,filename) in enumerate(zip(parts,STLS)):
        print(filename,bounds(piece),round(vol(piece),2))
        if i<2:
            # In-plane 90 degree rotation places the long chord along bed X.
            x0,y0,z0,x1,y1,z1=bounds(piece)
            tris=[[ (y1-y,x-x0,z-z0) for x,y,z in face] for face in cad.triangles(piece)]
            assert y1-y0<=244 and x1-x0<=214
        else: tris=cad.print_coords(piece)
        cad.stl(filename,tris)
    write_step(parts)

if __name__=='__main__':
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument('--web',action='store_true')
    if args.parse_args().web: web()
    else: build()

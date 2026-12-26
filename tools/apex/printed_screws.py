"""Build external hex heads for APEX's optional 16/45 mm printed screws.

Run with Python and numpy from the repository root. The immutable source STLs
include the actual helical threads. Keep every shaft triangle relative to
the bearing face. Rebuild both neutral 3MFs and the two-plate Bambu project
without changing bed positions, nuts, or slicer settings.
"""
from collections import Counter
import io
from pathlib import Path
import re
import struct
import subprocess
from xml.etree import ElementTree as ET
import zipfile

import numpy as np
if __package__:
    from .screw_thumbnails import thumbnails
else:
    from screw_thumbnails import thumbnails


ROOT = Path('output/APEX-03-Balance')
SOURCE = '4faf7cc'
STL = {16: '07b-Printed-screw-16-x6.stl', 45: '07c-Printed-screw-45-x3.stl'}
MODEL = '3D/3dmodel.model'
BAMBU = 'Balance-Screws-A1-PETG.3mf'
OLD_HEIGHT = 3.
FLATS, HEIGHT = 5.5, 2.   # M3 hex head dimensions, custom printed thread
RADIUS = FLATS / np.sqrt(3)
BEVEL = .2
# Keep the straight drive for counterbores too narrow for a nut driver.
LENGTH, WIDTH = FLATS, 1.
DEPTH = .2 + 6 * .12    # first layer + 6 layers, leaves 1.08 mm under slot
LEAD = .1
RECORD = np.dtype([('normal', '<f4', (3,)), ('tri', '<f4', (3,3)), ('attr', '<u2')])


def original(name):
    return subprocess.check_output(['git', 'show', f'{SOURCE}:{ROOT / name}'])


def load_stl(raw):
    count, = struct.unpack_from('<I', raw, 80)
    assert len(raw) == 84 + count * RECORD.itemsize
    return np.frombuffer(raw, dtype=RECORD, offset=84)['tri'].astype(float)


def shaft(tri, height):
    return tri[tri[:,:,2].max(axis=1) > height] - [0,0,height]


def hex_head(old):
    body = shaft(old, OLD_HEIGHT) + [0,0,HEIGHT]
    root = np.unique(body[body[:,:,2] == HEIGHT],axis=0)
    assert len(root) == 48 and np.allclose(np.linalg.norm(root[:,:2],axis=1), 1.55)
    root = root[np.argsort(np.mod(np.arctan2(root[:,1],root[:,0]),2*np.pi))]
    assert np.allclose(root[0],(1.55,0,HEIGHT))
    def ring(z, inset=0):
        x = FLATS/2 - inset
        y = x/np.sqrt(3)
        return [(x,y,z),(0,2*y,z),(-x,y,z),(-x,-y,z),(0,-2*y,z),(x,-y,z)]
    # From the bed to the slot floor the head has two separate halves.
    # Intersect the open slot with the bevel so no thin end walls remain.
    def halves(z):
        edge = ring(z, max(BEVEL-z, 0.))
        x = edge[0][0]
        gap = WIDTH/2 + max(LEAD-z, 0.)
        return ([(x,gap,z), *edge[:3], (-x,gap,z)],
                [(-x,-gap,z), *edge[3:], (x,-gap,z)])

    faces = []
    levels = [halves(z) for z in (0., LEAD, BEVEL, DEPTH)]
    for half in zip(*levels):
        base = half[0]
        for j in range(1,len(base)-1):
            faces.append((base[0],base[j+1],base[j]))
        for lo,hi in zip(half,half[1:]):
            for j in range(len(lo)):
                faces.extend([(lo[j-1],lo[j],hi[j]),(lo[j-1],hi[j],hi[j-1])])

    upper, lower = levels[-1]
    faces.extend([(upper[0],lower[-1],lower[0]),(upper[0],lower[0],upper[-1])])
    # Split the two flats at their slot exits to share all floor vertices.
    exits = {0: (lower[-1],upper[0]), 3: (upper[-1],lower[0])}
    floor, seat = ring(DEPTH), ring(HEIGHT)
    for i in range(6):
        edge = [floor[i-1], *exits.get(i,()), floor[i]]
        faces.extend((a,b,seat[i]) for a,b in zip(edge,edge[1:]))
        faces.append((edge[0],seat[i],seat[i-1]))
        # Eight root segments per corner, with no change to the shank.
        faces.append((seat[i-1],seat[i],root[8*i]))
        for j in range(8*i,8*i+8):
            faces.append((seat[i],root[(j+1)%48],root[j]))
    return np.concatenate([body, np.asarray(faces)])


def normals(tri):
    return np.cross(tri[:,1]-tri[:,0], tri[:,2]-tri[:,0])


def stl(tri):
    records = np.zeros(len(tri),dtype=RECORD)
    records['tri'] = tri
    n = normals(records['tri'].astype(float))
    records['normal'] = n/np.linalg.norm(n,axis=1)[:,None]
    return b'APEX 03 Balance | 5.5 mm AF hex head'.ljust(80,b' ') + struct.pack('<I',len(tri)) + records.tobytes()


def verify(tri, old, size):
    assert np.array_equal(shaft(tri,HEIGHT),shaft(old,OLD_HEIGHT))
    assert np.allclose(tri.min((0,1)), [-FLATS/2,-RADIUS,0])
    assert np.allclose(tri.max((0,1)), [FLATS/2,RADIUS,HEIGHT+size])
    corners = np.unique(tri[tri[:,:,2]==HEIGHT][:,:2],axis=0)
    corners = corners[np.linalg.norm(corners,axis=1)>2]
    assert len(corners)==6 and np.allclose(np.linalg.norm(corners,axis=1),RADIUS)
    for theta in np.arange(3)*np.pi/3:
        assert np.isclose(np.ptp(corners @ [np.cos(theta),np.sin(theta)]),FLATS)
    n = normals(tri)
    assert np.linalg.norm(n,axis=1).min() > 1e-10
    assert np.sum(tri[:,0]*n) > 0
    v, edges = set(), Counter()
    for a,b,c in tri:
        a,b,c = tuple(a),tuple(b),tuple(c)
        v.update((a,b,c))
        edges.update(((a,b),(b,c),(c,a)))
    assert all(count==1 and edges[b,a]==1 for (a,b),count in edges.items())
    assert len(v)-len(edges)//2+len(tri)==2
    # Hexagonal bed face minus the lead-in, and flat drive bottom.
    bed = FLATS-2*BEVEL
    for z,area in [(0,np.sqrt(3)/2*bed**2-bed*(WIDTH+2*LEAD)),
                   (DEPTH,LENGTH*WIDTH)]:
        cap = n[np.isclose(tri[:,:,2],z).all(axis=1),2]
        assert (cap<0).all() and np.isclose(-cap.sum()/2,area)
    # No triangle can cross the open 1 mm channel, including at the flats.
    below = tri[tri[:,:,2].min(axis=1) < DEPTH-1e-6]
    assert np.all((below[:,:,1] >= WIDTH/2).all(axis=1) |
                  (below[:,:,1] <= -WIDTH/2).all(axis=1))
    floor = tri[np.isclose(tri[:,:,2],DEPTH).all(axis=1)]
    assert np.allclose(np.ptp(floor[:,:,:2],axis=(0,1)), [FLATS,WIDTH])
    assert HEIGHT-DEPTH >= 1.


def mesh_xml(tri, offset):
    indices = {}
    faces = []
    for t in tri + offset:
        a,b,c = [indices.setdefault(tuple(p),len(indices)) for p in t]
        faces.append(f'<triangle v1="{a}" v2="{b}" v3="{c}"/>')
    verts = ''.join(f'<vertex x="{x:.9f}" y="{y:.9f}" z="{z:.9f}"/>' for x,y,z in indices)
    return ('<mesh><vertices>'+verts+'</vertices><triangles>'+''.join(faces)+'</triangles></mesh>').encode()


def rebuild(name, tris, old_counts):
    # Keep neutral plate centres at (3,3) locally. Bambu centres every mesh
    # at the origin and uses separate component transforms to sit on the bed.
    project = name == BAMBU
    offset = {s: [0,0,-(s+HEIGHT)/2] if project else [3,3,0] for s in STL}
    meshes = {s: mesh_xml(tris[s],offset[s]) for s in STL}
    counts = Counter()
    buf = io.BytesIO()
    with zipfile.ZipFile(io.BytesIO(original(name))) as src, zipfile.ZipFile(buf,'w') as dst:
        thumbs = thumbnails(src,tris) if project else {}
        by_path = {}
        if project:
            config = src.read('Metadata/model_settings.config')
            path_attr = '{http://schemas.microsoft.com/3dmanufacturing/production/2015/06}path'
            paths = {part.get('objectid'): part.get(path_attr).lstrip('/')
                     for part in ET.fromstring(src.read(MODEL)).findall('.//{*}component')}
            for part in ET.fromstring(config).findall('./object/part'):
                source = part.find("metadata[@key='source_file']").get('value')
                if source in STL.values():
                    size = next(s for s in STL if STL[s]==source)
                    by_path[paths[part.get('id')]] = size
        for info in src.infolist():
            path = info.filename
            data = thumbs[path] if path in thumbs else src.read(info)
            if path in by_path:
                size = by_path[path]
                data, hits = re.subn(rb'<mesh>.*?</mesh>',lambda _:meshes[size],data,flags=re.S)
                assert hits==1
                counts[size] += hits
            elif project and path in (MODEL,'Metadata/model_settings.config'):
                # Update the component transforms, source offsets and saved
                # Bambu matrices together so reopening puts each head at Z=0.
                for size,copies in ((16,7),(45,3)):
                    prev = f'{(size+OLD_HEIGHT)/2:g}'.encode()
                    new = f'{(size+HEIGHT)/2:g}'.encode()
                    if path==MODEL:
                        fields = [(rb'<component [^>]+transform="[^"]+ ',rb'"')]
                    else:
                        fields = [(rb'key="matrix" value="[^"]+ ',rb' 0 0 0 1"'),
                                  (rb'key="source_offset_z" value="',rb'"')]
                    for prefix,suffix in fields:
                        data,hits = re.subn(b'('+prefix+b')'+re.escape(prev)+suffix,
                                            lambda m:m[1]+new+suffix,data)
                        assert hits==copies
                if path==MODEL:
                    dst.writestr(info, data, compresslevel=9)
                    continue
                for size in STL:
                    marker = f'face_count="{old_counts[size]}"'.encode()
                    assert data.count(marker)==(14 if size==16 else 6)
                    data = data.replace(marker,f'face_count="{len(tris[size])}"'.encode())
                data = data.replace(b'Cross recess test',b'Hex-head screw test').replace(
                    b'9 cross recess pairs',b'9 hex-head pairs')
                assert b'cross recess' not in data.lower()
            elif path==MODEL:
                for size in STL:
                    pattern = rb'(<object [^>]+name="Printed screw '+str(size).encode()+rb' mm #[0-9]+">)<mesh>.*?</mesh>'
                    data,hits = re.subn(pattern,lambda m:m[1]+meshes[size],data,flags=re.S)
                    counts[size] += hits
            dst.writestr(info, data, compresslevel=9)
    expected = {'Thread-test.3mf':{16:1},'Plate-C.3mf':{16:6,45:3},BAMBU:{16:7,45:3}}
    assert counts==Counter(expected[name]),counts
    with zipfile.ZipFile(buf) as archive:
        assert archive.testzip() is None
        for path in [MODEL,*by_path]:
            root = ET.fromstring(archive.read(path))
            for obj in root.findall('./{*}resources/{*}object'):
                size = by_path.get(path)
                if not project and obj.get('name','').startswith('Printed screw '):
                    size = int(obj.get('name').split()[2])
                if size is None:
                    continue
                vertices = np.array([[float(v.get(k)) for k in 'xyz']
                    for v in obj.find('./{*}mesh/{*}vertices')])
                ids = np.array([[int(t.get(k)) for k in ('v1','v2','v3')]
                    for t in obj.find('./{*}mesh/{*}triangles')])
                assert len(vertices)==len(np.unique(vertices,axis=0))
                assert np.allclose(vertices[ids]-offset[size], tris[size],atol=1e-8,rtol=0)
    print(name,dict(counts))
    return buf.getvalue()


def main():
    out, tris, counts = {}, {}, {}
    for size,path in STL.items():
        old = load_stl(original(path))
        counts[size] = len(old)
        out[path] = stl(hex_head(old))
        tris[size] = load_stl(out[path])
        verify(tris[size],old,size)
        print(path,len(tris[size]),'triangles, closed, thread unchanged')
    for name in ('Thread-test.3mf','Plate-C.3mf',BAMBU):
        out[name] = rebuild(name,tris,counts)
    for name,data in out.items():
        (ROOT/name).write_bytes(data)


if __name__ == '__main__':
    main()

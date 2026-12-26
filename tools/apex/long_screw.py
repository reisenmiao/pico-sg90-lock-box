"""Optional 60 mm suspension screws for unloaded APEX 03 fit tests.

Run after printed_screws.py with NumPy and manifold3d. The 1.2 mm pitch
requires printed nut 08. Use metal hardware for the working stand.
"""
from io import BytesIO
from xml.etree import ElementTree as ET
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

import manifold3d as m
import numpy as np

if __package__:
    from . import printed_screws as screws
    from .core_plates import BED, RELS, TYPES, check as check_layout
else:
    import printed_screws as screws
    from core_plates import BED, RELS, TYPES, check as check_layout


STL = '07g-Printed-screw-60-x3.stl'
PLATE = 'Suspension-60.3mf'
RINGS = 'Suspension-spacers.3mf'
NUT = '08-Printed-nut-x9.stl'
PITCH = 1.2
EXTRA_TURNS = 16
PLAIN = 60 - (5 + EXTRA_TURNS) * PITCH


def extend(source):
    """Insert complete turns between the original thread run-in and tip."""
    # The source has 39 mm of plain shaft followed by five turns. Its
    # thread mesh has 24 axial layers per turn and 48 points per layer.
    # Index layers as integers to weld the seams even after float32 export.
    start = screws.HEIGHT + 39
    layer = np.rint((source[:, :, 2] - start) * 24 / PITCH).astype(int)
    lower, upper = layer.min(axis=1), layer.max(axis=1)
    first = upper <= 24
    turn = (lower >= 24) & (upper <= 48)
    last = lower >= 48
    assert first.sum() + turn.sum() + last.sum() == len(source)
    assert turn.sum() == 24 * 48 * 2

    def segment(mask, turns):
        triangles = source[mask].copy()
        z = triangles[:, :, 2]
        thread = z >= start
        z[thread] = screws.HEIGHT + PLAIN + (layer[mask][thread] + 24*turns) * PITCH/24
        return triangles

    return np.concatenate([segment(first, 0),
                           *(segment(turn, i) for i in range(EXTRA_TURNS + 1)),
                           segment(last, EXTRA_TURNS)])


def solid(triangles):
    xyz, ids = np.unique(triangles.reshape(-1, 3), axis=0, return_inverse=True)
    obj = m.Manifold(m.Mesh64(vert_properties=np.ascontiguousarray(xyz),
                              tri_verts=np.ascontiguousarray(ids.reshape(-1, 3), dtype=np.uint64)))
    assert obj.status() == m.Error.NoError and obj.num_tri() == len(triangles)
    assert obj.volume() > 0
    return obj


def validate(tri, source):
    head = lambda t: t[t[:, :, 2].max(axis=1) <= screws.HEIGHT]
    np.testing.assert_array_equal(head(tri), head(source))
    np.testing.assert_allclose(tri.min((0, 1)), [-screws.FLATS/2, -screws.RADIUS, 0])
    np.testing.assert_allclose(tri.max((0, 1)), [screws.FLATS/2, screws.RADIUS, 62])
    bolt = solid(tri)
    assert bolt.genus() == 0
    # Validate the right-hand helix through every inserted seam. Each 0.05 mm
    # rise advances the profile two angular samples. Skip tapered ends only.
    points = np.unique(tri.reshape(-1, 3), axis=0)
    points = points[(points[:, 2] > screws.HEIGHT + PLAIN + .39) & (points[:, 2] < 61.61)]
    layer = np.rint((points[:, 2] - screws.HEIGHT - PLAIN) * 24 / PITCH).astype(int)
    angle = np.rint(np.arctan2(points[:, 1], points[:, 0]) * 24/np.pi).astype(int)
    profile = np.full(((5 + EXTRA_TURNS) * 24 - 15, 48), np.nan)
    profile[layer - 8, (angle - 2*layer) % 48] = np.linalg.norm(points[:, :2], axis=1)
    assert np.max(np.abs(profile - profile[0])) < 1e-6

    nut = solid(screws.load_stl((screws.ROOT / NUT).read_bytes()))
    # The nut's internal crest is half a turn from the screw's external crest.
    # Test the 7 mm roof + 28–43 mm spacer + 6 mm pendant stack, including 45.
    gaps = []
    for grip in np.linspace(41, 56, 31):
        angle = 360 * ((grip - PLAIN) / PITCH + .5)
        fitted = nut.rotate((0, 0, angle % 360)).translate((0, 0, screws.HEIGHT + grip))
        gaps.append(bolt.min_gap(fitted, .3))
        assert (bolt ^ fitted).is_empty()
        # A half-pitch slip without rotation must be blocked by the threads.
        assert (bolt ^ fitted.translate((0, 0, PITCH/2))).volume() > .5
    assert min(gaps) > .1
    print(f'{len(gaps)} nut positions, 41–56 mm grip, minimum clearance {min(gaps):.3f} mm')


def archive_3mf(objects, items):
    model = (b'<model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">'
             b'<resources>' + objects + b'</resources><build>' + items.encode() + b'</build></model>')
    out = BytesIO()
    with ZipFile(out, 'w') as archive:
        for path, body in (('[Content_Types].xml', TYPES.encode()), ('_rels/.rels', RELS.encode()),
                           (screws.MODEL, model)):
            archive.writestr(ZipInfo(path), b'<?xml version="1.0" encoding="UTF-8"?>' + body,
                             compress_type=ZIP_DEFLATED, compresslevel=9)
    return out.getvalue()


def spacer_plate():
    """An identical set per screw, placed above the unmodified 28 mm sleeves."""
    objects, items = [], []
    sizes = (1, 2, 4, 8)
    for column, h in enumerate(sizes):
        # Match the end bearing face and through bore on part 06.
        ring = m.Manifold.cylinder(h, 4.2, -1, 96) - m.Manifold.cylinder(h+2, 1.8, -1, 96).translate((0,0,-1))
        mesh = ring.to_mesh64()
        tri = mesh.vert_properties[mesh.tri_verts]
        assert solid(tri).genus() == 1
        assert ring.min_gap(m.Manifold.cylinder(h, 1.55, -1, 96), .3) > .24
        for row in (0,-1,1):
            ident = len(objects)+1
            name = f'{h} mm suspension spacer {row+2}'
            obj = f'<object type="model" id="{ident}" name="{name}">'.encode()
            objects.append(obj + screws.mesh_xml(tri, [0,0,0]) + b'</object>')
            x, y = BED[0]/2 + 18*(column-1), BED[1]/2 + 18*row
            items.append(f'<item objectid="{ident}" transform="1 0 0 0 1 0 0 0 1 {x} {y} 0"/>')
    # The first object in the shared print-bed checker must be centered.
    order = [3,0,1,2,*range(4,len(items))]
    data = archive_3mf(b''.join(objects), ''.join(items[i] for i in order))
    boxes = check_layout(data)
    for name, box in boxes.items():
        np.testing.assert_allclose([b-a for a,b in box], [8.4,8.4,int(name.split()[0])])
    heights = {sum(h for h in sizes if h & choice) for choice in range(16)}
    assert len(boxes) == 12 and heights == set(range(16))
    return data


def plate(tri):
    # One shared mesh with three independently placed, head-down instances.
    # Allow for a 4 mm brim on the 250 × 220 mm CORE One+ and the 256 mm A1.
    items = ''.join(f'<item objectid="1" transform="1 0 0 0 1 0 0 0 1 {x} 110 0"/>'
                    for x in (103, 125, 147))
    obj = (b'<object type="model" id="1" name="07g Printed suspension screw 60 mm">' +
           screws.mesh_xml(tri, [0, 0, 0]) + b'</object>')
    data = archive_3mf(obj, items)
    with ZipFile(BytesIO(data)) as archive:
        assert archive.testzip() is None
        root = ET.fromstring(archive.read(screws.MODEL))
    mesh = root.find('.//{*}mesh')
    vertices = np.array([[float(v.get(k)) for k in 'xyz'] for v in mesh.find('{*}vertices')])
    ids = np.array([[int(f.get(k)) for k in ('v1', 'v2', 'v3')] for f in mesh.find('{*}triangles')])
    np.testing.assert_allclose(vertices[ids], tri, rtol=0, atol=1e-9)
    build = root.find('{*}build')
    assert len(build) == 3
    right = 0
    for item in build:
        matrix = list(map(float, item.get('transform').split()))
        assert item.get('objectid') == '1' and matrix[:9] == [1,0,0,0,1,0,0,0,1]
        low, high = vertices.min(0) + matrix[9:], vertices.max(0) + matrix[9:]
        assert low[2] == 0 and high[2] == 62 and low[0] - 4 > right
        assert np.all(low[:2] > 4) and np.all(high[:2] + 4 < BED)
        right = high[0] + 4
    return data


def main():
    source = screws.load_stl((screws.ROOT / screws.STL[45]).read_bytes())
    raw = screws.stl(extend(source))
    tri = screws.load_stl(raw)
    validate(tri, source)
    sheet = plate(tri)
    rings = spacer_plate()
    (screws.ROOT / STL).write_bytes(raw)
    (screws.ROOT / PLATE).write_bytes(sheet)
    (screws.ROOT / RINGS).write_bytes(rings)
    print(f'{RINGS} · three sets of 1, 2, 4 and 8 mm spacers checked')
    print(f'{STL} · {len(tri)} triangles · 25.2 mm thread · {PLATE} · 3 upright copies')


if __name__ == '__main__':
    main()

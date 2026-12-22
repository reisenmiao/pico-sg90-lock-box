"""Pack the hex driver, inline socket, 16 mm screw and nut for a CORE One+.

Run after generating the four STLs. No material or slicer settings are embedded.
"""
from io import BytesIO
from itertools import combinations
from xml.etree import ElementTree as ET
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

import numpy as np

if __package__:
    from .core_plates import BED, FOLDER, MODEL, RELS, ROOT, TYPES
    from .printed_screws import STL, load_stl, mesh_xml
else:
    from core_plates import BED, FOLDER, MODEL, RELS, ROOT, TYPES
    from printed_screws import STL, load_stl, mesh_xml


PARTS = {
    '07a Hex driver': '07a-Hex-driver-x1.stl',
    '07d Inline socket': '07d-Inline-socket-x1.stl',
    '07b Printed screw 16 mm': STL[16],
    '08 Printed nut': '08-Printed-nut-x9.stl',
}
GAP = 12.


def placements(meshes):
    # Each row has its own centered width. Objects are positioned by their
    # actual bounds because the screw and nut origins lie on their axes.
    lo = [mesh.min(axis=(0, 1)) for mesh in meshes]
    sizes = [mesh.max(axis=(0, 1))-base for mesh, base in zip(meshes, lo)]
    rows = ((0,), range(1, len(meshes)))
    heights = [max(sizes[i][1] for i in row) for row in rows]
    y = (BED[1]-sum(heights)-GAP)/2
    for row, height in zip(rows, heights):
        x = (BED[0]-sum(sizes[i][0] for i in row)-GAP*(len(row)-1))/2
        for i in row:
            yield np.array([x, y+(height-sizes[i][1])/2, 0])-lo[i]
            x += sizes[i][0]+GAP
        y += height+GAP


def check(data, meshes):
    """Verify every archived triangle, translation, clearance and quantity."""
    with ZipFile(BytesIO(data)) as archive:
        assert archive.testzip() is None
        assert set(archive.namelist()) == {'[Content_Types].xml', '_rels/.rels', MODEL}
        root = ET.fromstring(archive.read(MODEL))
    assert root.get('unit') == 'millimeter'
    objects = root.findall('./{*}resources/{*}object')
    items = root.findall('./{*}build/{*}item')
    boxes = []
    for i, (name, source, obj, item) in enumerate(zip(PARTS, meshes, objects, items, strict=True), 1):
        assert obj.get('name') == name and obj.get('id') == item.get('objectid') == str(i)
        vertices = np.array([[float(v.get(k)) for k in 'xyz'] for v in obj.find('{*}mesh/{*}vertices')])
        faces = np.array([[int(f.get(k)) for k in ('v1', 'v2', 'v3')]
                          for f in obj.find('{*}mesh/{*}triangles')])
        assert faces.min() == 0 and faces.max() == len(vertices)-1
        assert len(faces) == len(source) and np.allclose(vertices[faces], source, rtol=0, atol=1e-9)
        # A closed, oriented solid uses each directed edge exactly once.
        edges = np.stack((faces, np.roll(faces, -1, axis=1)), axis=-1).reshape(-1, 2)
        directed = np.unique(edges, axis=0)
        assert len(directed) == len(edges) and np.array_equal(directed, np.unique(edges[:, ::-1], axis=0))
        mat = np.fromstring(item.get('transform'), sep=' ').reshape(4, 3)
        assert np.array_equal(mat[:3], np.eye(3))
        lo, hi = vertices.min(axis=0)+mat[3], vertices.max(axis=0)+mat[3]
        assert abs(lo[2]) < 1e-8 and np.all(lo[:2] > GAP) and np.all(hi[:2] < np.array(BED)-GAP)
        boxes.append((lo[:2], hi[:2]))
        print(f'{name} · {len(faces)} triangles · {lo.round(3)} to {hi.round(3)} mm')
    for (a, b), (c, d) in combinations(boxes, 2):
        assert np.maximum(c-b, a-d).max() >= GAP-1e-8
    low, high = zip(*boxes)
    assert np.allclose(np.min(low, axis=0)+np.max(high, axis=0), BED, rtol=0, atol=1e-8)


def build(folder):
    meshes = [load_stl((folder/path).read_bytes()) for path in PARTS.values()]
    model = ET.Element('model', unit='millimeter',
                       xmlns='http://schemas.microsoft.com/3dmanufacturing/core/2015/02')
    ET.SubElement(model, 'metadata', name='Title').text = 'APEX 03 Balance · Hex driver fit test'
    resources = ET.SubElement(model, 'resources')
    items = ET.SubElement(model, 'build')
    for i, (name, mesh, offset) in enumerate(zip(PARTS, meshes, placements(meshes), strict=True), 1):
        obj = ET.SubElement(resources, 'object', id=str(i), name=name, type='model')
        obj.append(ET.fromstring(mesh_xml(mesh, [0, 0, 0])))
        xyz = ' '.join(f'{x:.9f}' for x in offset)
        ET.SubElement(items, 'item', objectid=str(i), transform='1 0 0 0 1 0 0 0 1 '+xyz)
    output = BytesIO()
    with ZipFile(output, 'w') as archive:
        for name, body in (('[Content_Types].xml', TYPES.encode()), ('_rels/.rels', RELS.encode()),
                           (MODEL, ET.tostring(model, encoding='utf-8'))):
            archive.writestr(ZipInfo(name), b'<?xml version="1.0" encoding="UTF-8"?>'+body,
                             compress_type=ZIP_DEFLATED, compresslevel=9)
    data = output.getvalue()
    check(data, meshes)
    return data


if __name__ == '__main__':
    folder = ROOT/FOLDER
    (folder/'Driver-test.3mf').write_bytes(build(folder))

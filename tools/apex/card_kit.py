"""Rebuild the two printed parts of the APEX tool card as a CORE One+ 3MF.

Run after generating 07e and 07f. Requires numpy and manifold3d.
"""
from io import BytesIO
from xml.etree import ElementTree as ET
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

import manifold3d as m
import numpy as np

if __package__:
    from .core_plates import BED, FOLDER, MODEL, RELS, ROOT, TYPES
    from .driver_kit import GAP
    from .printed_screws import RECORD, load_stl, mesh_xml, normals
else:
    from core_plates import BED, FOLDER, MODEL, RELS, ROOT, TYPES
    from driver_kit import GAP
    from printed_screws import RECORD, load_stl, mesh_xml, normals


PARTS = {
    '07e Tool card': '07e-Tool-card-x1.stl',
    '07f Gear-style thumbwheel with vertical socket': '07f-Thumbwheel-x1.stl',
}


def load(path):
    raw = path.read_bytes()
    mesh = load_stl(raw)
    normal = normals(mesh)
    area2 = np.linalg.norm(normal, axis=1)
    stored = np.frombuffer(raw, dtype=RECORD, offset=84)['normal']
    if not len(mesh) or not np.isfinite(mesh).all() or (area2 <= 0).any():
        raise ValueError(f'Invalid or degenerate geometry in {path}')
    if not np.allclose(normal/area2[:, None], stored, atol=1e-4):
        raise ValueError(f'Facet normals disagree with winding in {path}')
    return mesh


def placements(meshes):
    # Center every component in the same row, regardless of STL origin.
    widths = [np.ptp(mesh[:, :, 0]) for mesh in meshes]
    x = (BED[0]-sum(widths)-GAP*(len(widths)-1))/2
    for mesh, width in zip(meshes, widths):
        lo, hi = mesh.min(axis=(0, 1)), mesh.max(axis=(0, 1))
        yield x-lo[0], (BED[1]-lo[1]-hi[1])/2, -lo[2]
        x += width+GAP


def check(data, meshes):
    """Reopen the neutral job and verify geometry, parts and plate coordinates."""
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
        solid = m.Manifold(m.Mesh(vertices.astype('f4'), faces.astype('u4')))
        if solid.status() != m.Error.NoError or solid.volume() <= 0 or len(solid.decompose()) != 1:
            raise ValueError(f'{name} must be a single watertight, outward-facing solid')
        transform = np.fromstring(item.get('transform'), sep=' ').reshape(4, 3)
        assert np.array_equal(transform[:3], np.eye(3))
        lo, hi = vertices.min(axis=0)+transform[3], vertices.max(axis=0)+transform[3]
        assert abs(lo[2]) < 1e-8 and abs(lo[1]+hi[1]-BED[1]) < 1e-8
        assert np.all(lo[:2] > GAP) and np.all(hi[:2] < np.array(BED)-GAP)
        if boxes:
            assert lo[0]-boxes[-1][1] >= GAP-1e-8
        boxes.append((lo[0], hi[0]))
        print(f'{name} · {len(faces)} triangles · {lo.round(3)} to {hi.round(3)} mm')
    assert abs(boxes[0][0]+boxes[-1][1]-BED[0]) < 1e-8


def build(folder):
    meshes = [load(folder/path) for path in PARTS.values()]
    model = ET.Element('model', unit='millimeter',
                       xmlns='http://schemas.microsoft.com/3dmanufacturing/core/2015/02')
    ET.SubElement(model, 'metadata', name='Title').text = 'APEX 03 Balance · Tool card'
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
    (folder/'Tool-card.3mf').write_bytes(build(folder))

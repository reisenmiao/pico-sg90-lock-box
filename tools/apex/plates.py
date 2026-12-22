"""Rebuild the three APEX camera print plates from the two print-oriented STLs.

Run python3 tools/apex/plates.py after exporting the pendant and orange clamp.
Only camera meshes are changed. All other parts, names, and placement matrices
come from the original tracked plates.
"""
import argparse
from collections import Counter
from io import BytesIO
from pathlib import Path
import re
import struct
import subprocess
from xml.etree import ElementTree as ET
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[2]
FOLDER = Path('output/APEX-03-Balance')
MODEL = '3D/3dmodel.model'
PLATES = ('Camera-mount.3mf', 'Plate-B.3mf', 'Conversion-B.3mf')


def mesh(path, footprint):
    """Weld STL vertices at the existing plates' nine-decimal precision."""
    data = path.read_bytes()
    count, = struct.unpack_from('<I', data, 80)
    if not count or len(data) != 84 + 50 * count:
        raise ValueError(f'Invalid binary STL: {path}')
    vertices, faces, edges = {}, [], Counter()
    for triangle in struct.iter_unpack('<12fH', data[84:]):
        points = [tuple(round(x, 9) for x in triangle[k:k+3]) for k in (3, 6, 9)]
        a, b, c = [vertices.setdefault(p, len(vertices)) for p in points]
        faces.append((a, b, c))
        edges.update(((a, b), (b, c), (c, a)))
    if any(a == b or n != 1 or edges[b, a] != 1 for (a, b), n in edges.items()):
        raise ValueError(f'Non-manifold or incorrectly wound STL: {path}')

    # Existing plates position every item by its lower left corner, at Z=0.
    # Allow for differences between the analytic and tessellated outer edges.
    axes = list(zip(*vertices))
    if (any(abs(min(axis)) > 0.05 for axis in axes) or
            any(abs(max(axis) - size) > 0.05 for axis, size in zip(axes, footprint))):
        raise ValueError(f'Check print orientation and XY footprint of {path}')
    points = ''.join(f'<vertex x="{x:.9f}" y="{y:.9f}" z="{z:.9f}"/>' for x, y, z in vertices)
    triangles = ''.join(f'<triangle v1="{a}" v2="{b}" v3="{c}"/>' for a, b, c in faces)
    return f'<mesh><vertices>{points}</vertices><triangles>{triangles}</triangles></mesh>'.encode()


def build(plate, replacements):
    original = subprocess.check_output(['git', 'show', f'HEAD:{FOLDER / plate}'], cwd=ROOT)
    buf = BytesIO()
    with ZipFile(BytesIO(original)) as src, ZipFile(buf, 'w') as dest:
        for info in src.infolist():
            contents = src.read(info)
            if info.filename == MODEL:
                # Splice just the mesh bytes to preserve all other XML verbatim.
                for name, new_mesh in replacements.items():
                    pattern = rb'(<object [^>]*name="' + re.escape(name.encode()) + rb'"[^>]*>)<mesh>.*?</mesh>'
                    contents, hits = re.subn(pattern, lambda m: m[1] + new_mesh, contents, flags=re.S)
                    if hits != 1:
                        raise ValueError(f'Expected exactly one {name} in {plate}, found {hits}')
            dest.writestr(info, contents, compresslevel=9)

    with ZipFile(buf) as archive:
        if archive.testzip() is not None:
            raise ValueError(f'Archive check failed on {plate}')
        root = ET.fromstring(archive.read(MODEL))
        items = [item.get('objectid') for item in root.find('{*}build')]
        # The USB pocket rims extend 1.35 mm beyond the former edge. Check
        # the new footprint in the coordinate frame of each plate.
        objects = {o.get('id'):o for o in root.findall('./{*}resources/{*}object')}
        other = []
        for item in root.find('{*}build'):
            obj = objects[item.get('objectid')]
            mat = list(map(float,item.get('transform').split()))
            assert mat[:9] == [1,0,0,0,1,0,0,0,1] and mat[11]==0
            x,y = mat[9:11]
            points = obj.find('./{*}mesh/{*}vertices')
            xmax = x + max(float(v.get('x')) for v in points)
            ymax = y + max(float(v.get('y')) for v in points)
            if obj.get('name')=='Pendant cradle':
                assert x > 0 and y > 0 and max(xmax,ymax)<256
                pad = (x,y,xmax,ymax)
            else:
                other.append((x,y,xmax,ymax))
        x,y,xmax,ymax = pad
        assert all(max(x-c,y-d,a-xmax,b-ymax)>6.9 for a,b,c,d in other)
        for obj in root.find('{*}resources'):
            if obj.get('name') in replacements and items.count(obj.get('id')) != 1:
                raise ValueError(f'Missing or duplicated camera part in {plate}')
    return buf.getvalue()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT / FOLDER)
    args = parser.parse_args()
    pendant = mesh(ROOT / FOLDER / '05-Pendant-x1.stl', (78, 89.2))
    clamp = mesh(ROOT / FOLDER / '09-Orange-clamp-x2.stl', (49.6, 8.6))
    replacements = {'Pendant cradle': pendant, 'Orange clamp 1': clamp, 'Orange clamp 2': clamp}
    plates = {name: build(name, replacements) for name in PLATES}
    args.output.mkdir(exist_ok=True, parents=True)
    for name, data in plates.items():
        (args.output / name).write_bytes(data)
        print(f'{name}: 1 pendant, 2 clamps, original placements retained.')


if __name__ == '__main__':
    main()

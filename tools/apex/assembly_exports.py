"""Rebuild the APEX print-only STEP and textured GLB from the assembled parts.

Run with cadquery-ocp and numpy after regenerating the FCStd and fourteen fastener
BREPs in assembly coordinates. Use --output for a separate verification folder.
"""

import argparse
import io
import json
from pathlib import Path
import struct
import subprocess
from tempfile import TemporaryDirectory
import zipfile

import numpy as np
from OCP.BRep import BRep_Builder, BRep_Tool
from OCP.BRepBndLib import BRepBndLib
from OCP.BRepCheck import BRepCheck_Analyzer
from OCP.BRepGProp import BRepGProp
from OCP.BRepLib import BRepLib_ToolTriangulatedShape
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.BRepTools import BRepTools
from OCP.Bnd import Bnd_Box
from OCP.GProp import GProp_GProps
from OCP.IFSelect import IFSelect_RetDone
from OCP.Interface import Interface_Static
from OCP.STEPControl import STEPControl_AsIs, STEPControl_Reader, STEPControl_Writer
from OCP.StepBasic import StepBasic_Product
from OCP.StepShape import StepShape_ManifoldSolidBrep
from OCP.TCollection import TCollection_HAsciiString
from OCP.TopAbs import TopAbs_FACE, TopAbs_REVERSED, TopAbs_SOLID
from OCP.TopExp import TopExp_Explorer
from OCP.TopLoc import TopLoc_Location
from OCP.TopoDS import TopoDS, TopoDS_Compound, TopoDS_Shape

if __package__:
    from . import charger_lead
else:
    import charger_lead

ROOT = Path(__file__).resolve().parents[2]
BASE = 'APEX-03-Balance'
PARTS = ROOT / 'output' / BASE
STEP = BASE + '.step'
GLB = BASE + '-preview.glb'
COVER_HARDWARE = {'13 • Cover screw': 'CoverScrew', '13 • Cover nut': 'CoverNut'}
RING = '10 • Charger retaining ring'


def camera_hardware():
    # Blender labels duplicates with a dotted suffix. Both USB pairs run
    # left to right, like each row of clamp screws.
    for location, count in (('Clamp', 4), ('USB', 2)):
        for i in range(count):
            suffix = f'.{i:03d}' if i else ''
            for kind in ('Screw', 'Nut'):
                yield f'07 • {location} {kind.lower()}{suffix}', f'{location}{kind}{i+1}'


def each(shape, kind=TopAbs_SOLID):
    it = TopExp_Explorer(shape, kind)
    while it.More():
        yield it.Current()
        it.Next()


def read_brep(data):
    shape = TopoDS_Shape()
    BRepTools.Read_s(shape, io.BytesIO(data), BRep_Builder())
    if shape.IsNull():
        raise ValueError('Unreadable BREP')
    return shape


def properties(shape):
    size = Bnd_Box()
    BRepBndLib.AddOptimal_s(shape, size, False, False)
    mass = GProp_GProps()
    BRepGProp.VolumeProperties_s(shape, mass)
    return np.array([*size.CornerMin().Coord(), *size.CornerMax().Coord(), mass.Mass()])


def write_step(parts, path):
    # The upstream STEP contains just the printable assembly, in this order.
    names = ['Deck', 'Strut_1', 'Strut_2', 'Strut_3', 'Canopy', 'Pendant',
             'Sleeve_1', 'Sleeve_2', 'Sleeve_3', *['Stop_' + str(i) for i in range(1, 7)],
             'Clamp_1', 'Clamp_2', 'ChargerRing', 'Shim', 'CableCover']
    body = TopoDS_Compound()
    builder = BRep_Builder()
    builder.MakeCompound(body)
    for name in names:
        solid, = each(parts[name])
        builder.Add(body, solid)
    writer = STEPControl_Writer()
    # Match the original FreeCAD file's single product, with named solids.
    options = ('write.step.assembly', 'write.surfacecurve.mode')
    saved = {k: Interface_Static.IVal_s(k) for k in options}
    try:
        for key in options:
            Interface_Static.SetIVal_s(key, 0)
        if writer.Transfer(body, STEPControl_AsIs) != IFSelect_RetDone:
            raise RuntimeError('STEP transfer failed')
    finally:
        for key, value in saved.items():
            Interface_Static.SetIVal_s(key, value)
    model = writer.Model()
    solids = []
    for i in range(1, model.NbEntities() + 1):
        item = model.Value(i)
        if isinstance(item, StepShape_ManifoldSolidBrep):
            solids.append(item)
        elif isinstance(item, StepBasic_Product):
            item.SetName(TCollection_HAsciiString(BASE))
            item.SetId(TCollection_HAsciiString(BASE))
    for solid, name in zip(solids, names, strict=True):
        solid.SetName(TCollection_HAsciiString(name))
    if writer.Write(str(path)) != IFSelect_RetDone:
        raise RuntimeError('STEP write failed')
    reader = STEPControl_Reader()
    if reader.ReadFile(str(path)) != IFSelect_RetDone or reader.TransferRoots() != 1:
        raise RuntimeError('Could not read the exported STEP model')
    for exported, name in zip(each(reader.OneShape()), names, strict=True):
        if not BRepCheck_Analyzer(exported).IsValid():
            raise ValueError(f'Invalid exported STEP solid: {name}')
        actual, expected = properties(exported), properties(parts[name])
        np.testing.assert_allclose(actual[:6], expected[:6], atol=1e-5, rtol=1e-8, err_msg=name)
        # STEP approximates the rolling fillets on the cover with splines.
        # Compare volumes in mm³ independently of the six linear bounds.
        np.testing.assert_allclose(actual[6], expected[6], atol=1e-4 if name=='CableCover' else 1e-5,
                                   rtol=1e-8, err_msg=name)
    print(f'STEP checked {len(names)} printed solids for validity, position and volume.')


def mesh(shape):
    # BREP models are in millimetres, Z up. Blender exports metres, Y up.
    BRepMesh_IncrementalMesh(shape, .015, False, .13, False)
    positions, normals, triangles = [], [], []
    for face in each(shape, TopAbs_FACE):
        face = TopoDS.Face(face)
        location = TopLoc_Location()
        data = BRep_Tool.Triangulation_s(face, location)
        BRepLib_ToolTriangulatedShape.ComputeNormals_s(face, data)
        transform = location.Transformation()
        base = len(positions) - 1
        reverse = face.Orientation() == TopAbs_REVERSED
        for i in range(1, data.NbNodes() + 1):
            x, y, z = data.Node(i).Transformed(transform).Coord()
            positions.append((x * .001, z * .001, -y * .001))
            x, y, z = data.Normal(i).Transformed(transform).Coord()
            normals.append((-x, -z, y) if reverse else (x, z, -y))
        for i in range(1, data.NbTriangles() + 1):
            a, b, c = data.Triangle(i).Get()
            if reverse:
                b, c = c, b
            triangles.append((base + a, base + b, base + c))
    pos, nrm = np.asarray(positions, '<f4'), np.asarray(normals, '<f4')
    tri = np.asarray(triangles, '<u2' if len(pos) < 65535 else '<u4')
    assert tri.max() < len(pos)
    a, b, c = pos[tri].transpose((1, 0, 2))
    directions = np.cross(b - a, c - a)
    area = np.linalg.norm(directions, axis=1)
    valid = area > 1e-16
    assert (np.sum(directions[valid] * nrm[tri[valid]].mean(axis=1), axis=1) > 0).all()
    return pos, nrm, tri[valid].ravel()


def unpack_glb(raw):
    magic, version, length, size, tag = struct.unpack_from('<4sIII4s', raw)
    assert (magic, version, length, tag) == (b'glTF', 2, len(raw), b'JSON')
    model = json.loads(raw[20:20+size])
    count, tag = struct.unpack_from('<I4s', raw, 20+size)
    assert tag == b'BIN\0' and count == len(raw) - 28 - size
    return model, raw[28+size:]


def add_cover_hardware(model, nodes, chunks):
    """Allocate separate geometry for the two fasteners in the existing scene."""
    scene = model['scenes'][model['scene']]
    for label in COVER_HARDWARE:
        # Match the material and glTF layout of the charger ring hardware.
        source = nodes['10 • Charger ' + label.split()[-1]]
        src, = model['meshes'][source['mesh']]['primitives']
        def reserve(index):
            acc = model['accessors'][index]
            view = model['bufferViews'][acc['bufferView']]
            model['accessors'].append(dict(acc, bufferView=len(chunks)))
            model['bufferViews'].append(dict(view))
            chunks.append(b'')
            return len(model['accessors']) - 1
        prim = {'material': src['material'], 'indices': reserve(src['indices']),
                'attributes': {key: reserve(i) for key, i in src['attributes'].items()}}
        node = {'name': label, 'mesh': len(model['meshes'])}
        model['meshes'].append({'name': label, 'primitives': [prim]})
        scene['nodes'].append(len(model['nodes']))
        model['nodes'].append(node)
        nodes[label] = node


def replace_stops(model, chunks):
    """Keep the first orange mesh slot for the ring and remove the other three."""
    scene, = model['scenes']
    nodes, meshes = model['nodes'], model['meshes']
    # This Blender export is a flat scene with one unique mesh per root.
    assert scene['nodes'] == [n['mesh'] for n in nodes] == list(range(len(meshes)))
    old = [i for i, n in enumerate(nodes) if n['name'].startswith('10 • Charger stop ')]
    assert len(old) == 4
    nodes[old[0]]['name'] = meshes[old[0]]['name'] = RING
    removed = set()
    for i in reversed(old[1:]):
        prim, = meshes.pop(i)['primitives']
        removed.update([prim['indices'], *prim['attributes'].values()])
        nodes.pop(i)
    scene['nodes'] = list(range(len(nodes)))
    for i, node in enumerate(nodes):
        node['mesh'] = i

    # Discard the unused geometry too. The wallpaper PNG owns a separate view.
    def compact(items, skip):
        keep = [i for i in range(len(items)) if i not in skip]
        items[:] = [items[i] for i in keep]
        return {old: new for new, old in enumerate(keep)}

    removed_views = {model['accessors'][i]['bufferView'] for i in removed}
    ids = compact(model['accessors'], removed)
    views = compact(model['bufferViews'], removed_views)
    compact(chunks, removed_views)
    for mesh_data in meshes:
        for prim in mesh_data['primitives']:
            prim['indices'] = ids[prim['indices']]
            prim['attributes'] = {k: ids[i] for k, i in prim['attributes'].items()}
    for item in model['accessors'] + model['images']:
        item['bufferView'] = views[item['bufferView']]

    # Move each screw and nut together along the original slot, preserving Z.
    by_name = {n['name']: n for n in nodes}
    for i, angle in enumerate((55, 125, 235, 305)):
        a = np.deg2rad(angle)
        direction = np.array([np.cos(a), 0, -np.sin(a)])
        suffix = f'.{i:03d}' if i else ''
        for kind in ('screw', 'nut'):
            node = by_name[f'10 • Charger {kind}{suffix}']
            prim, = meshes[node['mesh']]['primitives']
            pos = model['accessors'][prim['attributes']['POSITION']]
            center = (np.array(pos['min']) + np.array(pos['max'])) / 2
            shift = (.040 - .04625) * direction
            np.testing.assert_allclose((center + shift)[[0, 2]], .040 * direction[[0, 2]],
                                       atol=1e-7)
            node['translation'] = shift.tolist()
    return by_name


def position_references(model, nodes, chunks):
    """Seat the puck at Z6.8–12.8 mm with the phone back at Z14 mm."""
    # The source uses metres, Y up, and a 2 mm shim. Lower the puck and
    # strain relief together. Blend the lead back into the fixed deck path.
    drop = .0012
    for part in ('shell', 'pad', 'ring', 'mark', 'boot'):
        nodes['12 • Charger ' + part]['translation'] = [0, -drop, 0]
    prim, = model['meshes'][nodes['12 • Charger cable']['mesh']]['primitives']
    pos, nrm = (model['accessors'][prim['attributes'][k]] for k in ('POSITION', 'NORMAL'))
    xyz, normals = (np.frombuffer(chunks[a['bufferView']], '<f4').reshape(a['count'], 3).copy()
                    for a in (pos, nrm))
    # GLB is Y-up and uses metres. Preserve the tail byte-for-byte.
    x, z = xyz[:, :2].T.astype(float) * 1000
    moving = x > -75
    charger_lead.bend(x, z, 9.8, (normals[:, 0], normals[:, 1]))
    xyz[moving, 0], xyz[moving, 1] = x[moving] / 1000, z[moving] / 1000
    chunks[pos['bufferView']] = xyz.tobytes()
    chunks[nrm['bufferView']] = normals.tobytes()
    pos.update(min=xyz.min(axis=0).tolist(), max=xyz.max(axis=0).tolist())

    # The source phone already sits at Z14 with the camera at +X over
    # the lettering. Rotate its display to match the physical device.
    for label, node in nodes.items():
        if label.startswith('05 • Display') or label in ('05 • Phone wallpaper', '05 • Phone white'):
            tx, ty, tz = node.get('translation', [0, 0, 0])
            x, y, z, w = node.get('rotation', [0, 0, 0, 1])
            q = np.array([z, w, -x, -y])
            node['rotation'] = (q / np.linalg.norm(q)).tolist()
            if label == '05 • Phone white':
                tx += .006  # home indicator near the port
            node['translation'] = [-tx, ty, -tz]
        elif label in ('05 • Phone iron', '05 • Phone iron.001'):
            node['translation'] = [0, 0, .040]  # paired lenses on left in rear view


def write_glb(parts, path):
    # Preserve the packaged phone texture, unrelated camera and frame meshes,
    # material definitions and node hierarchy. Each source accessor owns a view.
    original = subprocess.check_output(['git', 'show', f'4faf7cc:output/{BASE}/{GLB}'], cwd=ROOT)
    model, binary = unpack_glb(original)
    views = model['bufferViews']
    chunks = [binary[v['byteOffset']:v['byteOffset']+v['byteLength']] for v in views]
    plastic = next(i for i, m in enumerate(model['materials']) if m['name'] == 'plastic')
    nodes = replace_stops(model, chunks)
    position_references(model, nodes, chunks)
    add_cover_hardware(model, nodes, chunks)
    updates = {'07 • Pendant': 'Pendant', '07 • Orange clamp': 'Clamp_1',
               '07 • Orange clamp.001': 'Clamp_2', '01 • Plinth': 'Deck',
               '11 • Charger spacer': 'Shim', RING: 'ChargerRing',
               '13 • Cable cover': 'CableCover', **COVER_HARDWARE}
    hardware = dict(camera_hardware())
    updates.update(hardware)

    for label, name in updates.items():
        node = nodes[label]
        prim, = model['meshes'][node['mesh']]['primitives']
        if label in hardware:
            prim['material'] = plastic
        ids = [prim['attributes']['POSITION'], prim['attributes']['NORMAL'], prim['indices']]
        for i, array in zip(ids, mesh(parts[name]), strict=True):
            acc = model['accessors'][i]
            assert not acc.get('byteOffset')
            chunks[acc['bufferView']] = array.tobytes()
            acc['count'] = len(array)
            if acc['type'] == 'SCALAR':
                acc['componentType'] = 5123 if array.itemsize == 2 else 5125
            elif 'min' in acc:
                # Check the bolt axes independently of screw head and nut size.
                # The pendant may extend further toward the USB edge (-Y in CAD).
                if label in hardware:
                    old_axis = (np.array(acc['min']) + np.array(acc['max'])) / 2
                    new_axis = (array.min(axis=0) + array.max(axis=0)) / 2
                    np.testing.assert_allclose(new_axis[[0, 2]], old_axis[[0, 2]],
                                               atol=1e-5, err_msg=name)
                for key, op in [('min', np.min), ('max', np.max)]:
                    extents = op(array, axis=0)
                    if label in COVER_HARDWARE or name in ('Deck', 'CableCover', 'Shim', 'ChargerRing'):
                        # The revised charger parts have new outlines. Check
                        # their extents against the assembled CAD solids.
                        xmin, ymin, zmin, xmax, ymax, zmax, _ = properties(parts[name])
                        expected = (xmin, zmin, -ymax) if key == 'min' else (xmax, zmax, -ymin)
                        np.testing.assert_allclose(extents * 1000, expected,
                                                   atol=.03, err_msg=name)
                    elif label not in hardware:
                        axes = [0] if name == 'Pendant' and key == 'max' else [0, 2]
                        np.testing.assert_allclose(extents[axes], np.array(acc[key])[axes],
                                                   atol=.001, err_msg=name)
                    acc[key] = extents.tolist()

    packed = bytearray()
    for view, chunk in zip(views, chunks, strict=True):
        packed.extend(b'\0' * (-len(packed) % 4))
        view.update(byteOffset=len(packed), byteLength=len(chunk))
        packed.extend(chunk)
    model['buffers'][0]['byteLength'] = len(packed)
    packed.extend(b'\0' * (-len(packed) % 4))
    header = json.dumps(model, separators=(',', ':'), ensure_ascii=False).encode()
    header += b' ' * (-len(header) % 4)
    path.write_bytes(struct.pack('<4sIII4s', b'glTF', 2, 28+len(header)+len(packed),
                                 len(header), b'JSON') + header +
                     struct.pack('<I4s', len(packed), b'BIN\0') + packed)
    check, out = unpack_glb(path.read_bytes())
    for item, blob in zip(check['bufferViews'], chunks, strict=True):
        start = item['byteOffset']
        assert start % 4 == 0 and out[start:start+item['byteLength']] == blob
    print(f"GLB checked {len(views)} buffer views, {len(updates)} adjusted meshes, {len(nodes)} objects.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cad', type=Path, default=PARTS / (BASE + '.FCStd'))
    parser.add_argument('--hardware', type=Path, default=Path('/private/tmp/apex03-parts'))
    parser.add_argument('--output', type=Path, default=PARTS)
    args = parser.parse_args()
    with zipfile.ZipFile(args.cad) as z:
        parts = {n.removesuffix('.Shape.brp'): read_brep(z.read(n))
                 for n in z.namelist() if n.endswith('.Shape.brp')}
    for name in (*dict(camera_hardware()).values(), *COVER_HARDWARE.values()):
        parts[name] = read_brep((args.hardware / (name + '.brp')).read_bytes())
    args.output.mkdir(exist_ok=True, parents=True)
    with TemporaryDirectory(dir=args.output) as folder:
        tmp = Path(folder)
        write_step(parts, tmp / STEP)
        write_glb(parts, tmp / GLB)
        for name in (STEP, GLB):
            (tmp / name).replace(args.output / name)


if __name__ == '__main__':
    main()

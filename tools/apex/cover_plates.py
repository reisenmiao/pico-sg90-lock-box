"""Rebuild the APEX deck and charger plates from the print-oriented STLs.

Run after generating 01, 00g and 12 and before rebuilding the web previews.
Keep the original stop and shim meshes and all charger kit placements.
"""
import argparse
from io import BytesIO
from itertools import combinations
from pathlib import Path
import re
import subprocess
from xml.etree import ElementTree as ET
from zipfile import ZipFile

if __package__:
    from .plates import FOLDER, MODEL, ROOT, mesh
else:
    from plates import FOLDER, MODEL, ROOT, mesh


DECK = 'Phone base'
SEAT = '00g Charger seat'
COVER = '12 Cable cover'
PLATES = {
    'Plate-A.3mf': (DECK,),
    'Charger-test.3mf': (SEAT, COVER),
    'Charger-mount.3mf': (COVER,),
}


def bounds(node):
    axes = zip(*(tuple(float(p.get(axis)) for axis in 'xyz')
                 for p in node.find('{*}vertices')))
    return [(min(axis), max(axis)) for axis in axes]


def check_layout(filename, model):
    objects = {o.get('id'): o for o in model.findall('./{*}resources/{*}object')}
    boxes = {}
    for item in model.find('{*}build'):
        obj = objects[item.get('objectid')]
        name = obj.get('name')
        mat = list(map(float, item.get('transform').split()))
        if mat[:9] != [1,0,0,0,1,0,0,0,1] or name in boxes:
            raise ValueError(f'Unexpected transform or duplicate {name} in {filename}')
        axes = bounds(obj.find('{*}mesh'))
        box = [(lo+d, hi+d) for (lo, hi), d in zip(axes, mat[9:], strict=True)]
        if abs(box[2][0]) > 1e-5 or any(lo < 5.999 or hi > 250.001 for lo,hi in box[:2]):
            raise ValueError(f'Check bed clearance for {name} in {filename}')
        boxes[name] = box
    if len(boxes) != len(objects) or not set(PLATES[filename]) <= boxes.keys():
        raise ValueError(f'Incomplete plate {filename}')
    for a,b in combinations(boxes,2):
        gap = max(max(u-y, x-v) for (x,y),(u,v) in zip(boxes[a][:2],boxes[b][:2]))
        if gap < 6.999:
            raise ValueError(f'{a} and {b} need 7 mm separation in {filename}')
    return len(boxes)


def build(filename, replacements):
    raw = subprocess.check_output(['git', 'show', f'4faf7cc:{FOLDER / filename}'], cwd=ROOT)
    out = BytesIO()
    with ZipFile(BytesIO(raw)) as src, ZipFile(out, 'w') as dst:
        for info in src.infolist():
            data = src.read(info)
            if info.filename == MODEL:
                for name in PLATES[filename]:
                    pattern = rb'(<object [^>]*name="' + re.escape(name.encode()) + rb'">)<mesh>.*?</mesh>'
                    data, n = re.subn(pattern, lambda m: m[1]+replacements[name], data, flags=re.S)
                    if n != 1:
                        raise ValueError(f'Expected one {name} in {filename}, got {n}')
                    if name == DECK:
                        # Center the actual tessellated outline on the 256 mm bed.
                        axes = bounds(ET.fromstring(replacements[name]))
                        x,y = (128 - (lo+hi)/2 for lo,hi in axes[:2])
                        transform = f'transform="1 0 0 0 1 0 0 0 1 {x:.7f} {y:.7f} 0"'
                        data, n = re.subn(rb'transform="[^"]+"', transform.encode(), data)
                        if n != 1:
                            raise ValueError('Expected just the deck on Plate A')
            dst.writestr(info, data, compresslevel=9)
    with ZipFile(out) as z:
        if z.testzip() is not None:
            raise ValueError(f'Invalid archive {filename}')
        count = check_layout(filename, ET.fromstring(z.read(MODEL)))
    print(f'{filename} · {count} part{"s" if count != 1 else ""} · layout checked')
    return out.getvalue()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT / FOLDER)
    args = parser.parse_args()
    folder = ROOT / FOLDER
    replacements = {
        DECK: mesh(folder / '01-Deck-x1.stl', (244,244,14)),
        SEAT: mesh(folder / '00g-Charger-seat.stl', (132,102,8)),
        COVER: mesh(folder / '12-Cable-cover-x1.stl', (59,25,10.35)),
    }
    data = {filename: build(filename, replacements) for filename in PLATES}
    args.output.mkdir(parents=True, exist_ok=True)
    for filename, payload in data.items():
        (args.output / filename).write_bytes(payload)


if __name__ == '__main__':
    main()

"""Rebuild the APEX deck and charger plates from the print-oriented STLs.

Run after generating 01, 00g, 10, 11 and 12 and before rebuilding the web previews.
The standard and raised kits use the same cover and layout, with different
stop heights and matching shims. Use --ring-only to rebuild the enclosed
charger kit and its fit test without changing either clip kit or the deck.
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
STOPS = tuple(f'10 Charger stop {i} (M2.5)' for i in range(1, 5))
STOP_SIZE = (25.2, 9, 9.8)
SHIM = '11 Charger shim 0.8 mm'
SHIM_SIZE = (56, 56)
RAISED = 'Charger-raised.3mf'
RAISED_STOPS = tuple(f'10 Raised charger stop {i} (M2.5, 16 mm tall)' for i in range(1, 5))
RAISED_SHIM = '11 Raised charger shim 7 mm'
RING = '10 Charger ring'
RING_KIT = 'Charger-ring.3mf'
RING_TEST = 'Charger-ring-test.3mf'
CHARGER_BED = (250, 220)  # CORE One+, also within the 256 × 256 A1 bed.
PLATES = {
    'Plate-A.3mf': (DECK,),
    'Charger-test.3mf': (SEAT, *STOPS, SHIM, COVER),
    'Charger-mount.3mf': (*STOPS, SHIM, COVER),
    RAISED: (*RAISED_STOPS, RAISED_SHIM, COVER),
    RING_KIT: (RING, SHIM, COVER),
    RING_TEST: (SEAT, RING, SHIM, COVER),
}


def bounds(node):
    axes = zip(*(tuple(float(p.get(axis)) for axis in 'xyz')
                 for p in node.find('{*}vertices')))
    return [(min(axis), max(axis)) for axis in axes]


def check_layout(filename, model):
    objects = {o.get('id'): o for o in model.findall('./{*}resources/{*}object')}
    bed = (256, 256) if DECK in PLATES[filename] else CHARGER_BED
    boxes = {}
    for item in model.find('{*}build'):
        obj = objects[item.get('objectid')]
        name = obj.get('name')
        mat = list(map(float, item.get('transform').split()))
        if mat[:9] != [1,0,0,0,1,0,0,0,1] or name in boxes:
            raise ValueError(f'Unexpected transform or duplicate {name} in {filename}')
        axes = bounds(obj.find('{*}mesh'))
        box = [(lo+d, hi+d) for (lo, hi), d in zip(axes, mat[9:], strict=True)]
        if abs(box[2][0]) > 1e-5 or any(lo < 5.999 or hi > edge - 5.999
                                      for (lo, hi), edge in zip(box[:2], bed)):
            raise ValueError(f'Check bed clearance for {name} in {filename}')
        boxes[name] = box
    if len(boxes) != len(objects) or tuple(boxes) != PLATES[filename]:
        raise ValueError(f'Unexpected plate contents in {filename}')
    for a,b in combinations(boxes,2):
        gap = max(max(u-y, x-v) for (x,y),(u,v) in zip(boxes[a][:2],boxes[b][:2]))
        if gap < 6.999:
            raise ValueError(f'{a} and {b} need 7 mm separation in {filename}')
    return len(boxes)


def charger_sheet(filename, replacements):
    """Center the columns on the bed and preserve the STL print orientations."""
    model = ET.Element('model', unit='millimeter',
                       xmlns='http://schemas.microsoft.com/3dmanufacturing/core/2015/02')
    resources = ET.SubElement(model, 'resources')
    items = ET.SubElement(model, 'build')
    sizes = {}
    for i, name in enumerate(PLATES[filename], 1):
        body = ET.fromstring(replacements[name])
        ET.SubElement(resources, 'object', id=str(i), type='model', name=name).append(body)
        sizes[name] = bounds(body)
    # Stack the full-diameter shim and cable cover so both clear all four clips.
    columns = {
        'Charger-test.3mf': ((SEAT,), STOPS, (SHIM, COVER)),
        'Charger-mount.3mf': (STOPS, (SHIM, COVER)),
        RAISED: (RAISED_STOPS, (RAISED_SHIM, COVER)),
        RING_KIT: ((RING,), (SHIM, COVER)),
        RING_TEST: ((SEAT, COVER), (RING, SHIM)),
    }[filename]
    gap = 9. if len(columns) == 3 else 12.
    widths = [max(sizes[n][0][1]-sizes[n][0][0] for n in column) for column in columns]
    x = (CHARGER_BED[0] - sum(widths) - gap*(len(columns)-1))/2
    offsets = {}
    for column, width in zip(columns, widths):
        height = sum(sizes[n][1][1]-sizes[n][1][0] for n in column) + gap*(len(column)-1)
        y = (CHARGER_BED[1] - height)/2
        for name in column:
            (x0, x1), (y0, y1), (z0, _) = sizes[name]
            offsets[name] = (x + (width-x1-x0)/2, y-y0, -z0)
            y += y1-y0 + gap
        x += width + gap
    for i, name in enumerate(PLATES[filename], 1):
        xyz = ' '.join(f'{v:.9f}' for v in offsets[name])
        ET.SubElement(items, 'item', objectid=str(i), transform='1 0 0 0 1 0 0 0 1 '+xyz)
    return ET.tostring(model, encoding='utf-8', xml_declaration=True)


def ring_previews(folder):
    """Yield the seat, ring, shim and cover triangles in test-plate coordinates."""
    with ZipFile(folder / RING_TEST) as archive:
        model = ET.fromstring(archive.read(MODEL))
    check_layout(RING_TEST, model)
    for item in model.find('{*}build'):
        obj = model.find(f"./{{*}}resources/{{*}}object[@id='{item.get('objectid')}']")
        origin = list(map(float, item.get('transform').split()[9:]))
        points = [tuple(float(v.get(a))+d for a, d in zip('xyz', origin))
                  for v in obj.find('./{*}mesh/{*}vertices')]
        yield obj.get('name'), [tuple(points[int(t.get(k))] for k in ('v1','v2','v3'))
                                for t in obj.find('./{*}mesh/{*}triangles')]


def build(filename, replacements):
    template = 'Charger-mount.3mf' if filename in (RAISED, RING_KIT, RING_TEST) else filename
    raw = subprocess.check_output(['git', 'show', f'4faf7cc:{FOLDER / template}'], cwd=ROOT)
    out = BytesIO()
    with ZipFile(BytesIO(raw)) as src, ZipFile(out, 'w') as dst:
        for info in src.infolist():
            data = src.read(info)
            if info.filename == MODEL and DECK not in PLATES[filename]:
                data = charger_sheet(filename, replacements)
            elif info.filename == MODEL:
                pattern = rb'(<object [^>]*name="' + DECK.encode() + rb'">)<mesh>.*?</mesh>'
                data, n = re.subn(pattern, lambda m: m[1]+replacements[DECK], data, flags=re.S)
                if n != 1:
                    raise ValueError(f'Expected one {DECK} in {filename}, got {n}')
                # Center the actual tessellated outline on the 256 mm bed.
                axes = bounds(ET.fromstring(replacements[DECK]))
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
    parser.add_argument('--ring-only', action='store_true', help='Only build the two ring plates')
    args = parser.parse_args()
    folder = ROOT / FOLDER
    replacements = {
        SEAT: mesh(folder / '00g-Charger-seat.stl', (132,102,8)),
        RING: mesh(folder / '10-Charger-ring-x1.stl', (57.8,74.132,9.8)),
        SHIM: mesh(folder / '11-Charger-shim-0.8mm.stl', (*SHIM_SIZE, .8)),
        COVER: mesh(folder / '12-Cable-cover-x1.stl', (56,25,10.35)),
    }
    if not args.ring_only:
        replacements.update({
            DECK: mesh(folder / '01-Deck-x1.stl', (244,244,8)),
            **dict.fromkeys(STOPS, mesh(folder / '10-Charger-stop-x4.stl', STOP_SIZE)),
            RAISED_SHIM: mesh(folder / '11-Charger-shim-7mm.stl', (*SHIM_SIZE, 7)),
            **dict.fromkeys(RAISED_STOPS, mesh(folder / '10-Charger-stop-raised-x4.stl',
                                              (*STOP_SIZE[:2], 16))),
        })
    filenames = (RING_KIT, RING_TEST) if args.ring_only else PLATES
    data = {filename: build(filename, replacements) for filename in filenames}
    args.output.mkdir(parents=True, exist_ok=True)
    for filename, payload in data.items():
        (args.output / filename).write_bytes(payload)


if __name__ == '__main__':
    main()

"""Pack the print-oriented APEX split deck STLs for a 250 × 220 mm CORE One+.

Generate one geometry-only 3MF per job. The 01c link quantity, if present,
comes from the STL filename. Select the printer and print profile in the slicer.
"""
import argparse
from io import BytesIO
from itertools import combinations
from pathlib import Path
import re
from xml.etree import ElementTree as ET
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

if __package__:
    from .cover_plates import bounds
    from .plates import FOLDER, MODEL, ROOT, mesh
else:
    from cover_plates import bounds
    from plates import FOLDER, MODEL, ROOT, mesh


BED = (250., 220.)
GAP = 7.
TYPES = ('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
         '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
         '<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>'
         '</Types>')
RELS = ('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"'
        f' Target="/{MODEL}"/></Relationships>')


def load(path):
    # Use the same binary STL welding, winding and origin checks as the other
    # APEX plates. Allow variable part extents and check the final fit below.
    raw = mesh(path, ())
    return raw, bounds(ET.fromstring(raw))


def placements(folder, job):
    name = 'main' if job == 'A' else 'arc'
    number = '01a' if job == 'A' else '01b'
    raw, box = load(folder / f'{number}-Deck-{name}-x1.stl')
    cx, cy = (v / 2 for v in BED)
    yield f'{number} Deck {name}', raw, box, cx, cy
    if job == 'A':
        return
    links = list(folder.glob('01c-Deck-link-x*.stl'))
    if not links:
        return
    if len(links) != 1:
        raise ValueError(f'Expected one link STL with a quantity, got {links}')
    match = re.fullmatch(r'01c-Deck-link-x([1-9][0-9]*)\.stl', links[0].name)
    if not match:
        raise ValueError(f'Missing link quantity in {links[0]}')
    count = int(match[1])
    link, size = load(links[0])
    width, height = (hi-lo for lo,hi in size[:2])
    offset = (box[1][1] - box[1][0] + height)/2 + GAP
    # Keep the arc centered independently of how many links it needs.
    index = 0
    for sign, n in ((-1, (count+1)//2), (1, count//2)):
        for i in range(n):
            index += 1
            x = cx + (i-(n-1)/2)*(width + GAP)
            yield f'01c Deck link {index}', link, size, x, cy + sign*offset


def check(data):
    """Reopen the delivered archive and check transformed bounds in mm."""
    with ZipFile(BytesIO(data)) as archive:
        if archive.testzip() or set(archive.namelist()) != {'[Content_Types].xml', '_rels/.rels', MODEL}:
            raise ValueError('Invalid geometry-only 3MF')
        model = ET.fromstring(archive.read(MODEL))
    objects = {o.get('id'): o for o in model.findall('./{*}resources/{*}object')}
    boxes = {}
    for item in model.find('{*}build'):
        obj = objects.pop(item.get('objectid'))
        name = obj.get('name')
        transform = list(map(float, item.get('transform').split()))
        if name in boxes or transform[:9] != [1,0,0,0,1,0,0,0,1]:
            raise ValueError(f'Bad object or placement for {name}')
        axes = bounds(obj.find('{*}mesh'))
        box = [(lo+d,hi+d) for (lo,hi),d in zip(axes,transform[9:],strict=True)]
        if abs(box[2][0]) > 1e-6 or any(lo < 0 or hi > bed for (lo,hi),bed in zip(box,BED)):
            raise ValueError(f'{name} does not fit the bed at Z = 0: {box}')
        if not boxes and any(abs(lo+hi-bed)>1e-6 for (lo,hi),bed in zip(box,BED)):
            raise ValueError(f'{name} is off center')
        boxes[name] = box
    if objects or not boxes:
        raise ValueError('Incomplete build list')
    for a,b in combinations(boxes,2):
        gap = max(max(u-y,x-v) for (x,y),(u,v) in zip(boxes[a][:2],boxes[b][:2]))
        if gap < GAP-1e-6:
            raise ValueError(f'{a} and {b} need {GAP} mm clearance')
    return boxes


def build(folder, job):
    resources, items = [], []
    for k,(name,raw,axes,cx,cy) in enumerate(placements(folder,job),1):
        dx = cx - sum(axes[0])/2
        dy = cy - sum(axes[1])/2
        dz = -axes[2][0]
        resources.append(f'<object type="model" id="{k}" name="{name}">'.encode() + raw + b'</object>')
        items.append(f'<item objectid="{k}" transform="1 0 0 0 1 0 0 0 1 {dx:.9f} {dy:.9f} {dz:.9f}"/>')
    model = ('<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">'
             f'<metadata name="Title">APEX 03 Balance · CORE One+ · {job}</metadata><resources>')
    xml = model.encode() + b''.join(resources) + b'</resources><build>' + ''.join(items).encode() + b'</build></model>'
    output = BytesIO()
    with ZipFile(output,'w') as archive:
        for path,body in (('[Content_Types].xml',TYPES.encode()),('_rels/.rels',RELS.encode()),(MODEL,xml)):
            archive.writestr(ZipInfo(path), b'<?xml version="1.0" encoding="UTF-8"?>' + body,
                             compress_type=ZIP_DEFLATED, compresslevel=9)
    data = output.getvalue()
    for name,box in check(data).items():
        print(f'{job} · {name} · ' + ' '.join(f'{axis} {lo:.3f}–{hi:.3f}' for axis,(lo,hi) in zip('XYZ',box)))
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, default=ROOT / FOLDER)
    parser.add_argument('--output', type=Path, default=ROOT / FOLDER)
    args = parser.parse_args()
    plates = {job: build(args.input,job) for job in ('A','B')}
    args.output.mkdir(parents=True,exist_ok=True)
    for job,data in plates.items():
        (args.output/f'Core-One-Plus-{job}.3mf').write_bytes(data)


if __name__ == '__main__':
    main()

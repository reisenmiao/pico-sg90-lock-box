"""Read back a round-pad, two-layer KiCad board and optional Gerber/Excellon ZIP.

Run with Python 3.11, pyparsing, shapely and gerbonara 1.5.
Checks the file's declared nets, not the intended electrical pin assignment.
"""
import argparse
from collections import defaultdict
from itertools import combinations
import json
from pathlib import Path
from zipfile import ZipFile

from gerbonara import ExcellonFile, GerberFile
from gerbonara.apertures import CircleAperture
from gerbonara.graphic_objects import Flash, Line
from gerbonara.newstroke import Newstroke
from gerbonara.utils import MM
from pyparsing import nested_expr
from shapely.geometry import LineString, Point, box


def require(condition, message):
    if not condition:
        raise ValueError(message)


def nodes(parent, tag):
    return [n for n in parent if isinstance(n, list) and n[0] == tag]


def one(parent, tag):
    node, = nodes(parent, tag)
    return node


def xy(parent, tag):
    _, x, y, *angle = one(parent, tag)
    require(not angle or angle == ['0'], 'Unexpected rotation')
    return float(x), float(y)


def layer(node):
    return json.loads(one(node, 'layer')[1])


def line(a, b, width):
    # Stroke direction does not affect a round aperture.
    return (*min(a, b), *max(a, b), width)


def read_board(path):
    root, = nested_expr().parse_string(path.read_text(encoding='utf-8'), parse_all=True).as_list()
    require(root[0] == 'kicad_pcb', 'Expected KiCad board')
    require(not any(nodes(root, key) for key in ('zone', 'via', 'arc')), 'Expected straight traces and no vias or zones')
    copper = {'F.Cu', 'B.Cu'}
    require({json.loads(r[1]) for r in one(root, 'layers')[1:] if r[1].endswith('.Cu"')} == copper,
            'Expected two copper layers')
    for setup in nodes(root, 'setup'):
        require(all(float(n[1]) == 0 for n in nodes(setup, 'pad_to_mask_clearance')), 'Expected zero mask expansion')
    edges = [n for n in nodes(root, 'gr_line') if layer(n) == 'Edge.Cuts']
    require(len(edges) == 4, 'Expected exactly four board edges')
    ends = [(xy(n, 'start'), xy(n, 'end')) for n in edges]
    points = [p for pair in ends for p in pair]
    x0, y0, x1, y1 = LineString(points).bounds
    boundary = box(x0, y0, x1, y1).exterior
    corners = list(boundary.coords)
    require(x0 < x1 and y0 < y1 and
            {frozenset(pair) for pair in ends} == {frozenset(pair) for pair in zip(corners, corners[1:])},
            'Expected one closed rectangular board outline')

    # Convert KiCad page coordinates to the lower-left CAM datum.
    def cam(p):
        return round(p[0] - x0, 7), round(y1 - p[1], 7)

    names = {n[1]: json.loads(n[2]) for n in nodes(root, 'net')}
    require(len(names) == len(set(names.values())) == len(nodes(root, 'net')), 'Duplicate net ID or name')
    artwork = defaultdict(list)
    conductors = []
    terminals = defaultdict(list)
    rings = []
    font = Newstroke.load()

    def graphics(parent, prefix, origin=(0, 0)):
        def locate(n, tag):
            x, y = xy(n, tag)
            return cam((x + origin[0], y + origin[1]))

        for n in parent:
            if not isinstance(n, list) or not n[0].startswith(prefix):
                continue
            side = layer(n)
            if side.endswith('.Fab') or 'hide' in n:
                continue
            require(side in ('F.SilkS', 'Edge.Cuts'), f'Unexpected graphic on {side}')
            dest = artwork[side.replace('.', '_') + '.gbr']
            if n[0] == prefix + 'line':
                dest.append(line(locate(n, 'start'), locate(n, 'end'), float(one(n, 'width')[1])))
            else:
                require(n[0] == prefix + 'text' and side == 'F.SilkS', 'Unsupported artwork')
                effects = one(n, 'effects')
                style = one(effects, 'font')
                size, sy = xy(style, 'size')
                require(size == sy and not nodes(effects, 'justify'), 'Expected centered, uniform text')
                x, y = locate(n, 'at')
                for stroke in font.render(json.loads(n[2 if prefix == 'fp_' else 1]), size=size,
                                          h_align='center', v_align='middle'):
                    pts = [(x + dx, y - dy) for dx, dy in stroke]
                    dest.extend(line(a, b, float(one(style, 'thickness')[1])) for a, b in zip(pts, pts[1:]))

    graphics(root, 'gr_')
    for fp in nodes(root, 'footprint'):
        require(layer(fp) == 'F.Cu', 'Expected top-side footprints')
        fx, fy = xy(fp, 'at')
        graphics(fp, 'fp_', (fx, fy))
        for pad in nodes(fp, 'pad'):
            dx, dy = xy(pad, 'at')
            pos = cam((fx + dx, fy + dy))
            dia, height = xy(pad, 'size')
            require(pad[2] in ('thru_hole', 'np_thru_hole', 'smd') and pad[3] == 'circle'
                    and dia == height > 0, f'Invalid circular pad at {pos}')
            smd = pad[2] == 'smd'
            expected = {'F.Cu', 'F.Mask', 'F.Paste'} if smd else {'*.Cu', '*.Mask'}
            require(set(map(json.loads, one(pad, 'layers')[1:])) == expected, f'Pad layers at {pos}')
            require(not nodes(pad, 'solder_mask_margin'), 'Unexpected local mask expansion')
            plated = pad[2] == 'thru_hole'
            if smd:
                require(not nodes(pad, 'drill'), f'Unexpected drill on SMD pad at {pos}')
            else:
                _, drill = one(pad, 'drill')
                drill = float(drill)
                require(dia >= drill > 0 and (plated or dia == drill), f'Invalid drill at {pos}')
                artwork['PTH.drl' if plated else 'NPTH.drl'].append((*pos, drill))
            for side in (('F',) if smd else ('F', 'B')):
                artwork[side + '_Mask.gbr'].append((*pos, dia))
                if plated or smd:
                    artwork[side + '_Cu.gbr'].append((*pos, dia))
            if plated:
                rings.append((dia - drill) / 2)
                require(rings[-1] >= .2 - 1e-8, f'Annular ring below 0.20 mm at {pos}')
            net = ''
            if nodes(pad, 'net'):
                _, num, label = one(pad, 'net')
                net = names[num]
                require(json.loads(label) == net and (plated or smd or not net), f'Bad pad net at {pos}')
            if net:
                terminals[net].append(pos)
            # Each unassigned pad and mechanical hole is a separate obstacle.
            conductors.append((net or f'isolated@{pos}', {'F.Cu'} if smd else copper, Point(pos), dia / 2))

    for seg in nodes(root, 'segment'):
        net, side = names[one(seg, 'net')[1]], layer(seg)
        a, b = [cam(xy(seg, tag)) for tag in ('start', 'end')]
        width = float(one(seg, 'width')[1])
        require(net and side in copper and width > 0 and a != b, f'Invalid trace at {a}')
        artwork[side.replace('.', '_') + '.gbr'].append(line(a, b, width))
        conductors.append((net, {side}, LineString([a, b]), width / 2))

    # Distances between unbuffered centerlines avoid polygon approximations.
    outline = box(0, 0, x1 - x0, y1 - y0)
    holes = [hole for k, entries in artwork.items() if k.endswith('.drl') for hole in entries]
    for (x, y, d), (u, v, e) in combinations(holes, 2):
        require(Point(x, y).distance(Point(u, v)) - (d+e)/2 >= .2 - 1e-8, 'Drills too close together')
    silk_gap = float('inf')
    for ax, ay, bx, by, width in artwork.get('F_SilkS.gbr', []):
        stroke = LineString([(ax, ay), (bx, by)])
        require(outline.covers(stroke.buffer(width/2)), f'Silk outside board at {stroke}')
        for x, y, d in artwork['F_Mask.gbr']:
            silk_gap = min(silk_gap, stroke.distance(Point(x, y)) - (width+d)/2)
            require(silk_gap >= .1 - 1e-8, f'Silk to mask {silk_gap:.4f} mm near {(x, y)}')
    connected = defaultdict(set)
    groups = defaultdict(set)
    edge = gap = float('inf')
    for i, (name, _, axis, r) in enumerate(conductors):
        groups[name].add(i)
        edge = min(edge, axis.distance(outline.boundary) - r)
        require(outline.covers(axis) and edge >= .25 - 1e-8, f'Edge clearance below 0.25 mm on {name} at {axis}')
    for (i, (a, la, pa, ra)), (j, (b, lb, pb, rb)) in combinations(enumerate(conductors), 2):
        if la.isdisjoint(lb):
            continue
        distance = pa.distance(pb) - ra - rb
        if a != b:
            gap = min(gap, distance)
            require(distance >= .2 - 1e-8, f'{a} {pa} to {b} {pb} clearance {distance:.4f} mm')
        elif distance < -1e-8:
            connected[i].add(j)
            connected[j].add(i)
    for net in set(names.values()) - {''}:
        require(len(terminals[net]) >= 2, f'{net} has fewer than two pads')
        pending = [next(iter(groups[net]))]
        seen = set()
        while pending:
            i = pending.pop()
            seen.add(i)
            pending.extend(connected[i] - seen)
        require(seen == groups[net], f'Disconnected copper on {net}')
    require(rings and terminals, 'No routed board')
    print(f'KiCad {x1-x0:g} x {y1-y0:g} mm, {len(terminals)} connected nets. '
          f'Minima in mm: gap {gap:.4f}, edge {edge:.4f}, ring {min(rings):.4f}, silk to mask {silk_gap:.4f}')
    return artwork


def check_archive(artwork, path):
    with ZipFile(path) as archive:
        for suffix, expected in artwork.items():
            matches = [f for f in archive.namelist() if f.endswith('-' + suffix)]
            require(len(matches) == 1, f'Missing or duplicate {suffix}')
            data = archive.read(matches[0]).decode('ascii')
            drill = suffix.endswith('.drl')
            parsed = (ExcellonFile.from_string(data, plated=suffix == 'PTH.drl') if drill
                      else GerberFile.from_string(data))
            actual = []
            for obj in parsed.objects:
                tool = obj.aperture
                require(obj.unit == tool.unit == MM and obj.polarity_dark, f'Unexpected units or polarity on {suffix}')
                if drill:
                    require(isinstance(obj, Flash), 'Expected only circular drills')
                else:
                    require(isinstance(tool, CircleAperture) and not tool.hole_dia, f'Unsupported aperture on {suffix}')
                if isinstance(obj, Flash):
                    actual.append((obj.x, obj.y, tool.diameter))
                else:
                    require(isinstance(obj, Line), f'Unsupported stroke on {suffix}')
                    actual.append(line((obj.x1, obj.y1), (obj.x2, obj.y2), tool.diameter))
            require(len(actual) == len(expected), f'{suffix} has {len(actual)} objects, expected {len(expected)}')
            # Match one-to-one, allowing only coordinate quantization in the writer.
            for item in expected:
                for i, other in enumerate(actual):
                    if len(item) == len(other) and all(abs(x-y) <= .00001 for x, y in zip(item, other)):
                        actual.pop(i)
                        break
                else:
                    raise ValueError(f'{suffix} does not match KiCad at {item}')
        extras = [s for s in archive.namelist() if s.endswith(('.gbr', '.drl'))
                  and not any(s.endswith('-' + layer) for layer in artwork)]
        require(not extras, f'Unexpected fabrication files: {extras}')
    drill_count = sum(len(v) for k, v in artwork.items() if k.endswith('.drl'))
    print(f'CAM matches KiCad on all {len(artwork)} files, including {drill_count} drills.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('board', type=Path)
    parser.add_argument('archive', type=Path, nargs='?')
    args = parser.parse_args()
    try:
        layers = read_board(args.board)
        if args.archive:
            check_archive(layers, args.archive)
    except ValueError as exc:
        parser.error(str(exc))

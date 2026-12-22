"""Verify Tool-card.step against the APEX printed parts, without writing files.

Run from the repository root with cadquery-ocp, manifold3d and numpy.
"""
from itertools import combinations
from math import cos, pi, sin, sqrt

import manifold3d as m
import numpy as np
from OCP.BRepCheck import BRepCheck_Analyzer
from OCP.IFSelect import IFSelect_RetDone
from OCP.STEPControl import STEPControl_Reader
from OCP.TopAbs import TopAbs_SOLID

if __package__:
    from .camera_mount import ROOT, bounds, common, each, triangles, vol
    from .printed_screws import STL, load_stl
else:
    from camera_mount import ROOT, bounds, common, each, triangles, vol
    from printed_screws import STL, load_stl


AXIS = 21.1
JOURNAL, GROOVE = 6.6, 5.5
TOP, BEARING = 13.6, 7.6
HEAD, NUT = -24., -6.5


def mesh(facets):
    points = np.asarray(facets).reshape(-1, 3)
    verts, ids = np.unique(points, axis=0, return_inverse=True)
    solid = m.Manifold(m.Mesh64(verts, ids.reshape(-1, 3).astype('u8')))
    assert solid.status() == m.Error.NoError and solid.volume() > 0, solid.status()
    assert len(solid.decompose()) == 1
    return solid


def stl(name):
    return mesh(load_stl((ROOT/name).read_bytes()))


def read_card():
    reader = STEPControl_Reader()
    assert reader.ReadFile(str(ROOT/'Tool-card.step')) == IFSelect_RetDone
    assert reader.TransferRoots()
    parts = list(each(reader.OneShape(), TopAbs_SOLID))
    assert len(parts) == 4, len(parts)
    # Identify the two purchased parts by axial span, independent of how
    # STEP transferred the nut and screw roots.
    parts[2:] = sorted(parts[2:], key=lambda p: bounds(p)[0])
    plate, wheel, screw, nut = map(bounds, parts)
    assert np.allclose(plate, (-36, -17, 0, 36, 17, BEARING)), plate
    assert np.allclose((wheel[2], wheel[5]), (-8.4, TOP)), wheel
    assert np.allclose((nut[0], nut[3]), (30.75, 32.75)), nut
    assert np.isclose(min(nut[4]-nut[1], nut[5]-nut[2]), 5.), nut
    for box in (screw, nut):
        assert np.allclose((box[1]+box[4], box[2]+box[5]), (0, BEARING)), box
    assert AXIS+GROOVE < screw[0] < AXIS+JOURNAL, screw
    assert screw[3]-screw[0] > 10, screw
    for i, part in enumerate(parts):
        assert BRepCheck_Analyzer(part).IsValid() and vol(part) > 0, i
    for i, j in combinations(range(4), 2):
        overlap = abs(vol(common(parts[i], parts[j])))
        assert overlap < 1e-6, ('STEP overlap', i, j, overlap)
    print('STEP: four valid solids, all six pairs clear')
    # Weld the STEP face seams to a micron or better before mesh tests.
    return [mesh(np.round(list(triangles(part)), 6)) for part in parts]


def clear(a, b, label):
    overlap = a ^ b
    if not overlap.is_empty():
        # Float32 STL coordinates on nominally coincident shoulders can
        # differ by a fraction of a nanometre after changing origins.
        z0, z1 = overlap.bounding_box()[2::3]
        assert z1-z0 < 1e-6, (label, 'overlap mm³', overlap.volume())


def blocked(a, b, label):
    assert (a ^ b).volume() > 1e-5, (label, 'missing engagement')


def spin(plate, wheel, screw, nut):
    clear(plate, wheel, 'wheel / bearing')
    clear(plate, nut, 'plate / M2.5 nut')
    clear(plate, screw, 'plate / M2.5 screw')
    blocked(wheel.translate((0, 0, -.1)), plate, 'wheel flange')
    # The upper dial and annular thrust face are at or above the top of
    # the plate. A rotation about Z cannot carry either below that plane.
    # Trim at the plane so intentional face contact does not mask the gap
    # between the running surfaces of the shaft, bearing and screw tip.
    assert max(p.bounding_box()[5] for p in (plate, screw, nut)) <= BEARING+1e-6
    assert wheel.min_gap(plate, 1.) < 1e-5
    moving = wheel.trim_by_plane((0, 0, -1), -BEARING).translate((-AXIS, 0, 0))
    fixed = (plate + screw + nut).translate((-AXIS, 0, 0))
    radius = np.linalg.norm(moving.to_mesh64().vert_properties[:, :2], axis=1).max()
    assert np.isclose(radius, JOURNAL), radius
    steps = 360
    gap = 10.
    # Any point moves at most this chord between an arbitrary angle and
    # its nearest sample. Refine the sweep if the measured gap is smaller.
    while True:
        for i in range(0 if steps == 360 else 1, steps, 1 if steps == 360 else 2):
            pose = moving.rotate((0, 0, i*360/steps))
            gap = min(gap, pose.min_gap(fixed, 1.))
            assert gap > 0, ('bearing contact at degrees', i*360/steps)
        chord = 2*radius*sin(pi/(2*steps))
        if chord < gap:
            break
        assert steps < 2880, ('insufficient running clearance', gap)
        steps *= 2
    print(f'360° sweep: {steps} positions, minimum sampled gap {gap:.3f} mm, '
          f'between-sample displacement bound {chord:.3f} mm')


def retention(plate, wheel, screw, nut):
    """Free running, axial retention, first contact, and complete removal."""
    # Before fitting the dial the nut must slide in from above. Its two
    # flat sides must stop against the slot when the screw turns.
    x, y, z, _, _, _ = nut.bounding_box()
    path = m.Manifold.cube((2, 5, BEARING)).translate((x, y, z))
    clear(path, plate, 'M2.5 nut insertion')
    offset = BEARING/2
    turned = nut.translate((0, 0, -offset)).rotate((10, 0, 0))
    blocked(turned.translate((0, 0, offset)), plate, 'M2.5 nut anti-rotation')
    tip = screw.bounding_box()[0]
    contact = AXIS+GROOVE
    release = AXIS+JOURNAL+.2
    gap = screw.min_gap(wheel, 2.)
    assert 0 < gap <= tip-contact+.01, gap
    # The seated wheel can float a little but cannot lift past the screw.
    blocked(wheel.translate((0, 0, 2.5)), screw, 'axial retention')
    assert nut.bounding_box()[0] > release and nut.bounding_box()[3] < contact+10
    for x in np.linspace(contact, release, 14):
        pose = screw.translate((x-tip, 0, 0))
        clear(plate, pose, 'retainer adjustment')
        clear(wheel, pose, 'screw tip')
    touch = screw.translate((contact-tip, 0, 0))
    assert touch.min_gap(wheel, .2) < .01
    blocked(wheel, touch.translate((-.05, 0, 0)), 'screw tip against groove')
    # The thrust flange always stays above the card. The central spindle
    # fits inside this circumscribed tube at every height and rotation.
    path = m.Manifold.cylinder(BEARING+2, JOURNAL/cos(pi/180), quality=180)
    path = path.translate((AXIS, 0, -1))
    withdrawn = screw.translate((release-tip, 0, 0))
    for fixed in (plate, nut, withdrawn):
        clear(path, fixed, 'spindle withdrawal')
    bore = path.min_gap(plate, 1.)
    assert np.isclose(bore, .2, atol=.005), bore
    print(f'M2.5 screw: tip X{tip:.2f} retained, {gap:.3f} mm clearance, '
          f'centered contact X{contact:.2f}, wheel removable at X{release:.2f}')


def printed_parts(assembly):
    """Substitute the two actual STL meshes, leaving purchased hardware in place."""
    parts = (
        stl('07e-Tool-card-x1.stl'),
        stl('07f-Thumbwheel-x1.stl').rotate((180, 0, 0)).translate((AXIS, 0, TOP)),
    )
    for i, (cad, printed) in enumerate(zip(assembly[:2], parts, strict=True)):
        delta = (cad-printed).volume() + (printed-cad).volume()
        assert delta < .01, (i, 'STL/STEP mismatch mm³', delta)
    print('STL: plate and integrated wheel match the assembled STEP')
    return (*parts, *assembly[2:])


def seated(holder, fastener, center, label):
    """Axes local to the aperture, opening toward +Z."""
    local = holder.translate(tuple(-v for v in center))
    clear(local, fastener, label)
    blocked(local, fastener.translate((0, 0, -.05)), label+' floor')
    blocked(local, fastener.rotate((0, 0, 10)), label+' flats')
    for lift in (.2, .8, 1.6, 2.4):
        clear(local, fastener.translate((0, 0, lift)), label+' entry')
    return local


def check_fasteners(plate, wheel):
    # Face the integrated keyed socket upward for the same axial tests.
    nose = wheel.translate((-AXIS, 0, 0)).rotate((180, 0, 0))
    for length, file in STL.items():
        screw = stl(file)
        upright = screw.rotate((0, 0, 90))
        for local, fastener in (
            (seated(plate, screw, (HEAD, 0, 1.8), 'card drive'), screw),
            (seated(nose, upright, (0, 0, 6.6), 'wheel drive'), upright),
        ):
            # At 60° the outer hex realigns. Only the raised key prevents
            # the screw head from seating with a misaligned straight slot.
            blocked(local, fastener.rotate((0, 0, 60)), 'slot key')
        print(f'{length} mm printed screw: both keyed drives engage')

    nominal = m.Manifold.cylinder(2.4, 5.5/sqrt(3), quality=6)
    for nut in (nominal, stl('08-Printed-nut-x9.stl')):
        seated(plate, nut.rotate((0, 0, 30)), (NUT, 0, 1.5), 'nut seat')
    shaft = m.Manifold.cylinder(7, 1.55, quality=90).translate((NUT, 0, -1))
    clear(plate, shaft, 'nut through-bore')
    print('Nut pocket: 5.5 mm flats and printed nut fit, 3.1 mm shaft clears')


if __name__ == '__main__':
    assembly = read_card()
    spin(*assembly)
    parts = printed_parts(assembly)
    spin(*parts)
    retention(*parts)
    check_fasteners(*parts[:2])

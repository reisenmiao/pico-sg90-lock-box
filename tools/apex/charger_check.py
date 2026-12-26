"""Fit checks for the Ø56 × 6 mm APEX puck, in assembly coordinates."""
import math
import struct
from manifold3d import Manifold as M

if __package__:
    from . import camera_mount as cad, cover_track, charger_lead
else:
    import camera_mount as cad
    import cover_track, charger_lead


def cord_path(height):
    # Boot to deck slot, down through the slot, then around the rear screw.
    # Sweep a slightly oversized 4 mm cord to allow for chord error.
    def bend(t):
        return t*t*(3 - 2*t)

    points = [(-28, 0, height)]
    points += [(x, 0, float(charger_lead.profile(x,height)[0])) for x in range(-41,-66,-1)]
    points.append((-75, 0, 2.4))
    points += [(-75 - 25*i/16, 9.25*bend(i/16), 2.4) for i in range(1, 17)]
    points.append((-121, 9.25, 2.4))
    ball = M.sphere(2.06, 32)
    for a, b in zip(points, points[1:]):
        yield M.batch_hull([ball.translate(a), ball.translate(b)])


def clear(a, b, where):
    overlap = a ^ b
    assert abs(overlap.volume()) < 1e-5, (where, overlap.bounding_box())


def validate(parts, raised=False):
    """Original rear-exit deck with four independent sliding stops."""
    def mesh(name):
        return cover_track.manifold_from_faces(list(cad.triangles(parts[name])))

    deck, cover, shim = mesh('Deck'), mesh('CableCover'), mesh('Shim')
    seat = 13 if raised else 6.8
    top = 20.2 if raised else 14
    puck = M.cylinder(6, 28, -1, 192).translate((0, 0, seat))
    assert cad.bounds(parts['Shim']) == (-28, -28, 6, 28, 28, seat)
    clear(deck, shim, 'shim seat')
    assert (deck ^ shim.translate((0, 0, -.1))).volume() > 50, 'shim support'
    clear(deck, puck, 'puck seat')
    clear(cover, puck, 'cover nose')
    # Fixed cover has room for a lead centered no higher than Z11.2.
    # A raised puck requires a low/underside outlet. A centered side
    # boot would hit the unchanged cover and must not be forced into it.
    if raised:
        assert any((cover ^ seg).volume() > 0 for seg in cord_path(seat+3))
    for cord in cord_path(11 if raised else seat+3):
        clear(deck, cord, 'cord channel')
        clear(cover, cord, 'cord under cover')
        clear(shim, cord, 'shim to cord')

    # 150 × 71.9 mm reference body. Test a conservative full-width, 45 mm
    # camera zone. The raised kit is for the camera at the rear (−X).
    body = M.cube((150, 71.9, 8.75)).translate((-75, -35.95, top))
    floor = 13.8 if raised else 8
    zone = M.cube((45, 71.9, top-floor)).translate((-75 if raised else 30, -35.95, floor))
    for obstacle in (puck, deck, cover, *(mesh(f'Stop_{i}') for i in range(1,7))):
        clear(zone, obstacle, 'camera relief')
        clear(body, obstacle, 'phone fit')
    limit = cover if raised else deck
    assert (limit ^ zone.translate((0, 0, -.1))).volume() > 1, 'camera clearance reference'

    # A 2.4 mm radial slide opens the lips to admit the puck from above.
    # The swept hull also checks intermediate positions, including the
    # M2.5 × 6 shaft, captive nut and vertical driver access to the head.
    loading = M.cylinder(12, 28.4, -1, 192).translate((0, 0, seat))
    phone = M.cube((138, 64, .02)).translate((-69, -32, top - .02))
    shaft = M.cylinder(6, 1.25, -1, 48).translate((46.25, 0, .2))
    head = M.cylinder(9, 2.25, -1, 48).translate((46.25, 0, 6.2))
    nut = M.cylinder(2, 5/math.sqrt(3), -1, 6).translate((46.25, 0, .6))
    for i, angle in enumerate((55, 125, 235, 305), 1):
        name = f'Jaw_{i}'
        stop = mesh(name)
        clear(zone, stop, (name, 'camera relief'))
        clear(body, stop, (name, 'phone back'))
        clear(zone, head.rotate((0, 0, angle)), (name, 'camera to screw'))
        jaw = stop.rotate((0, 0, -angle))
        assert abs(jaw.slice(10).bounds()[0] - 28.25) < .001, (name, 'side clearance')
        assert abs(jaw.bounding_box()[0] - 26.05) < .001, (name, 'lip reach')
        assert cad.bounds(parts[name])[5] == top
        assert (stop ^ phone).volume() > .7, (name, 'phone support')
        clear(stop, shim, 'shim to stop')
        clear(stop, puck.translate((0, 0, .19)), (name, 'seated puck'))
        assert (stop ^ puck.translate((0, 0, .4))).volume() > 2.5, (name, 'lift restraint')
        clear(jaw.translate((2.4, 0, 0)), loading, (name, 'open lips'))
        clear(jaw, shaft, (name, 'screw bore'))
        clear(jaw, head, (name, 'head access'))
        assert (jaw ^ head.translate((0, 0, -.1))).volume() > .6, (name, 'head seat')
        clamp = nut.translate((0, 0, .1)).rotate((0, 0, angle))
        assert (deck ^ clamp).volume() > .5, (name, 'nut seat')
        for item, hardware in [('stop', jaw), ('shaft', shaft), ('head', head), ('nut', nut)]:
            sweep = M.batch_hull([hardware, hardware.translate((2.4, 0, 0))]).rotate((0, 0, angle))
            clear(deck, sweep, (name, item, 'track travel'))
            clear(cover, sweep, (name, item, 'cover'))
    print(f'Charger · Ø56 × 6 mm, {seat-6:g} mm shim, four retaining lips, 2.4 mm opening travel, M2.5 hardware, {top-floor:g} mm camera relief and Ø4 mm cord checked.')


def coupon():
    # 00g is printed with the lead toward -X, matching the rear-exit deck.
    raw = (cad.ROOT / cover_track.COUPON).read_bytes()
    faces = [[v[i:i+3] for i in (3, 6, 9)] for v in struct.iter_unpack('<12fH', raw[84:])]
    return cover_track.manifold_from_faces(faces).translate((-92, -51, 0))


def check_cover(bases, cover):
    # Load the runners into the empty seat first. The cover must be
    # positioned before fitting the charger and the retaining ring.
    # The tessellated corner may miss its exact tangent by a fraction of
    # a micron. cover_track.validate() checks the CAD extents exactly.
    xmin,ymin,zmin,xmax,ymax,zmax = cover.bounding_box()
    assert (xmin,ymin,zmin,ymax,zmax) == (cover_track.END,-12.5,3.45,12.5,13.8)
    assert 0 <= cover_track.NOSE-xmax < .001
    for dx in (30, 25, 20, 15, 10):
        for name, base in bases.items():
            clear(base, cover.translate((dx, 0, 0)), (name, 'cover insertion', dx))
    for half_mm in range(-4, 17):
        dx = half_mm / 2
        slide = cover.translate((dx, 0, 0))
        for name, base in bases.items():
            clear(base, slide, (name, 'cover slide', dx))
            assert (base ^ slide.translate((0, 0, 1.5))).volume() > 10, (name, 'hook retention', dx)
    # Sweep the M2.5 × 10 fastener continuously across the 10 mm slot.
    for z, r, h in ((.3, 2.25, 2.5), (2.8, 1.25, 10)):
        screw = M.cylinder(h, r, -1, 48).translate((cover_track.X, cover_track.Y, z))
        clear(cover, screw, 'cover fastener')
        sweep = M.batch_hull([screw.translate((dx, 0, 0)) for dx in (cover_track.LO, cover_track.HI)])
        for name, base in bases.items():
            clear(base, sweep, (name, 'cover fastener travel'))


def check_lugs(bases, ring):
    # The screw bears at Z6.2. The nut enters from below and seats at Z2.6.
    for angle in (55, 125, 235, 305):
        def radial(h, r, z, segments=48):
            return M.cylinder(h, r, -1, segments).translate((40, 0, z)).rotate((0, 0, angle))

        shaft = radial(6, 1.25, .2)
        head = radial(15, 2.25, 6.2)  # includes the driver approach
        clear(ring, shaft, (angle, 'M2.5 bore'))
        clear(ring, head, (angle, 'head access'))
        assert (ring ^ head.translate((0, 0, -.1))).volume() > .6, (angle, 'head seat')
        for name, base in bases.items():
            clear(base, shaft, (name, angle, 'track alignment'))
            clear(base, radial(2.6, 5/math.sqrt(3), 0, 6), (name, angle, 'nut entry'))
            assert (base ^ radial(.1, 5/math.sqrt(3), 2.6, 6)).volume() > .5, (name, angle, 'nut seat')
            assert (base ^ radial(.1, 4.3, 4.1)).volume() > 3, (name, angle, 'lug support')


def check_joint(parts):
    """Measure the true radial spacing below both edge breaks, before meshing."""
    from OCP.BRepBuilderAPI import BRepBuilderAPI_MakeVertex
    from OCP.BRepExtrema import BRepExtrema_DistShapeShape
    from OCP.gp import gp_Pnt

    radius = cover_track.mating_radius()
    gap = radius - 29.9
    assert abs(gap - .35) < 1e-6
    for angle in range(-18, 19, 3):
        a = math.radians(angle)
        r = radius - gap/2
        probe = BRepBuilderAPI_MakeVertex(gp_Pnt(-r*math.cos(a),r*math.sin(a),13.3)).Vertex()
        for name in ('ChargerRing','CableCover'):
            distance = BRepExtrema_DistShapeShape(probe,parts[name])
            assert distance.IsDone() and abs(distance.Value()-gap/2) < 1e-5, (angle,name)
    print('Curved joint · 0.35 mm radial clearance at 13 points along the mating arc.')


def validate_ring(parts):
    """Standard ring over the rear-exit deck and matching concave cover."""
    def mesh(name):
        return cover_track.manifold_from_faces(list(cad.triangles(parts[name])))

    bases = {'Deck': mesh('Deck'), '00g': coupon()}
    ring, cover, shim = mesh('ChargerRing'), mesh('CableCover'), mesh('Shim')
    puck = M.cylinder(6, 28, -1, 192).translate((0, 0, 6.8))
    assert cad.bounds(parts['Shim']) == (-28, -28, 6, 28, 28, 6.8)
    clear(shim, M.cylinder(9,7.98,-1,96).translate((0,0,5)), 'center vent')
    clear(shim, cover, 'shim to cover')
    for name, base in bases.items():
        clear(base, shim, (name, 'shim'))
        clear(base, puck, (name, 'puck'))
        assert (base ^ shim.translate((0, 0, -.1))).volume() > 50, (name, 'shim support')
    assert cad.bounds(parts['ChargerRing'])[2::3] == (4.2, 14.)
    clear(shim, puck, 'puck on shim')
    assert (shim ^ puck.translate((0, 0, -.1))).volume() > 75, 'shim bearing area'
    clear(cover, puck, 'cover nose')
    check_cover(bases, cover)
    check_lugs(bases, ring)
    check_joint(parts)
    # Allow for triangulation error when checking the printed geometry.
    clear(ring, cover.translate((.31, 0, 0)), 'cover nose to ring')
    assert (ring ^ cover.translate((.45, 0, 0))).volume() > .1, 'curved seat'
    assert (ring ^ M.cube((2, 1, .9)).translate((-29.4, -.5, 13.05))).volume() > 1.79
    for lead in cord_path(9.8):
        for name, obstacle in {**bases, 'ring': ring, 'cover': cover, 'shim': shim}.items():
            clear(obstacle, lead, (name, 'Ø4 mm cord'))

    # Lower the ring over the seated puck. Probe the ID with a small
    # allowance for the tessellation of the circular wall and top opening.
    for dz in (16, 12, 8, 4, 2, 1, .2, 0):
        moving = ring.translate((0, 0, dz))
        for name, obstacle in {**bases, 'cover': cover, 'puck': puck, 'shim': shim}.items():
            clear(moving, obstacle, (name, 'ring installation', dz))
    clear(ring, M.cylinder(6, 28.28, -1, 192).translate((0, 0, 6.99)), 'side and top clearance')
    clear(ring, M.cylinder(2, 26.58, -1, 192).translate((0, 0, 12.8)), 'Ø53.2 opening')
    assert (ring ^ puck.translate((0, 0, .4))).volume() > 45, 'lift restraint'


    # At the normal height the camera faces +X over the lettering.
    # The tall end of the cable cover occupies the opposite camera zone.
    phone = M.cube((150, 71.9, 8.75)).translate((-75, -35.95, 14))
    bump = M.cube((45, 71.9, 5)).translate((30, -35.95, 9))
    for i in range(1, 7):
        guide = mesh(f'Stop_{i}')
        clear(guide, ring, (i, 'guide to ring'))
        clear(guide, phone, (i, 'guide to phone'))
        clear(guide, bump, (i, 'guide to camera'))
    for obstacle in (bases['Deck'], puck, cover, ring):
        clear(bump, obstacle, 'camera relief')
        clear(phone, obstacle, 'phone fit')
    assert (ring ^ phone.translate((0, 0, -.1))).volume() > 75, 'phone support'
    clear(bases['Deck'], bump.translate((0, 0, -1.)), 'camera margin')
    assert (bases['Deck'] ^ bump.translate((0, 0, -1.1))).volume() > 1
    print('Charger ring · Deck and 00g, four M2.5 × 6 screws, rounded step, centered Ø4 cord, 0.8 mm shim and 5 mm camera bump checked.')

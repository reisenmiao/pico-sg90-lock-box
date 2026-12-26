"""APEX 03 sliding stops. Local X runs outwards from the puck wall.

The original feet, track datum, ribs and screw seats stay in place. Only the
end of the upright changes. All four caps now carry the phone above the puck.
"""
from OCP.BRepFilletAPI import BRepFilletAPI_MakeFillet
from OCP.TopAbs import TopAbs_EDGE
from OCP.TopLoc import TopLoc_Location
from OCP.TopoDS import TopoDS

if __package__:
    from . import camera_mount as cad
else:
    import camera_mount as cad

STL = '10-Charger-stop-x4.stl'
REACH = 2.2
SHIM = '11-Charger-shim-0.8mm.stl'
HIGH_STL = '10-Charger-stop-raised-x4.stl'
HIGH_SHIM = '11-Charger-shim-7mm.stl'
LIFT = 6.2
WALL = 3.4


def pad(front, bottom, top):
    # Reuse the 0.75 mm corner radius on the existing 9 mm wide post.
    blank = cad.box((front + WALL)/2, 0, bottom, WALL-front, 9, top-bottom)
    fillet = BRepFilletAPI_MakeFillet(blank)
    for edge in cad.each(blank, TopAbs_EDGE):
        bounds = cad.bounds(edge)
        if bounds[5] > bounds[2]:
            fillet.Add(.75, TopoDS.Edge(edge))
    return fillet.Shape()


def revise(shapes, raised=False):
    # Both sets leave 0.2 mm over a flat Ø56 × 6 puck and 1 mm of lip.
    top = 14. + (LIFT if raised else 0.)
    clear = top - 1.
    local = shapes['Jaw_1'].Located(TopLoc_Location())
    assert cad.bounds(local) == (0, -4.5, 4.2, 23, 4.5, 14)
    # Remove the old chamfer and re-form the cap as a continuous lip.
    foot = cad.cut(local, cad.box(1.7, 0, 12, 10, 12, 4))
    body = cad.join(foot, pad(0, 12, clear))
    cap = pad(-REACH, clear, top)
    # Ease the perimeter against the phone case, keeping the underside flat.
    fillet = BRepFilletAPI_MakeFillet(cap)
    for edge in cad.each(cap, TopAbs_EDGE):
        if cad.bounds(edge)[2] == top:
            fillet.Add(.25, TopoDS.Edge(edge))
            break  # tangent propagation around the rounded outline
    stop = cad.solid(cad.join(body, fillet.Shape()))
    assert cad.bounds(stop) == (-REACH, -4.5, 4.2, 23, 4.5, top)
    parts = {name: stop.Located(shapes[name].Location())
             for name in ('Jaw_1', 'Jaw_2', 'Jaw_3', 'Jaw_4')}
    # Match the complete Ø56 puck footprint and preserve the Ø16 deck vent.
    # The low lead passes through the top of the raised shim. Leave the floor
    # continuous under the channel so the complete OD bears on the deck.
    height = .8 + (LIFT if raised else 0.)
    shim = cad.cut(cad.cyl(0,0,6,28,height), cad.cyl(0,0,5,8,height+2))
    if raised:
        shim = cad.cut(shim, cad.box(-18,0,8.5,24,6,5))
    parts['Shim'] = cad.solid(shim)
    assert cad.bounds(parts['Shim']) == (-28,-28,6,28,28,6+height)
    return parts


def prints(parts, raised):
    for group, filename in ((parts, STL), (raised, HIGH_STL)):
        local = group['Jaw_1'].Located(TopLoc_Location())
        cad.stl(filename, cad.print_coords(local))
    cad.stl(HIGH_SHIM, cad.print_coords(raised['Shim']))
    cad.stl(SHIM, cad.print_coords(parts['Shim']))


def web_references(data):
    """Rotate the phone once from imported coordinates, keeping the display upright."""
    import base64, json
    import numpy as np
    # Always transform the imported meshes, even when regenerating in place.
    js = cad.source(cad.WEB).decode()
    source = json.loads(js.split('window.PRODUCT_DATA=', 1)[1].strip().rstrip(';'))
    part = next(p for p in data['extras'] if p['name']=='Phone')
    ref = next(p for p in source['extras'] if p['name']=='Phone')
    assert ref['triangles'] == part['triangles']
    # The compact vertex format stores hundredths of a millimeter.
    xyz = np.frombuffer(base64.b64decode(ref['xyz']), dtype='<i2').reshape(-1, 3).copy()
    faces = np.frombuffer(base64.b64decode(ref['triangles']), dtype='<u2').reshape(-1, 3)
    # Keep the original display artwork upright. Rotate the physical
    # phone, with the camera at −X and the port at the lettering.
    screen = np.zeros(len(xyz), dtype=bool)
    start = 0
    for end, color in ref['runs']:
        ids = np.unique(faces[start:end])
        start = end
        if color == 'f8f6ea':
            screen[ids] = True
            if xyz[ids,0].min() > 0:
                xyz[ids,0] += 600  # home indicator
        # Place the paired lenses on the left in rear view.
        if color == '334452' and xyz[ids,1].min() > 0:
            xyz[ids,1] -= 4000
    xyz[~screen,:2] *= -1
    assert xyz[xyz[:,2] < 1400,0].max() <= -3300
    assert xyz[screen & (xyz[:,0] < 0),0].max() < -3000
    part['xyz'] = base64.b64encode(xyz.tobytes()).decode()

    if __package__:
        from . import charger_lead
    else:
        import charger_lead
    lead = next(p for p in data['extras'] if p['name']=='ChargerLead')
    ref = next(p for p in source['extras'] if p['name']=='ChargerLead')
    assert ref['triangles'] == lead['triangles']
    points = np.frombuffer(base64.b64decode(ref['xyz']), '<i2').reshape(-1,3) / 100
    faces = np.frombuffer(base64.b64decode(ref['triangles']), '<u2').reshape(-1,3)
    boot = np.unique(faces[:ref['runs'][0][0]])
    wire = np.unique(faces[ref['runs'][0][0]:])
    assert not np.intersect1d(boot, wire).size

    def lead_xyz(height):
        xyz = points.copy()
        xyz[boot, 2] += height - 11
        x, z = xyz[wire, 0], xyz[wire, 2]
        charger_lead.bend(x, z, height)
        xyz[wire, 0], xyz[wire, 2] = x, z
        return base64.b64encode(np.rint(xyz * 100).astype('<i2').tobytes()).decode()

    lead['xyz'] = lead_xyz(11)
    data['standardLeadXYZ'] = lead_xyz(9.8)

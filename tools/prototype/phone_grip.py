"""Rebuild the bare iPhone 17 Pro TPU retrofit and ported SlideLock 15 base.

Run with FreeCAD Python after exporting the test lid, then run print_list.py.
The printable grips are inverted so the screen lips are on the build plate.
"""
import json
from pathlib import Path

import FreeCAD as App
import Mesh
import MeshPart
import Part
from FreeCAD import Vector as V

ROOT = Path(__file__).resolve().parents[2]
CAD = ROOT / "output/cad/prototype"
OUT = CAD / "phone-grip"
SOURCE = CAD / "test-lid/SlideLock15-test-lid.FCStd"
WEB = ROOT / "design/versions/prototype-tpu.js"

# Dimensions in assembly mm. The reference body has R8 corners. The front
# glass is at z=11.05, back at 2.30, and the original tray floor at 1.80.
X, Y, R = 35.95, 75.005, 8.0
CX, CY = X-R, Y-R
GAP, WALL = .06, .84
INNER, OUTER = R+GAP, R+GAP+WALL
FLOOR, TOP, LIP = 1.80, 12.0, .8
MINT = [.04, .69, .58]
BASE = 'SlideLock15-vented-base'
# Apple iPhone 17 Pro dimensional drawing, sheets 1 and 3. The edge of the
# cover glass starts 1.20 mm from the housing. Keep the lips outside it.
OVERLAP = .90
USB_HALF_WIDTH = 6.50
DATA = {
    'TPUCameraGrip': ('Camera-grip', 'Camera-end grip',
                      'Long arm on the power-button side. Leave the earpiece between the two edge lips.'),
    'TPUUSBGrip': ('USB-grip', 'USB-C end grip',
                   'Align the two audio notches with the base vents. Seat the tabs beside the 13 × 7 mm USB-C opening.'),
    'TPUBackPad': ('Back-pad', 'Back pad',
                   'Lay this 0.50 mm pad flat below the camera opening. The two rounded corners face the USB-C end.')
}


def block(x0, x1, y0, y1, z0, z1):
    return Part.makeBox(x1-x0, y1-y0, z1-z0, V(x0, y0, z0))


def rounded(x0, x1, y0, y1, z0, z1, radius):
    b = block(x0, x1, y0, y1, z0, z1)
    return b.makeFillet(radius, [e for e in b.Edges if e.BoundBox.ZLength > .001])


def hook(edge, z, width, reach):
    # Ease the first two layers of the catch into the 45 degree ramp. Keep
    # the tip at full depth and limit the first 0.20 mm print step to 0.31.
    points = [(edge-.3,z), (edge+.20,z), (edge+.51,z-.20), (edge+reach,z-reach+.31),
              (edge+reach,4.85), (edge+.35,3.65), (edge-.3,3.65)]
    poly = [V(x,0,h) for x,h in points]
    return Part.Face(Part.makePolygon(poly+poly[:1])).extrude(V(0,width,0))


def end_grip(camera):
    def profile(r, z0, z1):
        return rounded(-CX-r,CX+r,-CY-r,CY+r,z0,z1,r)

    band = profile(OUTER, FLOOR, TOP).cut(profile(INNER, 1, 13))
    # Stop before the volume/action switches, power switch and sliding bolt.
    if camera:
        band = band.common(block(-45,45,29.3,80,0,14)).cut(block(-45,0,28,45.4,0,14))
        left = hook(CX+OUTER,10.77,4.0,1.55).rotated(V(),V(0,0,1),180)
        band = band.fuse(left.translated(V(0,49.5,0)))
        band = band.fuse(hook(CX+OUTER,10.77,1.75,1.55).translated(V(0,29.4,0)))
    else:
        band = band.common(block(-45,45,-80,-60,0,14))
        # Two keys sit inside the existing 15 mm wide cable window. The
        # continuous strip above the opening prints first and joins the arms.
        band = band.cut(block(-USB_HALF_WIDTH,USB_HALF_WIDTH,-80,-74,1,10.4))
        # Five sound ports per bank. Open from below so the inverted TPU
        # print has no flexible bridges across the two acoustic windows.
        for x in (-16,16):
            band = band.cut(block(x-6.7,x+6.7,-80,-74,1,8.95))
        for x in (-7.32,USB_HALF_WIDTH):
            lug = hook(CY+OUTER,9.97,.82,1.55).rotated(V(),V(0,0,1),-90)
            band = band.fuse(lug.translated(V(x,0,0)))
    # Keep a 30 mm central gap at the receiver and a 22 mm gesture gap
    # at the cable end. Avoid the curved extremes of the actual enclosure.
    inner_x = 15 if camera else 11
    for sign in (-1,1):
        x0,x1 = sorted((sign*inner_x,sign*22))
        y = (CY+OUTER) * (1 if camera else -1)
        lo, hi = sorted((y, (Y-OVERLAP)*(1 if camera else -1)))
        lip = rounded(x0,x1,lo,hi,TOP-LIP,TOP,.72)
        band = band.fuse(lip)
    return band.removeSplitter()


def ported_base(original):
    # Leave the original USB-C and grip tab seats untouched. Connect the
    # two acoustic notches to the outside of the original 2 mm end wall.
    base = original
    for x in (-16,16):
        slot = block(x-6.3,x+6.3,-80,-74,4.875,8.475)
        slot = slot.makeFillet(.9,[e for e in slot.Edges if e.BoundBox.YLength>1])
        base = base.cut(slot)
    # Open the roofs of the deep button recesses to the user when unfolded.
    # Keep the ledges above the grip tabs at Y >= 45.5 and 29.4 respectively.
    for x0,x1,lo,hi in ((-47,-35,1,45.1),(35,46,7.5,29.0),(35,46,-40.4,-6.4)):
        base = base.cut(block(x0,x1,lo,hi,9.5,14))
    return base.removeSplitter()


def back_pad():
    # End at the camera well. Wide edge strips and rounded webs prevent
    # rocking without spanning the lenses or blocking their through-opening.
    mat = block(-35.6,35.6,-74.655,26.5,FLOOR,2.3)
    for sign, radius in ((-1,7.65),(1,2.0)):
        mat = mat.makeFillet(radius, [e for e in mat.Edges
                                     if e.BoundBox.ZLength > .001 and e.CenterOfMass.y*sign > 0])
    for y in (-68,-38,-8):
        mat = mat.cut(rounded(-29,29,y,y+27,1,3,5))
    return mat.removeSplitter()


def as_printed(s, invert):
    if invert:
        s = s.rotated(V(), V(1,0,0), 180)
    b = s.optimalBoundingBox(False)
    return s.translated(V(-b.Center.x,-b.Center.y,-b.ZMin))


def write_mesh(name, solid):
    rigid = name=='RearShellFit'
    if rigid:
        stem,label,note = BASE,'Lower shell · open controls and audio vents','Align the sound slots with the USB-C grip. Fit the original hinges and latch receiver.'
    else:
        stem,label,note = DATA[name]
    assert solid.isValid() and len(solid.Solids) == 1
    bed = as_printed(solid, not rigid and name != 'TPUBackPad')
    path = (CAD if rigid else OUT) / (stem + '.stl')
    MeshPart.meshFromShape(Shape=bed,LinearDeflection=.01,AngularDeflection=.14,
                           Relative=False).write(str(path))
    m = Mesh.Mesh(str(path))
    assert m.isSolid() and m.countComponents() == 1 and abs(m.BoundBox.ZMin)<.001
    assert abs(m.Volume / solid.Volume - 1) < .002
    print(path.name, round(m.Volume,2), 'mm3', m.CountFacets, 'facets', flush=True)
    v,f = solid.tessellate(.015)
    b = solid.optimalBoundingBox(False)
    return dict(title=label if rigid else 'TPU · '+label, group='FixedCase', motionRole='fixed',
                role=note, status='Rigid base · fit trial' if rigid else 'TPU 95A · fit trial', kind='part', transparency=0,
                vertices=[[round(a,5) for a in p] for p in v], faces=f,
                color=[.231,.278,.322] if rigid else MINT,
                bounds=[round(a,5) for a in (b.XMin,b.YMin,b.ZMin,b.XMax,b.YMax,b.ZMax)])


def build():
    OUT.mkdir(exist_ok=True)
    solids = {'TPUCameraGrip':end_grip(True), 'TPUUSBGrip':end_grip(False), 'TPUBackPad':back_pad()}
    meshes = {n:write_mesh(n,s) for n,s in solids.items()}
    doc = App.openDocument(str(SOURCE))
    try:
        shell=doc.getObject('RearShellFit')
        shell.Shape=ported_base(shell.Shape)
        meshes[shell.Name]=write_mesh(shell.Name,shell.Shape)
        shell.Label=meshes[shell.Name]['title']
        shell.Label2=meshes[shell.Name]['role']
        for name,shape in solids.items():
            obj = doc.addObject('Part::Feature', name)
            obj.Label, obj.Label2, obj.Shape = meshes[name]['title'], DATA[name][2], shape
        doc.recompute()
        doc.saveAs(str(OUT/'SlideLock15-TPU.FCStd'))
    finally:
        App.closeDocument(doc.Name)
    WEB.write_text('// Generated by tools/prototype/phone_grip.py\nwindow.PROTOTYPE_TPU='+
                   json.dumps(meshes,separators=(',',':'),ensure_ascii=False)+';\n',encoding='utf-8')


if __name__ == '__main__':
    build()

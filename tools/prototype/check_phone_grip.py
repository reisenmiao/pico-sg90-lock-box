"""Verify the shipped SlideLock TPU kit, closed fit and hinge travel in FreeCAD."""
from itertools import combinations
from zipfile import ZipFile
import json

from phone_grip import App, Mesh, Part, V, CAD, OUT, WEB, SOURCE, DATA, BASE, block, rounded


def check_access(parts, opened):
    """Straight approach gauges, with all hinge, lock and lid hardware present."""
    # Include the 180-degree lid and fixed parts but exclude the phone itself.
    def clear(gauge, gap=.05):
        bounds = gauge.BoundBox
        bounds.enlarge(gap)
        for n,s in opened.items():
            if n!='PhoneReference_iPhone17Pro' and s.BoundBox.intersect(bounds):
                distance = gauge.distToShape(s)[0]
                assert distance > gap and gauge.common(s).Volume < .0001, (n,distance,gauge.BoundBox)

    # Offset the reference phone's R8 corners by the inset. These corners
    # are squarer than the multi-radius profile of the production device.
    for w,h,inset,margin in ((69.45,147.61,1.2,.299),(66.57,144.73,2.64,1.739)):
        clear(rounded(-w/2,w/2,-h/2,h/2,11.05,40,8-inset),margin)
    clear(block(-14.425,14.425,73.25,74.55,11.05,40),.24)
    # Bottom holes on the 71.85 mm housing, centered on the USB-C axis.
    for x in (15.40,17.65,19.91,22.16,24.42,47.43,49.69,51.94,54.20,56.45):
        clear(Part.makeCylinder(.53,14,V(x-35.925,-75.005,6.675),V(0,-1,0)),.5)
    clear(block(-6.225,6.225,-89.005,-75.005,3.375,9.975),.15)
    # Vertical paths from the user's side, starting beside the buttons.
    clear(block(-42.5,-36.4,6.775,44.175,6.675,35))
    clear(block(36.4,43,10.625,28.325,6.675,35))
    clear(block(35.95,46,-35.895,-10.895,2.455,35))
    # The projecting rear camera island has its own opening through the base.
    camera = parts['PhoneReference_iPhone17Pro'].common(block(-36,36,29,74,-3,2.29))
    assert camera.Volume > 6000
    clear(camera)
    clear(block(-29,29,31,70,-12,-2.13))
    print('Open access passed: cover glass, active area, receiver, 10 audio ports, USB-C, controls and rear camera.')


def check():
    doc = App.openDocument(str(OUT/'SlideLock15-TPU.FCStd'))
    parts = {obj.Name:obj.Shape for obj in doc.Objects}
    old = App.openDocument(str(SOURCE))
    assert set(parts) == {o.Name for o in old.Objects} | set(DATA)
    for obj in old.Objects:
        if obj.Name=='RearShellFit':
            original=obj.Shape.copy()
            continue
        assert abs(parts[obj.Name].Volume - obj.Shape.Volume) < .001
    App.closeDocument(old.Name)
    base = parts['RearShellFit']
    assert base.isValid() and len(base.Solids)==1 and base.Volume < original.Volume
    assert base.cut(original).Volume < .001
    phone = parts['PhoneReference_iPhone17Pro']
    grips = [parts['TPUCameraGrip'], parts['TPUUSBGrip']]
    kit = Part.makeCompound([parts[n] for n in DATA])
    web = json.loads(WEB.read_text(encoding='utf-8').split('window.PROTOTYPE_TPU=')[1].strip(';\n'))
    with ZipFile(CAD/'Prototype-STLs.zip') as archive, ZipFile(CAD/'Phone-grip-TPU.zip') as retrofit, \
            ZipFile(CAD/'Phone-access-kit.zip') as upgrade:
        rigid=CAD/(BASE+'.stl')
        assert archive.read(rigid.name)==rigid.read_bytes()==upgrade.read('Rigid-PETG/'+rigid.name)
        mesh=Mesh.Mesh(str(rigid))
        assert mesh.isSolid() and mesh.countComponents()==1 and abs(mesh.Volume/base.Volume-1)<.002
        assert retrofit.read('README.md').splitlines() == (OUT/'README.md').read_bytes().splitlines()
        for n,(stem,_,_) in DATA.items():
            path = OUT/(stem+'.stl')
            assert archive.read('phone-grip/'+path.name) == path.read_bytes() == retrofit.read(path.name)
            assert upgrade.read('TPU-95A/'+path.name)==path.read_bytes()
            m = Mesh.Mesh(str(path))
            assert m.isSolid() and m.countComponents() == 1
            assert abs(m.Volume / parts[n].Volume - 1) < .002
            assert web[n]['group']=='FixedCase' and web[n]['motionRole']=='fixed'
            assert len(web[n]['faces']) > 0
    for a,b in combinations(DATA,2):
        assert parts[a].distToShape(parts[b])[0] > .2
    for n,s in parts.items():
        if n not in DATA and s.BoundBox.intersect(kit.BoundBox):
            assert abs(kit.common(s).Volume) < .0001, n
    for grip in grips:
        wall = grip.common(block(-45,45,-80,80,1.9,13))
        assert wall.distToShape(base)[0] > .045
        assert grip.distToShape(phone)[0] > .055
        assert abs(grip.translated(V(0,0,.2)).common(base).Volume) < .0001
        # Both hooks should be stopped by either housing, both lips by the frame.
        for shell in (original,base):
            assert grip.common(shell).Volume < .0001
            hits = grip.translated(V(0,0,.55)).common(shell).Solids
            assert len(hits)==2 and min(s.Volume for s in hits)>.08
        contact = grip.common(phone.translated(V(0,0,.3))).Solids
        assert len(contact)==2 and min(s.Volume for s in contact)>.8
    for q in (V(.2,0,0),V(-.2,0,0),V(0,.2,0),V(0,-.2,0)):
        assert phone.translated(q).common(kit).Volume > 5
    print('Fit, four housing catches and four frame lips passed on both bases.')
    fixed = {'RearShellFit','PhoneReference_iPhone17Pro','LowerPinA','UpperPinA',*DATA}
    lid = {n:s for n,s in parts.items() if n not in fixed and
           not n.startswith(('LockKeeper','Hinge','LowerHinge','UpperHinge'))}
    # The entire rectangular sweep of both moving pieces clears the kit.
    for name,dx in (('LockHead',-2.3),('LockSlider',0)):
        b = lid[name].optimalBoundingBox(False)
        sweep = block(b.XMin+dx,b.XMax,b.YMin-8,b.YMax,b.ZMin,b.ZMax)
        assert sweep.distToShape(kit)[0] > .3
        lid[name] = lid[name].translated(V(dx,-8,0))
    pivot = V(-46.25,0,12.25)
    check_access(parts, {n:lid[n].rotated(pivot,V(0,-1,0),180) if n in lid else s
                         for n,s in parts.items()})
    # Test rotated solid bounds first. Curved surfaces can have loose bounds.
    for angle in [0,.1,.25,.5,*range(1,181)]:
        for n,s in lid.items():
            swung = s.rotated(pivot,V(0,-1,0),angle)
            if swung.BoundBox.intersect(kit.BoundBox):
                assert swung.distToShape(kit)[0] > .01, (n,angle)
    print('8 mm latch sweep and opening to 180 degrees passed.')
    App.closeDocument(doc.Name)


if __name__ == '__main__':
    check()

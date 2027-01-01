"""Verify the shipped SlideLock TPU kit, closed fit and hinge travel in FreeCAD."""
from itertools import combinations
from zipfile import ZipFile
import json

from phone_grip import App, Mesh, Part, V, CAD, OUT, WEB, SOURCE, DATA, block


def check():
    doc = App.openDocument(str(OUT/'SlideLock15-TPU.FCStd'))
    parts = {obj.Name:obj.Shape for obj in doc.Objects}
    old = App.openDocument(str(SOURCE))
    assert set(parts) == {o.Name for o in old.Objects} | set(DATA)
    for obj in old.Objects:
        assert abs(parts[obj.Name].Volume - obj.Shape.Volume) < .001
    App.closeDocument(old.Name)
    base = parts['RearShellFit']
    phone = parts['PhoneReference_iPhone17Pro']
    grips = [parts['TPUCameraGrip'], parts['TPUUSBGrip']]
    kit = Part.makeCompound([parts[n] for n in DATA])
    web = json.loads(WEB.read_text(encoding='utf-8').split('window.PROTOTYPE_TPU=')[1].strip(';\n'))
    with ZipFile(CAD/'Prototype-STLs.zip') as archive, ZipFile(CAD/'Phone-grip-TPU.zip') as retrofit:
        assert retrofit.read('README.md').splitlines() == (OUT/'README.md').read_bytes().splitlines()
        for n,(stem,_,_) in DATA.items():
            path = OUT/(stem+'.stl')
            assert archive.read('phone-grip/'+path.name) == path.read_bytes() == retrofit.read(path.name)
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
        # Both hooks should be stopped by the housing, both lips by the glass.
        hits = grip.translated(V(0,0,.55)).common(base).Solids
        assert len(hits)==2 and min(s.Volume for s in hits)>.08
        contact = grip.common(phone.translated(V(0,0,.3))).Solids
        assert len(contact)==2 and min(s.Volume for s in contact)>2
    for q in (V(.2,0,0),V(-.2,0,0),V(0,.2,0),V(0,-.2,0)):
        assert phone.translated(q).common(kit).Volume > 5
    # Check access for the button runs, camera bump and an undersized plug
    # gauge with a 0.1 mm gap on all four sides of the clear opening.
    # Use the actual rounded camera island and lens contours below the back.
    camera = phone.common(block(-36,36,29,74,-3,2.29))
    assert camera.Volume > 6000
    for gauge in (block(-48,-35.95,6.775,44.175,5,8.5),
                  block(35.95,45,10.625,28.325,5,8.5),
                  block(35.95,45,-40.4,-6.4,2,11),
                  camera,
                  block(-6.1,6.1,-82,-75.005,3.3,10.1)):
        assert gauge.distToShape(kit)[0] > .09
    print('Fit, four housing catches, four screen lips and port access passed.')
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

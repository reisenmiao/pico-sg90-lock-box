"""Reopen the delivered FreeCAD assembly and check motor, connectors and service order."""
import json
import FreeCAD as App
import Part
from FreeCAD import Vector as V
from motor_pcb import ROOT, OUT
import motor_tail_pcb as tail

def check():
    doc=App.openDocument(str(OUT.parent/'phone-grip'/'SlideLock15-TPU.FCStd'))
    fixed={o.Name:o.Shape for o in doc.Objects if hasattr(o,'Shape') and not o.Shape.isNull()}
    names=['MotorBody','MotorTailPCB','ElectronicsMotorPH','PHMotorHarness']
    web=json.loads((ROOT/'design/versions/prototype-tracks.js').read_text(encoding='utf-8').split('=',1)[1].strip().rstrip(';'))['updates']
    def clear(shape,label,skip=()):
        for name,obj in fixed.items():
            if name not in skip and shape.BoundBox.intersect(obj.BoundBox):
                for piece in obj.Solids:
                    if shape.BoundBox.intersect(piece.BoundBox):
                        assert shape.common(piece).Volume<1e-5,(label,name)
    for n in names:
        s=fixed[n]
        assert s.isValid(),n
        a=s.optimalBoundingBox(False)
        assert [round(f,4) for f in (a.XMin,a.YMin,a.ZMin,a.XMax,a.YMax,a.ZMax)]==web[n]['bounds']
        assert len(web[n]['colors'])==len(web[n]['faces'])
        for i,piece in enumerate(s.Solids):
            clear(piece,n+str(i),[n])
            for q in s.Solids[:i]:
                if piece.BoundBox.intersect(q.BoundBox):
                    assert piece.common(q).Volume<1e-5,(n,i)
        gap=s.distToShape(fixed['BatteryLiPo'])[0]
        print(n,len(s.Solids),'solids, nominal cell gap',round(gap,3))
        assert gap>2.5
    assert fixed['MotorTailPCB'].distToShape(fixed['MotorCradle'])[0]>.7
    assert fixed['PHMotorHarness'].distToShape(fixed['DisplaySPICable'])[0]>.5
    # The rear PCB fits along the shaft axis while the motor is off the cradle.
    for dx in [-5,-2,-1,-.5,-.2,0]:
        board=fixed['MotorTailPCB'].copy()
        board.translate(V(dx,0,0))
        assert board.common(fixed['MotorBody']).Volume<1e-5,dx
    # Service with power off, battery removed and the SPI lead out of the way.
    # This verifies rigid connector travel only, not a loaded wire bend.
    for start,sign in ((0,1),(3,-1)):
        plug=Part.makeCompound(fixed['PHMotorHarness'].Solids[start:start+3])
        for distance in [0,.5,1,2,3,4,4.85,5.25,6.85,8]:
            s=plug.copy()
            s.translate(V(0,sign*distance,0))
            clear(s,('plug',start,distance),('PHMotorHarness','DisplaySPICable','DisplaySPIPlug'))
    # Controller post centering and the original Hall route around the header.
    for x in (22.86,30.48):
        for y in (-15.68,-18.22):
            p=Part.makeCylinder(.495,1,V(x,y,14))
            assert p.common(fixed['ElectronicsPerfboard']).Volume<1e-6
    hall=[(28,1,17.4),(29.2,-8,18.55),(29.2,-16,18.55),(31,-19,18.55),
          (31.7,-23,18),(31.7,-33,18),(28,-38,19.5),(26,-40,20)]
    for a,b in zip(hall,hall[1:]):
        vec=V(*b)-V(*a)
        clear(Part.makeCylinder(.8,vec.Length,V(*a),vec),'Hall lead')
    for p in hall:clear(Part.makeSphere(.8,V(*p)),'Hall bend')
    for path,labels in [
        (OUT/'SlideLock-Motor-PH.step',['ElectronicsMotorPH']),
        (tail.OUT/'SlideLock-Motor-Tail.step',['MotorTailPCB']),
        (tail.OUT/'SlideLock-Motor-Drive.step',names+['MotorOutputShaft'])]:
        step=Part.read(str(path))
        assert step.isValid() and len(step.Solids)==sum(len(fixed[n].Solids) for n in labels)
        assert abs(step.Volume-sum(fixed[n].Volume for n in labels))<.05,path
    print('Rear fit, both plug paths with SPI disconnected, Hall route and STEP files passed.')
    App.closeDocument(doc.Name)

if __name__=='__main__':
    check()

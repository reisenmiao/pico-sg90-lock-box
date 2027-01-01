"""SlideLock 15 motor adapter R1. Dimensions in mm, component-side view.
Python 3.11 + gerber-writer 0.4.3.3, gerbonara 1.5, pyparsing, shapely.
Run this file, then motor_step.py with FreeCAD Python, then this file --pack.
"""
from pathlib import Path
import sys
import json
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output/cad/prototype/motor-ph'
NAME = 'SlideLock-Motor-PH'
W, H = 10.0, 13.5
# Centered on perfboard columns x=22.86/30.48. Trim the boss-side edge.
X0, Y0, Z0 = 21.59, -14.41, 15.8
# Ref, value, pads (x, y, net number, land, finished hole).
parts = [
    ('J1', 'DRV8835 outputs / 0.60 mm posts', [
        (1.27,1.27,1,1.5,.9), (1.27,3.81,1,1.5,.9),
        (8.89,1.27,2,1.5,.9), (8.89,3.81,2,1.5,.9)]),
    ('J2', 'JST S2B-PH-K-S', [(4.08,7.50,1,1.5,.75),(6.08,7.50,2,1.5,.75)])
]
nets = ['', 'AOUT1', 'AOUT2']
routes = [(1,[(1.27,1.27),(1.27,3.81),(4.08,6.62),(4.08,7.5)]),
          (2,[(8.89,1.27),(8.89,3.81),(6.08,6.62),(6.08,7.5)])]
legend = [('1',2.92,1.25),('2',7.23,1.25),('J1',5.08,1.25),
          ('MOTOR',5.08,3.7),('J2',5.08,5.25),('1',1.03,7.5),('2',9.04,7.5)]
marks = [[(1.84,12.95),(1.84,5.89),(8.32,5.89),(8.32,12.95)],
         [(1.0,9.3),(1.0,11.8)],[(.61,11.31),(1,11.8),(1.39,11.31)],
         [(9,9.3),(9,11.8)],[(8.61,11.31),(9,11.8),(9.39,11.31)]]

def zip_files(path, entries):
    with ZipFile(path,'w') as archive:
        for name, data in entries.items():
            archive.writestr(ZipInfo(name),data,compress_type=ZIP_DEFLATED)

def build():
    build_board(out=OUT, stem=NAME, width=W, height=H, thickness=1,
                footprint='MotorPH', parts=parts, routes=routes, legend=legend,
                marks=marks, cache_name='motor-legend.json')

def build_board(*, out, stem, width, height, thickness, footprint, parts,
                routes, legend, marks, cache_name, npth=()):
    """Write either end of the PH harness from one component-side layout."""
    from gerber_writer import Circle, DataLayer
    from gerbonara import ExcellonFile
    from gerbonara.apertures import ExcellonTool
    from gerbonara.cam import FileSettings
    from gerbonara.graphic_objects import Flash
    from gerbonara.newstroke import Newstroke
    from gerbonara.utils import MM
    from check_motor_pcb import read_board, check_archive
    out.mkdir(exist_ok=True,parents=True)
    board = out / (stem+'.kicad_pcb')
    fab = out / (stem+'-Gerbers.zip')
    border = [(0,0),(width,0),(width,height),(0,height),(0,0)]
    refs = {ref for ref, _, _ in parts}
    labels = {txt:(x,y) for txt,x,y in legend if txt in refs}
    # The PCB editor measures down from the top left. CAM measures up from bottom left.
    def k(p): return f'{100+p[0]:.4f} {50+p[1]:.4f}'
    def g(p): return (round(p[0],6), round(height-p[1],6))
    layers = {'F_Cu':DataLayer('Copper,L1,Top'),'B_Cu':DataLayer('Copper,L2,Bot'),
              'F_Mask':DataLayer('Soldermask,Top',True),'B_Mask':DataLayer('Soldermask,Bot',True),
              'Edge_Cuts':DataLayer('Profile,NP'),'F_SilkS':DataLayer('Legend,Top')}
    # Keep F.Paste in the editable board. The fab ZIP is for a bare PCB
    # with hand assembly, so it deliberately omits a solder stencil.
    paste = ' (35 "F.Paste" user)' if any(p[-1]==0 for _,_,pads in parts for p in pads) else ''
    pcb = ['(kicad_pcb (version 20211014) (generator slidelock_ph)',
           f' (general (thickness {thickness:g})) (paper "A4")',
           f' (layers (0 "F.Cu" signal) (31 "B.Cu" signal){paste} (36 "B.SilkS" user) (37 "F.SilkS" user)',
           '  (38 "B.Mask" user) (39 "F.Mask" user) (44 "Edge.Cuts" user) (49 "F.Fab" user))',
           ' (setup (pad_to_mask_clearance 0))']
    pcb.extend(f' (net {i} "{name}")' for i,name in enumerate(nets))
    holes, clearance = [], []
    style = '(effects (font (size 0.82 0.82) (thickness 0.15)))'
    for ref, value, pads in parts:
        x0,y0 = pads[0][:2]
        lx,ly=labels[ref]
        pcb += [f' (footprint "SlideLock:{footprint}_{ref}" (layer "F.Cu") (at {k((x0,y0))})',
                f'  (fp_text reference "{ref}" (at {lx-x0:.3f} {ly-y0:.3f}) (layer "F.SilkS") {style})',
                f'  (fp_text value "{value}" (at 0 -2) (layer "F.Fab") hide {style})']
        if all(p[-1]==0 for p in pads):
            pcb.append('  (attr smd)')
        for i,(x,y,n,d,hole) in enumerate(pads,1):
            if hole==0:
                pcb.append(f'  (pad "{i}" smd circle (at {x-x0:.3f} {y-y0:.3f}) (size {d} {d}) (layers "F.Cu" "F.Paste" "F.Mask") (net {n} "{nets[n]}"))')
                layers['F_Cu'].add_pad(Circle(d,'SMDPad,CuDef'),g((x,y)))
                layers['F_Mask'].add_pad(Circle(d,''),g((x,y)))
                continue
            pcb.append(f'  (pad "{i}" thru_hole circle (at {x-x0:.3f} {y-y0:.3f}) (size {d} {d}) (drill {hole}) (layers "*.Cu" "*.Mask") (net {n} "{nets[n]}"))')
            for side in ('F','B'):
                layers[side+'_Cu'].add_pad(Circle(d,'ComponentPad'),g((x,y)))
                layers[side+'_Mask'].add_pad(Circle(d,''),g((x,y)))
            holes.append(Flash(*g((x,y)),ExcellonTool(hole,plated=True,unit=MM),unit=MM))
        # The motor's bearing relief belongs to the terminal footprint.
        # No copper or net. Supply non-plated holes in their own drill file.
        if ref=='J1':
            for x,y,d in npth:
                pcb.append(f'  (pad "" np_thru_hole circle (at {x-x0:.3f} {y-y0:.3f}) (size {d} {d}) (drill {d}) (layers "*.Cu" "*.Mask"))')
                for side in ('F','B'):
                    layers[side+'_Mask'].add_pad(Circle(d,''),g((x,y)))
                clearance.append(Flash(*g((x,y)),ExcellonTool(d,plated=False,unit=MM),unit=MM))
        pcb.append(' )')
    for n,path in routes:
        for a,b in zip(path,path[1:]):
            pcb.append(f' (segment (start {k(a)}) (end {k(b)}) (width 0.8) (layer "F.Cu") (net {n}))')
            layers['F_Cu'].add_trace_line(g(a),g(b),.8,'Conductor')
    for path in [border,*marks]:
        layer,pen,func = ('Edge.Cuts',.05,'Profile') if path is border else ('F.SilkS',.15,'NonConductor')
        for a,b in zip(path,path[1:]):
            pcb.append(f' (gr_line (start {k(a)}) (end {k(b)}) (layer "{layer}") (width {pen}))')
            layers[layer.replace('.','_')].add_trace_line(g(a),g(b),pen,func)
    font=Newstroke.load()
    silk=list(marks)
    for txt,x,y in legend:
        if txt not in refs:
            pcb.append(f' (gr_text "{txt}" (at {k((x,y))}) (layer "F.SilkS") {style})')
        for stroke in font.render(txt,size=.82,h_align='center',v_align='middle'):
            path=[(x+u,y+v) for u,v in stroke]
            silk.append(path)
            for a,b in zip(path,path[1:]):
                layers['F_SilkS'].add_trace_line(g(a),g(b),.15,'NonConductor')
    board.write_text('\n'.join(pcb+[')','']), encoding='ascii',newline='\n')
    files = {}
    for key,layer in layers.items():
        data='\n'.join(s for s in layer.dumps_gerber().splitlines() if not s.startswith('G04 #@! TF.CreationDate,'))
        files[f'{stem}-{key}.gbr']=data+'\n'
    files[stem+'-PTH.drl']=ExcellonFile(holes).write_to_bytes(FileSettings(unit=MM,number_format=(3,4)))
    if clearance:
        files[stem+'-NPTH.drl']=ExcellonFile(clearance).write_to_bytes(FileSettings(unit=MM,number_format=(3,4)))
    zip_files(fab,files)
    check_archive(read_board(board),fab)
    cache=Path(__file__).parent/'__pycache__'
    cache.mkdir(exist_ok=True)
    (cache/cache_name).write_text(json.dumps(silk,separators=(',',':')),encoding='ascii')

def pack():
    files = [NAME+s for s in ('.kicad_pcb','-Gerbers.zip','.step','-Placement.svg')]
    files += ['BOM.csv','Assembly.txt']
    zip_files(OUT/(NAME+'-R1.zip'),{f:(OUT/f).read_bytes() for f in files})

if __name__=='__main__':
    build()
    if '--pack' in sys.argv:
        pack()

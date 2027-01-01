"""SlideLock 15 FIT0302 terminal PCB. All dimensions in mm, component side.

The JST opening faces increasing v. Viewed from +X, the KiCad coordinates
(u, v) map to global (X0, Y0 + v, Z0 + u). The board extends toward -X.
Run with the same Python environment as motor_pcb.py.
"""
from motor_pcb import ROOT, build_board

OUT = ROOT / 'output/cad/prototype/motor-tail'
NAME = 'SlideLock-Motor-Tail'
W, H, THICKNESS = 8.4, 24.5, 0.8
X0, Y0, Z0 = .25, -61.0, 15.3
# Leave the Ø5 mm rear bearing boss clear of the board and both nets.
npth = [(4.2, 6., 5.5)]

# Reference, part, pads (u, v, output number, copper diameter, finished bore).
# The motor contacts pass through the board for soldering on the rear.
# Zero bore denotes front-only SMD. Keep C4 low to clear the motor cradle.
parts = [
    ('J1', 'DFRobot FIT0302 tabs', [
        (4.2, 2.0, 1, 2.0, 1.4), (4.2, 10.0, 2, 2.0, 1.4)]),
    ('C4', '100 nF ceramic / 1206 (3216 metric)', [
        (2.7, 14.65, 1, 1.9, 0), (5.7, 14.65, 2, 1.9, 0)]),
    ('J2', 'JST S2B-PH-K-S', [
        (3.2, 18.45, 1, 1.5, .75), (5.2, 18.45, 2, 1.5, .75)]),
]
# Pass left of the rear boss with 0.30 mm clearance to the bore and
# 0.35 mm to the edge. Both 0.8 mm traces pass through C4 to J2.
routes = [
    (1, [(4.2, 2), (1.5, 2), (.75, 2.75), (.75, 12.7), (2.7, 14.65),
         (2.7, 16.0), (3.2, 16.5), (3.2, 18.45)]),
    (2, [(4.2, 10), (5.7, 11.5), (5.7, 14.65),
         (5.7, 16.0), (5.2, 16.5), (5.2, 18.45)]),
]
legend = [
    ('1', 1.7, 2), ('2', 1.7, 10), ('J1', 6.7, 2), ('DC', 6.7, 10),
    ('C4', 2.04, 12.7), ('100n', 5.58, 12.7),
    ('J2', 4.2, 16.08), ('1', .7, 18.45), ('2', 7.7, 18.45),
]
# The header's front edge projects 0.20 mm past the board. Leave the
# connector outline open in the direction the PHR-2 harness unplugs.
marks = [
    [(1.02, 17.52), (1.02, 16.88), (7.38, 16.88), (7.38, 17.52)],
    [(1.02, 19.46), (1.02, 24.08)],
    [(7.38, 19.46), (7.38, 24.08)],
    [(.49, 11.83), (7.91, 11.83)],
    [(4.2, 20.48), (4.2, 23.54)],
    [(3.49, 22.76), (4.2, 23.54), (4.91, 22.76)],
]

def build():
    build_board(out=OUT, stem=NAME, width=W, height=H, thickness=THICKNESS,
                footprint='MotorTail', parts=parts, routes=routes, legend=legend,
                marks=marks, cache_name='tail-legend.json', npth=npth)

if __name__ == '__main__':
    build()

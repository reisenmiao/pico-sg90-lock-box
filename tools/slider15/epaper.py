"""Recessed Waveshare 12956, inside tray and covered SPI cable, in mm.

The panel, connector and cable are fit envelopes. Check the real module
against the seat, M2 holes and mask before printing the complete lid.
"""
from revise import (X, Z, box, cyl, join, cut, common, hexagon, gp_Ax2, gp_Dir,
                    P, BRepPrimAPI_MakeCone, BRepBuilderAPI_MakePolygon)
from OCP.ShapeUpgrade import ShapeUpgrade_UnifySameDomain
from OCP.BRepOffsetAPI import BRepOffsetAPI_ThruSections

pcb_z=23.0
panel_z=pcb_z+1.6
face_z=panel_z+1.05
mask_z=26.15
active=(-4.525,-8.75,24.525,58.14)
holes=[(x,y) for x in (-6.5,26.5) for y in (-14.5,70)]
# The outer axes coincide with the fixed 69 mm perfboard hole span.
track_pitch=69/4
track_axes=tuple(i*track_pitch for i in range(-2,3))
tray_axes=(track_axes[1],track_axes[4])
tray_rows=(2,35)
ears=[(x,y) for x in tray_axes for y in tray_rows]
steel=[.64,.67,.70]

def simplify(shape):
 u=ShapeUpgrade_UnifySameDomain(shape,True,True,False)
 u.Build()
 return u.Shape()

def rounded(x,y,z,u,v,h,r):
 s=join(box(x+r,y,z,u-r,v,z+h),box(x,y+r,z,u,v-r,z+h))
 for a in (x+r,u-r):
  for b in (y+r,v-r):
   s=join(s,cyl((a,b,z),Z,r,h))
 return simplify(s)

def display_seat(roof):
 # An underside pocket conceals the whole PCB, the four low heads and
 # the ribbon turn. Leave continuous shell above the SPI lead and plug.
 roof=cut(roof,rounded(-9.35,-17.35,21,29.35,73.3,mask_z-21,2.25))
 x,y,u,v=active
 roof=cut(roof,box(x,y,25,u,v,28))
 # The throat matches the active area. Flare only the outer 0.8 mm.
 bevel=BRepOffsetAPI_ThruSections(True,True)
 for z,d in [(26.7,0),(27.7,1)]:
  path=BRepBuilderAPI_MakePolygon()
  for a,b in [(x-d,y-d),(u+d,y-d),(u+d,v+d),(x-d,v+d)]:path.Add(P(a,b,z))
  path.Close()
  bevel.AddWire(path.Wire())
 bevel.Build()
 return cut(roof,bevel.Shape())

def taper(x,y,z,r,R,h):
 return BRepPrimAPI_MakeCone(gp_Ax2(P(x,y,z),gp_Dir(*Z)),r,R,h).Shape()

def display_tray(setpart,nut,nut_z):
 # Leave the driver components and ribbon socket in the open center.
 # Only the four corner lands touch the board.
 tray=rounded(-9,-17.3,18,29,72.8,4.55,2)
 tray=cut(tray,box(-3.7,-18,17,23.7,68.1,24))
 tray=cut(tray,box(0,68,21.5,20,74,24))
 # U-shaped cable guard. The shell closes its top, and the mouth toward
 # the lock stays open for endwise plug insertion with the tray removed.
 tray=join(tray,box(-4.5,-17.3,18,-.65,-7.55,22.55))
 tray=join(tray,box(20.65,-17.3,18,24.5,-7.55,22.55))
 tray=join(tray,box(-2.8,-27,16.4,22.8,-7.55,17.6))
 for a,b in [(-2.8,-.65),(20.65,22.8)]:
  tray=join(tray,box(a,-27,17.5,b,-7.55,22.55))
 # M2 x 6, 1.6 mm tap drills. Threads use their pilot diameter in the
 # engaged section only. The 2 mm smooth shank passes through the PCB.
 seat=panel_z+.04
 for i,(x,y) in enumerate(holes,1):
  tray=join(tray,cyl((x,y,22.45),Z,2.25,pcb_z-22.45))
  tray=cut(tray,cyl((x,y,17),Z,.8,7))
  screw=cyl((x,y,seat-6),Z,.8,6)
  screw=join(screw,cyl((x,y,pcb_z),Z,1,seat-pcb_z))
  screw=join(screw,cyl((x,y,seat),Z,1.9,.45))
  screw=join(screw,taper(x,y,seat+.45,1.9,1.12,.65))
  screw=cut(screw,hexagon((x,y,seat+.35),Z,1.3,1))
  setpart('DisplayScrew'+str(i),simplify(screw),f'M2 × 6 mm display screw {i}',
          'Low button head, Ø3.8 × 1.1 mm. Seat against the PCB corner before fitting the tray inside the lid.',steel)
 # Join the stepped ears below the PCB plane. Their outer faces bear on
 # the lid underside at Z24.8, without squeezing the display glass.
 for i,(x,y) in enumerate(ears,1):
  a,b=(x-3.45,-6) if x<0 else (26,x+3.45)
  ear=rounded(a,y-4,21,b,y+4,3.8,1.6)
  ear=cut(ear,box(-9.65,y-5,22.55,29.65,y+5,25))
  tray=join(tray,ear)
  tray=cut(tray,cyl((x,y,20),Z,1.4,6))
  tray=cut(tray,taper(x,y,20.9,2.6,1.4,1.2))
  screw=join(cyl((x,y,21),Z,1.25,8),taper(x,y,21,2.5,1.25,1.25))
  screw=cut(screw,hexagon((x,y,20.9),Z,1.5,1.05))
  setpart('DisplayTrackScrew'+str(i),simplify(screw),f'M2.5 × 8 mm tray screw {i}',
          'Fit from inside through the countersunk ear and existing lid slot. Overall length includes the flat head.',steel)
  setpart('DisplayTrackNut'+str(i),nut(x,y,nut_z),f'Tray · M2.5 track nut {i}',
          'Hold the screw from inside. Start the nut in the outer groove and center the image before tightening.',[.93,.62,.16])
 setpart('DisplayTray',simplify(tray),'E-paper tray · covered cable exit',
         'Tap the four Ø1.6 mm pilots M2 × 0.4. Four countersunk ears use the existing M2.5 nut tracks. The plug slides into the channel from the lock end.',[.18,.42,.49])

def display_parts(setpart):
 def module(name,s,title,role,color):
  setpart('Display'+name,simplify(s),title,role,color,purchasedModule='Waveshare12956')
 pcb=rounded(-9,-17,pcb_z,29,72.5,1.6,2)
 pcb=cut(pcb,box(2,70.9,22,18.5,73,25))
 for x,y in holes:
  pcb=join(pcb,cyl((x,y,panel_z),Z,1.85,.04))
  pcb=cut(pcb,cyl((x,y,22.9),Z,1,2))
 module('EPaper29',pcb,'Waveshare 12956 · 2.9″ SPI module',
        '89.5 × 38 mm driver board. Fasten the four corners to the tray with M2 × 6 mm low button heads.',[.025,.20,.43])
 glass=box(-8.35,-11.75,panel_z,28.35,67.25,face_z)
 x,y,u,v=active
 pixels=box(x,y,face_z-.04,u,v,face_z)
 module('Glass',cut(glass,pixels),'E-paper glass · 79 × 36.7 × 1.05 mm',
        'Face outward. The tray supports the board at the corners. Keep pressure off the glass.',[.68,.73,.68])
 module('Active',pixels,'Black and white · 296 × 128 pixels',
        '66.89 × 29.05 mm active area in portrait. The viewer simulates the lock state.',[.94,.945,.91])
 module('EndSeal',box(-8.15,61.1,face_z,28.15,67.25,face_z+.05),
        'Panel end seal','Keep pressure off the ribbon bond.',[.96,.97,.94])
 axis=(3.75,71.25,23.75)
 ring=cut(cyl(axis,X,1.6,12.5),cyl(axis,X,1.5,12.5))
 bend=common(ring,box(3,71.25,21,17,73,26))
 flex=join(bend,box(3.75,67.25,25.25,16.25,71.25,25.35))
 flex=join(flex,box(3.75,66.4,22.15,16.25,71.25,22.25))
 module('Flex',flex,'Folded panel ribbon','The 12.5 mm flex wraps around the notched end, opposite the SPI cable. Check the actual fold before seating.',[.88,.47,.085])
 socket=cut(box(1,63.4,21.2,19,67.5,pcb_z),box(3.5,66.3,22.1,16.5,68,22.3))
 module('FlexSocket',socket,'Ribbon socket','Rear socket clearance estimate. Leave the factory ribbon connected.',[.88,.87,.79])
 module('BackReserve',box(-3,-7,18.6,23,63,pcb_z),'Driver component clearance',
        'Allow 4.4 mm behind the board. This volume reserves space for the electronics.',[.075,.18,.28])
 header=box(.05,-17,18,19.95,-9,pcb_z)
 header=cut(header,box(1.2,-17.5,18.3,18.8,-11,22.1))
 for i in range(8):
  x=3+2*i
  header=join(header,box(x-.25,-15.8,19.9,x+.25,-11,20.4))
  header=join(header,box(x-.25,-9,22.65,x+.25,-7.6,pcb_z))
 module('SPIConnector',header,'8-pin SPI socket · side entry','The cable exits toward the lock. Verify the header and cable dimensions on the supplied board.',[.92,.91,.84])
 plug=box(1.5,-22.6,18.5,18.5,-11.35,21.9)
 for i in range(8):
  x=3+2*i
  plug=cut(plug,box(x-.4,-23,19.75,x+.4,-11,20.55))
 module('SPIPlug',plug,'8-wire SPI cable plug','Insert through the tray channel before installing the tray and perfboard.',[.81,.82,.77])
 module('SPICable',box(2.4,-29.5,19.55,17.6,-22.6,20.8),'SPI cable · covered exit',
        'Envelope of the first section of the eight leads. Route the remaining cable inside, clear of the drive.',[.24,.27,.29])

"""Recessed Waveshare 12956 and two independent display strips, in mm.

The panel, connector and cable are fit envelopes. Check the real module
against the seat, M2 holes and mask before printing the complete lid.
"""
from revise import (X, Z, box, cyl, join, cut, common, hexagon, gp_Ax2, gp_Dir,
                    P, BRepPrimAPI_MakeCone, BRepBuilderAPI_MakePolygon)
from OCP.ShapeUpgrade import ShapeUpgrade_UnifySameDomain
from OCP.BRepOffsetAPI import BRepOffsetAPI_ThruSections
from OCP.BRep import BRep_Builder
from OCP.TopoDS import TopoDS_Compound

pcb_z=23.0
panel_z=pcb_z+1.6
face_z=panel_z+1.05
mask_z=26.15
active=(-4.525,-8.75,24.525,58.14)
holes=[(x,y) for x in (-6.5,26.5) for y in (-14.5,70)]
# The outer axes coincide with the fixed 69 mm perfboard hole span.
track_pitch=69/4
track_axes=tuple(i*track_pitch for i in range(-2,3))
strip_axes=(track_axes[1],track_axes[4])
strip_names=('DisplayStripLower','DisplayStripUpper')
# Above the charger relief on the left, below the board stud on the right.
ears=[(x,y) for x,rows in zip(strip_axes,((-6,69),(-6,62))) for y in rows]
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

def display_strip(row):
 # One transverse strip per short edge. Keep the hardware numbered by
 # column so existing lid tracks and the four module holes are unchanged.
 corners=holes[row::2]
 bottom,web=19.8,22.55
 cy=(-4.4,70)[row]
 left,right=(p[0] for p in corners)
 strip=box(left,cy-1.9,bottom,right,cy+1.9,web)
 if row:
  # Lower the middle below the flex tail. The short right return
  # reaches its offset track screw without crossing the board stud.
  strip=cut(strip,box(0,67,21.4,20,73,23))
 else:
  # Leave the plug end open. Two 1.2 mm ribs span the bare PCB.
  slot=box(0,cy-.7,19,20,cy+.7,23)
  for x in (0,20):slot=join(slot,cyl((x,cy,19),Z,.7,4))
  strip=cut(strip,slot)
 for (x,y),(sx,sy) in zip(corners,ears[row::2]):
  lo,hi=min(y,cy,sy),max(y,cy,sy)
  strip=join(strip,box(x-1.7,lo,bottom,x+1.7,hi,web))
  for end in (lo,hi):strip=join(strip,cyl((x,end,bottom),Z,1.9,web-bottom))
  strip=join(strip,cyl((x,y,bottom),Z,2.4,pcb_z-bottom))
  # A wide round foot carries the M2.5 clamp load onto both sides of
  # the 3 mm lid slot. Step down 0.45 mm clear of the PCB underside.
  lo,hi=sorted((x,sx))
  arm=box(lo,sy-2.45,bottom,hi,sy+2.45,web)
  foot=cyl((sx,sy,bottom),Z,3.8,24.8-bottom)
  if sx<left:
   foot=join(foot,box(sx,sy-2.45,bottom,-9.65,sy+2.45,24.8))
  strip=join(strip,join(arm,foot))
  # The head sits in a short cylindrical recess followed by a 90° cone.
  strip=cut(strip,cyl((sx,sy,19),Z,2.65,1.9))
  strip=cut(strip,taper(sx,sy,20.9,2.6,1.4,1.2))
  strip=cut(strip,cyl((sx,sy,22),Z,1.4,3))
  strip=cut(strip,cyl((x,y,19),Z,.8,5))
 return simplify(strip)

def display_strips(setpart,nut,nut_z):
 for row,name in enumerate(strip_names):
  label=('Lower','Upper')[row]
  setpart(name,display_strip(row),label+' display strip',
          'PETG. Tap the two Ø1.6 mm pilots M2 × 0.4. Fit the rounded feet to the sliding tracks with M2.5 × 8 mm countersunk screws.',[1,.26,.045])
 # M2 x 6, 1.6 mm tap drills. Threads use their pilot diameter in the
 # engaged section only. The 2 mm smooth shank passes through the PCB.
 seat=panel_z+.04
 for i,(x,y) in enumerate(holes,1):
  screw=cyl((x,y,seat-6),Z,.8,6)
  screw=join(screw,cyl((x,y,pcb_z),Z,1,seat-pcb_z))
  screw=join(screw,cyl((x,y,seat),Z,1.9,.45))
  screw=join(screw,taper(x,y,seat+.45,1.9,1.12,.65))
  screw=cut(screw,hexagon((x,y,seat+.35),Z,1.3,1))
  setpart('DisplayScrew'+str(i),simplify(screw),f'M2 × 6 mm display screw {i}',
          'Low button head, Ø3.8 × 1.1 mm. Attach the PCB corner to the strip before fitting it inside the lid.',steel)
 for i,(x,y) in enumerate(ears,1):
  screw=join(cyl((x,y,21),Z,1.25,8),taper(x,y,21,2.5,1.25,1.25))
  screw=cut(screw,hexagon((x,y,20.9),Z,1.5,1.05))
  setpart('DisplayTrackScrew'+str(i),simplify(screw),f'M2.5 × 8 mm strip screw {i}',
          'Fit from inside through the countersunk foot and existing lid slot. Overall length includes the flat head.',steel)
  setpart('DisplayTrackNut'+str(i),nut(x,y,nut_z),f'Display strip · M2.5 track nut {i}',
          'Hold the screw from inside. Start the nut in the outer groove and center the image before tightening.',[.93,.62,.16])

tin=[.79,.81,.82]
gold=[.92,.63,.21]
housing=[.96,.935,.83]
graphite=[.15,.17,.19]

def rear_components(group):
 # Rear view: +Y points right, +X up, and the board surface is Z=23.
 # Positions estimated by registering the four holes in the supplied photo.
 # The V2 schematic identifies the packages, not their mechanical tolerances.
 def chip(items,x,y,length,width,height,color,cap=.43):
  a,b=x-width/2,x+width/2
  l,r=y-length/2,y+length/2
  items.extend([(box(a,l,pcb_z-height,b,l+cap,pcb_z),tin),
                (box(a,l+cap,pcb_z-height+.025,b,r-cap,pcb_z-.025),color),
                (box(a,r-cap,pcb_z-height,b,r,pcb_z),tin)])
 power=[]
 # L1 and the three discrete diodes, with exposed metal ends and bands.
 power.append((rounded(14.25,43.65,20.8,18.15,47.55,2.2,.42),[.28,.30,.32]))
 power.append((cyl((16.2,45.6,20.5),Z,1.58,.3),graphite))
 for x in (11.8,8.5,5.2):
  chip(power,x,46,5.5,1.65,1.32,[.08,.09,.11],1.15)
  power.append((box(x-.81,46.87,21.64,x+.81,47.22,21.705),[.59,.61,.62]))
 # Small three-lead switching package beside the first capacitor column.
 power.append((box(15.15,51.95,21.9,17.85,53.55,pcb_z),graphite))
 for x,y in ((15.58,51.1),(17.42,51.1),(16.5,53.55)):
  power.append((box(x-.23,y,22.58,x+.23,y+.85,pcb_z),tin))
 group('DriverPower',power,'E-paper power components',
       'Estimated positions of the inductor, three diodes and switching transistor near the ribbon end. Check the actual board revision.')
 bank=[]
 for y,count in ((53,6),(57.65,8)):
  for i in range(count):
   chip(bank,4.35+1.81*i,y,2.95,1.18,.88,[.69,.55,.38])
 group('DriverBank',bank,'E-paper capacitor banks',
       'Two rows of surface-mount parts beside the panel socket. Approximate package sizes for the fit preview.')
 link=[]
 chip(link,14.7,32.45,3.55,1.35,.61,graphite,.78)
 link.append((box(14.02,34.96,22.9,15.38,36.26,pcb_z),tin))
 group('DriverSelect',link,'BS · SPI selection link',
       'Small factory-fitted link and third pad. Confirm the legend on your board before wiring.')

def panel_socket(group):
 # 24 ways at 0.5 mm pitch. Leave the slot around the fitted flex open.
 body=cut(box(1.4,63.4,21.2,18.6,67.5,pcb_z),box(3.5,66.3,22.1,16.5,68,22.3))
 parts=[(body,housing),(box(2.4,66.56,20.96,17.6,67.45,21.2),graphite)]
 for x in (1.45,17.45):
  parts.append((box(x,64.35,20.98,x+1.1,66.5,21.2),tin))
 for i in range(24):
  x=4.25+.5*i
  parts.append((box(x-.135,61.96,22.62,x+.135,63.4,pcb_z),tin))
  parts.append((box(x-.13,67.5,22.12,x+.13,70.45,22.15),gold))
 group('FlexSocket',parts,'Panel socket · 24 contacts',
       'Rear ribbon connector with lock bar. Leave the factory flex connected. Confirm the fold before seating the board.')

def spi_connection(group):
 # Retain the side-entry mating space and the original plug insertion axis.
 body=cut(box(.05,-17,18,19.95,-9,pcb_z),box(1.2,-17.5,18.3,18.8,-11,22.1))
 for x in (2,15.6):
  body=cut(body,box(x,-18,17.9,x+2.4,-12.9,18.4))
 contacts=[(body,housing)]
 plug=box(1.5,-22.6,18.5,18.5,-11.35,21.9)
 wires=[]
 colors=[[.79,.15,.13],[.12,.13,.15],[.14,.36,.78],[.95,.63,.13],
         [.93,.48,.12],[.19,.57,.34],[.93,.93,.91],[.54,.35,.64]]
 for i,color in enumerate(colors):
  x=3+2*i
  contacts.append((box(x-.25,-15.8,19.9,x+.25,-11,20.4),gold))
  contacts.append((box(x-.32,-9,22.65,x+.32,-7.3,pcb_z),tin))
  plug=cut(plug,box(x-.4,-23,19.75,x+.4,-11,20.55))
  plug=cut(plug,box(x-.5,-21.6,18.4,x+.5,-19.35,19.4))
  wires.append((cyl((x,-29.5,20.16),(0,1,0),.59,6.9),color))
 group('SPIConnector',contacts,'8-pin SPI socket · side entry',
       '2 mm pitch. The cable exits toward the lock. Check the supplied connector before assembly.')
 group('SPIPlug',[(plug,[.87,.86,.81])],'8-wire SPI cable plug',
       'Insert through the open end of the lower strip before installing the module and perfboard.')
 group('SPICable',wires,'SPI cable · eight leads',
       'First section of the leads. Route clear of the drive. Wire colors are illustrative. Follow the pin labels on your module.')

def display_parts(setpart):
 def module(name,s,title,role,color):
  setpart('Display'+name,simplify(s),title,role,color,purchasedModule='Waveshare12956')
 def group(name,pieces,title,role):
  # Keep the purchased subassembly selectable as a unit in FreeCAD and on the web.
  builder=BRep_Builder()
  shape=TopoDS_Compound()
  builder.MakeCompound(shape)
  for solid,_ in pieces:builder.Add(shape,solid)
  setpart('Display'+name,shape,title,role,purchasedModule='Waveshare12956',
          solid_colors=[rgb for _,rgb in pieces])
 pcb=rounded(-9,-17,pcb_z,29,72.5,1.6,2)
 pcb=cut(pcb,box(2,70.9,22,18.5,73,25))
 for x,y in holes:
  pcb=join(pcb,cyl((x,y,panel_z),Z,1.85,.04))
  pcb=cut(pcb,cyl((x,y,22.9),Z,1,2))
 module('EPaper29',pcb,'Waveshare 12956 · 2.9″ SPI module',
        '89.5 × 38 mm driver board. Fasten both strips at the four corners with M2 × 6 mm low button heads.',[.035,.30,.545])
 glass=box(-8.35,-11.75,panel_z,28.35,67.25,face_z)
 x,y,u,v=active
 pixels=box(x,y,face_z-.04,u,v,face_z)
 module('Glass',cut(glass,pixels),'E-paper glass · 79 × 36.7 × 1.05 mm',
        'Face outward. The strips support the board at the corners. Keep pressure off the glass.',[.68,.73,.68])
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
 rear_components(group)
 panel_socket(group)
 spi_connection(group)

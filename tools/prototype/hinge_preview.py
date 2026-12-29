"""Run after hinge_test.py to embed the exact print meshes for offline viewing."""
from pathlib import Path
import struct,json
from hinge_layout import layout

folder=Path('output/cad/prototype/hinge-test')
kits={}
for size in ('Stopper','Short','Long'):
 kit=kits[size]=[]
 for name,dx,dy in layout(size):
  raw=(folder/size/(name+'.stl')).read_bytes()
  ids={}
  faces=[]
  for row in struct.iter_unpack('<12fH',raw[84:]):
   faces.append([ids.setdefault(tuple(round(v,5) for v in row[k:k+3]),len(ids)) for k in (3,6,9)])
  axes=list(zip(*ids))
  kit.append(dict(name=name,offset=[dx,dy],vertices=list(ids),faces=faces,bounds=list(map(min,axes))+list(map(max,axes))))
Path('design/versions/prototype-hinges.js').write_text('window.hingeKits='+json.dumps(kits,separators=(',',':'))+';\n')

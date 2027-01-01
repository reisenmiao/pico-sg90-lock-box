"""Render the motor guide directly from the assembled viewer meshes.
Run from the repository root with FreeCAD's Python on Windows after tracks.py
and before pack_drive.py. Requires NumPy, Pillow and the Segoe UI fonts.
"""
from pathlib import Path
import json
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from math import cos, sin, radians
parts=json.loads(Path('design/versions/prototype-tracks.js').read_text(encoding="utf-8").split('=',1)[1].strip().rstrip(';'))['updates']
base=json.loads(Path('design/versions/prototype-m25.js').read_text(encoding="utf-8").split('=',1)[1].strip().rstrip(';'))
parts['MotorOutputShaft']=next(p for p in base['parts'] if p['name']=='MotorOutputShaft')
out=Path('output/cad/prototype/motor-tail')
S=2
W,H=1280,790
canvas=Image.new("RGB",(W*S,H*S),"#f6f7f8")
draw=ImageDraw.Draw(canvas)


def text(x,y,msg,sz,b=False,color='#142d39'):
    font=ImageFont.truetype("C:/Windows/Fonts/segoeui"+("b" if b else "")+".ttf",sz*S)
    draw.text((x*S,y*S),msg,font=font,fill=color,anchor="ls")


def line(x,y,X,Y):
    draw.line((x*S,y*S,X*S,Y*S),fill='#cdd7db',width=S)


def render(keys,cx,cy,width,height,yaw,pitch):
    u,v=map(radians,(yaw,pitch))
    right=np.array([cos(u),sin(u),0])
    eye=np.array([sin(u)*cos(v),-cos(u)*cos(v),sin(v)])
    R=np.array([right,np.cross(right,eye),-eye])
    verts=[np.array(parts[k]['vertices'])@R.T for k in keys]
    trans=np.vstack(verts)
    scale=min(width/np.ptp(trans[:,0]),height/np.ptp(trans[:,1]))
    ofs=[cx*S,cy*S]-(trans[:,:2].max(0)+trans[:,:2].min(0))*.5*S*scale
    lo=np.maximum([0,0],(trans[:,:2].min(0)*S*scale+ofs-1).astype(int))
    hi=np.minimum([W*S,H*S],(trans[:,:2].max(0)*S*scale+ofs+3).astype(int))
    shape=tuple((hi-lo)[::-1])
    zbuf=np.full(shape,1e3)
    pic=np.zeros(shape+(4,),dtype=np.uint8)
    for k,v in zip(keys,verts):
        p=parts[k]
        faces=np.array(p['faces'])
        cv=np.array(p['colors']) if 'colors' in p else np.tile(p['color'],(len(faces),1))
        pts=v[faces]
        normals=np.cross(pts[:,1]-pts[:,0],pts[:,2]-pts[:,0])
        norms=np.linalg.norm(normals,axis=1)
        normals/=np.maximum(norms,1e-10)[:,None]
        shade=.58+.51*np.clip(normals@[-.32,-.53,-.79],0,1)+.14*np.clip(normals@[.8,.5,-.4],0,1)
        rgb=np.clip((cv*shade[:,None]+.025)*255,0,255).astype(np.uint8)
        pts[:,:,:2]=pts[:,:,:2]*scale*S+ofs-lo
        for i,t in enumerate(pts):
            if normals[i,2]>=-1e-6: continue
            x0,y0=np.floor(t[:,:2].min(0)).astype(int)
            x1,y1=np.ceil(t[:,:2].max(0)).astype(int)+1
            yy,xx=np.ogrid[y0:y1,x0:x1]
            a,b,d=t
            D=(b[1]-d[1])*(a[0]-d[0])+(d[0]-b[0])*(a[1]-d[1])
            if abs(D)<1e-9:continue
            u=((b[1]-d[1])*(xx-d[0])+(d[0]-b[0])*(yy-d[1]))/D
            w=((d[1]-a[1])*(xx-d[0])+(a[0]-d[0])*(yy-d[1]))/D
            z=(a[2]-d[2])*u+(b[2]-d[2])*w+d[2]
            sub=zbuf[y0:y1,x0:x1]
            m=(u>=-1e-6)&(w>=-1e-6)&(u+w<=1.000001)&(z<sub)
            sub[m]=z[m]
            pic[y0:y1,x0:x1][m]=[*rgb[i],255]
    img=Image.fromarray(pic)
    shadow=Image.new('L',canvas.size,0)
    shadow.paste(img.getchannel('A').point(lambda a:a*.17),tuple(lo+[0,4*S]))
    canvas.paste('#253449',mask=shadow.filter(ImageFilter.GaussianBlur(radius=4*S)))
    canvas.paste(img,tuple(lo),img)


if __name__ == "__main__":
    out.mkdir(parents=True, exist_ok=True)
    text(40,40,'SLIDELOCK  15     /     FIT0302     /     R1',16,True,'#42636f')
    text(38,88,'Removable motor connection',38,True)
    text(967,86,'JST-PH    /    2 pins    /    2.0 mm pitch',16,True,'#42636f')
    line(40,116,1240,116)
    line(686,142,686,748)
    motor=['MotorBody','MotorOutputShaft','MotorTailPCB']
    text(42,161,'Controller to motor',23,True)
    text(42,190,'AOUT1 and AOUT2 connect through a pin-for-pin cable.',18,False,'#506b76')
    render(motor+['ElectronicsMotorPH','PHMotorHarness'],354,474,584,510,19,62)
    text(44,757,'10 × 13.5 mm controller adapter     /     Two PHR-2 plugs',17,True,'#506b76')
    text(724,161,'FIT0302 with side-entry socket',23,True)
    text(724,190,'The rear board slides over the two tabs and bearing boss.',17,False,'#506b76')
    render(motor,978,321,478,222,127,33)
    line(724,461,1240,461)
    text(724,508,'Motor terminal board',23,True)
    text(724,538,'8.4 × 24.5 × 0.8 mm    /    C4 100 nF    /    S2B-PH-K-S',17,False,'#506b76')
    render(['MotorTailPCB'],981,649,481,174,90,12)
    canvas.resize((W,H),Image.Resampling.LANCZOS).save(out/'SlideLock-Motor-Drive.png')

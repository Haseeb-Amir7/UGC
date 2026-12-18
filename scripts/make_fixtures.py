"""Generates synthetic product photos for automated tests (no real brands)."""
from PIL import Image, ImageDraw, ImageFilter, ImageFont
import numpy as np
F="/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"; R="/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"
def studio(w,h,c1,c2):
    y=np.linspace(0,1,h)[:,None,None]; a=np.array(c1)[None,None,:]; b=np.array(c2)[None,None,:]
    return Image.fromarray(np.repeat((a*(1-y)+b*y),w,axis=1).astype(np.uint8),"RGB")
def shadow(img,box,blur=40,alpha=120):
    sh=Image.new("L",img.size,0); ImageDraw.Draw(sh).ellipse(box,fill=alpha); sh=sh.filter(ImageFilter.GaussianBlur(blur))
    img.paste((0,0,0),mask=sh)
def cyl_shade(draw,x0,y0,x1,y1,base,r=0):
    for i,x in enumerate(range(x0,x1)):
        t=(x-x0)/(x1-x0); f=0.65+0.55*np.sin(np.pi*min(1,t*1.1)); f=min(f,1.15)
        col=tuple(int(min(255,c*f)) for c in base); draw.line([(x,y0),(x,y1)],fill=col)
# 1 serum bottle
im=studio(1600,1600,(244,242,238),(222,219,214)); shadow(im,(560,1330,1040,1420))
d=ImageDraw.Draw(im)
body=Image.new("RGBA",(1600,1600),(0,0,0,0)); bd=ImageDraw.Draw(body)
cyl_shade(bd,600,620,1000,1380,(176,98,32)); m=Image.new("L",(1600,1600),0); ImageDraw.Draw(m).rounded_rectangle((600,620,1000,1380),60,fill=255)
im.paste(body,mask=Image.composite(body.getchannel("A"),Image.new("L",(1600,1600),0),m))
d.rounded_rectangle((740,520,860,630),12,fill=(30,30,32)); cyl=Image.new("RGBA",(1600,1600)); cyl_shade(ImageDraw.Draw(cyl),700,300,900,530,(28,28,30))
mm=Image.new("L",(1600,1600),0); ImageDraw.Draw(mm).rounded_rectangle((700,300,900,530),90,fill=255); im.paste(cyl,mask=mm)
d.rounded_rectangle((640,800,960,1180),10,fill=(250,246,238))
d.text((800,880),"LUMA",font=ImageFont.truetype(F,84),fill=(40,30,24),anchor="mm")
d.text((800,975),"GLOW SERUM",font=ImageFont.truetype(F,38),fill=(176,98,32),anchor="mm")
d.text((800,1050),"Vitamin C + Niacinamide",font=ImageFont.truetype(R,26),fill=(90,80,70),anchor="mm")
d.text((800,1120),"30 ml",font=ImageFont.truetype(R,26),fill=(90,80,70),anchor="mm")
im.save("fixtures/serum.jpg",quality=92)
# 2 water bottle
im=studio(1400,1800,(235,226,210),(214,202,184)); shadow(im,(470,1600,930,1690)); d=ImageDraw.Draw(im)
b=Image.new("RGBA",im.size); cyl_shade(ImageDraw.Draw(b),480,420,920,1640,(38,72,64)); mk=Image.new("L",im.size,0); ImageDraw.Draw(mk).rounded_rectangle((480,420,920,1640),110,fill=255); im.paste(b,mask=mk)
c=Image.new("RGBA",im.size); cyl_shade(ImageDraw.Draw(c),560,200,840,440,(200,200,196)); mk=Image.new("L",im.size,0); ImageDraw.Draw(mk).rounded_rectangle((560,200,840,440),40,fill=255); im.paste(c,mask=mk)
d.ellipse((630,150,770,250),outline=(200,200,196),width=22)
d.text((700,950),"HYDRO",font=ImageFont.truetype(F,96),fill=(236,230,214),anchor="mm")
d.text((700,1050),"CORE",font=ImageFont.truetype(F,96),fill=(236,184,96),anchor="mm")
d.text((700,1160),"24H COLD · 12H HOT",font=ImageFont.truetype(R,34),fill=(220,214,200),anchor="mm")
im.save("fixtures/bottle.jpg",quality=92)
# 3 transparent PNG (sneaker-like shape)
im=Image.new("RGBA",(1600,1000),(0,0,0,0)); d=ImageDraw.Draw(im)
d.polygon([(150,700),(260,430),(560,400),(760,520),(1150,560),(1420,690),(1440,800),(160,820)],fill=(245,245,248,255))
d.polygon([(150,800),(1440,800),(1430,880),(170,880)],fill=(225,80,60,255))
for i in range(6): d.line([(560+i*60,450+i*8),(600+i*60,560+i*8)],fill=(60,60,70,255),width=10)
d.text((900,680),"STRIDE",font=ImageFont.truetype(F,90),fill=(225,80,60,255),anchor="mm")
im.save("fixtures/sneaker.png")
print("ok")

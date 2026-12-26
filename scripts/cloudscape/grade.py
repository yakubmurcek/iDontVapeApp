"""Colours the raw renders for each light and cuts them to size. Usage: grade.py <renders> <out>"""
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
src,out=sys.argv[1:3]
h=lambda s:np.array([int(s[i:i+2],16) for i in(1,3,5)],float)
G={'dawn':['#B499D3','#E8BCD5','#FFDCCB','#FFF7EE'],'day':['#84B4EC','#B8D9F8','#E6F3FE','#FFFFFF'],'dusk':['#9A84D2','#C69AD8','#F6BACF','#FFEADF'],'night':['#0A1140','#1B2A70','#3A4FA6','#8296E0']}
K=.78
# x, y, radius, colour, strength
GLOW={'dawn':[(.95,.2,.6,'#FFD9C2',.6),(.05,.55,.7,'#E3C6F2',.6),(.9,.85,.7,'#FFE3D2',.6)],
'day':[(.95,.22,.6,'#D8ECFF',.6),(.02,.5,.65,'#CFC8FA',.5),(.98,.72,.6,'#F6D6EC',.55),(.1,.95,.6,'#C6E6FF',.6)],
'dusk':[(.95,.2,.6,'#EDB6D8',.55),(.02,.55,.7,'#B9A5EC',.6),(.95,.8,.7,'#FFCFC4',.6)],
'night':[(.95,.18,.6,'#26357F',.6),(.02,.5,.65,'#33296F',.6),(.98,.75,.6,'#1D4076',.55),(.1,.98,.6,'#2B2A78',.5)]}
def grade(a,l,lo=None,hi=None):
    c,al=a[...,:3],a[...,3:]/255
    y=c@np.array([.3,.59,.11]);m=al[...,0]>.6
    lo,hi=np.percentile(y[m],[1.5,99.2])
    t=np.clip((y-lo)/(hi-lo),0,1);t=t*t*(3-2*t)*.55+t*.45
    g=np.array([h(x) for x in G[l]]);xs=[0,.36,.74,1]
    d=np.stack([np.interp(t,xs,g[:,i]) for i in range(3)],-1)
    return np.concatenate([d*K+c*(1-K),a[...,3:]],-1)
def smooth(a,r=7):
    al=a[...,3:]/255;f=lambda x:np.dstack([gaussian_filter(x[...,i],r) for i in range(x.shape[2])])
    w=f(al);return np.concatenate([f(a[...,:3]*al)/np.maximum(w,1e-3),f(a[...,3:])],-1)
op=lambda n:Image.open(f'{src}/{n}.png').convert('RGBA')
for l in G:
    a=np.asarray(op('air-'+l),float);s=np.asarray(op('skyonly-'+l),float)[...,:3]
    g=grade(a,l);al=g[...,3:]/255
    H=a.shape[0];
    # where the field meets the sky: a band of light mist, so there is no cut-out edge
    yy=np.arange(H)[:,None,None]/H;mist=np.exp(-((yy-.385)/.045)**2)*.62
    im=g[...,:3]*al+s*(1-al);im=im*(1-mist)+h(G[l][2])*mist
    rng=np.random.default_rng(3);im=im+rng.normal(0,1.6,im.shape[:2])[...,None]
    # Words lie on this picture, so no cloud keeps an edge: it melts into large soft
    # light, with a little colour of its own for the glass to pick up.
    im=np.asarray(Image.fromarray(np.clip(im,0,255).astype('uint8')).resize((450,974),Image.LANCZOS),float)
    im=np.dstack([gaussian_filter(im[...,i],46,mode='nearest') for i in range(3)])
    yy,xx=np.mgrid[0:974,0:450];yy=yy/974;xx=xx/450
    for (cx,cy,r,col,a) in GLOW[l]:
        w=(a*np.exp(-(((xx-cx)/r)**2+((yy-cy)*2.16/r)**2)))[...,None];im=im*(1-w)+h(col)*w
    im+=np.random.default_rng(3).normal(0,.7,im.shape) # no bands
    Image.fromarray(np.clip(im,0,255).astype('uint8')).save(f'{out}/air-{l}.webp',quality=92,method=6)
    b=smooth(grade(np.asarray(op(f'bank-{l}'),float),l));hh,ww=b.shape[:2]
    f=np.clip((1-np.arange(hh)/hh)/.42,0,1);k=b.copy();k[...,3]*=(f*f*(3-2*f))[:,None]
    Image.fromarray(np.clip(k,0,255).astype('uint8')).resize((1200,560),Image.LANCZOS).save(f'{out}/bank-{l}.webp',quality=86,method=6)

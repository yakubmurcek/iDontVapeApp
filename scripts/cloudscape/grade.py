"""Colours the raw renders for each light and cuts them to size. Usage: grade.py <renders> <out>"""
import sys,numpy as np
from PIL import Image
src,out=sys.argv[1:3]
h=lambda s:np.array([int(s[i:i+2],16) for i in(1,3,5)],float)
G={'dawn':['#B499D3','#E8BCD5','#FFDCCB','#FFF7EE'],'day':['#84B4EC','#B8D9F8','#E6F3FE','#FFFFFF'],'dusk':['#9A84D2','#C69AD8','#F6BACF','#FFEADF'],'night':['#0A1140','#1B2A70','#3A4FA6','#8296E0']}
K=.78
def grade(a,l,lo=None,hi=None):
    c,al=a[...,:3],a[...,3:]/255
    y=c@np.array([.3,.59,.11]);m=al[...,0]>.6
    lo,hi=np.percentile(y[m],[1.5,99.2])
    t=np.clip((y-lo)/(hi-lo),0,1);t=t*t*(3-2*t)*.55+t*.45
    g=np.array([h(x) for x in G[l]]);xs=[0,.36,.74,1]
    d=np.stack([np.interp(t,xs,g[:,i]) for i in range(3)],-1)
    return np.concatenate([d*K+c*(1-K),a[...,3:]],-1)
op=lambda n:Image.open(f'{src}/{n}.png').convert('RGBA')
for l in G:
    a=np.asarray(op('air-'+l),float);s=np.asarray(op('skyonly-'+l),float)[...,:3]
    g=grade(a,l);al=g[...,3:]/255
    H=a.shape[0];
    # where the field meets the sky: a band of light mist, so there is no cut-out edge
    yy=np.arange(H)[:,None,None]/H;mist=np.exp(-((yy-.385)/.045)**2)*.62
    im=g[...,:3]*al+s*(1-al);im=im*(1-mist)+h(G[l][2])*mist
    rng=np.random.default_rng(3);im=im+rng.normal(0,1.6,im.shape[:2])[...,None]
    Image.fromarray(np.clip(im,0,255).astype('uint8')).resize((900,1948),Image.LANCZOS).save(f'{out}/air-{l}.webp',quality=86,method=6)
    b=grade(np.asarray(op(f'bank-{l}'),float),l);hh,ww=b.shape[:2]
    f=np.clip((1-np.arange(hh)/hh)/.42,0,1);k=b.copy();k[...,3]*=(f*f*(3-2*f))[:,None]
    Image.fromarray(np.clip(k,0,255).astype('uint8')).resize((1200,560),Image.LANCZOS).save(f'{out}/bank-{l}.webp',quality=86,method=6)
    # One small cloud, cut from the middle of the bank with soft sides and foot.
    q=b[int(hh*.38):int(hh*.86),int(ww*.2):int(ww*.68)].copy();qh,qw=q.shape[:2]
    X=np.abs(np.linspace(-1,1,qw));Y=np.linspace(0,1,qh);sm=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1))
    q[...,3]*=sm((1-X)/.5)[None,:]*sm((1-Y)/.55)[:,None]
    Image.fromarray(np.clip(q,0,255).astype('uint8')).resize((560,int(560*qh/qw)),Image.LANCZOS).save(f'{out}/puff-{l}.webp',quality=86,method=6)

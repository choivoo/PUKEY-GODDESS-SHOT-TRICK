"""Independent spell modules. Each returns additive light layers; every origin is a tracked wand tip in output pixels."""
import numpy as np,cv2,math
from Engine.core import *
SP=CFG["spells"]
def MagicBeam(W,H,A,B,t,name="expelliarmus",wB=None,head=1.,tail=0.,U=1.,seed=0.,gain=1.,scale=.5):
    c=SP[name]; w=c["width"]*U; return up(gl().draw("beam",W,H,scale,A=A,B=B,t=t,col=c["color"],hot=c["hot"],wA=w,wB=(wB or 1)*w,amp=c["turbulence"],head=head,tail=tail,seed=seed)[0][...,:3],W,H)*gain
def Orb(W,H,c,r,col,hot,g=1.):
    x0,x1,y0,y1=[int(v) for v in (max(0,c[0]-r*7),min(W,c[0]+r*7),max(0,c[1]-r*7),min(H,c[1]+r*7))]; o=np.zeros((H,W,3),F)
    if x1<=x0 or y1<=y0: return o
    yy,xx=np.mgrid[y0:y1,x0:x1].astype(F); d=np.hypot(xx-c[0],yy-c[1])/r; fo=np.clip(1-d/7,0,1)**2; o[y0:y1,x0:x1]=(np.exp(-d*d*1.4)*4)[...,None]*np.asarray(hot,F)+(fo*.9/(1+d*d*1.3))[...,None]*np.asarray(col,F); return o*g
def Lightning(W,H,segs,t,col=None,hot=None,U=1.,width=2.2,branches=None,rough=.2,rate=None,seed=0,gain=1.):
    c=SP["lightning"]; r=rate or c["rate"]; k=int(t*r); f=1-.55*((t*r)%1); m=lightning(W,H,segs,k*17+seed,branches if branches is not None else c["branches"],width*U,rough); return glow_line(m,col or c["color"],hot or c["hot"],W)*f*gain
def Fire(W,H,C,t,U=1.,power=None,R0=None,H0=3.2,flare=.30,scale=.36,tint=(1,1,1)):
    c=SP["firestorm"]; a,b=gl().draw("fire",W,H,scale,C=C,R0=(R0 or c["radius"])*U,power=power if power is not None else c["power"],spin=c["spin"],flare=flare,H=H0,t=t,tint=tint); return up(cv2.GaussianBlur(a,(0,0),.9),W,H),up(cv2.GaussianBlur(b,(0,0),.9),W,H)
def Smoke(W,H,C,t,R0,mode=1,dens=1.,colA=(.05,.06,.07),colB=(.008,.01,.012),L=(0,0),lcol=(0,0,0),lrad=400,twist=2.2,seed=0.,scale=.35):
    return up(gl().draw("smoke",W,H,scale,C=C,R0=R0,mode=mode,dens=dens,colA=colA,colB=colB,L=L,lcol=lcol,lrad=lrad,twist=twist,t=t,seed=seed)[0],W,H)
def Shield(W,H,C,R0,t,on,hits=(),col=None,hot=None,ang=0.,gain=1.,scale=.75):
    c=SP["protego"]; h=[(0,0,0,0)]*6
    for i,(p,t0,s) in enumerate(hits[:6]):
        if t>=t0: h[i]=(p[0],p[1],t-t0,s)
    o=up(gl().draw("shield",W,H,scale,C=C,R0=R0,on=on,ang=ang,t=t,col=col or c["color"],hot=hot or c["hot"],hit=h)[0],W,H); return o[...,:3]*gain
def WaterSphere(I,C,R0,t,L=(0,0),lcol=(1,1,1),scale=.7):
    if R0<1: return I
    H,W=I.shape[:2]; o=up(gl().draw("water",W,H,scale,C=C,R0=R0,t=t,L=L)[0],W,H); a=o[...,3:4]; Y,X=np.mgrid[0:H,0:W].astype(F); r=cv2.remap(I,X+o[...,0]*R0*1.5,Y+o[...,1]*R0*1.5,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
    hl=o[...,2:3]; return I*(1-a)+a*(r*V(.55,.85,1.05)*1.25+V(.01,.035,.06)+hl*V(.55,.85,1.15)*(.45+.55*np.asarray(lcol,F)))
_st={}
def Stag(W,H,view,ph,cx,cy,h,dis=0.,t=0.,U=1.):
    """composite the Blender patronus frames: rim, inner mist, dissolving trail"""
    c=SP["patronum"]; f=ph%18; a=int(f); w=f-a
    def g(i):
        k=(view,i%18)
        if k not in _st: _st[k]=cv2.imread(f"{ROOT}/Scenes/stag/{view}_{i%18:02d}.png",-1).astype(F)/255
        return _st[k]
    m=g(a)*(1-w)+g(a+1)*w; e=m[...,0]*m[...,3]; al=m[...,3]; k=h/760.; M=np.array([[k,0,cx-420*k],[0,k,cy-380*k]],F)
    E=cv2.warpAffine(e,M,(W,H),flags=cv2.INTER_AREA if k<1 else cv2.INTER_LINEAR); A=cv2.warpAffine(al,M,(W,H))
    n=up(gl().draw("smoke",W,H,.3,C=(cx,cy),R0=h*.75,mode=1.,dens=1.,colA=(1,1,1),colB=(.1,.1,.1),L=(0,0),lcol=(0,0,0),lrad=1.,twist=.6,t=t*1.6,seed=3.)[0][...,:1],W,H)[...,None]
    if dis>0: E=E*np.clip((n[...,0]+.55-dis*1.6)*3,0,1); A=A*np.clip((n[...,0]+.55-dis*1.6)*3,0,1)
    s=cv2.resize(E,(W//4,H//4),interpolation=cv2.INTER_AREA); au=cv2.resize(cv2.GaussianBlur(s,(0,0),max(1.,h*.012)),(W,H)); tr=cv2.resize(cv2.blur(np.roll(s,int(-h*.03),1),(max(3,int(h*.11)),3)),(W,H)); au2=cv2.resize(cv2.GaussianBlur(s,(0,0),max(1.,h*.04)),(W,H))
    col=np.asarray(c["color"],F); hot=np.asarray(c["hot"],F); return (E**1.35)[...,None]*hot*.95+A[...,None]*col*.07+au[...,None]*col*.42+(au2*.55+tr*.35)[...,None]*col*(.4+n)
def rays(I,c,g=.25,n=24):
    """radial light shafts from bright pixels"""
    H,W=I.shape[:2]; s=cv2.resize(I,(W//4,H//4),interpolation=cv2.INTER_AREA); s=np.clip(s-1.,0,3); a=s.copy(); c=(c[0]/4,c[1]/4)
    for i in range(1,n): k=1+i*.035; a+=cv2.warpAffine(s,np.array([[k,0,c[0]*(1-k)],[0,k,c[1]*(1-k)]],F),(W//4,H//4))*(1-i/n)
    return cv2.resize(a/n,(W,H))*g*2

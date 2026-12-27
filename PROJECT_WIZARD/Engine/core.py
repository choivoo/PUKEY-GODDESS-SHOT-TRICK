"""WIZARD VFX ENGINE core: GL shader layers, particles, lightning, clip source, relighting, compositor."""
import os,json,subprocess,math,functools
import numpy as np,cv2,moderngl
from numba import njit
from PIL import Image,ImageDraw,ImageFont
cv2.setNumThreads(1)
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NORM=os.environ.get("NORM",ROOT+"/Analysis/norm"); MATTE=os.environ.get("MATTE",ROOT+"/Masks")
CFG=json.load(open(ROOT+"/config.json"))
F=np.float32
def ss(a,b,x): x=min(max((x-a)/(b-a),0.),1.); return x*x*(3-2*x)
def lerp(a,b,t): return a+(b-a)*t
def V(*a): return np.array(a,F)

# ---------------------------------------------------------------- GLSL
class GL:
    def __init__(s):
        s.c=moderngl.create_standalone_context(backend="egl"); s.p={}; s.fb={}
        s.vb=s.c.buffer(np.array([-1,-1,1,-1,-1,1,1,1],"f4").tobytes()); s.common=open(ROOT+"/Shaders/common.glsl").read()
    def draw(s,name,W,H,scale,/,**u):
        """render shader at W*scale; returns list of HxWx4 float layers at reduced size"""
        w,h=int(W*scale)//2*2,int(H*scale)//2*2; n=2 if name=="fire" else 1
        if name not in s.p:
            pr=s.c.program(vertex_shader="#version 330\nin vec2 a;out vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0,1);}",fragment_shader=s.common+open(f"{ROOT}/Shaders/{name}.frag").read())
            s.p[name]=(pr,s.c.vertex_array(pr,[(s.vb,"2f","a")]))
        k=(w,h,n)
        if k not in s.fb: s.fb[k]=s.c.framebuffer([s.c.texture((w,h),4,dtype="f4") for _ in range(n)])
        fb=s.fb[k]; fb.use(); pr,va=s.p[name]; u.update(res=(W,H)); u.setdefault("seed",0.)
        for a,b in u.items():
            if a in pr: pr[a].value=[tuple(map(float,x)) for x in b] if isinstance(b,(list,)) and np.ndim(b)==2 else (tuple(map(float,b)) if np.ndim(b) else float(b))
        va.render(moderngl.TRIANGLE_STRIP); return [np.frombuffer(fb.read(components=4,attachment=i,dtype="f4"),F).reshape(h,w,4) for i in range(n)]
_gl=None
def gl():
    global _gl
    if _gl is None: _gl=GL()
    return _gl
def up(a,W,H): return cv2.resize(a,(W,H),interpolation=cv2.INTER_LINEAR)

# ---------------------------------------------------------------- ParticleSystem (stateless => any frame can be rendered on its own)
@njit(fastmath=True,cache=True)
def splat(img,X,Y,DX,DY,S,C):
    H,W,_=img.shape
    for i in range(X.shape[0]):
        l=math.hypot(DX[i],DY[i]); s=S[i]; n=min(40,int(l/max(s*.8,.6))+1); r=int(s*2.6)+1; g=1./(2*s*s); e=1./n**.75
        for k in range(n):
            f=k/n; x=X[i]-DX[i]*f; y=Y[i]-DY[i]*f; ix=int(x);iy=int(y)
            if ix<-r or iy<-r or ix>=W+r or iy>=H+r: continue
            for yy in range(max(0,iy-r),min(H,iy+r+1)):
                for xx in range(max(0,ix-r),min(W,ix+r+1)):
                    w=math.exp(-((xx-x)**2+(yy-y)**2)*g)*e
                    img[yy,xx,0]+=C[i,0]*w; img[yy,xx,1]+=C[i,1]*w; img[yy,xx,2]+=C[i,2]*w
class ParticleSystem:
    """emit(tb, rnd)->(pos Nx2, vel Nx2) evaluated at each particle's birth time tb"""
    def __init__(s,n,t0,t1,life,emit,col,size=2.,grav=0.,drag=1.5,turb=30.,seed=1,flick=.5,hot=None,blur=.03):
        r=np.random.default_rng(seed); s.n=n; s.tb=r.uniform(t0,t1,n) if t1>t0 else np.full(n,t0); s.life=life*r.uniform(.45,1.25,n); s.sz=size*r.lognormal(0,.45,n)
        s.p,s.v=emit(s.tb,r); s.ph=r.uniform(0,6.28,(n,4)); s.col=np.asarray(col,F); s.hot=np.asarray(hot if hot is not None else col,F); s.g,s.d,s.tu,s.fl,s.blur=grav,drag,turb,flick,blur
    def pos(s,a):
        a=np.maximum(a,0)[:,None]; k=(1-np.exp(-s.d*a))/s.d; q=s.p+s.v*k; q=q+np.array([0,s.g])*a*a*.5
        q=q+s.tu*a*np.stack([np.sin(s.ph[:,0:1]+a*3.1)+.5*np.sin(s.ph[:,1:2]+a*7.3),np.cos(s.ph[:,2:3]+a*2.7)+.5*np.sin(s.ph[:,3:4]+a*6.1)],-1)[:,0]*.5
        return q
    def draw(s,img,t,sc=1.,gain=1.):
        a=t-s.tb; m=(a>=0)&(a<s.life)
        if not m.any(): return
        q=s.pos(a)[m]; q0=s.pos(a-s.blur)[m]; x=(a/s.life)[m]; f=(1-x)**1.3*np.minimum(1,x*12+.3)*(1-s.fl+s.fl*np.sin(s.ph[m,0]*9+t*31)**2)
        c=(s.hot[None]*(1-x[:,None])**2+s.col[None]*(1-(1-x[:,None])**2))*f[:,None]*gain; d=q-q0
        splat(img,q[:,0].astype(F),q[:,1].astype(F),d[:,0].astype(F),d[:,1].astype(F),np.maximum(.7,s.sz[m]*sc*(1-.5*x)).astype(F),c.astype(F))
def radial(c,v0,v1,r0=0.):
    def e(tb,r):
        n=len(tb); a=r.uniform(0,6.283,n); u=np.stack([np.cos(a),np.sin(a)],1); C=np.array([c(x) for x in tb]) if callable(c) else np.tile(np.asarray(c,float),(n,1)); return C+u*r0*r.uniform(.2,1,n)[:,None],u*r.uniform(v0,v1,n)[:,None]
    return e

# ---------------------------------------------------------------- LightningSystem
def bolt(a,b,rng,rough=.22,depth=7):
    P=np.array([a,b],float)
    for _ in range(depth):
        m=(P[:-1]+P[1:])/2; d=P[1:]-P[:-1]; m+=np.stack([-d[:,1],d[:,0]],1)*rng.normal(0,rough,len(m))[:,None]; Q=np.empty((len(P)+len(m),2)); Q[::2]=P; Q[1::2]=m; P=Q
    return P
def lightning(W,H,segs,seed,branches=3,width=2.,rough=.2,sub=1):
    """returns HxW mono energy. segs: list of (a,b)"""
    im=np.zeros((H,W),np.uint8); rng=np.random.default_rng(seed)
    def dr(P,w,v): cv2.polylines(im,[np.round(P*8).astype(np.int32)],False,int(v),max(1,int(round(w))),cv2.LINE_AA,3)
    for a,b in segs:
        P=bolt(a,b,rng,rough); L=np.hypot(*(P[-1]-P[0])); tmp=im.copy(); dr(P,width,255)
        for _ in range(branches):
            i=rng.integers(8,len(P)*3//4+9); i=min(i,len(P)-2); d=(P[-1]-P[0])/max(L,1); an=rng.uniform(.3,1.)*rng.choice([-1,1]); d=np.array([d[0]*math.cos(an)-d[1]*math.sin(an),d[0]*math.sin(an)+d[1]*math.cos(an)])
            dr(bolt(P[i],P[i]+d*L*rng.uniform(.12,.4),rng,rough,5),max(1,width*.5),150)
    return im.astype(F)/255
def glow_line(m,col,hot,W):
    k=W/1920; g=cv2.GaussianBlur(cv2.resize(m,None,fx=.25,fy=.25,interpolation=cv2.INTER_AREA),(0,0),max(1,4*k)); g2=cv2.GaussianBlur(g,(0,0),max(1,14*k)); g=cv2.resize(g*3+g2*5,(m.shape[1],m.shape[0]))
    return m[...,None]*np.asarray(hot,F)*3+g[...,None]*np.asarray(col,F)

# ---------------------------------------------------------------- footage
class Clip:
    def __init__(s,cid):
        s.id=cid; s.i=-1; s.pf=None; s.track={int(k):np.array(v,float).reshape(2,2) for k,v in json.load(open(f"{ROOT}/Tracking/{cid}.json")).items()} if os.path.exists(f"{ROOT}/Tracking/{cid}.json") else {}
        s.w,s.h=(720,800) if cid=="P02" else (1080,1920); s.buf={}
        s.has_m=os.path.exists(f"{MATTE}/{cid}.mkv")
    def _open(s,i):
        s.close(); t=f"{max(0,i/30-1e-3):.4f}"; s.pf=subprocess.Popen(["ffmpeg","-v","error","-threads","1","-ss",t,"-i",f"{NORM}/{s.id}.mp4","-f","rawvideo","-pix_fmt","rgb24","-"],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL)
        s.pm=subprocess.Popen(["ffmpeg","-v","error","-threads","1","-ss",t,"-i",f"{MATTE}/{s.id}.mkv","-f","rawvideo","-pix_fmt","gray","-"],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL) if s.has_m else None; s.i=i-1
    def close(s):
        for p in ([s.pf,s.pm] if s.pf else []):
            if p: p.stdout.close(); p.kill(); p.wait()
        s.pf=None
    def raw(s,i):
        if i in s.buf: return s.buf[i]
        if s.pf is None or i<=s.i or i>s.i+25: s._open(i)
        while s.i<i:
            b=s.pf.stdout.read(s.w*s.h*3)
            if len(b)<s.w*s.h*3: return s.buf[max(s.buf)]
            f=np.frombuffer(b,np.uint8).reshape(s.h,s.w,3); m=np.frombuffer(s.pm.stdout.read(720*1280),np.uint8).reshape(1280,720) if s.has_m else None; s.i+=1
            s.buf[s.i]=(f,m); s.buf={k:v for k,v in s.buf.items() if k>s.i-4}
        return s.buf[i]
    def tip(s,f):
        k=sorted(s.track); f=min(max(f,k[0]),k[-1]); a=int(f); b=min(a+1,k[-1])
        if a not in s.track: a=max(x for x in k if x<=f); b=min(x for x in k if x>=f)
        w=0 if a==b else (f-a)/(b-a); return s.track[a]*(1-w)+s.track[b]*w
def grade_person(f): # flat daylight phone footage -> neutral linear albedo-ish
    x=(f.astype(F)/255); g=x.mean(-1,keepdims=True); x=g+(x-g)*1.15; return np.clip((x-.045)*1.06,0,1)**2.1

class Wizard:
    """keyed performer: layout transform, wand reconstruction, relighting."""
    def __init__(s,cid,s_,X0,Y0,dark=True,ww=(9,6),edge=(0,0),ybot=None,wand=True): s.c=Clip(cid); s.s=s_;s.X0=X0;s.Y0=Y0;s.dark=dark;s.ww=ww;s.edge=edge;s.ybot=ybot;s.wand=wand
    def M(s,cam): z,dx,dy,cx,cy=cam; k=s.s*z; return np.array([[k,0,(s.X0-cx)*z+cx+dx],[0,k,(s.Y0-cy)*z+cy+dy]],F)
    def tip(s,f,cam):
        m=s.M(cam); T=s.c.tip(f); return T[0]@m[:,:2].T+m[:,2],T[1]@m[:,:2].T+m[:,2]
    def layer(s,f,cam,W,H,light,amb=(.20,.25,.36),key=1.):
        """light: list of (xy,color,radius). returns premultiplied linear rgb, alpha"""
        a=int(f); fr,m=s.c.raw(a); w=f-a
        if w>.02:
            f2,m2=s.c.raw(a+1); fr=cv2.addWeighted(fr,1-w,f2,w,0); m=cv2.addWeighted(m,1-w,m2,w,0)
        Mx=s.M(cam); al=m.astype(F)/255
        al=np.clip((al-.25)/.70,0,1); al=cv2.erode(al,np.ones((3,3),np.uint8)); al=cv2.GaussianBlur(al,(0,0),.8)
        e=s.edge
        if e[0]: al*=np.clip(np.arange(720)/ (e[0]*.667),0,1)[None].astype(F)
        if e[1]: al*=np.clip(np.arange(719,-1,-1)/(e[1]*.667),0,1)[None].astype(F)
        if s.ybot: al*=np.clip((s.ybot-np.arange(1280)*1.5)/180,0,1)[:,None].astype(F)
        ks=1.5; Mm=Mx.copy(); Mm[:,:2]*=ks
        A=cv2.warpAffine(al,Mm,(W,H),flags=cv2.INTER_LINEAR); I=cv2.warpAffine(fr,Mx,(W,H),flags=cv2.INTER_AREA if Mx[0,0]<1 else cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
        P=grade_person(I)
        if s.wand and s.c.track and min(s.c.track)-2<=f<=max(s.c.track)+2:
            tp,bs=s.tip(f,cam); wm=np.zeros((H,W),np.uint8); k=Mx[0,0]; d=bs-tp; L=np.hypot(*d)+1; n=np.array([-d[1],d[0]])/L; b=bs+d/L*6*k
            poly=np.array([tp-n*s.ww[1]*k,tp+n*s.ww[1]*k,b+n*s.ww[0]*k,b-n*s.ww[0]*k]); cv2.fillConvexPoly(wm,np.round(poly*8).astype(np.int32),255,cv2.LINE_AA,3); wm=cv2.GaussianBlur(wm,(0,0),.8).astype(F)/255
            free=wm*(1-A)
            if s.dark: P=np.where(free[...,None]>.02,np.minimum(P,np.array([.055,.034,.027],F)*(1+P*1.2)),P)
            else: P=np.where(free[...,None]>.02,np.clip(P,.25,.62)*np.array([1,.96,.9],F),P)
            A=np.maximum(A,wm)
        P=P*(.38+.62*np.clip((cv2.GaussianBlur(A,(0,0),3.2*Mx[0,0])-.5)*2.6,0,1))[...,None]  # edge decontamination
        # pseudo normals from matte thickness + luminance relief
        q=4; sm=cv2.resize(A,(W//q,H//q),interpolation=cv2.INTER_AREA); lu=cv2.resize(P.mean(-1),(W//q,H//q),interpolation=cv2.INTER_AREA)
        k=W/1920 if W>H else H/1920; hgt=cv2.GaussianBlur(sm,(0,0),16*k)*1.6+cv2.GaussianBlur(sm,(0,0),5*k)*.6+cv2.GaussianBlur(lu**.5*sm,(0,0),2*k)*.35
        gx=cv2.Sobel(hgt,cv2.CV_32F,1,0,ksize=3)*2.6/k**-1; gy=cv2.Sobel(hgt,cv2.CV_32F,0,1,ksize=3)*2.6; nz=1/np.sqrt(gx*gx+gy*gy+1); nx,ny=-gx*nz,-gy*nz
        yy,xx=np.mgrid[0:H//q,0:W//q].astype(F)*q; E=np.empty((H//q,W//q,3),F); top=np.clip(.55-ny*.9,0,2); E[:]=np.asarray(amb,F)*(.55+.55*top)[...,None]*key
        rim=np.clip(1-nz,0,1)**1.5
        E+=(rim*np.clip(-ny*.8+.35,0,1))[...,None]*V(.35,.55,1.)*1.3*key
        for p,c,r in light:
            dx,dy=p[0]-xx,p[1]-yy; dz=r*.33; d2=dx*dx+dy*dy+dz*dz; il=1/np.sqrt(d2); nl=np.clip((nx*dx+ny*dy+nz*dz)*il*.8+.2,0,1); E+=(nl*(1+1.6*rim)/(1+d2/(r*r)*3.2))[...,None]*np.asarray(c,F)
        E=cv2.resize(E,(W,H)); return P*E*A[...,None],A

# ---------------------------------------------------------------- environment
class Hall:
    def __init__(s,name,W,H,zoom=1.,ox=.5,oy=.5,flip=False):
        im=cv2.imread(f"{ROOT}/Scenes/bg/{name}.png",-1)[:,:,[2,1,0]].astype(F)/65535; z=cv2.imread(f"{ROOT}/Depth/{name}.png",-1)[:,:,0].astype(F)/65535*40
        if flip: im=im[:,::-1];z=z[:,::-1]
        h,w=im.shape[:2]; k=max(W/w,H/h)*zoom*1.06; s.W,s.H=W,H; s.im=np.clip(im,0,1).copy()**2.2; hl=np.clip((s.im.min(-1,keepdims=True)-.45)/.5,0,1); s.im=s.im*(1-.62*hl*V(1,.86,.62)); g=s.im.mean(-1,keepdims=True); s.im=g+(s.im-g)*.78; s.z=cv2.resize(z,(w,h)); s.w,s.h,s.k=w,h,k; s.ox,s.oy=ox,oy
    def frame(s,cam,light,expo=.55,fogc=(.030,.045,.075),fog=1.,dof=0.,tint=(.72,.86,1.12)):
        z,dx,dy,cx,cy=cam; zb=1+(z-1)*.45; k=s.k*zb; X=-(s.w*k-s.W)*s.ox+dx*.4; Y=-(s.h*k-s.H)*s.oy+dy*.4
        M=np.array([[k,0,X],[0,k,Y]],F); I=cv2.warpAffine(s.im,M,(s.W,s.H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
        if dof: I=cv2.GaussianBlur(np.maximum(I,0),(0,0),dof)
        q=4; Mz=M/q; Z=cv2.warpAffine(s.z,Mz,(s.W//q,s.H//q),borderMode=cv2.BORDER_REPLICATE); yy,xx=np.mgrid[0:s.H//q,0:s.W//q].astype(F)*q
        E=np.ones(Z.shape+(3,),F)*np.asarray(tint,F)*expo
        for p,c,r in light: d2=((xx-p[0])**2+(yy-p[1])**2)/(r*r); E+=(1/(1+d2*2.4)/(1+(np.maximum(Z-6,0)/16)**2))[...,None]*np.asarray(c,F)*1.5
        fa=(1-np.exp(-Z*.035*fog))[...,None]; I=np.maximum(I,0)*cv2.resize(E,(s.W,s.H)); fcol=np.zeros_like(E)+np.asarray(fogc,F)
        for p,c,r in light: d2=((xx-p[0])**2+(yy-p[1])**2)/(r*r); fcol+=(1/(1+d2*3.))[...,None]*np.asarray(c,F)*.026
        fa=cv2.resize(fa.astype(F),(s.W,s.H))[...,None]; return I*(1-fa)+cv2.resize(fcol,(s.W,s.H))*fa

# ---------------------------------------------------------------- Compositor
def over(bg,rgb,a): return bg*(1-a[...,None])+rgb
def bloom(I,thr=.85,gain=.55):
    H,W=I.shape[:2]; b=cv2.resize(I,(W//2,H//2),interpolation=cv2.INTER_AREA); l=b.max(-1,keepdims=True); b=np.minimum(b*np.clip((l-thr)/(l+1e-4),0,1),7.); out=0; L=[]
    for i in range(6): b=cv2.GaussianBlur(cv2.resize(b,(max(2,b.shape[1]//2),max(2,b.shape[0]//2)),interpolation=cv2.INTER_AREA),(0,0),1.6); L.append(b)
    acc=L[-1]*1.1
    for b in L[-2::-1]: acc=cv2.resize(acc,(b.shape[1],b.shape[0]))+b
    return cv2.resize(acc,(W,H))*gain*.33
def anam(I,W,H,col=(.35,.6,1.),g=.10):
    b=cv2.resize(I,(W//8,H//8),interpolation=cv2.INTER_AREA); b=np.maximum(b.max(-1)-2.2,0); b=np.minimum(b,5); b=cv2.GaussianBlur(b,(0,0),sigmaX=W/8*.11,sigmaY=.9); return cv2.resize(b,(W,H))[...,None]*np.asarray(col,F)*g*3
def distort(I,c,r,width,amt):
    """shockwave refraction ring"""
    H,W=I.shape[:2]; c=(float(c[0]),float(c[1])); r,width,amt=float(r),float(width),float(amt); yy,xx=np.mgrid[0:H:4,0:W:4].astype(F); dx,dy=xx-c[0],yy-c[1]; d=np.sqrt(dx*dx+dy*dy)+1; g=np.exp(-((d-r)/width)**2)*amt; mx=cv2.resize(-dx/d*g,(W,H)); my=cv2.resize(-dy/d*g,(W,H)); Y,X=np.mgrid[0:H,0:W].astype(F); return cv2.remap(I,(X+mx).astype(F),(Y+my).astype(F),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
_c={}
def finish(I,t,seed=0,expo=1.,sat=1.06,bars=True,fade=1.,ca=1.2):
    H,W=I.shape[:2]; I=I+bloom(I)+anam(I,W,H); I=np.maximum(I*expo,0)
    if (H,W) not in _c:
        yy,xx=np.mgrid[0:H,0:W].astype(F); r=np.hypot((xx-W/2)/W,(yy-H/2)/H)*1.42; _c[H,W]=(1-.42*np.clip(r-.25,0,1)**1.8)[...,None],[np.random.default_rng(i).normal(0,1,(H//2+64,W//2+64)).astype(F) for i in range(3)]
    vg,gr=_c[H,W]; I=I*vg; I=I*(2.51*I+.03)/(I*(2.43*I+.59)+.14); I=np.clip(I,0,1)**(1/2.2)
    g=I.mean(-1,keepdims=True); I=g+(I-g)*sat; I=I+(np.array([-.012,.004,.022],F)*(1-g)**3)+(np.array([.016,.006,-.014],F)*g*g)
    r=np.random.default_rng(int(t*30)+seed*1000); n=gr[int(r.integers(3))]; a,b=r.integers(0,60,2); n=cv2.resize(n[a:a+H//2,b:b+W//2],(W,H)); I=I+(n*.014)[...,None]; I=I*fade
    if bars and W>H: h=int(H*.055); I[:h]=0; I[-h:]=0
    return (np.clip(I,0,1)*255+.5).astype(np.uint8)

# ---------------------------------------------------------------- typography
@functools.lru_cache(64)
def text_mask(txt,font,size,track,W,wght=700):
    f=ImageFont.truetype(f"{ROOT}/Fonts/{font}",size)
    try: f.set_variation_by_axes([wght])
    except Exception: pass
    w=sum(f.getlength(c)+track for c in txt)-track
    if w>W*.92: return text_mask(txt,font,int(size*W*.92/w),track*W*.92/w,W,wght)
    im=Image.new("L",(int(w)+80,int(size*1.7)+40),0); d=ImageDraw.Draw(im); x=40.; xs=[]
    for c in txt: d.text((x,20),c,font=f,fill=255); xs.append(x); x+=f.getlength(c)+track
    return np.asarray(im,F)/255,xs
def draw_text(I,txt,cy,size,t,t0,t1,col=(1,.78,.42),font="Cinzel.ttf",track=6,glow=.8,wght=700,sweep=True,cx=.5):
    """linear-light text: per-letter reveal + light sweep + ember glow"""
    if not t0<=t<=t1: return I
    H,W=I.shape[:2]; m,xs=text_mask(txt,font,int(size),track,W,wght); h,w=m.shape; x=np.arange(w); k=np.clip((t-t0)*2.2-x/w*.9,0,1); k=k*k*(3-2*k)*ss(t1,t1-.45,t); m=m*k[None].astype(F)
    x0,y0=int(np.clip(W*cx-w/2,0,W-w)),int(cy-h/2); g=np.linspace(1.35,.55,h)[:,None]*(1+(1.8*np.exp(-((x/w-(t-t0)*.75+.1)*9)**2) if sweep else 0)[None] if sweep else 1)
    L=np.zeros((H,W),F); a0,a1=max(0,y0),min(H,y0+h); L[a0:a1,x0:x0+w]=m[a0-y0:a1-y0]; b=cv2.GaussianBlur(cv2.resize(L,(W//4,H//4),interpolation=cv2.INTER_AREA),(0,0),7); b=cv2.resize(b,(W,H))
    I=I*(1-.68*np.clip(b*1.8,0,1))[...,None]; I=I*(1-L)[...,None]; G=np.ones((H,W),F); G[a0:a1,x0:x0+w]=np.broadcast_to(g,(h,w))[a0-y0:a1-y0]; c=np.asarray(col,F); return I+(L*G)[...,None]*c*1.15+b[...,None]*c*glow*.35

"""All cinematic shots. Every shot is independent: python render.py shot <name>"""
import math,os
from Engine.core import *
from VFX.spells import *
GOLD=(1.,.55,.14)
KR="NanumMyeongjo-Regular.ttf"
def shake(t,t0,amp,dec=3.,fr=17.):
    if t<t0: return 0.,0.
    a=amp*math.exp(-(t-t0)*dec); return a*math.sin(t*fr*2.1+1)+a*.5*math.sin(t*fr*4.7),a*math.cos(t*fr*1.8)+a*.5*math.sin(t*fr*5.3+2)
def fmap(t,ks): return float(np.interp(t,[k[0] for k in ks],[k[1] for k in ks]))
class Shot:
    dur=3.; name="";title=None; tpos=(.5,.845); cues=[]; bars=True; cutin=0.; cutout=0.
    def __init__(s,W,H): s.W,s.H=W,H; s.v=H>W; s.U=H/1080 if not s.v else W/1080*1.25; s.setup()
    def setup(s): pass
    def cam(s,t,z0=1.,z1=1.08,sh=(0,0),c=None): 
        k=ss(0,1,t/s.dur)*.5+.5*t/s.dur; return (lerp(z0,z1,k),sh[0]*s.U,sh[1]*s.U,*(c or (s.W/2,s.H*.45)))
    def layer(s,I,add): s.L=add if getattr(s,"L",None) is None else s.L+add; return I+add
    def render(s,t): s.L=None; I=s.frame(t); return I
    def finish(s,I,t):
        if s.title: I=draw_text(I,s.title[0],s.H*(s.tpos[1] if not s.v else .80),66*s.U,t,s.title[1],s.title[2],s.title[3],track=9*s.U,cx=.5 if s.v else s.tpos[0])
        f=1.
        if s.cutin: f*=ss(0,s.cutin,t)
        if s.cutout: f*=1-ss(s.dur-s.cutout,s.dur-.03,t)
        return finish(I,t,abs(hash(s.name))%997 if False else sum(map(ord,s.name)),fade=f)
def embers(W,H,dur,n=260,col=GOLD,seed=3,size=1.8,U=1.):
    return ParticleSystem(n,-6,dur,7.,lambda tb,r:(np.stack([r.uniform(-.1*W,1.1*W,len(tb)),r.uniform(.2*H,1.15*H,len(tb))],1),np.stack([r.normal(12,18,len(tb)),r.uniform(-55,-12,len(tb))],1)*U),col,size*U,0,.12,22*U,seed,.6,hot=col,blur=.02)
def ground(s,I,t,L=(0,0),lc=(0,0,0),lr=500,dens=.8,y=.86,a=(.05,.062,.08)):
    f=Smoke(s.W,s.H,(s.W/2,s.H*y),t,s.H*.30,0,dens,a,(.012,.017,.026),L,np.asarray(lc)*.35,lr,scale=.25); return over(I,f[...,:3],f[...,3])

# ------------------------------------------------------------- CHAPTER 1
class Open(Shot):
    name="01_open";dur=6.;cutin=1.4
    def setup(s): s.h=Hall("low",s.W,s.H,1.,oy=.5); s.e=embers(s.W,s.H,s.dur,420,U=s.U); s.or_=[((1,.12,.05),0),((.08,1,.2),2.09),((1,.62,.16),4.19)]; s.tr=[ParticleSystem(700,0,s.dur,.9,radial(lambda tb,i=i:s.orb(tb,i)[:2],5,50*s.U),c,1.9*s.U,40,1.5,40*s.U,i+9,hot=(1,1,1)) for i,(c,_) in enumerate(s.or_)]
    def orb(s,t,i): 
        a=t*1.5+i*2.094; g=ss(4.2,5.9,t); r=s.W*(.17 if not s.v else .3)*(1-.0*g)*(1-g*.92)+20; z=math.sin(a); return s.W/2+r*math.cos(a),s.H*.45+z*s.H*.07*(1-g)-s.H*.03*math.sin(t*2+i),z
    def frame(s,t):
        cam=s.cam(t,1.,1.22); Ls=[]; g=ss(.8,2.2,t)
        for i,(c,_) in enumerate(s.or_): x,y,z=s.orb(t,i); Ls.append(((x,y),np.asarray(c)*2.0*g,330*s.U))
        I=s.h.frame(cam,Ls,.34); I=ground(s,I,t); A=np.zeros_like(I)
        for i,(c,_) in enumerate(s.or_): x,y,z=s.orb(t,i); A+=Orb(s.W,s.H,(x,y),(8+3*z)*s.U*(1+2.5*ss(5.,5.9,t)),c,(1,1,1),g*1.3); s.tr[i].draw(A,t,gain=g)
        s.e.draw(A,t,gain=.7); I=s.layer(I,A)
        I=draw_text(I,"CHAPTER I",s.H*.20,34*s.U,t,1.3,4.6,(.9,.75,.5),track=14*s.U); I=draw_text(I,"세 개의 지팡이",s.H*.285,62*s.U,t,1.7,4.6,(1,.8,.48),KR,8*s.U)
        return I+ss(5.55,6.,t)*V(1.,.8,.55)*1.5
class Plate(Shot):
    """original footage plates, graded dark, relit from a golden source"""
    clip="P02";f0=0;f1=60;win=(0,150,720);glow=(.5,.6);gcol=GOLD;amb=.13;gi=1.6;n=500;tk=None
    def setup(s):
        s.c=Clip(s.clip); g=(s.glow[0]*s.W,s.glow[1]*s.H); s.g=g
        s.p=ParticleSystem(s.n,-1.5,s.dur,1.8,radial(g,10*s.U,170*s.U,s.W*.22),s.gcol,1.9*s.U,-45*s.U,1.2,45*s.U,5,hot=(1,.9,.6)); s.e=embers(s.W,s.H,s.dur,140,U=s.U)
    def plate(s,f,z,cx=.5,cy=.5):
        a=int(f); r,_=s.c.raw(a); x0,y0,w=s.win; 
        if s.v: hh=s.c.h; k=s.H/hh; x0=x0+w/2-s.W/k/2; y0=0
        else: k=s.W/w
        k2=k*z; X=-(x0*k)*z+s.W*cx*(1-z); Y=-(y0*k)*z+s.H*cy*(1-z); s.Mx=np.array([[k2,0,X],[0,k2,Y]],F)
        I=cv2.warpAffine(r,s.Mx,(s.W,s.H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT); 
        if k2>1.6: I=cv2.addWeighted(I,1.35,cv2.GaussianBlur(I,(0,0),2.2),-.35,0)
        return grade_person(I)
    def lit(s,P,Ls,amb,tint=(.55,.72,1.1)):
        q=4; yy,xx=np.mgrid[0:s.H//q,0:s.W//q].astype(F)*q; E=np.zeros((s.H//q,s.W//q,3),F)+np.asarray(tint,F)*amb
        for p,c,r in Ls: d2=((xx-p[0])**2+((yy-p[1])*1.15)**2)/(r*r); E+=(1/(1+d2*3+d2*d2))[...,None]*np.asarray(c,F)
        return P*cv2.resize(E,(s.W,s.H))
    def frame(s,t):
        P=s.plate(lerp(s.f0,s.f1,t/s.dur),lerp(1.02,1.12,t/s.dur)); pu=.8+.2*math.sin(t*5); I=s.lit(P,[(s.g,np.asarray(s.gcol)*s.gi*pu,s.W*.26)],s.amb)
        A=np.zeros_like(I); s.p.draw(A,t); s.e.draw(A,t); f=Smoke(s.W,s.H,s.g,t,s.W*.42,1,.5,(.16,.12,.07),(.02,.015,.01),s.g,np.asarray(s.gcol)*.5,s.W*.2,twist=1.2,scale=.25); I=over(I,f[...,:3]*.5,f[...,3]*.5); return s.layer(I,A)
class Room(Plate): name="02a_room";dur=2.6;clip="P01";f0=20;f1=110;win=(0,880,1080);glow=(.45,.55);amb=.16;gi=.9;gcol=(.35,.6,1.);cutin=.35
class BoxA(Plate): name="02b_boxes";dur=2.3;f0=8;f1=62;win=(0,200,720);glow=(.32,.55)
class BoxB(Plate): name="02c_elder";dur=2.5;f0=553;f1=602;win=(0,330,720);glow=(.42,.40)
class BoxC(Plate): name="02d_harry";dur=2.5;f0=1172;f1=1208;win=(0,90,720);glow=(.5,.30)
class Lumos(Plate):
    name="03_lumos";dur=7.2;win=(0,275,720);title=("LUMOS",1.0,4.2,(.8,.9,1.));cutout=.25
    def tip(s,t):
        T=s.c.tip(s.fr(t))[0]; return T@s.Mx[:,:2].T+s.Mx[:,2]
    def fr(s,t): return 1408+t*29
    def setup(s):
        s.c=Clip("P02"); s.Mx=None; s.plate(1500,1.)
        s.tips={}; c=SP["lumos"]; s.p=ParticleSystem(c["particles"],.9,5.7,1.3,radial(lambda tb:s.tip(tb),15*s.U,150*s.U,8),c["color"],1.9*s.U,-25*s.U,1.5,55*s.U,4,hot=(1,1,1))
    def frame(s,t):
        c=SP["lumos"]; P=s.plate(s.fr(t),1.); T=s.tip(t); on=ss(.75,.95,t)*(.55+.45*ss(1.,2.6,t)+.9*math.exp(-abs(t-.95)*6))*(1-ss(5.75,5.95,t)); on*=1+.05*math.sin(t*23)+.04*math.sin(t*37)
        I=s.lit(P,[(T,V(.80,.90,1.05)*c["intensity"]*on*1.7,c["radius"]*1.7*s.U)],.042); A=np.zeros_like(I)
        A+=Orb(s.W,s.H,T,17*s.U,c["color"],c["hot"],on*1.25); s.p.draw(A,t,gain=min(1,on))
        f=Smoke(s.W,s.H,T,t,s.W*.36,1,.45*min(1,on),(.2,.24,.3),(.01,.012,.02),T,V(.7,.85,1.)*on*.55,170*s.U,twist=1.1,scale=.25); I=over(I,f[...,:3]*.6,f[...,3]*.45); A+=rays(A,T,.35)
        if t>5.8: f=Smoke(s.W,s.H,T,t,90*s.U*(1+(t-5.8)*2),2,.35*(1-ss(6.2,7.1,t)),(.2,.2,.22),(.05,.05,.06),scale=.25); I=over(I,f[...,:3],f[...,3])
        I=s.layer(I,A); return draw_text(I,"NOX",s.H*.5,84*s.U,t,5.95,7.15,(.55,.62,.75),track=30*s.U,glow=.3)
class Title(Shot):
    name="04_title";dur=5.2;cutout=.5
    def setup(s): s.e=embers(s.W,s.H,s.dur,500,U=s.U); s.b=ParticleSystem(2200,.55,.8,2.4,radial((s.W/2,s.H*.46),80*s.U,1300*s.U,60*s.U),GOLD,2.*s.U,90*s.U,2.1,60*s.U,8,hot=(1,.95,.8))
    def frame(s,t):
        W,H=s.W,s.H; fl=math.exp(-max(0,t-.6)*4)*(t>.6); I=np.zeros((H,W,3),F)+V(.004,.006,.011); 
        for sd,k in ((1.,1.),(7.,.7)): f=Smoke(W,H,(W/2,H*.48),t*.6+sd,W*.6,1,.9,(.07,.085,.12),(.006,.008,.014),(W/2,H*.46),V(1.,.6,.25)*(.35+3*fl),W*.2,1.,sd); I=over(I,f[...,:3]*k,f[...,3]*k)
        A=np.zeros_like(I); s.b.draw(A,t); s.e.draw(A,t,gain=.7)
        if .55<t<1.5: A+=Lightning(W,H,[((W*.02,H*.2),(W*.5,H*.46)),((W*.98,H*.75),(W*.5,H*.46)),((W*.7,0),(W*.5,H*.46))],t,U=s.U,gain=1-ss(.9,1.5,t),col=(.5,.6,1.))
        A+=Orb(W,H,(W/2,H*.46),70*s.U,GOLD,(1,.9,.7),fl*1.5); I=s.layer(I,A)
        I=draw_text(I,"PROJECT WIZARD",H*.45,(118 if not s.v else 92)*s.U,t,.62,4.9,(1,.74,.36),"CinzelDecorative-Bold.ttf",8*s.U,1.); return draw_text(I,"세 개의 지팡이, 하나의 결투",H*.60,34*s.U,t,1.5,4.9,(.85,.8,.7),KR,7*s.U,.4)
class Chapter(Shot):
    num="II";kr="";col=(1,.3,.12);bg="left";dur=2.5;cutin=.3;cutout=.3;flip=False
    def setup(s): s.h=Hall(s.bg,s.W,s.H,1.05,flip=s.flip); s.e=embers(s.W,s.H,s.dur,400,s.col,U=s.U)
    def frame(s,t):
        c=(s.W/2,s.H*.55); I=s.h.frame(s.cam(t,1.,1.16),[(c,np.asarray(s.col)*(.8+.3*math.sin(t*6)),s.W*.3)],.20,dof=2.5*s.U); I=ground(s,I,t,c,s.col,s.W*.3,.9); A=np.zeros_like(I); s.e.draw(A,t); I=s.layer(I,A); yy,xx=np.mgrid[0:s.H,0:s.W].astype(np.float32); I=I*(1-.72*np.exp(-((xx-s.W/2)/(s.W*.27))**2-((yy-s.H*.5)/(s.H*.17))**2))[...,None].astype(np.float32)
        I=draw_text(I,"CHAPTER "+s.num,s.H*.41,38*s.U,t,.15,s.dur-.1,(.9,.78,.6),track=16*s.U,sweep=False); return draw_text(I,s.kr,s.H*.52,76*s.U,t,.3,s.dur-.1,np.clip(np.asarray(s.col)*.55+.45,0,1),KR,10*s.U)
class Ch2(Chapter): name="05_ch2";num="II";kr="해리포터의 마법"
class Ch3(Chapter): name="11_ch3";num="III";kr="어둠의 마법";col=(.08,.9,.2);bg="right"
class Ch4(Chapter): name="15_ch4";num="IV";kr="딱총나무 지팡이의 힘";col=(1,.6,.18);bg="center"
class Ch5(Chapter): name="18_ch5";num="V";kr="최후의 마법 결투";col=(.6,.5,1.);bg="duel"

# ------------------------------------------------------------- casting shots
class Cast(Shot):
    """keyed wizard in the hall. lay=(scale,X0,Y0) for landscape / vertical"""
    clip="P03";ks=[(0,42),(1.4,62)];lay=(1,0,0);layv=(1,0,0);bg="left";bgk=dict(zoom=1.05);dark=True;ww=(9,6);edge=(0,0);z=(1.,1.08);amb=(.20,.25,.36);expo=.42;gf=.8;ybot=None;wand=True
    def setup(s): l=s.layv if s.v else s.lay; k=1 if s.v else s.H/1080; s.w=Wizard(s.clip,l[0]*k,l[1]*k,l[2]*k,s.dark,s.ww,s.edge,s.ybot,s.wand); s.h=Hall(s.bg,s.W,s.H,**s.bgk); s.e=embers(s.W,s.H,s.dur,130,(.5,.65,1.),U=s.U); s.init()
    def init(s): pass
    def f(s,t): return fmap(t,s.ks)
    def tp(s,t): return s.w.tip(s.f(t),s.cm(t))
    def cm(s,t): return s.cam(t,*s.z,sh=s.shk(t))
    def shk(s,t): return (0,0)
    def lights(s,t,T): return []
    def back(s,t,T,I): return I
    def front(s,t,T,I): return I
    def frame(s,t):
        cam=s.cm(t); T,Bs=s.w.tip(s.f(t),cam); s.Bs=Bs; Ls=s.lights(t,T); I=s.h.frame(cam,Ls,s.expo,dof=1.3*s.U); I=ground(s,I,t,T,Ls[0][1] if Ls else (0,0,0),700*s.U,s.gf*.8,.80); I=s.back(t,T,I); P,A=s.w.layer(s.f(t),cam,s.W,s.H,Ls,s.amb); s.A=A
        wr=cv2.resize(cv2.GaussianBlur(cv2.resize(I,(s.W//8,s.H//8),interpolation=cv2.INTER_AREA),(0,0),3),(s.W,s.H)); ed=(A*(1-cv2.GaussianBlur(A,(0,0),7*s.U)))[...,None]; P=P+wr*ed*.6   # light wrap
        I=over(I,P,A); I=ground(s,I,t+9,T,Ls[0][1] if Ls else (0,0,0),600*s.U,s.gf,.985); I=s.front(t,T,I); E=np.zeros_like(I); s.e.draw(E,t,gain=.5); return I+E
class ExpelA(Cast):
    name="06a_harry";dur=1.7;ks=[(0,44),(1.7,64)];lay=(.92,430,-330);layv=(1.,0,60);bg="left";z=(1.,1.1);wand=False
    def init(s): s.p=ParticleSystem(500,-.5,1.7,.9,lambda tb,r:(np.array(s.ax())[None]+r.uniform(-.5,.5,(len(tb),1))*np.array(s.dv())[None],r.normal(0,35*s.U,(len(tb),2))),(1,.2,.08),1.8*s.U,-60*s.U,1.,50*s.U,3,hot=(1,.8,.5))
    def ax(s): return (s.w.X0+s.w.s*560,s.w.Y0+s.w.s*770)
    def dv(s): return (s.w.s*820,s.w.s*190)
    def tp(s,t): return np.array(s.ax()),np.array(s.ax())
    def lights(s,t,T): return [(s.ax(),V(1,.22,.10)*1.5*ss(.2,1.4,t),420*s.U)]
    def front(s,t,T,I): A=np.zeros_like(I); s.p.draw(A,t,gain=ss(0,1,t)); return s.layer(I,A)
class BeamCast(Cast):
    sp="expelliarmus";t0=1.;t1=99.;end=(.9,1.1);endv=(.9,1.05);wB=7.;kick=26;ch=.9
    def init(s):
        c=SP[s.sp]; U=s.U; s.B=np.array([s.W,s.H])*(s.endv if s.v else s.end); d=lambda tb:s.tp(tb)[0]
        def em(tb,r):
            P=np.array([s.tp(x)[0] for x in tb]); D=s.B-P; D/=np.hypot(*D.T)[:,None]; k=r.uniform(0,.8,len(tb))[:,None]*(s.B-P); n=np.stack([-D[:,1],D[:,0]],1); return P+k*r.uniform(0,1,(len(tb),1)),D*r.uniform(200,1500,len(tb))[:,None]*U+n*r.normal(0,230*U,len(tb))[:,None]
        s.pc=ParticleSystem(420,s.t0-s.ch,s.t0,.5,lambda tb,r:(lambda P,u:(P+u*r.uniform(60,170,(len(tb),1))*U,-u*r.uniform(200,420,(len(tb),1))*U))(np.array([d(x) for x in tb]),(lambda a:np.stack([np.cos(a),np.sin(a)],1))(r.uniform(0,6.283,len(tb)))),c["color"],1.9*U,0,2.4,20*U,2,hot=c["hot"])
        s.pb=ParticleSystem(c["particles"],s.t0,min(s.t1,s.dur),.8,em,c["color"],2.*U,130*U,2.2,60*U,3,hot=c["hot"]); s.pk=ParticleSystem(700,s.t0,s.t0+.06,1.,radial(lambda tb:d(tb),150*U,1200*U,5),c["color"],2.3*U,350*U,2.6,40*U,4,hot=(1,1,.9)); s.extra()
    def extra(s): pass
    def shk(s,t): return tuple(a+b*(s.t0+.1<t<s.t1) for a,b in zip(shake(t,s.t0,s.kick),(2.4*math.sin(t*61),2.*math.cos(t*53))))
    def pw(s,t): return ss(s.t0-s.ch,s.t0,t)*.45*(t<s.t0)+(t>=s.t0)*(1.+1.3*math.exp(-(t-s.t0)*5))*(1-ss(s.t1,s.t1+.25,t))
    def lights(s,t,T):
        c=np.asarray(SP[s.sp]["color"]); k=s.pw(t)*(1+.12*math.sin(t*47)); on=float(t>=s.t0)*(1-ss(s.t1,s.t1+.25,t)); return [(T,(c+.06)*SP[s.sp]["light"]*k*1.5,430*s.U),(lerp(T,s.B,.55),c*SP[s.sp]["light"]*on*1.,600*s.U)]
    def front(s,t,T,I):
        c=SP[s.sp]; A=np.zeros_like(I); s.pc.draw(A,t); k=s.pw(t); A+=Orb(s.W,s.H,T,(9+11*k)*s.U,c["color"],c["hot"],.35+k*.75 if t>s.t0-s.ch else 0)
        if t>=s.t0:
            hd=min(1.,(t-s.t0)*c["speed"]*1.6+.05); tl=ss(s.t1,s.t1+.2,t)
            if tl<1: A+=MagicBeam(s.W,s.H,T,s.B,t,s.sp,s.wB,hd,tl if tl>0 else -.2,s.U,gain=1.05)
            if t<s.t1: A+=Lightning(s.W,s.H,[(T,lerp(T,s.B,.75))],t,c["color"],c["hot"],s.U,1.5,3,.16,seed=5,gain=.55)
            s.pb.draw(A,t); s.pk.draw(A,t); A+=Orb(s.W,s.H,T,55*s.U,c["color"],c["hot"],1.6*math.exp(-(t-s.t0)*9)); A+=rays(np.minimum(A,6),T,.16)
        I=s.layer(I,A); I=s.post(t,T,I)
        if s.t0<=t<s.t0+.7: I=distort(I,T,(t-s.t0)*1900*s.U,70*s.U,34*s.U*(1-(t-s.t0)/.7))
        return I
    def post(s,t,T,I): return I
class ExpelB(BeamCast):
    name="06b_expelliarmus";tpos=(.24,.84);dur=4.6;ks=[(0,140),(.9,168),(1.35,186),(4.6,258)];lay=(1.55,150,-640);layv=(1.75,-330,-420);bg="left";t0=1.35;end=(.97,1.18);endv=(1.0,1.02);title=("EXPELLIARMUS",1.45,4.3,(1,.42,.25))
class Mon(BeamCast): t0=.35;ch=.35;dur=1.7;clip="P03"
class Stupefy(Mon): name="09a_stupefy";ks=[(0,186),(1.7,212)];lay=(1.9,330,-880);tpos=(.80,.84);bg="right";end=(.12,1.2);title=("STUPEFY",.3,1.65,(1,.35,.2));wB=9
class Incendio(Mon):
    name="09b_incendio";ks=[(0,222),(1.7,250)];lay=(1.75,-80,-790);bg="center";title=("INCENDIO",.3,1.65,(1,.6,.25));end=(1.05,.75)
    def extra(s): s.fp=ParticleSystem(2600,.35,1.7,.6,lambda tb,r:(np.array([s.tp(x)[0] for x in tb]),(lambda a,v:np.stack([np.cos(a)*v,np.sin(a)*v],1))(r.normal(.12,.20,len(tb)),r.uniform(500,2100,len(tb))*s.U)),(1,.25,.03),10*s.U,-320*s.U,1.7,150*s.U,6,.2,hot=(1,.75,.3),blur=.02)
    def front(s,t,T,I):
        A=np.zeros_like(I); s.pc.draw(A,t)
        if t>.35: s.fp.draw(A,t,sc=1.5,gain=.42); f,b=Fire(s.W,s.H,(T[0]+640*s.U,T[1]+240*s.U),t*1.3,s.U,1.5*ss(.35,.7,t),330,2.2,.1,.3); A+=(b[...,:3]+f[...,:3])*.9*np.clip((np.arange(s.W)-T[0]-60)/(260*s.U),0,1)[None,:,None].astype(F); A+=Orb(s.W,s.H,T,26*s.U,(1,.4,.1),(1,.85,.5),1.)
        return s.layer(I,A)
    def lights(s,t,T): k=ss(.3,.6,t)*(1+.2*math.sin(t*31)); return [((T[0]+120*s.U,T[1]),V(1,.42,.1)*3.6*k,430*s.U),((T[0]+650*s.U,T[1]),V(1,.4,.1)*3*k,500*s.U)]
class Bombarda(Mon):
    name="09c_bombarda";ks=[(0,258),(1.7,296)];lay=(1.55,-250,-620);bg="left";bgk=dict(zoom=1.05,flip=True);title=("BOMBARDA",.3,1.65,(1,.7,.35));kick=60
    def extra(s): s.C=(s.W*.76,s.H*.45); s.x=ParticleSystem(2600,.55,.6,1.3,radial(s.C,100*s.U,2300*s.U,40*s.U),(1,.35,.06),3.4*s.U,900*s.U,2.3,70*s.U,8,hot=(1,.9,.6)); s.B=np.array(s.C)
    def shk(s,t): return shake(t,.55,s.kick,3.2)
    def lights(s,t,T): e=math.exp(-max(0,t-.55)*2.6)*(t>.55); return [(T,V(1,.5,.2)*1.4*ss(0,.35,t),260*s.U),(s.C,V(1,.55,.22)*9*e,620*s.U)]
    def front(s,t,T,I):
        A=np.zeros_like(I); s.pc.draw(A,t); A+=Orb(s.W,s.H,T,16*s.U,(1,.5,.2),(1,.9,.7),ss(0,.35,t)*(1-ss(.5,.9,t)))
        if .35<t<.6: A+=MagicBeam(s.W,s.H,T,s.C,t,"expelliarmus",1.5,min(1,(t-.35)*6),0,s.U,gain=.8)
        if t>.55:
            a=t-.55; f=Smoke(s.W,s.H,s.C,t,(150+720*(1-math.exp(-a*3.2)))*s.U,2,1.,(.13,.10,.085),(.018,.014,.012),s.C,V(1,.42,.1)*3.4*math.exp(-a*2.3),330*s.U,scale=.4,seed=4); I=over(I,f[...,:3],f[...,3]); s.x.draw(A,t); A+=Orb(s.W,s.H,s.C,(120+150*a)*s.U,(1,.45,.12),(1,.85,.5),2.2*math.exp(-a*6)); A+=rays(np.minimum(A,5),s.C,.2)
        I=s.layer(I,A); return distort(I,s.C,(t-.55)*1500*s.U,90*s.U,60*s.U*(1-(t-.55)/1.15)) if t>.55 else I
class Patronum(BeamCast):
    name="07_patronum";tpos=(.56,.875);clip="P04";sp="patronum";dur=5.6;ks=[(0,30),(1.4,84),(1.7,95),(5.6,163)];lay=(.86,-8,-425);layv=(1.,-5,0);bg="right";t0=1.65;kick=12;title=("EXPECTO PATRONUM",2.1,5.3,(.62,.82,1.));z=(1.,1.10)
    def extra(s):
        def em(tb,r):
            P=np.array([s.tp(x)[0] for x in tb]); a=r.normal(-.12,.55,len(tb)); v=r.uniform(120,1150,len(tb))*s.U; return P,np.stack([np.cos(a)*v,np.sin(a)*v],1)
        c=SP["patronum"]; s.m=ParticleSystem(c["particles"],1.6,5.6,1.9,em,c["color"],2.3*s.U,-40*s.U,1.3,120*s.U,4,hot=c["hot"])
    def stagpos(s,t): a=ss(2.0,4.0,t); g=t-2.0; h=lerp(150,850 if not s.v else 520,a)*s.U; T=s.tp(t)[0]; return lerp(T[0]+90*s.U,(1330 if not s.v else 560)*s.U,a)+max(0,g-1.8)*70*s.U,lerp(T[1],(500 if not s.v else 290)*s.U,a)-14*s.U*math.sin(t*6),h,1-ss(2.0,3.5,t)
    def lights(s,t,T):
        c=np.asarray(SP["patronum"]["color"]); k=s.pw(t); L=[(T,(c+.12)*2.3*k,430*s.U)]
        if t>2: x,y,h,d=s.stagpos(t); L.append(((x,y),(c+.1)*2.6*(1-d*.7),620*s.U))
        return L
    def back(s,t,T,I):
        if t>2: x,y,h,d=s.stagpos(t); I=s.layer(I,Stag(s.W,s.H,"side",t*24,x,y,h,d,t,s.U)*1.15)
        return I
    def front(s,t,T,I):
        c=SP["patronum"]; A=np.zeros_like(I); s.pc.draw(A,t); k=s.pw(t); A+=Orb(s.W,s.H,T,(10+13*min(k,1.6))*s.U,c["color"],c["hot"],.3+k*.7 if t>.75 else 0)
        if t>s.t0:
            g=ss(1.65,2.4,t); C=(T[0]+430*s.U,T[1]-60*s.U); f=Smoke(s.W,s.H,C,t*1.7,620*s.U*g+60,1,.62*g,(.30,.45,.75),(.03,.06,.13),T,V(.4,.65,1.)*2.,360*s.U,2.8,2.); m=(1-.85*s.A)*np.clip((np.arange(s.W)-T[0]+90*s.U)/(200*s.U),0,1)[None].astype(F); I=over(I,f[...,:3]*m[...,None]*.8,f[...,3]*m*.55); s.m.draw(A,t); s.pk.draw(A,t); A+=rays(np.minimum(A,5),T,.25)
        return s.layer(I,A)
class StagRun(Shot):
    name="08_stag";dur=5.;cutin=.0
    def setup(s): s.h=Hall("center",s.W,s.H,1.); s.p=ParticleSystem(3800,0,5.,1.6,lambda tb,r:(lambda P,h:(P+r.normal(0,1,(len(tb),2))*h[:,None]*V(.13,.18),r.normal(0,1,(len(tb),2))*h[:,None]*.25+V(-60,-30)))(np.array([s.pos(x)[:2] for x in tb]),np.array([s.pos(x)[2] for x in tb])),(.3,.62,1.),2.2*s.U,30*s.U,1.,70*s.U,5,hot=(.9,.97,1)); s.e=embers(s.W,s.H,5,200,(.4,.6,1),U=s.U)
    def pos(s,t):
        a=(t/4.55)**2.3; h=lerp(110,1500,a)*s.U; return s.W*(.47+.36*a**1.5),s.H*(.60-.09*a)-20*s.U*abs(math.sin(t*4.2))*(.2+a),h
    def frame(s,t):
        x,y,h=s.pos(t); col=V(.32,.62,1.); g=.5+min(2.2,h/500); I=s.h.frame(s.cam(t,1.,1.1,shake(t,3.6,16,1.2)),[((x,y),col*2.4*g,h*.9+240*s.U)],.30); 
        S=Stag(s.W,s.H,"front",t*25,x,y,h,ss(4.3,5.,t)*.55,t,s.U)*1.2; k=int(min(s.H-1,y+h*.42)); R=np.zeros_like(S); n=min(k,s.H-k); 
        if n>8: R[k:k+n]=S[k-n:k][::-1]; R=cv2.GaussianBlur(R,(0,0),sigmaX=3*s.U,sigmaY=14*s.U); I+=R*.30
        I=ground(s,I,t,(x,y+h*.3),col*3,h*.8+100,.8); A=S; s.p.draw(A,t); s.e.draw(A,t); A+=rays(np.minimum(A,4),(x,y),.22); return s.layer(I,A)+V(.7,.85,1.)*2.2*ss(4.5,4.98,t)
class Protego(Cast):
    name="10_protego";tpos=(.19,.84);clip="P06";dur=5.;ks=[(0,44),(5.,172)];lay=(.92,928,-560);layv=(1.,0,0);bg="center";edge=(0,16);title=("PROTEGO",.95,4.6,(.55,.76,1.));hits=((1.7,(.05,-.05),0),(2.5,(-.35,-.35),1),(3.2,(-.12,.30),0),(3.9,(-.3,.0),1));expo=.40
    def init(s):
        s.R=620*s.U; s.C=(s.W-650*s.U,585*s.U) if not s.v else (s.W*.46,s.H*.56); s.src=[(-80*s.U,s.H*y) for y in (.2,.75,.9,.35)] if not s.v else [(-60,s.H*y) for y in (.1,.9,.2,.8)]
        s.hp=[(s.C[0]-s.R*.72+x*s.R*.3,s.C[1]+y*s.R*1.2) for _,(x,y),_ in s.hits]; s.ps=[ParticleSystem(700,h[0],h[0]+.05,.9,radial(p,200*s.U,1300*s.U,8),(1,.2,.08) if h[2]==0 else (.1,1,.25),2.1*s.U,260*s.U,2.6,40*s.U,i+3,hot=(1,1,.9)) for i,(h,p) in enumerate(zip(s.hits,s.hp))]
        s.pp=ParticleSystem(700,.4,5,1.6,radial(lambda tb:s.tp(tb)[0],20,220*s.U,10),(.3,.6,1),1.8*s.U,-30,1.4,50*s.U,9,hot=(1,1,1))
    def shk(s,t): 
        r=np.zeros(2)
        for h in s.hits: r+=shake(t,h[0],17,5)
        return tuple(r)
    def lights(s,t,T):
        o=ss(.6,1.1,t); L=[(s.C,V(.22,.5,1.)*1.7*o,560*s.U),(T,V(.4,.65,1.)*1.5*ss(.1,.6,t),220*s.U)]
        for h,p in zip(s.hits,s.hp):
            if t>h[0]-.12: L.append((p,(V(1,.15,.06) if h[2]==0 else V(.08,1,.2))*4.5*math.exp(-abs(t-h[0])*5),520*s.U))
        return L
    def front(s,t,T,I):
        A=np.zeros_like(I); s.pp.draw(A,t); A+=Orb(s.W,s.H,T,15*s.U,(.35,.6,1),(1,1,1),ss(.1,.5,t)*(1.+2*math.exp(-abs(t-.65)*8)))
        for h,p,q,ps in zip(s.hits,s.hp,s.src,s.ps):
            nm="expelliarmus" if h[2]==0 else "avada"
            if h[0]-.16<t<h[0]+.18: A+=MagicBeam(s.W,s.H,q,p,t,nm,.8,min(1,(t-h[0]+.16)*7),ss(h[0],h[0]+.17,t)-.1,s.U*1.3,scale=.4)
            ps.draw(A,t); A+=Orb(s.W,s.H,p,46*s.U,SP[nm]["color"],(1,1,1),1.8*math.exp(-(t-h[0])*8) if t>h[0] else 0)
        on=ss(.6,1.5,t)
        if on>0:
            Sh=Shield(s.W,s.H,s.C,s.R,t,on,[(p,h[0],1.) for h,p in zip(s.hits,s.hp)],ang=t*.35,gain=.95); I=cv2.addWeighted(I,1.,I*V(.86,.95,1.1),0,0); A+=Sh
        I=s.layer(I,A)
        for h,p in zip(s.hits,s.hp):
            if 0<t-h[0]<.4: I=distort(I,p,(t-h[0])*1200*s.U,60*s.U,24*s.U*(1-(t-h[0])/.4))
        return I
# ------------------------------------------------------------- dark
class Avada(BeamCast):
    name="12_avada";tpos=(.77,.82);clip="P05";sp="avada";dur=5.;ks=[(0,30),(2.0,86),(2.4,98),(5.,158)];lay=(.70,640,-300);layv=(1.,60,-60);dark=False;ww=(8,7);bg="right";t0=2.35;end=(.10,1.12);endv=(.02,1.12);wB=9.;title=("AVADA KEDAVRA",2.5,4.8,(.4,1.,.45));amb=(.15,.24,.22);expo=.30;edge=(12,0);ybot=1915
    def back(s,t,T,I):
        c=(s.w.X0+430*s.w.s,s.H*.5); f=Smoke(s.W,s.H,c,t*1.2,900*s.U,1,.95*ss(-.5,1.6,t),(.028,.045,.034),(.002,.004,.003),T,V(.05,.9,.15)*s.pw(t)*1.2,420*s.U,3.); return over(I,f[...,:3],f[...,3])
    def post(s,t,T,I):
        if t>s.t0: f=Smoke(s.W,s.H,(s.W*.1,s.H*.95),t*1.4+4,700*s.U,1,.75*ss(s.t0,s.t0+.8,t),(.03,.05,.035),(.002,.004,.003),lerp(T,s.B,.4),V(.06,1,.18)*1.5,420*s.U,-2.5,5.); I=over(I,f[...,:3],f[...,3]*.7)
        return I
class Crucio(Mon):
    name="13a_crucio";clip="P05";sp="expelliarmus";ks=[(0,104),(1.7,128)];lay=(.78,740,-330);tpos=(.83,.84);dark=False;ww=(8,7);bg="left";title=("CRUCIO",.3,1.65,(1,.25,.2));amb=(.2,.18,.2);edge=(12,0)
    def front(s,t,T,I):
        A=np.zeros_like(I); s.pc.draw(A,t)
        if t>.3: 
            r=np.random.default_rng(int(t*15)); A+=Lightning(s.W,s.H,[(T,(T[0]+r.uniform(-1300,700)*s.U,s.H*r.uniform(.6,1.1))) for _ in range(5)],t,(1,.05,.03),(1,.7,.6),s.U,2.6,5,.3,seed=3,gain=1.1); s.pk.draw(A,t); A+=Orb(s.W,s.H,T,26*s.U,(1,.1,.05),(1,.8,.7),1.1)
        return s.layer(I,A)
class Imperio(Mon):
    name="13b_imperio";clip="P05";sp="expelliarmus";ks=[(0,126),(1.7,150)];lay=(.78,180,-330);tpos=(.80,.84);dark=False;ww=(8,7);bg="center";title=("IMPERIO",.3,1.65,(.85,.6,1.));edge=(12,0)
    def lights(s,t,T): return [(T,V(.6,.25,1.)*3*ss(.1,.5,t),480*s.U)]
    def front(s,t,T,I):
        A=np.zeros_like(I); s.pk.draw(A,t); A[...]=A[...,[1,2,0]]*V(1.2,.6,1.2); yy,xx=np.mgrid[0:s.H,0:s.W].astype(F); d=np.hypot(xx-T[0],(yy-T[1])*1.15)/s.U; a=np.arctan2(yy-T[1],xx-T[0]); w=np.zeros_like(d)
        for i in range(6):
            r=(t-.3-i*.17)*1050
            if r>0: w+=np.exp(-((d-r-18*np.sin(a*7+i+t*9))/(9+r*.02))**2)*math.exp(-r/900)
        A+=w[...,None]*V(.7,.32,1.)*1.6; A+=Orb(s.W,s.H,T,24*s.U,(.6,.3,1),(1,.9,1),ss(0,.35,t)); I=s.layer(I,A); r=(t-.3)*1050*s.U; return distort(I,T,r,80*s.U,26*s.U*max(0,1-(t-.3)/1.3)) if t>.3 else I
class DarkLord(Cast):
    name="14_darklord";clip="P10";dur=3.6;ks=[(0,300),(1.0,326),(3.6,383)];lay=(1.08,240,-560);layv=(1.1,60,-100);bg="right";bgk=dict(zoom=1.1,flip=True);wand=False;edge=(40,0);expo=.26;amb=(.13,.22,.19);z=(1.02,1.16);title=("APPARITION",.5,2.2,(.5,.95,.6))
    def tp(s,t): return s.w.tip(max(341,s.f(t)),s.cm(t))
    def init(s): s.C=np.array([s.w.X0+300*s.w.s,s.H*.55]); s.p=ParticleSystem(1600,-.2,3.6,1.5,radial(s.C,50*s.U,520*s.U,330*s.U),SP["dark"]["color"],2.1*s.U,-60*s.U,1.2,140*s.U,3,hot=(.6,1,.6))
    def lights(s,t,T): T=s.tp(t)[0]; return [(s.C+V(260,-200)*s.U,V(.07,.9,.2)*1.5,520*s.U),(T,V(.1,1,.25)*2.6*ss(1.0,1.4,t),330*s.U)]
    def back(s,t,T,I): f=Smoke(s.W,s.H,s.C,t*1.5,980*s.U,1,1.,(.03,.05,.036),(.002,.004,.003),s.C,V(.05,.8,.15)*1.2,400*s.U,3.6); return over(I,f[...,:3],f[...,3])
    def front(s,t,T,I):
        T=s.tp(t)[0]; k=1-ss(.15,1.1,t); f=Smoke(s.W,s.H,s.C,t*2.2+7,820*s.U,1,1.,(.035,.05,.04),(.003,.005,.004),s.C,V(.05,.9,.16)*1.6,330*s.U,5.,3.); m=np.clip(f[...,3]*1.6,0,1)*min(1,k*1.8+.0)+0; I=over(I,f[...,:3]*(m/(f[...,3]+1e-4))[...,None],np.clip(m,0,1)); A=np.zeros_like(I); s.p.draw(A,t)
        if t>1.05: A+=Orb(s.W,s.H,T,(12+16*ss(1.1,3.4,t))*s.U,(.06,1,.18),(.8,1,.8),ss(1.05,1.3,t)*1.1); A+=Lightning(s.W,s.H,[(T,T+V(math.cos(a),math.sin(a))*r*s.U) for a,r in ((.3,330),(2.5,300),(4.2,360))],t,(.05,1,.2),(.7,1,.7),s.U,1.6,3,.28,seed=2,gain=.7)
        return s.layer(I,A)+V(.1,1.,.25)*1.6*ss(3.35,3.58,t)
# ------------------------------------------------------------- elder wand
class Firestorm(Cast):
    name="16_firestorm";tpos=(.22,.84);amb=(.30,.34,.44);clip="P07";dur=6.4;ks=[(0,14),(1.9,58),(2.5,74),(6.4,91)];lay=(.88,975,-85);layv=(1.,0,0);bg="center";ww=(10,6);edge=(0,14);title=("FIRESTORM",2.2,5.9,(1,.62,.25));z=(1.,1.12);expo=.36
    def init(s):
        k=s.w.s; s.C=(s.w.X0+470*k,s.H*.86); 
        def em(tb,r):
            a=r.uniform(0,6.283,len(tb)); R0=r.uniform(250,620,len(tb))*s.U; return np.stack([s.C[0]+np.cos(a)*R0,s.H*r.uniform(.5,1.05,len(tb))],1),np.stack([-np.sin(a)*500,-r.uniform(150,800,len(tb))],1)*s.U
        s.p=ParticleSystem(SP["firestorm"]["particles"],1.6,6.4,1.5,em,(1,.30,.04),2.4*s.U,-120*s.U,.9,160*s.U,4,hot=(1,.85,.4)); s.g=ParticleSystem(500,.2,2.2,.9,lambda tb,r:(np.array([s.ch(x) for x in tb])+r.uniform(-1,1,(len(tb),1))*np.array([170,15])*k,r.normal(0,60,(len(tb),2))*s.U),GOLD,1.9*s.U,-70*s.U,1,50*s.U,5,hot=(1,.95,.7))
    def ch(s,t): return np.array([s.w.X0+450*s.w.s,s.w.Y0+1370*s.w.s-60*s.U*0])
    def tp(s,t): return s.w.tip(max(72,s.f(t)),s.cm(t))
    def shk(s,t): k=ss(2,3.2,t); return (5*k*math.sin(t*37)+2*k*math.sin(t*71),4*k*math.cos(t*43))
    def pw(s,t): return ss(1.7,3.2,t)
    def lights(s,t,T): p=s.pw(t); fl=1+.16*math.sin(t*29)+.1*math.sin(t*47); return [((s.C[0]-380*s.U,s.H*.75),V(1,.42,.1)*(2.6*p*fl+.25*ss(.3,1.5,t)),560*s.U),((s.C[0]+400*s.U,s.H*.6),V(1,.40,.09)*2.4*p*fl,520*s.U)]
    def fire(s,t): return Fire(s.W,s.H,s.C,t,s.U,SP["firestorm"]["power"]*s.pw(t)*1.15,lerp(300,470,ss(2,5,t)),lerp(1.4,3.4,ss(1.8,4.2,t)),.24) if s.pw(t)>0 else None
    def back(s,t,T,I):
        s.fr_=s.fire(t)
        if s.fr_: b=s.fr_[0]; I=s.layer(I*(1-b[...,3:4]*.6),b[...,:3])
        return I
    def front(s,t,T,I):
        A=np.zeros_like(I); T=s.tp(t)[0]
        if s.fr_: 
            m=np.clip((np.arange(s.H)/s.H-.42)/.34,.05,1)[:,None,None].astype(F); m=1-(1-m)*s.A[...,None]*.97; b=s.fr_[1]; I=I*(1-b[...,3:4]*.6*m); A+=b[...,:3]*m
        s.p.draw(A,t); s.g.draw(A,t); f=s.f(t)
        if (72<=f<=93) or f>=122: A+=Orb(s.W,s.H,T,22*s.U,(1,.5,.12),(1,.9,.6),1.2)
        return s.layer(I,A)
class Elements(Shot):
    name="17_elements";dur=4.2;title=("ELEMENTAL CONTROL",.5,3.6,(.75,.85,1.))
    def setup(s): s.h=Hall("low",s.W,s.H,1.); s.C=(s.W/2,s.H*.42); s.p=ParticleSystem(2200,0,4.2,1.4,lambda tb,r:(lambda a,q:(np.stack([s.C[0]+np.cos(a)*q,s.C[1]+np.sin(a)*q*.32],1),np.stack([-np.sin(a)*620,np.cos(a)*200],1)*s.U))(r.uniform(0,6.283,len(tb)),r.uniform(330,520,len(tb))*s.U),(.3,.65,1),2.2*s.U,120*s.U,.8,60*s.U,3,hot=(.9,1,1)); s.x=ParticleSystem(2600,3.35,3.45,1.2,radial(s.C,300*s.U,2300*s.U,150*s.U),(.35,.65,1),3.*s.U,700*s.U,1.9,50*s.U,6,hot=(1,1,1)); s.e=embers(s.W,s.H,4.2,400,U=s.U)
    def frame(s,t):
        C=s.C; k=ss(0,1.2,t); fk=ss(.4,1.8,t); b=1-ss(3.35,3.5,t); cam=s.cam(t,1.,1.16,shake(t,3.35,40,3)); lp=(C[0]+420*s.U*math.cos(t*2.4),C[1]-200*s.U)
        I=s.h.frame(cam,[(C,V(.25,.55,1.)*1.8*k,500*s.U),((C[0],s.H*.8),V(1,.42,.1)*2.4*fk*b,560*s.U)],.28); I=ground(s,I,t,(C[0],s.H*.8),V(1,.4,.1)*3*fk,500*s.U)
        fb,ff=Fire(s.W,s.H,(C[0],s.H*.80),t,s.U,1.25*fk*b,470,1.25,.5); A=fb[...,:3].copy(); I=I+A; 
        if b>0: I=WaterSphere(I,C,SP["water"]["radius"]*s.U*1.15*k*(1+.03*math.sin(t*7))*(.2+.8*b),t,lp,(1.,.75,.55))
        G=ff[...,:3].copy(); s.p.draw(G,t,gain=k*b); s.e.draw(G,t); s.x.draw(G,t)
        if t>1.2 and b>0: rg=np.random.default_rng(int(t*15)); G+=Lightning(s.W,s.H,[((C[0]+x*s.U,-20),(C[0]+rg.uniform(-120,120)*s.U,C[1]-190*s.U)) for x in (-560,480)]+[((C[0]-900*s.U,s.H*.25),(C[0]-200*s.U,C[1]))],t,U=s.U,gain=.75)
        G+=Orb(s.W,s.H,C,150*s.U,(.4,.7,1),(1,1,1),2.4*math.exp(-(t-3.38)*6) if t>3.38 else 0); s.L=A+G; I=I+G
        return distort(I,C,(t-3.38)*1700*s.U,110*s.U,80*s.U*max(0,1-(t-3.38)/.8)) if t>3.38 else I
# ------------------------------------------------------------- the duel
class Duel(Shot):
    """P10 (left, bone wand, green) vs P09 (right, holly wand, red), shared hall, shared light"""
    sx=0;kv=[(0,24),(1.9,56),(2.5,62),(3.09,92),(3.1,178),(9.,238)];kh=[(0,2),(1.9,24),(2.5,50),(3.09,62),(3.1,106),(9.,142)];s_=.64;yv=-190;yh=-150;t0=2.9;name="19_duel";dur=8.4
    def setup(s):
        k=s.H/1080; q=s.s_*k; s.pv=Wizard("P10",q,(-6-s.sx)*k,s.yv*k,False,(9,8),ybot=1918); s.ph=Wizard("P09",q,s.W+(6+s.sx)*k-1080*q,s.yh*k,True,(12,8),ybot=1918); s.h=Hall("duel",s.W,s.H,1.); s.e=embers(s.W,s.H,s.dur,260,U=s.U); s.init()
    def init(s):
        X=lambda tb:s.X(tb); s.cp=ParticleSystem(5200,s.t0+.22,s.dur,.75,radial(X,120*s.U,1500*s.U,12*s.U),(1,.50,.10),2.2*s.U,520*s.U,2.4,70*s.U,3,hot=(1,.92,.65)); s.cb=ParticleSystem(1500,s.t0+.2,s.t0+.28,1.1,radial(X,300*s.U,2300*s.U,12*s.U),(1,.55,.15),2.8*s.U,500*s.U,2.4,60*s.U,5,hot=(1,1,.9))
    def shk(s,t): k=float(t>s.t0+.2); a=shake(t,s.t0+.2,42,2.6); g=(2.5+3.5*ss(s.t0+1,s.dur,t))*k; return a[0]+g*math.sin(t*67),a[1]+g*math.cos(t*59)
    def cm(s,t): return s.cam(t,1.,1.03,s.shk(t),(s.W/2,s.H*.6))
    def tips(s,t): c=s.cm(t); return s.pv.tip(max(54,fmap(t,s.kv)),c)[0],s.ph.tip(max(34,fmap(t,s.kh)),c)[0]
    def X(s,t): a,b=s.tips(t); k=.5+.17*math.sin(t*1.5+.5)*ss(s.t0+.6,s.t0+1.6,t)+.02*math.sin(t*13); return a+(b-a)*k+np.array([0,8*math.sin(t*9)])*s.U
    def pw(s,t): return ss(s.t0-.02,s.t0+.05,t)
    def grow(s,t): return ss(s.t0+.2,s.t0+4.6,t)
    def people(s,I,t,L,L2=None):
        c=s.cm(t)
        for w,ks in ((s.pv,s.kv),(s.ph,s.kh)): P,A=w.layer(fmap(t,ks),c,s.W,s.H,L,(.30,.35,.48)); I=over(I,P,A)
        return I
    def lts(s,t):
        a,b=s.tips(t); x=s.X(t); p=s.pw(t); g=s.grow(t); fl=1+.15*math.sin(t*41); c=ss(1.6,2.8,t)*(t<s.t0); return [(x,V(1,.55,.20)*(1.1+1.1*g)*p*fl,(420+220*g)*s.U),(a,V(.07,1,.2)*(2.4*p*fl+c),330*s.U),(b,V(1,.13,.06)*(2.8*p*fl+c),330*s.U)]
    def beams(s,A,t):
        a,b=s.tips(t); x=s.X(t); p=s.pw(t)
        c=ss(1.6,2.8,t)*(t<s.t0) if t<s.t0 else 1.
        A+=Orb(s.W,s.H,a,(8+12*p)*s.U,(.06,1,.18),(.8,1,.8),c); A+=Orb(s.W,s.H,b,(8+12*p)*s.U,(1,.12,.05),(1,.8,.7),c)
        if t>=s.t0:
            hd=min(1,(t-s.t0)*5+.05); A+=MagicBeam(s.W,s.H,a,x,t,"avada",1.7,hd,-.2,s.U*.95); A+=MagicBeam(s.W,s.H,b,x,t,"expelliarmus",1.7,hd,-.2,s.U*.95,seed=3)
    def clash(s,A,t):
        if t<s.t0+.2: return
        a,b=s.tips(t); x=s.X(t); g=s.grow(t); R0=(26+40*g)*s.U*(1+.12*math.sin(t*53)); A+=Orb(s.W,s.H,x,R0,GOLD,(1,.90,.7),.85); r=np.random.default_rng(int(t*15)); sg=[]
        for i in range(5+int(4*g)): an=r.uniform(0,6.283); l=r.uniform(170,430+330*g)*s.U; sg.append((x,(x[0]+math.cos(an)*l,x[1]+math.sin(an)*l*.8)))
        A+=Lightning(s.W,s.H,sg,t,(1,.55,.18),(1,.95,.8),s.U,1.9,3,.24,seed=1,gain=.8); A+=Lightning(s.W,s.H,[(a,x),(b,x)],t,(.8,.7,.5),(1,1,.9),s.U,1.4,2,.13,seed=8,gain=.4); s.cp.draw(A,t,gain=.7+.5*g); s.cb.draw(A,t); A+=rays(np.minimum(A,4),x,.12)
    def env(s,t,L): 
        I=s.h.frame(s.cm(t),L,.46,dof=1.*s.U); return ground(s,I,t,s.X(t),L[0][1]*.45,560*s.U,.8,.80)
    def frame(s,t):
        L=s.lts(t); I=s.env(t,L); A=np.zeros_like(I); s.beams(A,t); s.clash(A,t)
        R=A[::-1]; h=int(s.H*.9); I=I+cv2.GaussianBlur(cv2.resize(cv2.warpAffine(A,np.array([[1,0,0],[0,-.55,s.H*1.22]],F),(s.W,s.H)),(s.W//4,s.H//4)),(0,0),5).repeat(4,0).repeat(4,1)[:s.H,:s.W]*.16 if s.W%4==0 and s.H%4==0 else I
        I=s.people(I,t,L); I=ground(s,I,t+5,s.X(t),L[0][1]*.5,600*s.U,.75,1.0); s.e.draw(A,t); I=s.layer(I,A); d=t-s.t0-.2
        for k in (0,2.2,4.2):
            if 0<d-k<.9: I=distort(I,s.X(t),(d-k)*1500*s.U,90*s.U,48*s.U*(1-(d-k)/.9))
        return I
class CloseV(Cast):
    name="20a_close_v";clip="P10";dur=1.5;ks=[(0,196),(1.5,222)];lay=(2.3,0,-1630);dark=False;wand=False;bg="duel";bgk=dict(zoom=1.5);z=(1.,1.06);edge=(30,0);expo=.3;src=(1.12,.62);cc=(.07,1,.2);oc=(1,.55,.2)
    def shk(s,t): return (4*math.sin(t*61),3*math.cos(t*53))
    def lights(s,t,T): f=1+.25*math.sin(t*43)+.15*math.sin(t*71); return [((s.W*s.src[0],s.H*s.src[1]),(np.asarray(s.cc)+.05)*5.2*f,900*s.U),((s.W*s.src[0],s.H*(s.src[1]-.45)),np.asarray(s.oc)*2.2*f,800*s.U)]
    def init(s): s.p=ParticleSystem(500,-1,1.5,1.,lambda tb,r:(np.stack([np.full(len(tb),s.W*s.src[0]),s.H*r.uniform(.2,1,len(tb))],1),np.stack([r.uniform(-1500,-300,len(tb))*(1 if s.src[0]>.5 else -1),r.normal(0,200,len(tb))],1)*s.U),s.oc,3*s.U,200*s.U,.9,60*s.U,3,hot=(1,.9,.6))
    def front(s,t,T,I): A=np.zeros_like(I); s.p.draw(A,t); return s.layer(I,A)
class CloseH(CloseV): name="20b_close_h";clip="P09";ks=[(0,98),(1.5,128)];lay=(2.3,-564,-1460);edge=(0,30);src=(-.12,.6);cc=(1,.13,.06);wand=False
class Arrival(Duel):
    name="21_arrival";tpos=(.5,.885);dur=10.6;kv=[(0,176),(10.6,254)];kh=[(0,104),(10.6,142)];kd=[(0,4),(1.6,8),(9.2,148),(10.6,152)];t0=-9;s_=.54;yv=20;yh=40;sx=22;title=("PROTEGO MAXIMA",3.0,6.2,(1,.82,.5))
    def init(s):
        Duel.init(s); k=s.H/1080; s.pd=Wizard("P08",.60*k,s.W/2-.60*k*500,-100*k,True,(10,6),(26,26),1918); s.C=(s.W/2,s.H*.56); s.R=425*s.U
        s.g=ParticleSystem(5200,1.0,10.6,1.7,lambda tb,r:(lambda a,q:(np.stack([s.C[0]+np.cos(a)*q,s.C[1]+260*s.U+np.sin(a)*q*.25],1),np.stack([-np.sin(a)*420,-r.uniform(60,560,len(tb))],1)*s.U))(r.uniform(0,6.283,len(tb)),r.uniform(120,560,len(tb))*s.U),GOLD,2.1*s.U,-40*s.U,.9,90*s.U,7,hot=(1,.93,.65)); s.b=ParticleSystem(3000,1.15,1.25,1.5,radial(s.C,200*s.U,2400*s.U,30*s.U),GOLD,2.6*s.U,300*s.U,2.,60*s.U,8,hot=(1,1,.9)); s.z_=ParticleSystem(4200,9.0,9.1,1.6,radial(s.C,500*s.U,3600*s.U,200*s.U),(1,.7,.3),3.2*s.U,200*s.U,1.6,60*s.U,9,hot=(1,1,.95))
    def shk(s,t): a=shake(t,1.15,46,3); b=shake(t,9.0,70,1.6); g=3.+2*ss(6,9,t); return a[0]+b[0]+g*math.sin(t*67),a[1]+b[1]+g*math.cos(t*59)
    def cm(s,t): z=lerp(1.05,1.0,ss(.9,3.,t))+.015*ss(4,9,t); sh=s.shk(t); return (z,sh[0]*s.U,sh[1]*s.U,s.W/2,s.H*.56)
    def grow(s,t): return 1.
    def X(s,t): a,b=s.tips(t); return (a+b)/2
    def frame(s,t):
        W,H,U=s.W,s.H,s.U; cam=s.cm(t); R0=s.R*cam[0]; on=ss(1.5,2.9,t); arr=ss(1.05,1.5,t); fl=1+.12*math.sin(t*37); a,b=s.tips(t); C=(W/2+cam[1],H*.56+cam[2])
        hA=(C[0]-R0*.90,C[1]+R0*.33); hB=(C[0]+R0*.90,C[1]+R0*.33); el=ss(5.0,6.4,t); fin=math.exp(-abs(t-9.05)*3.); blast=float(t>9.)
        L=[(C,V(1,.60,.22)*(1.2+1.2*arr+7*math.exp(-abs(t-1.18)*5)+9*fin)*fl,(480+120*on)*U),(hA if on>.6 else a,V(.07,1,.2)*3.*(1-blast),340*U),(hB if on>.6 else b,V(1,.13,.06)*3.2*(1-blast),340*U),((C[0],H*.92),V(1,.42,.1)*2.2*el*fl,560*U)]
        I=s.h.frame(cam,L,.36,dof=1.4*U); I=ground(s,I,t,C,V(1,.6,.25)*1.5,620*U,.8,.80); s.L=None
        if t<1.18:   # beams still clashing
            A=np.zeros_like(I); s.beams(A,t); s.clash(A,t); I=s.people(I,t,L); s.e.draw(A,t); I=s.layer(I,A); return I+V(1,.85,.6)*3.2*ss(.98,1.18,t)
        fb,ff=(Fire(W,H,(C[0],H*.90),t,U,1.05*el*(1-blast*ss(9,9.5,t)),500,.95,.42,.34) if el>0 else (None,None))
        f=Smoke(W,H,C,t*1.3,900*U,1,.6,(.10,.085,.07),(.010,.009,.010),C,V(1,.55,.2)*1.8,480*U,2.6); I=over(I,f[...,:3],f[...,3]*.7)
        B=np.zeros_like(I); r=np.random.default_rng(int(t*15)); 
        if el>0: B+=fb[...,:3]
        if t>3.4: B+=Lightning(W,H,[((C[0]+x*U,-30),(C[0]+r.uniform(-260,260)*U,C[1]-R0*.93)) for x in (-700,-200,520)],t,U=U,gain=.75,seed=4)
        I=s.layer(I,B)
        P,Al=s.pd.layer(fmap(t,s.kd),cam,W,H,L,(.24,.24,.32)); ap=ss(1.15,1.75,t); I=over(I,P*ap,Al*ap); A=np.zeros_like(I)
        T=s.pd.tip(fmap(t,s.kd),cam)[0]; A+=Orb(W,H,T,20*U,GOLD,(1,.95,.8),ap*(1.+.2*math.sin(t*19)))
        # water ribbon orbiting inside the dome
        s.g.draw(A,t,gain=arr); s.b.draw(A,t)
        A+=Shield(W,H,C,R0,t,on,[((hA[0],hA[1]),1.9+.62*k,.75) for k in [max(0,int((t-1.9)/.62)-j) for j in range(3)]]+[((hB[0],hB[1]),2.2+.62*k,.75) for k in [max(0,int((t-2.2)/.62)-j) for j in range(3)]],col=(.95,.50,.15),hot=(1,.86,.55),ang=t*.5,gain=.85*(1-ss(9.05,9.5,t)))*(1-.90*Al*ap)[...,None]
        if el>0: 
            m=np.clip((np.arange(H)/H-.62)/.2,0,1)[:,None,None].astype(F); m=1-(1-m)*Al[...,None]*.95; A+=ff[...,:3]*m
        if t<9.15:
            ha=hA if on>.55 else (C[0]-R0*.35,C[1]); hb=hB if on>.55 else (C[0]+R0*.35,C[1]); k=1-ss(8.95,9.15,t); A+=MagicBeam(W,H,a,ha,t,"avada",1.4,1.,-.2,U*.95,gain=k); A+=MagicBeam(W,H,b,hb,t,"expelliarmus",1.4,1.,-.2,U*.95,3.,gain=k)
            for p,c in ((ha,(.1,1,.25)),(hb,(1,.2,.08))): A+=Orb(W,H,p,34*U*fl,c,(1,1,.9),1.1*k); A+=Lightning(W,H,[(p,(p[0]+math.cos(q)*250*U*(1 if p is hb else -1),p[1]+math.sin(q)*300*U)) for q in r.uniform(-1.4,1.4,4)],t,c,(1,1,.9),U,1.5,2,.26,seed=int(p[0])%50,gain=.55*k)
        if el>0:
            wk=el*(1-ss(8.9,9.1,t))
            for i in range(2):
                an=t*1.7+i*3.14; wp=(C[0]+math.cos(an)*R0*.80,C[1]+R0*.30+math.sin(an)*70*U)
                if wk>.05: J=WaterSphere(I,wp,74*U*wk*(1+.12*math.sin(an)),t+i*5,C,(1,.8,.55),.6); I=J if math.sin(an)>0 else J+(I-J)*Al[...,None]
        s.z_.draw(A,t)
        if t>9: A+=Orb(W,H,C,220*U,GOLD,(1,.95,.8),3.*math.exp(-(t-9)*2.2))
        A+=rays(np.minimum(A,5),C,.18); S_=A
        # foreground duellists, in front of the dome
        cc=cam
        for w,ks,D in ((s.pv,s.kv,-1),(s.ph,s.kh,1)):
            P,Aw=w.layer(fmap(t,ks),cc,W,H,L,(.28,.32,.44))
            if blast: sh=D*900*U*(t-9)**1.5; M=np.array([[1,0,sh],[0,1,0]],F); P=cv2.warpAffine(P,M,(W,H)); Aw=cv2.warpAffine(Aw,M,(W,H))
            I=over(I,P,Aw); S_=S_*(1-.72*Aw[...,None])
        s.e.draw(S_,t); I=s.layer(I,S_)
        for t1,v,am in ((1.18,2100,70),(9.02,1500,120)):
            if 0<t-t1<1.1: I=distort(I,C,(t-t1)*v*U,120*U,am*U*(1-(t-t1)/1.1))
        I=I+V(1,.85,.6)*3.2*math.exp(-(t-1.18)*7); return I+V(1,.93,.82)*7*ss(9.9,10.6,t)**2.5
# ------------------------------------------------------------- ending
class End(Shot):
    name="22_end";dur=10.5;cutout=1.4
    def setup(s): s.h=Hall("center",s.W,s.H,1.); s.e=embers(s.W,s.H,s.dur,700,U=s.U); s.or_=[(1,.12,.05),(1,.62,.16),(.08,1,.2)]
    def frame(s,t):
        W,H,U=s.W,s.H,s.U; L=[];A=np.zeros((H,W,3),F)
        for i,c in enumerate(s.or_):
            x=W/2+(i-1)*W*(.17 if not s.v else .26); y=H*.30+14*U*math.sin(t*1.3+i*1.7); g=ss(.8+i*.35,2.+i*.35,t)*(1-ss(8.6,9.6,t)); L.append(((x,y),np.asarray(c)*1.5*g,320*U)); A+=Orb(W,H,(x,y),8*U,c,(1,1,1),g*1.1)
        I=s.h.frame(s.cam(t,1.18,1.),L,.36*(1-.45*ss(2,4,t))); I=ground(s,I,t,(W/2,H*.4),(1,.6,.3),700*U); s.e.draw(A,t,gain=.9); I=s.layer(I,A)
        yy,xx=np.mgrid[0:H,0:W].astype(F); I=I*(1-.75*ss(1.3,2.,t)*np.exp(-((xx-W/2)/(W*(.27 if not s.v else .5)))**2-((yy-H*.53)/(H*.15))**2))[...,None]
        I=draw_text(I,"세 개의 지팡이. 한 명의 마법사.",H*.47,46*U,t,1.6,4.7,(1,.86,.62),KR,7*U,.5); I=draw_text(I,"PROJECT WIZARD",H*.47,(104 if not s.v else 84)*U,t,5.0,10.2,(1,.74,.36),"CinzelDecorative-Bold.ttf",8*U,1.)
        I=draw_text(I,"FAN-MADE SHORT FILM",H*.60,28*U,t,5.7,10.2,(.85,.8,.72),track=10*U,glow=.3); I=draw_text(I,"비공식 팬메이드 영상 · 모든 마법은 코드로 제작된 특수효과입니다",H*.665,24*U,t,6.1,10.2,(.7,.7,.72),KR,3*U,.2,sweep=False)
        return I+V(1,.93,.82)*7*max(0.,1-t/.85)**4
ORDER=[Open,Room,BoxA,BoxB,BoxC,Lumos,Title,Ch2,ExpelA,ExpelB,Patronum,StagRun,Stupefy,Incendio,Bombarda,Protego,Ch3,Avada,Crucio,Imperio,DarkLord,Ch4,Firestorm,Elements,Ch5,Duel,CloseV,CloseH,Arrival,End]
BY={c.name:c for c in ORDER}

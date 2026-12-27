"""Original synthesized score + SFX, frame-synchronised to the shot list. No third-party audio; the spell shouts are the performer's own recordings."""
import os,sys,math,json,numpy as np,scipy.signal as sg,scipy.io.wavfile as wf
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0,ROOT); SR=48000; WAV=os.environ.get("WAVS",ROOT+"/Audio/src")
rng=np.random.default_rng(11)
def T(d): return np.arange(round(d*SR))/SR
def bp(x,a,b,o=2): return sg.sosfilt(sg.butter(o,[a,min(b,SR/2-100)],"band",fs=SR,output="sos"),x)
def lp(x,a,o=2): return sg.sosfilt(sg.butter(o,a,"low",fs=SR,output="sos"),x)
def hp(x,a,o=2): return sg.sosfilt(sg.butter(o,a,"high",fs=SR,output="sos"),x)
def ns(d): return rng.normal(0,1,round(d*SR))
def norm(x,g=1.): return x/(np.abs(x).max()+1e-9)*g
def sweepbp(x,f0,f1,q=.5,B=2048):
    """time-varying band-pass by overlap-add STFT"""
    f,t,Z=sg.stft(x,SR,nperseg=B); fc=np.geomspace(f0,f1,Z.shape[1]); Z=Z*np.exp(-(np.log((f[:,None]+1)/fc[None])/q)**2); return sg.istft(Z,SR,nperseg=B)[1][:len(x)]
def boom(d=2.6,f=95,g=1.): t=T(d); return norm(np.tanh(2.2*np.sin(2*np.pi*(32*t+ (f-32)/7*(1-np.exp(-7*t))))*np.exp(-t*1.9))+.35*lp(ns(d),240)*np.exp(-t*4)+.25*hp(ns(d),1500)*np.exp(-t*28),g)
def charge(d=.9,f0=180,f1=1500): t=T(d); e=(t/d)**2.2; return norm(e*(sweepbp(ns(d),f0*2,f1*2.4)*.9+.25*np.sin(2*np.pi*np.cumsum(np.geomspace(f0,f1,len(t)))/SR)*(1+.5*np.sin(2*np.pi*23*t))),.6)
def cast(d=1.2): t=T(d); return norm(sweepbp(ns(d),5200,260,.6)*np.exp(-t*4.2)*2+.7*np.sin(2*np.pi*np.cumsum(1500*np.exp(-t*9)+70)/SR)*np.exp(-t*5),.9)
def beam(d,f=110,rough=1.): t=T(d); lf=1+.35*np.sin(2*np.pi*17*t)+.2*np.sin(2*np.pi*31.3*t); s=sum(sg.sawtooth(2*np.pi*f*k*t+rng.uniform(0,6))*a for k,a in ((1,1),(1.007,1),(2.01,.6),(3.02,.35))); s=np.tanh(bp(s,120,2600)*lf*1.4)+rough*.8*bp(ns(d),900,5200)*lf*.5; e=np.minimum(1,t*25)*np.minimum(1,(d-t)*7); return norm(s*e,.5)
def crackle(d,rate=26):
    x=np.zeros(int(d*SR)); 
    for p in rng.uniform(0,max(.01,d-.06),int(rate*d)): n=int(SR*rng.uniform(.004,.045)); i=int(p*SR); b=rng.normal(0,1,n)*np.exp(-np.linspace(0,6,n))*rng.uniform(.2,1); x[i:i+n]+=b[:len(x)-i]
    return norm(hp(x,1200)+.5*bp(x,300,1200),.6)
def thunder(d=2.8): t=T(d); return norm(np.concatenate([crackle(.25,130)*2,np.zeros(round(d*SR))])[:len(t)]+1.5*lp(ns(d),320)*np.exp(-t*1.7)*(1+.7*lp(ns(d),7)*20),.9)
def fire(d): t=T(d); m=1+1.6*lp(ns(d),5)*25; e=np.minimum(1,t*1.4)*np.minimum(1,(d-t)*2.5); return norm((bp(ns(d),70,650)*m*1.5+.35*bp(ns(d),700,4200)*m)*e+.35*crackle(d,34)*e,.75)
def shield(d=2.2): t=T(d); return norm(sum(np.sin(2*np.pi*f*t*(1+.002*np.sin(2*np.pi*5*t)))*np.exp(-t*k)*a for f,k,a in ((220,1.1,1),(331,1.3,.8),(554,1.7,.6),(882,2.1,.5),(1319,2.8,.35),(2217,3.6,.2)))*np.minimum(1,t*7)+.5*sweepbp(ns(d),300,4200,.45)*np.exp(-((t-.35)/.3)**2),.65)
def ping(d=1.6): t=T(d); return norm(sum(np.sin(2*np.pi*f*t)*np.exp(-t*k) for f,k in ((740,4),(1187,5),(1874,7),(2963,9)))+1.4*boomlet(d),.7)
def boomlet(d): t=T(d); return np.sin(2*np.pi*(48*t+ 14*(1-np.exp(-14*t))))*np.exp(-t*6)
def whoosh(d=1.1,up=True): t=T(d); return norm(sweepbp(ns(d),250 if up else 3800,3800 if up else 250,.55)*np.sin(np.pi*t/d)**1.6,.6)
def choir(d,notes,a=1.2,r=1.6,br=1.):
    t=T(d); x=np.zeros(len(t))
    for f in notes:
        for k in range(5): fv=f*(1+rng.uniform(-.0045,.0045)); vib=.0035*np.sin(2*np.pi*rng.uniform(4.6,5.8)*t+rng.uniform(0,6)); ph=2*np.pi*fv*np.cumsum(1+vib)/SR+rng.uniform(0,6); x+=sum(np.sin(ph*h)/h**1.25 for h in range(1,9))
    y=sum(bp(x,c*.88,c*1.13,1)*g for c,g in ((620,1.),(1080,.6*br),(2650,.22*br)))+.35*lp(x,420); return norm(y*np.minimum(1,t/a)*np.minimum(1,(d-t)/r),.5)
def strings(d,notes,a=.25,r=.6,cut=2400): t=T(d); x=sum(sg.sawtooth(2*np.pi*f*(1+q)*t+rng.uniform(0,6)) for f in notes for q in (-.004,-.0012,.0016,.0042)); return norm(lp(x,cut)*np.minimum(1,t/a)*np.clip((d-t)/r,0,1),.5)
def brass(d,notes): t=T(d); x=sum(sg.sawtooth(2*np.pi*f*(1+q)*t) for f in notes for q in (-.003,0,.003)); e=np.minimum(1,t/.05)*np.exp(-t*1.1)*np.clip((d-t)/.3,0,1); return norm(np.tanh(1.4*norm(lp(x,480)*.7+lp(x,2300)*e*.5))*e,.7)
def drum(d=1.2,f=62): t=T(d); return norm(np.sin(2*np.pi*(f*t+2.2*(1-np.exp(-t*32))))*np.exp(-t*5.5)+.35*bp(ns(d),150,1400)*np.exp(-t*34),.9)
def bell(f,d=3.): t=T(d); return norm(sum(np.sin(2*np.pi*f*h*t)*np.exp(-t*k)*a for h,k,a in ((1,1.4,1),(2.01,2,.5),(3.02,3.1,.3),(5.4,5,.14))),.35)
class Mix:
    def __init__(s,d): s.n=int(d*SR); s.b={k:np.zeros((s.n+SR*8,2)) for k in ("mus","sfx","vox")}
    def add(s,x,t,g=1.,pan=0.,bus="sfx"):
        i=int(t*SR); 
        if i<0: x=x[-i:];i=0
        L=s.b[bus]; m=min(len(x),len(L)-i)
        if m>0: L[i:i+m]+=x[:m,None]*g*np.array([math.cos((pan+1)*math.pi/4),math.sin((pan+1)*math.pi/4)])*1.3
def reverb(x,d=2.6,wet=.3,seed=0):
    r=np.random.default_rng(seed); t=T(d); ir=np.stack([lp(r.normal(0,1,len(t)),5200,1)*np.exp(-t*5.2/d*1.3) for _ in range(2)],1); ir[:int(.018*SR)]=0; ir/=np.sqrt((ir**2).sum(0)); return x+wet*np.stack([sg.fftconvolve(x[:,c],ir[:,c])[:len(x)] for c in range(2)],1)
N=lambda m:440*2**((m-69)/12)
def shout(M,cid,a,b,t,g=1.,pan=0.):
    r,x=wf.read(f"{WAV}/{cid}.wav"); x=x[int(a*r):int(b*r)].astype(float)/32768; x=x.mean(1) if x.ndim>1 else x
    x=sg.resample_poly(x,SR,r); n=int(.03*SR); x[:n]*=np.linspace(0,1,n); x[-n*3:]*=np.linspace(1,0,n*3); x=hp(lp(x,9000),110); x=norm(x); x=np.tanh(x*1.8); low=sg.resample_poly(x,109,100)[:len(x)]*.28; M.add(norm(x+np.pad(low,(0,len(x)-len(low)))),t,g*.62,pan,"vox")
def build(shots,st,D):
    """shots: name->list; st: name->start time"""
    M=Mix(D); S=lambda n,o=0.:st[n]+o; has=lambda n:n in st; A=M.add
    # ---- musical bed: D minor, 100 bpm pulse, key changes per chapter
    secs=sorted((v,k) for k,v in st.items()); prog=[[38,45,50,53],[34,41,50,53],[36,43,48,55],[33,45,49,52]]; bar=2.4; k=0; t=0.
    calm=[(S(n),S(n)+d) for n,d in shots if n[:2] in("01","02","03","04","05","11","15","18","22")]
    while t<D-2:
        c=prog[k%4]; q=any(a<=t<b for a,b in calm); f=[N(x) for x in c]; A(strings(bar+.9,[f[0],f[1]],.5,.9,520),t,.34,0,"mus"); A(choir(bar+1.4,[f[1]*2,f[2]*2,f[3]*2] ,.9,1.4,.7),t,.15 if q else .22,(-.3 if k%2 else .3),"mus")
        if not q:
            for i in range(8): A(strings(.24,[f[[0,2,3,2,1,2,3,2][i]]*2],.01,.12,2600),t+i*bar/8,.20*(1.2 if i%4==0 else .8),.35*math.sin(i),"mus")
            for i,g in ((0,1.),(3,.55),(4,.8),(6,.6),(7,.4)): A(drum(1.,58+4*(i%2)),t+i*bar/8,.42*g,0,"mus")
            if k%2==0: A(brass(bar*.9,[f[0],f[1],f[2]]),t,.26,0,"mus")
        k+=1; t+=bar
    for n,d in shots:
        s=S(n)
        if n=="01_open":
            for i,m in enumerate((74,77,81,80,77,74,73,74)): A(bell(N(m)),s+.6+i*.62,.55,-.4+.1*i,"mus")
            A(whoosh(1.7),s+4.4,.8); A(boom(),s+6.,.7)
        elif n[:3]=="02b" or n[:3]=="02c" or n[:3]=="02d": A(drum(1.4,48),s,.75); A(whoosh(.7,False),s-.1,.3); [A(bell(N(m),1.8),s+.5+i*.12,.32,.5-.2*i) for i,m in enumerate((86,89,93))]
        elif n[:3]=="02a": A(boom(3,60),s,.45)
        elif n=="03_lumos":
            A(charge(.8,300,2200),s+.05,.5); A(ping(2.4),s+.85,.55); A(choir(5.2,[N(74),N(81),N(86)],.9,1.),s+.9,.30); t0=T(5.); A(norm(np.sin(2*np.pi*520*t0)*(1+.4*np.sin(2*np.pi*6*t0))+.5*np.sin(2*np.pi*784*t0),.2)*np.minimum(1,t0*2),s+.9,.35); A(whoosh(.5,False),s+5.6,.9); A(boom(2.,60),s+5.9,.6)
        elif n=="04_title": A(charge(.62,60,900),s-.02,.6); A(thunder(),s+.6,.9); A(boom(3.6),s+.6,1.1); A(brass(3.4,[N(38),N(45),N(50),N(57)]),s+.6,.9,0,"mus"); A(choir(4.,[N(62),N(65),N(69),N(74)],.2,1.6),s+.6,.55,0,"mus")
        elif "_ch" in n: A(boom(2.6,70),s+.1,.85); A(whoosh(1.),s+1.55,.45); A(brass(2.,[N(38),N(45)]),s+.1,.5,0,"mus")
        elif n=="06a_harry": A(whoosh(1.),s-.3,.5); A(charge(1.6,120,700),s+.1,.35)
        elif n=="06b_expelliarmus": shout(M,"P03",4.95,6.45,s+.30,1.15); A(charge(.9),s+.45,.6); A(cast(),s+1.35,1.); A(boom(),s+1.35,.75); A(beam(3.1,98),s+1.35,.55,.15); A(crackle(3.),s+1.4,.4,.3)
        elif n=="07_patronum": shout(M,"P04",.95,1.9,s+.0,.9); shout(M,"P04",1.9,5.3,s+.75,1.); A(charge(.9,300,2400),s+.75,.45); A(ping(2.2),s+1.65,.7); A(choir(4.6,[N(62),N(69),N(74),N(77)],.4,1.2,1.3),s+1.6,.62); A(norm(bp(ns(3.9),900,7000)*np.minimum(1,T(3.9)*2),.3),s+1.65,.35,.4)
        elif n=="08_stag": 
            A(choir(5.4,[N(62),N(69),N(74),N(81)],.2,1.,1.4),s-.1,.72); A(brass(2.4,[N(38),N(50),N(57)]),s,.5,0,"mus")
            for i in range(15): x=i*.31*(1-.004*i); A(drum(.4,85),s+x,.10+.05*i,(-1)**i*.25); A(drum(.3,110),s+x+.09,.08+.035*i,-(-1)**i*.25)
            A(whoosh(1.6),s+3.4,1.)
        elif n in("09a_stupefy","09b_incendio","09c_bombarda","13a_crucio","13b_imperio"):
            A(whoosh(.45),s-.18,.45); A(charge(.35,300,1500),s,.4)
            if n[-1]=="y": A(cast(),s+.35,1.); A(boom(1.6),s+.35,.7); A(beam(1.3,130),s+.36,.5)
            elif "incendio" in n: A(fire(1.6),s+.2,1.1); A(cast(.8),s+.35,.6); A(boom(1.5,70),s+.35,.5)
            elif "bombarda" in n: A(cast(.4),s+.33,.6); A(boom(2.4,120),s+.55,1.25); A(thunder(2.),s+.55,.8,.3)
            elif "crucio" in n: A(crackle(1.45,90),s+.3,1.1); A(beam(1.4,61,2.),s+.3,.6); A(boom(1.4),s+.3,.5)
            else: t0=T(1.6); A(norm(np.sin(2*np.pi*np.cumsum(92+16*np.sin(2*np.pi*5.5*t0))/SR)+.5*np.sin(2*np.pi*np.cumsum(369+60*np.sin(2*np.pi*5.5*t0))/SR),.5)*np.exp(-t0*1.3),s+.3,.9); A(shield(1.5),s+.3,.4)
        elif n=="10_protego":
            shout(M,"P06",0.,.75,s+.15,1.1); A(shield(3.),s+.6,1.); A(boom(1.8,60),s+.65,.5)
            for h in (1.7,2.5,3.2,3.9): A(cast(.5),s+h-.17,.55,-.7); A(ping(),s+h,.85,-.35); A(crackle(.5,60),s+h,.5,-.4)
        elif n=="12_avada": shout(M,"P05",1.0,4.9,s+.05,1.2); A(charge(1.1,50,700),s+1.25,.7); A(cast(),s+2.35,1.); A(boom(3.,110),s+2.35,1.); A(beam(2.65,55,1.5),s+2.35,.8,-.2); A(crackle(2.6,45),s+2.35,.6,-.3); A(choir(5.,[N(38),N(39),N(45)],1.,.6),s,.5,0,"mus")
        elif n=="14_darklord": A(whoosh(1.3,False),s,.9); t0=T(3.6); A(norm(lp(ns(3.6),190)*(1+np.sin(2*np.pi*1.3*t0)*.6),.7),s,.7); A(cast(.9),s+1.05,.5); A(crackle(2.4,30),s+1.1,.55); A(choir(3.7,[N(37),N(38),N(44)],.5,.4),s,.6,0,"mus"); A(whoosh(.8),s+2.85,.8)
        elif n=="16_firestorm": shout(M,"P07",.28,2.3,s+.0,1.2); A(charge(1.4,40,500),s+.7,.7); A(boom(3.,80),s+2.1,1.); A(fire(4.8),s+1.7,1.35); A(cast(),s+2.1,.6); A(brass(3.4,[N(38),N(45),N(50),N(53)]),s+2.1,.7,0,"mus")
        elif n=="17_elements": A(fire(3.3),s+.3,.8); A(norm(sweepbp(ns(3.4),260,900,.35)*(1+.6*np.sin(2*np.pi*3*T(3.4))),.5),s,.6); [A(thunder(1.6),s+x,.45,p) for x,p in ((1.2,-.5),(2.2,.5))]; A(charge(1.1,80,1800),s+2.25,.6); A(boom(3.,130),s+3.36,1.25); A(ping(2.),s+3.36,.6)
        elif n=="19_duel":
            c=s+2.9; A(whoosh(.8),s+1.55,.4,-.6); A(whoosh(.8),s+1.45,.4,.6); shout(M,"P10",.05,3.2,s+.12,.9,-.55); shout(M,"P09",.05,1.75,s+1.1,1.,.55); A(charge(1.1,70,1100),c-1.1,.6); A(cast(),c,.9,-.6); A(cast(),c,.9,.6); A(boom(3.4,130),c+.2,1.35); A(thunder(),c+.2,.8)
            A(beam(5.4,55,1.4),c,.62,-.5); A(beam(5.4,98),c,.62,.5); A(crackle(5.3,70),c+.2,.75); [A(boom(1.8,90),c+.2+x,.75) for x in (2.2,4.2)]; [A(thunder(1.6),c+x,.45,p) for x,p in ((1.3,-.4),(2.9,.4),(4.,-.2))]
        elif n[:3]=="20a" or n[:3]=="20b": q=-1 if n[2]=="a" else 1; A(beam(1.6,55 if q<0 else 98,1.3),s-.05,.7,-.4*q); A(crackle(1.5,70),s,.6); A(drum(1.,50),s,.8)
        elif n=="21_arrival":
            A(beam(1.2,70,1.4),s,.8); A(crackle(1.2,80),s,.7); A(charge(1.,90,2400),s+.18,.8); A(boom(3.6,140),s+1.17,1.45); A(shield(3.6),s+1.5,1.25); A(choir(8.,[N(50),N(57),N(62),N(69),N(74)],.5,.8,1.3),s+1.2,.72,0,"mus"); A(brass(3.,[N(38),N(45),N(50),N(57)]),s+1.2,.95,0,"mus"); A(brass(3.,[N(34),N(46),N(53),N(58)]),s+4.8,.8,0,"mus")
            A(beam(7.9,55,1.4),s+1.3,.42,-.6); A(beam(7.9,98),s+1.3,.42,.6)
            for i in range(12): A(ping(1.),s+1.9+.62*i,.32 if i<12 else 0,-.6); A(ping(1.),s+2.2+.62*i,.32 if i<11 else 0,.6)
            [A(thunder(2.),s+x,.5,p) for x,p in ((3.4,-.4),(5.2,.4),(6.9,-.3))]; A(fire(4.),s+5.,.8); A(charge(1.9,50,2600),s+7.15,1.); A(boom(4.,150),s+9.03,1.7); A(thunder(3.2),s+9.03,.9); A(ping(3.),s+9.03,.7)
        elif n=="22_end":
            for i,m in enumerate((74,77,81,80,77,74,73,74)): A(bell(N(m),3.4),s+1.7+i*.8,.62,-.4+.1*i,"mus")
            A(choir(8.5,[N(50),N(57),N(62),N(65)],1.5,3.),s+1.,.40,0,"mus"); A(boom(3.,55),s+5.,.5); A(strings(4.6,[N(38),N(45),N(50),N(54)],.6,2.6,1500),s+5.2,.5,0,"mus")
    mus=reverb(M.b["mus"],3.4,.42,1); sfx=reverb(M.b["sfx"],2.4,.24,2); vox=reverb(M.b["vox"],2.,.34,3)
    env=lp(np.abs(M.b["vox"]).max(1),6)*4; env2=lp(np.abs(M.b["sfx"]).max(1),5)*1.2; mus*=(1/(1+np.clip(env,0,2)*1.3+np.clip(env2,0,2)*.5))[:,None]; sfx*=(1/(1+np.clip(env,0,2)*.8))[:,None]
    x=(mus*.95+sfx*.62+vox*1.15)[:s_len(D)]; x=hp(x.T,24).T; x/=np.percentile(np.abs(x),99.7)/.62; x=np.tanh(x*1.05)*.93; n=int(.05*SR); x[:n]*=np.linspace(0,1,n)[:,None]; n=int(.9*SR); x[-n:]*=np.linspace(1,0,n)[:,None]
    return x,dict(music=mus[:s_len(D)],sfx=sfx[:s_len(D)],voice=vox[:s_len(D)])
def s_len(D): return int(round(D*SR))
def save(p,x): wf.write(p,SR,(np.clip(x,-1,1)*32767).astype(np.int16))

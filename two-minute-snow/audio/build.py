"""「2분짜리 눈」 사운드: 낭송 편집 + 작곡(80BPM, 40마디=120초) + 효과음 합성 + 믹스
python audio/build.py <piano samples dir> <soundfont.sf3> → audio/mix.wav, src/vo.js"""
import sys,os,json,re,subprocess,numpy as np,soundfile as sf,mido,librosa,glob
from scipy.signal import butter,sosfilt,fftconvolve,resample_poly
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));A=R+"/audio";PS,SF=sys.argv[1:3];SR=48000;N=120*SR;BT=.75;TMP="/tmp/snowmix";os.makedirs(TMP,exist_ok=True)
rs=np.random.RandomState(7)
def bus():return np.zeros((N+SR*8,2),np.float32)
def add(b,y,t,g=1,pan=0):
    i=int(t*SR);y=np.asarray(y,np.float32)
    if i<0:y=y[-i:];i=0
    if y.ndim==1:a=(pan+1)*np.pi/4;y=np.stack([y*np.cos(a),y*np.sin(a)],1)*1.2
    n=min(len(y),len(b)-i)
    if n>0:b[i:i+n]+=y[:n]*g
def filt(y,k,f,o=2):return sosfilt(butter(o,f,k,fs=SR,output="sos"),y,axis=0)
def env(n,a,d):t=np.arange(n)/SR;return np.minimum(1,t/max(a,1e-4))*np.exp(-t/d)
def ir(sec,dk,lp):
    n=int(sec*SR);t=np.arange(n)/SR;y=rs.randn(n,2)*np.exp(-t/dk)[:,None];y=filt(y,"low",lp);y[:int(.012*SR)]*=.1;return y/np.sqrt((y**2).sum(0))
HALL,ROOM=ir(4.5,1.05,5200),ir(.9,.16,6500)
def verb(b,h):return fftconvolve(b,h,axes=0)[:len(b)].astype(np.float32)
# ── 낭송 ──
def load(f,a=None,b=None):
    o=f"{TMP}/{os.path.basename(f)[:-4]}.wav"
    # 청년 목소리를 소년 음역으로: 성도(포먼트) +20%, 음높이 추가 +30%, 살짝 느리게
    boy="w_" in f
    af="rubberband=pitch=1.2:formant=shifted:pitchq=quality:tempo=0.87,rubberband=pitch=1.3:formant=preserved:pitchq=quality" if boy else "rubberband=pitch=1.16:formant=shifted:pitchq=quality"
    subprocess.run(["ffmpeg","-y","-v","error","-i",f,"-af",(f"atrim={a}:{b},asetpts=PTS-STARTPTS,afade=t=in:d=0.012," if a is not None else "")+"adelay=300:all=1,apad=pad_dur=0.4,"+af,"-ar",str(SR),"-ac","1",o],check=True);return sf.read(o)[0]
def cut(f,start,end,lo,hi): # 원본에서 자른 뒤 가공 (첫 자음 보존)
    y=load(f"{A}/vo/{f}.mp3",max(0,lo,start-.14),min(hi,end+.16))
    e=np.sqrt(np.convolve(y**2,np.ones(480)/480,"same"));k=np.where(e>e.max()*.012)[0];y=y[max(0,k[0]-1400):k[-1]+3000].copy();y[:200]*=np.linspace(0,1,200);y[-2400:]*=np.linspace(1,0,2400)**1.5;return y
def cts(f):
    d=json.load(open(f"{A}/vo/{f}.json"));return "".join(d["characters"]),d["character_start_times_seconds"],d["character_end_times_seconds"]
def phrase(f,txt):
    t,s,e=cts(f);i=t.index(txt);j=i+len(txt)-1;p=i-1
    while p>0 and not('가'<=t[p]<='힣'):p-=1
    q=j+1
    while q<len(t)-1 and not('가'<=t[q]<='힣'):q+=1
    return cut(f,s[i],e[j],(e[p]+.02 if '가'<=t[p]<='힣' else 0),(s[q]-.02 if '가'<=t[q]<='힣' else 99))
LN=dict(title=("w_t5","이 분짜리 눈",2.0),name=("w_n3","지은이... 최선 유",4.2),l1=("w_2","친구들 외침에, 고개를 돌리니",15.75),l2=("w_2","하얀 좁쌀 같은 싸라기눈이",22.2),l3=("w_2","창문을 톡톡 두드리며 쏟아진다",30.75),l4=("w_2","커다란 눈사람 만들 생각에",39.9),l5=("w_2","심장이 쿵쾅! 쿵쾅! 뛰었는데",48.75),l6=("w_2","딱, 이 분",61.05),l7=("w_g0","운동장이, 젖기도 전에",67.0),l8a=("w_2","눈은 마법처럼",74.0),l8b=("w_2","흔적도 없이 사라졌다",76.7),l9=("w_2","아쉬운 마음에",82.3),l10a=("w_2","빈 하늘만",90.6),l10b=("w_2","한참",94.5),l10c=("w_2","멍하니 올려다봤다",97.0))
VO={};vo=bus();duck=np.zeros(N+SR*8)
for k,(f,t,at) in LN.items():
    y=phrase(f,t);y=filt(y,"high",95);y=y/np.sqrt(np.mean(y[np.abs(y)>.02]**2))*.115;y=np.tanh(y*1.6)/1.6;y=y+.25*filt(y,"high",3500)
    add(vo,y,at);sf.write(f'{TMP}/L_{k}.wav',y,SR);VO[k]=[at,round(at+len(y)/SR-.15,3)];duck[int((at-.15)*SR):int((at+len(y)/SR+.1)*SR)]=1
open(R+"/src/vo.js","w").write("// audio/build.py가 만든 낭송 시각\nexport const VO="+json.dumps(VO)+";\n");print(VO)
cry=bus()
for f,at,g,p in(("w_y",13.38,1.0,-.35),("y2",13.62,.42,-.1),("y3",14.35,.45,.45),("s_lily",14.0,.22,.7)):
    y=load(f"{A}/vo/{f}.mp3");y=y/np.abs(y).max()*.5;add(cry,y,at,g,p)
cry[int(15.4*SR):]=0;cry[int(14.9*SR):int(15.4*SR)]*=np.linspace(1,0,int(15.4*SR)-int(14.9*SR))[:,None]
# ── 음악 ──
NN={n:i for i,n in enumerate("C Db D Eb E F Gb G Ab A Bb B".split())}
def m(s):q=re.match(r"([A-G]b?)(\d)",s);return 12*(int(q[2])+1)+NN[q[1]]
T={k:[] for k in("piano","str","pizz","cel","glock","box","flute","cello","harp")}
def n(ins,t,p,d,v):T[ins].append((t,m(p) if isinstance(p,str) else p,d,v))
B=lambda b,q=0:b*3+q*BT
def arp(ins,b,ps,step=.5,v=50,d=1.4,span=4):
    for i in range(int(span/step)):n(ins,B(b,i*step)+rs.uniform(-.006,.01),ps[i%len(ps)],d,v+rs.randint(-5,6)+(6 if i%4==0 else 0))
def pad(b,ps,v=48,L=1,ins="str"):
    for p in ps:n(ins,B(b)-.03,p,3*L+.25,v)
# 제목 (눈사람 주제의 씨앗)
for b,ps in((0,["F3","C4","G4","A4"]),(1,["E3","C4","G4","B4"]),(2,["Bb2","F3","D4","A4"])):arp("piano",b,ps,.5,42,2.2)
for q,p,d in((1,"C5",.9),(2,"F5",.9),(3,"G5",1),(4,"A5",2),(6,"G5",.9),(7,"E5",.9),(8,"F5",2),(10,"C5",1.6)):n("piano",B(0,q),p,d*BT+.8,60)
pad(1,["C4","E4"],30);pad(2,["D4","F4"],36)
# 교실
for b,ps in((3,["G2","D3","Bb3","F4"]),(4,["C3","G3","Bb3","D4"])):
    for q in range(4 if b==3 else 2):n("pizz",B(b,q),ps[0] if q%2==0 else ps[2],.3,58);n("pizz",B(b,q+.5),ps[3],.3,44);
for q,p in((0,"D5"),(1,"C5"),(1.5,"Bb4"),(2.5,"A4"),(3,"G4")):n("piano",B(3,q),p,.9,48)
# 고개를 돌리니
pad(5,["Bb2","F3","D4","A4"],50);pad(6,["C3","G3","E4","Bb4","D5"],62)
for i,p in enumerate(["F4","A4","Bb4","D5","F5","A5","Bb5","D6"]):n("harp",B(5,.9)+i*.085,p,2,58+i*2)
arp("piano",6,["C4","G4","Bb4","D5"],.5,46,1.5)
for i,p in enumerate(["C5","D5","E5","G5","Bb5","D6","E6","G6"]):n("harp",B(6,3)+i*.09,p,2,60+i*3)
# 싸라기눈 (첼레스타)
for b,ch,ar in((7,["F2","C3","A3","G4"],["C6","A5","G5","F6","E6","C6","A5","G6"]),(8,["E2","C3","G3","B3"],["B5","G5","E6","D6","C6","G5","G6","E6"]),(9,["D2","A2","F3","E4"],["A5","F5","E6","D6","F6","A5","C6","A6"])):
    pad(b,ch[1:],46);n("cello",B(b),ch[0],3.1,50);arp("cel",b,ar,.5,52,1.2);arp("piano",b,[ch[1],ch[3],ch[2],ch[3]],1,42,2)
for q,p,d in((1,"A5",1),(2,"G5",.5),(2.5,"F5",1),(4,"G5",2),(6.5,"E5",1),(8,"F5",1.5),(9.5,"E5",.5),(10,"D5",2)):n("piano",B(7,q),p,d*BT+.8,58)
# 톡톡: 유리창을 두드리는 순간마다 음이 울린다
HITS=json.loads(re.search(r"HITS=(\[.*\]);",open(R+"/src/hits.js").read())[1])
SC={10:["D5","F5","A5","C6","D6","F6","A6"],11:["C5","F5","A5","C6","F6","G6","A6"],12:["D5","G5","Bb5","D6","E6","G6","Bb6"]}
for h in HITS:
    b=min(12,int(h["t"]//3));s=SC[b];n("glock" if h["m"] else "cel",h["t"],s[min(6,int((760-h["y"])/430*7))],1,72 if h["m"] else int(34+h["r"]*2.4))
for b,ch in((10,["Bb1","F3","D4","A4"]),(11,["A1","F3","C4","A4"]),(12,["G1","D3","Bb3","F4"])):
    pad(b,ch[1:],52+(b-10)*5);n("cello",B(b),ch[0]if m(ch[0])>=36 else m(ch[0])+12,3.1,56);arp("pizz",b,[ch[1],ch[2],ch[3],ch[2]],.5,50,.3)
# 눈사람 상상: 주제
TH=[(0,"C5",1),(1,"F5",1),(2,"G5",1),(3,"A5",1.5),(4.5,"Bb5",.5),(5,"A5",1),(6,"G5",1),(7,"C6",1),(8,"A5",1.5),(9.5,"G5",.5),(10,"F5",1),(11,"D5",1)]
def theme(ins,b0,v,o=0,upto=12):
    for q,p,d in TH:
        if q<upto:n(ins,B(b0,q),m(p)+o,d*BT*.98+(.5 if ins in("piano","box")else 0),v)
theme("flute",13,74);theme("glock",13,54,12);theme("piano",13,62)
for b,ch in((13,["F2","C4","F4","A4"]),(14,["E2","C4","E4","G4"]),(15,["D2","A3","D4","F4"])):
    pad(b,ch[1:],62);n("cello",B(b),m(ch[0]),3.1,64)
    for q in range(4):n("pizz",B(b,q),m(ch[0])+(12 if q%2==0 else 19),.3,72);n("pizz",B(b,q+.5),ch[2],.3,56);n("pizz",B(b,q+.5),ch[3],.3,56)
# 쿵쾅: 점점 크게
for b,ch in((16,["Bb1","F4","Bb4","D5"]),(17,["C2","G4","C5","E5"]),(18,["D2","A4","D5","F5"]),(19,["C2","G4","Bb4","E5"])):
    v=62+(b-16)*11
    for q in np.arange(0,4,.25):
        if q%1!=.25 or b>17:n("str",B(b,q),ch[1+int(q*4)%3],.17,v+(8 if q%1==0 else 0))
    pad(b,[m(ch[0])+12,m(ch[0])+24],v,1,"cello")
    for q in range(4):n("pizz",B(b,q),m(ch[0])+12,.3,v+8);n("piano",B(b,q),m(ch[0])+12,.5,v-6);n("piano",B(b,q+.5),m(ch[0])+24,.4,v-16)
for q,p,d in((0,"F5",1),(1,"Bb5",1),(2,"C6",1),(3,"D6",1.5),(4.5,"E6",.5),(5,"D6",1),(6,"C6",1),(7,"G6",1),(8,"F6",1.5),(9.5,"E6",.5),(10,"F6",1),(11,"A6",1),(12,"G6",1.5),(13.5,"A6",.5),(14,"Bb6",.9),(15,"C7",.95)):n("flute",B(16,q),m(p)-12,d*BT*.95,70+q*2);n("piano",B(16,q),m(p)-12,d*BT,66+q*2);n("glock",B(16,q),p,.4,48+q*2)
for i,p in enumerate(["C4","E4","G4","Bb4","C5","E5","G5","Bb5","C6","E6"]):n("harp",B(19,3)+i*.07,p,.3,70+i*3)
# (60~66초 침묵) 운동장
for t,p,v in((66.2,"D4",44),(67.7,"A4",42),(69.2,"F5",46),(70.7,"E5",40),(72.2,"Bb3",44),(73.0,"D5",46),(73.7,"F5",46),(75.2,"G5",44)):n("piano",t,p,2.6,v)
pad(22,["D4","F4"],28);pad(23,["C4","E4"],28);pad(24,["Bb3","D4","A4"],34);pad(25,["A3","C4","G4"],34);pad(26,["G3","Bb3","F4"],36)
for i in range(18):n("cel",74.0+i*.33+rs.uniform(-.05,.05),["F6","A6","C7","D6","G6","Bb6"][int(rs.randint(6))],1.6,int(46-i*1.4))
for i,p in enumerate(["D7","C7","A6","G6","F6","D6","C6","A5"]):n("harp",78.2+i*.13,p,2,44-i*2)
# 아쉬움 · 빈 하늘
for i,(b,ch) in enumerate(((27,["Bb2","F3","D4","A4"]),(28,["A2","E3","C4","G4"]),(29,["G2","D3","Bb3","F4"]),(30,["C3","G3","Bb3","F4"]),(31,["A2","F3","C4","G4"]),(32,["Bb2","F3","D4","A4"]),(33,["D3","A3","F4","E5"]),(34,["G2","D3","Bb3","A4"]))):
    pad(b,ch[1:],42+min(i,5)*4);n("cello",B(b),ch[0],3.2,50+min(i,5)*4);arp("piano",b,[ch[0],ch[1],ch[2],ch[3]],1,38,2.6)
for q,p,d in((1,"A4",1),(2,"D5",1),(3,"F5",1),(4,"E5",3),(9,"D5",1),(10,"F5",1),(11,"Bb5",1),(12,"A5",1.5),(13.5,"G5",2.5),(17,"C5",1),(18,"F5",1),(19,"G5",1),(20,"A5",3),(23,"G5",.5),(23.5,"F5",.5),(24,"E5",3),(28,"D5",1.5),(29.5,"C5",.5),(30,"Bb4",1.5)):n("piano",B(27,q),p,d*BT+1,54);q>=12 and n("flute",B(27,q),p,d*BT,46)
# 에필로그: 오르골로 다시 눈사람 주제
theme("box",35,66,12);theme("piano",35,34)
for b,ch in((35,["F3","C4","A4"]),(36,["E3","C4","G4"]),(37,["D3","A3","F4"]),(38,["Bb2","F3","D4","A4"])):arp("piano",b,ch,1,38,2.5);pad(b,ch[1:],34)
for q,p in((0,"D5"),(1,"F5"),(2,"A5"),(4,"G5"),(4.7,"A5"),(5.5,"F5")):n("box",B(38,q),m(p)+12,2,60)
for p in("F2","C3","A3","G4"):n("piano",B(39,1.2),p,4,44)
pad(39,["F3","C4","A4"],32);n("glock",B(39,2.4),"C7",2,34)
PRG=dict(str=48,pizz=45,cel=8,glock=9,box=10,flute=73,cello=42,harp=46);music={}
for k,p in PRG.items():
    mid=mido.MidiFile(ticks_per_beat=480);tr=mido.MidiTrack();mid.tracks.append(tr);tr.append(mido.MetaMessage("set_tempo",tempo=500000));tr.append(mido.Message("program_change",program=p));ev=[]
    for t,q,d,v in T[k]:ev+=[(max(0,t),1,q,int(np.clip(v,1,127))),(max(0,t)+d,0,q,0)]
    last=0
    for t,on,q,v in sorted(ev):tk=int(t*960);tr.append(mido.Message("note_on" if on else "note_off",note=int(q),velocity=v,time=tk-last));last=tk
    mid.save(f"{TMP}/{k}.mid");subprocess.run(["fluidsynth","-ni","-q","-R","0","-C","0","-g","0.6","-r",str(SR),"-F",f"{TMP}/{k}.wav",SF,f"{TMP}/{k}.mid"],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    b=bus();y=sf.read(f"{TMP}/{k}.wav",dtype="float32")[0];add(b,y,0);music[k]=b
# 피아노: Salamander 샘플
smp={}
for f in glob.glob(PS+"/piano-velocity[358]/audio/*.ogg"):
    g=re.match(r"([A-G])(s|#)?(\d)v(\d+)",os.path.basename(f))
    if g:smp[(int(g[4]),12*(int(g[3])+1)+NN[g[1]]+(1 if g[2] else 0))]=f
cache={}
def pn(p,v):
    L=3 if v<46 else 5 if v<66 else 8;c=min((k for k in smp if k[0]==L),key=lambda k:abs(k[1]-p));key=(c,p)
    if key not in cache:
        y,sr=sf.read(smp[c],dtype="float32");y=y if y.ndim==2 else np.stack([y,y],1);r=2**((p-c[1])/12)*sr/SR;x=np.arange(0,min(len(y)-2,6*sr),r);i=x.astype(int);f=(x-i)[:,None];y=y[i]*(1-f)+y[i+1]*f
        w=np.abs(y).max();s=np.argmax(np.abs(y).max(1)>w*.02);cache[key]=y[max(0,s-60):]/w
    return cache[key]
pb=bus()
for t,p,d,v in T["piano"]:
    y=pn(p,v);L=int(min(len(y)/SR,d+.5)*SR);y=y[:L].copy();r=int(.45*SR);y[-r:]*=np.linspace(1,0,min(r,L))[:,None]**2;add(pb,y,max(0,t),(v/127)**1.5*.55)
music["piano"]=pb
G=dict(piano=1.0,str=.62,pizz=.55,cel=.62,glock=.36,box=.85,flute=.42,cello=.55,harp=.55);SND=dict(piano=.2,str=.42,pizz=.25,cel=.4,glock=.4,box=.4,flute=.4,cello=.3,harp=.4)
for k in music:
    print(k,"rms",round(float(np.sqrt((music[k][:N]**2).mean())),4),"peak",round(float(np.abs(music[k]).max()),3))
dry=sum(music[k]*G[k] for k in music);snd=sum(music[k]*G[k]*SND[k] for k in music);mus=dry+verb(filt(snd,"high",180),HALL)*1.6
i=int(60*SR);mus[i-120:i]*=np.linspace(1,0,120)[:,None];mus[i:int(66*SR)]=0 # 뚝 끊긴다
# ── 효과음 ──
fx=bus();room=bus()
def tapg(big,seed): # 유리 두드림
    r=np.random.RandomState(seed);nn=int(.16*SR);t=np.arange(nn)/SR;y=np.zeros(nn)
    for f,a,d in((2300,1,.012),(3650,.7,.009),(5400,.5,.006),(870,.55 if big else .25,.022)):y+=a*np.sin(2*np.pi*f*r.uniform(.88,1.14)*t+r.rand()*6)*np.exp(-t/d)
    y+=filt(r.randn(nn),"high",3000)*np.exp(-t/.0018)*1.1;return y*.3
for i,h in enumerate(HITS):
    add(fx,tapg(h["m"],i),h["t"],(.42 if h["m"] else .05+h["r"]*.013),(h["x"]-960)/1100)
    for j in range(rs.randint(0,3)):add(fx,tapg(0,i*9+j),h["t"]+rs.uniform(.05,.35),.05,rs.uniform(-.8,.8))
def tick(seed,f=1):nn=int(.03*SR);r=np.random.RandomState(seed);t=np.arange(nn)/SR;return(filt(r.randn(nn),"band",[1800*f,7000])*np.exp(-t/.003)+.6*np.sin(2*np.pi*r.uniform(1500,2600)*f*t)*np.exp(-t/.005))*.4
# 창턱에 떨어지는 알갱이 (화면의 BN과 같은 식)
fr=lambda v:v-np.floor(v);h1=lambda x:float(fr(np.sin(x*127.1+311.7)*43758.5453))
for i in range(120):
    t0=21.1+i*.076+h1(i)*.05;p=(90+h1(i*3.3)*1740-960)/1000;vy=(150+150*h1(i*9.1))*1.6
    if t0<30:
        add(fx,tick(i,.8),t0,.32,p);t1=t0+2*vy/1500
        if t1<30:add(fx,tick(i+500,.9),t1,.13,p)
# 쏟아지는 눈의 결
hs=np.zeros(N)
def rain(a,b,rate,g0,g1,lp):
    global hs
    k=int((b-a)*rate);t=np.sort(rs.uniform(a,b,k))
    for q in t:
        i=int(q*SR);L=int(rs.uniform(.002,.006)*SR);u=(q-a)/(b-a);hs[i:i+L]+=rs.randn(min(L,N-i))*np.exp(-np.arange(min(L,N-i))/L*3)*(g0+(g1-g0)*u)*rs.uniform(.2,1)
rain(17.5,21,260,.0,.10,0);rain(21,39.4,520,.16,.2,0);rain(52.5,56.2,300,.07,.12,0);rain(56.2,60,650,.24,.26,0);rain(60,62.8,240,.05,.0,0);rain(65.9,69.8,260,.16,.0,0)
hs=filt(hs,"high",1400);add(fx,np.stack([hs,np.roll(hs,331)],1),0,.42)
# 바람
w=filt(rs.randn(N,2),"band",[180,900]);t=np.arange(N)/SR;am=np.interp(t,[0,2,8.5,9.5,21,24,39,40,56,57,60,60.05,65.9,66.5,81,90,104,106,120],[0,.05,.05,.008,.012,.035,.025,.0,.0,.06,.05,.0,.0,.035,.04,.06,.05,.008,0])*(1+.4*np.sin(t*.7)+.25*np.sin(t*1.9));add(fx,w*am[:,None],0,.75)
# 시계
def clk(g,f=1):nn=int(.09*SR);t=np.arange(nn)/SR;return(np.sin(2*np.pi*2100*f*t)*np.exp(-t/.006)+.7*np.sin(2*np.pi*940*f*t)*np.exp(-t/.014)+.5*rs.randn(nn)*np.exp(-t/.0015))*g
for i in range(5):add(room,clk(.05,1 if i%2 else .9),9.5+i*.9,1,-.4)
for i,q in enumerate(np.arange(60,65.6,.75)):add(room,clk(.16,1 if i%2 else .88),q,1,.3)
for q in(61.0,61.75):
    nn=int(.5*SR);t=np.arange(nn)/SR;add(room,(np.sin(2*np.pi*185*t)*np.exp(-t/.06)+.6*np.sin(2*np.pi*610*t)*np.exp(-t/.03)+.4*rs.randn(nn)*np.exp(-t/.004))*.5,q,.8,.3)
# 연필
for q in np.arange(9.6,13.2,.35):nn=int(.2*SR);add(room,filt(rs.randn(nn),"band",[2500,7000])*np.hanning(nn),q,.028,.3)
# 심장
def hb(f0,g):nn=int(.38*SR);t=np.arange(nn)/SR;f=f0*(1+1.1*np.exp(-t/.025));return np.sin(2*np.pi*np.cumsum(f)/SR)*env(nn,.004,.085)*g+filt(rs.randn(nn),"low",300)*np.exp(-t/.02)*.5*g
for i in range(16):
    q=48+i*BT;g=.40 if i<6 else .42+.02*i
    if q<59.9:add(fx,hb(54,g),q);add(fx,hb(46,g*.72),q+.23)
# 크레용 전환 · 달리기 · 문
nn=int(1.0*SR);t=np.arange(nn)/SR;add(fx,filt(rs.randn(nn),"band",[900,5200])*(.5+.5*np.abs(np.sin(2*np.pi*6.5*t)))*np.hanning(nn),39,.13)
for k in range(5):
    q=52.55+k*.05
    while q<56.1:nn=int(.09*SR);t=np.arange(nn)/SR;add(room,filt(rs.randn(nn),"low",900+rs.rand()*500)*np.exp(-t/.016)*.9+np.sin(2*np.pi*95*t)*np.exp(-t/.025)*.5,q,.22 if k==0 else .11,(k-2)*.3);q+=.2618+rs.uniform(-.012,.012)
nn=int(1.6*SR);t=np.arange(nn)/SR;add(fx,filt(rs.randn(nn,2),"band",[250,4200])*(np.minimum(1,t/.35)**2*np.exp(-np.maximum(0,t-.35)/.32))[:,None],55.85,.3)
# 반짝이며 사라지는 소리
for i in range(46):
    q=(73.7+rs.rand()*2) if i<14 else 76.2+rs.rand()**1.3*3.4;nn=int(1.1*SR);t=np.arange(nn)/SR;f=[2093,2349,2637,3136,3520,4186][rs.randint(6)]*rs.choice([1,1,1.5]);add(fx,np.sin(2*np.pi*f*t*(1+.004*t))*env(nn,.01,.22),q,.022,rs.uniform(-.9,.9))
# 입김, 창문에 손가락
for q in(87.6,90.1):nn=int(1.5*SR);add(fx,filt(rs.randn(nn),"band",[500,2600])*np.hanning(nn)**1.5,q,.022)
for q,d in((105.9,1.2),(107.2,1.),(108.85,.4),(109.4,.35),(109.85,.35)):nn=int(d*SR);t=np.arange(nn)/SR;add(room,(filt(rs.randn(nn),"band",[700,2400])*.6+.10*np.sin(2*np.pi*(620*t+40*np.sin(2*np.pi*3*t)/6)))*np.hanning(nn),q,.045)
for q in(108.35,108.6,110.3,110.5):add(room,tapg(1,3),q,.16)
# ── 믹스 ──
k=int(.18*SR);dk=np.convolve(duck,np.ones(k)/k,"same");lift=np.ones(len(dk));mg=(1-.42*dk)[:,None]
mix=mus*mg*.95+fx*(1-.2*dk)[:,None]+room+verb(room,ROOM)*.35+verb(fx,HALL)*.10+vo*1.15+verb(vo,ROOM)*.10+verb(vo,HALL)*.10+cry*.75+verb(cry,ROOM)*.4
i=int(60*SR);tail=mix[i:].copy()
mix=mix[:N];f=int(2.2*SR);mix[-f:]*=np.linspace(1,0,f)[:,None]
import pyloudnorm as pl
M=pl.Meter(SR);L=M.integrated_loudness(mix);mix*=10**((-15.5-L)/20)
# 룩어헤드 리미터
pk=np.abs(mix).max(1);from scipy.ndimage import maximum_filter1d,uniform_filter1d
g=np.minimum(1,.84/np.maximum(1e-6,maximum_filter1d(pk,480)));g=uniform_filter1d(g,480);mix*=g[:,None];mix=np.clip(mix,-.89,.89)
print("LUFS",M.integrated_loudness(mix),"peak",np.abs(mix).max(),"VO/음악 비",[(k,round(20*np.log10(np.sqrt((vo[int(a*SR):int(b*SR)]**2).mean())*1.15/(1e-6+np.sqrt((((mus*mg)[int(a*SR):int(b*SR)]*.95+fx[int(a*SR):int(b*SR)])**2).mean()))),1)) for k,(a,b) in VO.items()])
sf.write(A+"/mix.wav",mix,SR,subtype="PCM_24")

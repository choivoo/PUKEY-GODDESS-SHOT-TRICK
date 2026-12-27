#!/usr/bin/env python3
"""Assemble deliverables.  edit.py audio | main | trailer | shorts | spells"""
import os,sys,glob,json,subprocess,numpy as np
ROOT=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,ROOT)
from Scenes.shots import ORDER,BY; from Audio import score as A
F=ROOT+"/Final"; SH=[(c.name,round(c.dur*30)/30) for c in ORDER]; st={};t=0
for n,d in SH: st[n]=t; t+=d
DUR=t; ENC="-c:v libx264 -preset medium -crf 19 -maxrate 16M -bufsize 32M -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart -r 30".split()
def ff(*a):
    """write to a private temp name, then swap in: a killed or parallel run can never corrupt a deliverable"""
    o=str(a[-1]); d,b=os.path.split(o); tmp=os.path.join(d,f".{os.getpid()}_{b}")
    try: subprocess.run(["ffmpeg","-v","error","-y",*map(str,a[:-1]),tmp],check=True); os.replace(tmp,o)
    finally:
        if os.path.exists(tmp): os.remove(tmp)
def lst(names,tag,out,ext="mp4"):
    open(out,"w").write("".join(f"file '{p}'\n" for n in names for p in sorted(glob.glob(f"{ROOT}/Scenes/render_{tag}/{n}.[0-9]*.{ext}"))))
def joined(n,tag="h"):
    o=f"{ROOT}/Scenes/render_{tag}/{n}_full.mp4"; src=glob.glob(f"{ROOT}/Scenes/render_{tag}/{n}.[0-9]*.mp4")
    if not os.path.exists(o) or max(map(os.path.getmtime,src))>os.path.getmtime(o): lst([n],tag,o+".txt"); ff("-f","concat","-safe",0,"-i",o+".txt","-c","copy",o); os.remove(o+".txt")
    return o
def audio():
    x,s=A.build(SH,st,DUR); A.save(ROOT+"/Audio/main.wav",x); [A.save(f"{ROOT}/Audio/stem_{k}.wav",v/2.) for k,v in s.items()]; print("audio",DUR)
def segaudio(seg,out,start=0.):
    """slice sfx+voice stems at the cut list and lay a fresh music bed under them"""
    import scipy.io.wavfile as wf
    S=[wf.read(f"{ROOT}/Audio/stem_{k}.wav")[1]/32768*2 for k in ("sfx","voice")]; D=sum(b-a for _,a,b in seg); n=A.s_len(D); y=np.zeros((n+A.SR,2)); p=0
    for nm,a,b in seg:
        i=int((st[nm]+a)*A.SR); m=int((b-a)*A.SR)+int(.12*A.SR); q=(S[0][i:i+m]*.62+S[1][i:i+m]*1.15); f=int(.02*A.SR); q[:f]*=np.linspace(0,1,f)[:,None]; g=int(.12*A.SR); q[-g:]*=np.linspace(1,0,g)[:,None]; y[p:p+len(q)]+=q[:max(0,len(y)-p)]; p+=int((b-a)*A.SR)
    m=A.build([("bed",D)],{"bed":0.},D)[1]["music"]; e=A.lp(np.abs(y[:n]).max(1),5)*2; x=y[:n]+m[:n]*(.95/(1+np.clip(e,0,2)))[:,None]; x/=np.percentile(np.abs(x),99.7)/.62; x=np.tanh(x*1.05)*.93; k=int(1.*A.SR); x[-k:]*=np.linspace(1,0,k)[:,None]; A.save(out,x)
def cut(seg,tagf,out,vf=lambda n:""):
    inp=[];fl=[]
    for i,(n,a,b) in enumerate(seg): inp+=["-ss",f"{a:.4f}","-t",f"{b-a:.4f}","-i",joined(n,tagf(n))]; fl.append(f"[{i}:v]{vf(n) or 'null'},setsar=1,fps=30[v{i}]")
    D=sum(b-a for _,a,b in seg); g=";".join(fl)+";"+"".join(f"[v{i}]" for i in range(len(seg)))+f"concat=n={len(seg)}:v=1,fade=t=out:st={D-.8}:d=0.8[v]"; w=out+".wav"; segaudio(seg,w); ff(*inp,"-i",w,"-filter_complex",g,"-map","[v]","-map",f"{len(seg)}:a",*ENC,"-c:a","aac","-b:a","256k","-t",f"{D:.4f}",out); os.remove(w)
def main():
    l=ROOT+"/Scenes/main.txt"; lst([n for n,_ in SH],"h",l); ff("-f","concat","-safe",0,"-i",l,"-i",ROOT+"/Audio/main.wav","-map","0:v","-map","1:a",*ENC,"-c:a","aac","-b:a","320k",F+"/PROJECT_WIZARD_FINAL.mp4"); os.remove(l)
def r(x): return round(x*30)/30
TR=[("02b_boxes",.3,1.6),("02c_elder",.4,1.7),("02d_harry",.6,1.8),("03_lumos",.7,2.2),("05_ch2",.0,.0),("06b_expelliarmus",1.1,2.7),("07_patronum",1.9,4.1),("08_stag",2.6,4.7),("12_avada",1.7,3.7),("14_darklord",1.0,2.3),("10_protego",1.5,3.4),("16_firestorm",1.8,4.3),("17_elements",2.3,4.0),("19_duel",2.3,5.6),("20a_close_v",.2,1.),("20b_close_h",.2,1.),("21_arrival",.6,4.4),("21_arrival",8.3,10.5),("22_end",4.9,9.0)]
SHV=["03_lumos","06b_expelliarmus","07_patronum","10_protego","12_avada","16_firestorm","22_end"]
SS=[("16_firestorm",2.3,3.3),("03_lumos",.7,2.4),("06b_expelliarmus",.8,3.7),("07_patronum",1.4,5.3),("10_protego",.8,4.1),("12_avada",1.2,4.6),("16_firestorm",1.2,5.6),("19_duel",2.4,5.8),("21_arrival",.5,6.2),("21_arrival",8.2,10.5),("22_end",4.9,8.9)]
def trailer(): cut([(n,r(a),r(b)) for n,a,b in TR if b>a],lambda n:"h",F+"/PROJECT_WIZARD_TRAILER.mp4")
def shorts():
    crop="split[a][b];[a]crop=540:960:690:60,scale=1080:1920,gblur=sigma=38,eq=brightness=-.10[bg];[b]crop=860:960:530:60,scale=1080:1206,format=yuva420p,geq=lum='lum(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':a='255*min(1,min(Y,H-Y)/110)'[fg];[bg][fg]overlay=0:357,format=yuv420p"
    def vf(n,c=[0]):
        if n in SHV: return ""
        c[0]+=1; k=c[0]; s=crop
        for x in ("[a]","[b]","[bg]","[fg]"): s=s.replace(x,x[:-1]+f"_{k}]")
        return s
    cut([(n,r(a),r(b)) for n,a,b in SS],lambda n:"v" if n in SHV else "h",F+"/PROJECT_WIZARD_SHORTS.mp4",vf)
def spells():
    import scipy.io.wavfile as wf; os.makedirs(F+"/Spells",exist_ok=True)
    for n,d in SH:
        if BY[n].title or n in("03_lumos","08_stag","19_duel"):
            w=f"{F}/Spells/{n}.wav"; ff("-ss",st[n],"-t",d,"-i",ROOT+"/Audio/main.wav","-af",f"afade=t=in:d=0.03,afade=t=out:st={d-.25}:d=0.25",w); ff("-i",joined(n),"-i",w,"-map","0:v","-map","1:a","-c:v","libx264","-preset","veryfast","-crf","17","-c:a","aac","-b:a","224k","-movflags","+faststart",f"{F}/Spells/{n}.mp4"); os.remove(w)
def alpha():
    """transparent VFX sources: ProRes 4444 .mov per spell"""
    os.makedirs(F+"/VFX_Alpha",exist_ok=True)
    for n in dict.fromkeys(os.path.basename(p).split(".")[0] for p in sorted(glob.glob(ROOT+"/Scenes/render_ha/*.mov"))):
        l=f"{F}/{n}.txt"; lst([n],"ha",l,"mov"); ff("-f","concat","-safe",0,"-i",l,"-c","copy",f"{F}/VFX_Alpha/{n}_alpha.mov"); os.remove(l)
if __name__=="__main__": [globals()[a]() for a in sys.argv[1:]]

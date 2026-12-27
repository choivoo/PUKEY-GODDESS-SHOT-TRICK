#!/usr/bin/env python3
"""PROJECT WIZARD renderer.  render.py frame <shot> <t> <out.png> | shot <shot> | all | list    [--q LOW|HIGH|ULTRA] [--vertical] [--alpha]"""
import sys,os,subprocess,time,argparse
os.environ.setdefault("LP_NUM_THREADS","1"); os.environ.setdefault("NUMBA_NUM_THREADS","1"); os.environ.setdefault("OMP_NUM_THREADS","1")
ap=argparse.ArgumentParser(); ap.add_argument("mode"); ap.add_argument("args",nargs="*"); ap.add_argument("--q",default="HIGH"); ap.add_argument("--vertical",action="store_true"); ap.add_argument("--alpha",action="store_true"); ap.add_argument("--jobs",type=int,default=4); ap.add_argument("--range",nargs=2,type=int); ap.add_argument("--out"); a=ap.parse_args()
ROOT=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,ROOT)
from Engine.core import *; from Scenes.shots import BY,ORDER
Q=CFG["quality"][a.q]; W,H=Q["w"],Q["h"]
if a.vertical: W,H=H,W
TAG=("v" if a.vertical else "h")+("a" if a.alpha else "")+("" if a.q=="HIGH" else "_"+a.q); DIR=f"{ROOT}/Scenes/render_{TAG}"
def rframe(s,t):
    I=s.render(t)
    if a.alpha:
        L=s.L if s.L is not None else np.zeros_like(I); L=L+bloom(L); L=1-np.exp(-L*1.15); al=np.clip(L.max(-1,keepdims=True)**(1/2.2),0,1); rgb=np.clip(L,0,1)**(1/2.2)/np.maximum(al,1e-3); return (np.concatenate([np.clip(rgb,0,1),al],-1)*255+.5).astype(np.uint8)
    return s.finish(I,t)
def nfr(c): return int(round(c.dur*30))
def chunk(name,x,y,out):
    s=BY[name](W,H); fm="rgba" if a.alpha else "rgb24"; codec=["-c:v","prores_ks","-profile:v","4444","-pix_fmt","yuva444p10le","-qscale:v","13","-threads","1"] if a.alpha else ["-c:v","libx264","-preset","veryfast","-crf","11","-pix_fmt","yuv420p","-threads","1","-colorspace","bt709","-color_primaries","bt709","-color_trc","bt709"]
    p=subprocess.Popen(["ffmpeg","-v","error","-y","-f","rawvideo","-pix_fmt",fm,"-s",f"{W}x{H}","-r","30","-i","-","-vf","scale=out_color_matrix=bt709",*codec,out+".part."+out.rsplit(".",1)[1]],stdin=subprocess.PIPE)
    for i in range(x,y): p.stdin.write(rframe(s,i/30).tobytes())
    p.stdin.close()
    if p.wait()==0: os.replace(out+".part."+out.rsplit(".",1)[1],out)
if a.mode=="list": print("\n".join(f"{c.name} {c.dur}" for c in ORDER),"\ntotal",sum(c.dur for c in ORDER))
elif a.mode=="frame":
    s=BY[a.args[0]](W,H); z=time.time(); I=rframe(s,float(a.args[1])); print(a.args[0],a.args[1],f"{time.time()-z:.2f}s"); cv2.imwrite(a.args[2],I[:,:,[2,1,0,3] if a.alpha else [2,1,0]])
elif a.mode=="_chunk": chunk(a.args[0],int(a.args[1]),int(a.args[2]),a.args[3])
elif a.mode in ("shot","all"):
    os.makedirs(DIR,exist_ok=True); names=a.args or list(BY); ext="mov" if a.alpha else "mp4"; C=40; jobs=[]
    for n in names:
        N=nfr(BY[n])
        for x in range(0,N,C): 
            o=f"{DIR}/{n}.{x:04d}.{ext}"
            if a.mode=="shot" or not os.path.exists(o): jobs.append((n,x,min(N,x+C),o))
    run=[]; T0=time.time(); tot=len(jobs); fail=0
    while jobs or run:
        while jobs and len(run)<a.jobs:
            j=jobs.pop(0); fl=["--q",a.q]+(["--vertical"] if a.vertical else [])+(["--alpha"] if a.alpha else []); run.append((j,subprocess.Popen([sys.executable,__file__,"_chunk",*map(str,j),*fl])))
        for r in run[:]:
            if r[1].poll() is not None: run.remove(r); fail+=r[1].returncode!=0; print(f"[{tot-len(jobs)-len(run)}/{tot}] {r[0][0]}@{r[0][1]} rc={r[1].returncode} {time.time()-T0:.0f}s",flush=True)
        time.sleep(.1)
    sys.exit(bool(fail))

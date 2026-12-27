#!/usr/bin/env python3
"""Per-clip analysis -> Analysis/<ID>.json + index.json. Read-only on the inputs."""
import cv2,json,glob,os,hashlib,subprocess,sys,numpy as np
from multiprocessing import Pool
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# role / spell come from the director's (user's) clip mapping, not from detection
INFO={"P01":("a571369a","Opening",None,"opening room / wand boxes"),"P02":("3c2855f9","Opening + Lumos","Elder, Harry","wand boxes, wands, Lumos"),"P03":("2915ccbd","Harry","Harry","Expelliarmus"),"P04":("bf07efed","Harry","Harry","Expecto Patronum"),"P05":("53a88d0b","Voldemort","Voldemort","Avada Kedavra"),"P06":("b956b764","Harry","Harry","Protego"),"P07":("10dd4430","Dumbledore","Elder","Firestorm"),"P08":("87d50de2","Dumbledore","Elder","entrance, central shield"),"P09":("67222dd5","Harry (duel)","Harry","Expelliarmus"),"P10":("8a45d117","Voldemort (duel)","Voldemort","Avada Kedavra")}
def one(k):
    h,role,wand,spell=INFO[k]; f=glob.glob(f"{R}/Input_Photos/{h}*.mp4")[0]
    j=json.loads(subprocess.check_output(["ffprobe","-v","error","-show_streams","-show_format","-of","json",f])); v=[s for s in j["streams"] if s["codec_type"]=="video"][0]
    d=dict(id=k,file=os.path.basename(f),sha256=hashlib.sha256(open(f,"rb").read()).hexdigest(),role=role,wand=wand,spell=spell,width=v["width"],height=v["height"],codec=v["codec_name"],fps=v["avg_frame_rate"],transfer=v.get("color_transfer"),duration=float(j["format"]["duration"]),has_audio=any(s["codec_type"]=="audio" for s in j["streams"]))
    c=cv2.VideoCapture(f"{R}/Analysis/norm/{k}.mp4"); n=int(c.get(7)); d.update(display_width=int(c.get(3)),display_height=int(c.get(4)),note='width/height are the coded size; display_* is after the rotation flag, and all coordinates use it'); S=[]
    m=cv2.VideoCapture(f"{R}/Masks/{k}.mkv") if os.path.exists(f"{R}/Masks/{k}.mkv") else None; step=max(1,n//24); prev=None
    for i in range(n):
        ok=c.grab(); mk=m.grab() if m else False
        if not ok: break
        if i%step: continue
        g=cv2.cvtColor(cv2.resize(c.retrieve()[1],None,fx=.5,fy=.5),6); e=dict(frame=i,luma=round(float(g.mean()),1),sharpness=round(float(cv2.Laplacian(g,cv2.CV_32F).var()),1))
        if prev is not None: e["motion"]=round(float(cv2.absdiff(g,prev).mean()),2)
        prev=g
        if mk:
            a=m.retrieve()[1][:,:,0]; ys,xs=np.where(a>127); q=d["display_width"]/a.shape[1]
            if len(xs): e["person_bbox"]=[int(z*q) for z in (xs.min(),ys.min(),xs.max(),ys.max())]; e["person_coverage"]=round(float((a>127).mean()),3)
        S.append(e)
    d.update(frames_30fps=n,samples=S); t=f"{R}/Tracking/{k}.json"
    if os.path.exists(t): q=json.load(open(t)); K=json.load(open(f"{R}/Tracking/keys.json")).get(k,{}); fr=sorted(map(int,q)); d["wand_track"]=dict(file=f"Tracking/{k}.json",format="frame:[tip_x,tip_y,grip_x,grip_y] px",first=fr[0],last=fr[-1],frames=len(fr),hand_verified_keys=len(K))
    json.dump(d,open(f"{R}/Analysis/{k}.json","w"),ensure_ascii=False,indent=1); return {x:d[x] for x in d if x!="samples"}
if __name__=="__main__":
    with Pool(2) as p: json.dump(p.map(one,list(INFO)),open(R+"/Analysis/index.json","w"),ensure_ascii=False,indent=1)

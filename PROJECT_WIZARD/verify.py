#!/usr/bin/env python3
"""Validate a deliverable: full decode, stream info, A/V length, black / frozen spans, loudness.  verify.py files... -> Final/verify.json"""
import sys,json,subprocess,re,os
from concurrent.futures import ThreadPoolExecutor
def sh(*a): return subprocess.run(a,capture_output=True,text=True)
def one(f):
    j=json.loads(sh("ffprobe","-v","error","-count_packets","-show_streams","-show_format","-of","json",f).stdout); v=[s for s in j["streams"] if s["codec_type"]=="video"][0]; a=[s for s in j["streams"] if s["codec_type"]=="audio"]
    e=sh("ffmpeg","-v","error","-xerror","-threads","2","-i",f,"-f","null","-"); r=sh("ffmpeg","-hide_banner","-nostats","-threads","2","-i",f,"-vf","scale=480:-2,blackdetect=d=0.5:pix_th=0.06,freezedetect=n=0.0004:d=0.6","-af","ebur128=peak=true","-f","null","-").stderr
    g=lambda p:(re.findall(p,r) or [None])[-1]
    return dict(file=os.path.basename(f),size_mb=round(os.path.getsize(f)/1e6,1),codec=v["codec_name"],pix=v.get("pix_fmt"),res=f"{v['width']}x{v['height']}",fps=v["avg_frame_rate"],frames=int(v["nb_read_packets"]),video_s=round(float(v["duration"]),3),audio_s=round(float(a[0]["duration"]),3) if a else None,decode_ok=e.returncode==0 and not e.stderr.strip(),decode_msg=e.stderr[:200],black=re.findall(r"black_start:([\d.]+) black_end:([\d.]+)",r),freeze=list(zip(re.findall(r"freeze_start: ([\d.]+)",r),re.findall(r"freeze_end: ([\d.]+)",r))),lufs=g(r"I:\s+(-?[\d.]+) LUFS"),true_peak=g(r"Peak:\s+(-?[\d.]+) dBFS"))
with ThreadPoolExecutor(2) as p: R=list(p.map(one,sys.argv[1:]))
o=os.path.join(os.path.dirname(os.path.abspath(__file__)),"Final/verify.json"); old={d["file"]:d for d in (json.load(open(o)) if os.path.exists(o) else [])}; old.update({d["file"]:d for d in R}); json.dump(list(old.values()),open(o,"w"),indent=1); [print(json.dumps(d)) for d in R]

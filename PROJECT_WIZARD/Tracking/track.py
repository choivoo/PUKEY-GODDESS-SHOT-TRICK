"""WandAnchor tracking: hand-verified key coordinates + bidirectional Lucas-Kanade between keys."""
import cv2,json,numpy as np,sys,os
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); N=os.environ.get("NORM",R+"/Analysis/norm"); cv2.setNumThreads(1)
K=json.load(open(R+"/Tracking/keys.json"))
def lk(a,b,p,W):
    q,st,_=cv2.calcOpticalFlowPyrLK(a,b,p.astype(np.float32).reshape(-1,1,2),None,winSize=(W,W),maxLevel=3); return q.reshape(-1,2),st.ravel()
for c in sys.argv[1:]:
    ks=sorted((int(k),np.array(v,float).reshape(2,2)) for k,v in K[c].items()); cap=cv2.VideoCapture(f"{N}/{c}.mp4"); G={}; i=0
    while i<=ks[-1][0]:
        ok,f=cap.read()
        if not ok:break
        if i>=ks[0][0]: G[i]=cv2.createCLAHE(3,(8,8)).apply(cv2.cvtColor(f,cv2.COLOR_BGR2GRAY))
        i+=1
    out={}
    for (a,pa),(b,pb) in zip(ks,ks[1:]):
        F={a:pa};B={b:pb}
        for i in range(a+1,b+1):
            q,s=lk(G[i-1],G[i],F[i-1],31); F[i]=np.where(s[:,None]>0,q,F[i-1])
        for i in range(b-1,a-1,-1):
            q,s=lk(G[i+1],G[i],B[i+1],31); B[i]=np.where(s[:,None]>0,q,B[i+1])
        for i in range(a,b+1):
            t=(i-a)/(b-a); lin=pa*(1-t)+pb*t; r=np.zeros((2,2))
            for j in range(2):
                ea=np.hypot(*(F[b][j]-pb[j])); eb=np.hypot(*(B[a][j]-pa[j])); 
                d=(F[i][j]+(pb[j]-F[b][j])*t)*(1-t)+(B[i][j]+(pa[j]-B[a][j])*(1-t))*t
                w=np.exp(-(min(ea,eb)/45)**2); r[j]=lin[j]*(1-w)+d*w   # drift-corrected flow, falls back to interpolation when LK drifts
            out[i]=r
    json.dump({str(i):[round(float(x),1) for x in v.ravel()] for i,v in out.items()},open(f"{R}/Tracking/{c}.json","w"))
    print(c,len(out))

#!/usr/bin/env python3
"""Final/PROJECT_WIZARD_POSTER.png — portrait key art rendered by the film engine (own layout, no video frame grab)."""
import os,sys,math; ROOT=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,ROOT)
from Engine.core import *; import Scenes.shots as Z; KR=Z.KR
W,H=2000,3000; T=float(sys.argv[1]) if len(sys.argv)>1 else 3.6
class P(Z.Arrival):
    title=None
    def setup(s):
        k=s.U=W/1640; s.h=Hall("duel",W,H,1.); s.e=Z.embers(W,H,s.dur,420,U=s.U); cy=H*.56; y=lambda v:cy+(v-605)*k
        q=.43*k
        s.pv=Wizard("P10",q,-6*k,y(150),False,(9,8),ybot=1918); s.ph=Wizard("P09",q,W+6*k-1080*q,y(165),True,(12,8),ybot=1918)
        Z.Arrival.init(s); s.pd=Wizard("P08",.60*k,W/2-.60*k*500,y(-100),True,(10,6),(26,26),1918); s.C=(W/2,H*.56); s.R=425*k
s=P(W,H); I=s.render(T); y=np.arange(H,dtype=np.float32)[:,None,None]/H
g=1-np.clip((y-.655)/.13,0,1)**1.3*.985; top=.55+.45*np.clip(y/.16,0,1); I=I*g*top
I=draw_text(I,"세 개의 지팡이, 하나의 결투",H*.922,60,9,0,99,(.95,.86,.7),KR,14,False)
I=draw_text(I,"PROJECT",H*.795,215,9,0,99,(1,.80,.42),"CinzelDecorative-Bold.ttf",30,False); I=draw_text(I,"WIZARD",H*.870,290,9,0,99,(1,.80,.42),"CinzelDecorative-Bold.ttf",34,False)
I=draw_text(I,"FAN-MADE SHORT FILM",H*.952,46,9,0,99,(.85,.75,.6),track=20,sweep=False)
I=draw_text(I,"비공식 팬메이드 작품",H*.974,34,9,0,99,(.62,.56,.48),KR,8,False)
O=s.finish(I.astype(np.float32),T); os.makedirs(ROOT+"/Final",exist_ok=True); cv2.imwrite((sys.argv[2] if len(sys.argv)>2 else ROOT+"/Final/PROJECT_WIZARD_POSTER.png"),O[:,:,::-1]); print("poster",O.shape)

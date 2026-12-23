import {G,TAU,clamp,lerp,ss,mix,css,spline,ell,limb,rr,shade,glow,soft,speck,poly,n1,bristle} from './engine.js';
const D=Math.PI/180;
export const CAST={
  hero:{skin:'#F8D2B6',sk2:'#E08E73',hair:'#3A2A38',hi:'#8A6E80',cut:'short',lick:1,top:'#E9A72E',top2:'#B96A1C',scarf:'#D8453A',pant:'#4A5C86'},
  a:{skin:'#F3C7A6',sk2:'#D98468',hair:'#2A2430',hi:'#5F5876',cut:'short',top:'#3E9C98',top2:'#1F5F6B',pant:'#5B4A44'},
  b:{skin:'#FAD8C0',sk2:'#E4937B',hair:'#4A2C2C',hi:'#94655A',cut:'twin',top:'#F0866F',top2:'#B54A4E',pant:'#6A5B8C'},
  c:{skin:'#F1C5A2',sk2:'#D48464',hair:'#262433',hi:'#545A7C',cut:'short',top:'#4C64A8',top2:'#2B3870',pant:'#3E4458',glasses:1},
  d:{skin:'#F7D0B2',sk2:'#DE8C70',hair:'#3A2A2A',hi:'#77564C',cut:'beanie',top:'#8DB25A',top2:'#4F7A41',hat:'#F3EBDD',hat2:'#C9A98C',pant:'#584C6A'},
  e:{skin:'#FAD6BC',sk2:'#E2917A',hair:'#2C2028',hi:'#6B5468',cut:'bob',top:'#C9A4DC',top2:'#8560A6',pant:'#4A4A66'},
};
// ── 머리 (R=100 단위). yaw>0: 화면 오른쪽, pitch>0: 위 ──
const lick=(x,c,k=0)=>{if(!c.lick)return;for(const[a,l,w]of[[.25,24,13],[.72,30,12]]){const q=a+k*.35;const p=spline([[Math.sin(a)*24-w,-100],[Math.sin(q)*l*.6-w*.6,-108-l*.35],[Math.sin(q)*l*1.05+6,-106-l*.72],[Math.sin(q)*l*.6+w*.7,-108-l*.25],[Math.sin(a)*24+w,-100]]);x.fillStyle=css(c.hair);x.fill(p);x.strokeStyle=css(c.hi,.45);x.lineWidth=3;x.lineCap='round';x.beginPath();x.moveTo(Math.sin(a)*24,-108);x.quadraticCurveTo(Math.sin(q)*l*.6,-114-l*.3,Math.sin(q)*l*.9+3,-108-l*.55);x.stroke()}};
export function head(x,c,{yaw=0,pitch=0,roll=0,open=1,look=[0,0],mouth='smile',brow=0,sway=0,blush=1,cool=0,snowEye=0,light=-1,tear=0,hi=1}={}){
  x.save();x.rotate(roll);const R=100,cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  const P=(lon,lat,r=1)=>{lon*=D;lat*=D;const a=Math.sin(lon)*Math.cos(lat),b=Math.sin(lat),d=Math.cos(lon)*Math.cos(lat);const b2=b*cp+d*sp,d2=d*cp-b*sp;const a2=a*cy+d2*sy,d3=d2*cy-a*sy;return[a2*R*r*1.06,-b2*R*r*.98,d3]};
  const skin=mix(c.skin,'#C9D6EA',cool*.28),sk2=mix(c.sk2,'#8E86B4',cool*.4),hair=c.hair;
  // 뒤쪽 머리
  if(c.cut=='bob'){const s=sway*30,q=-sy*14;const p=spline([[-104+q,-20],[-86+q*.6,-82],[-34,-116],[34,-116],[86+q*.6,-82],[104+q,-20],[110+q+s*.6,40],[104+q+s,84],[62+q+s*.8,94],[0,86],[-62+q+s*.8,94],[-104+q+s,84],[-110+q+s*.6,40]]);
    x.fillStyle=css(mix(hair,'#000',.15));x.fill(p);shade(x,p,0,-20,0,100,mix(hair,'#0A0614',.6),.9)}
  if(c.cut=='twin')for(const s of[-1,1]){const w=sway*22;const p=spline([[s*88,-52],[s*120,-66],[s*150+w*.4,-30],[s*152+w,26],[s*128+w*1.2,62],[s*116+w,20],[s*100,-16]]);x.fillStyle=css(hair);x.fill(p);shade(x,p,s*100,-60,s*140,60,'#1D0F14',.8);x.fillStyle=css('#F4C64A');x.fill(ell(s*98,-50,11,13))}
  lick(x,c,sway);
  // 머리 구
  const cap=c.cut!='bob'?spline([[-104,-6],[-92,-62],[-46,-106],[0,-114],[46,-106],[92,-62],[104,-6],[94,26-Math.max(0,pitch)*60],[70,58-Math.max(0,pitch)*130],[0,70-Math.max(0,pitch)*130],[-70,58-Math.max(0,pitch)*130],[-94,26-Math.max(0,pitch)*60]]):spline([[-106,-6],[-92,-62],[-46,-106],[0,-114],[46,-106],[92,-62],[106,-6],[96,44],[60,84],[0,98],[-60,84],[-96,44]]);
  const isH=c.cut!='beanie';x.fillStyle=css(hair);x.fill(cap);shade(x,cap,-light*-60,-70,light*-90,60,mix(hair,'#0A0614',.6),.8);
  // 귀
  for(const s of[-1,1]){if(c.cut=='bob')continue;const e=P(s*88,-10,1.03);if(e[2]>-.45){const p=ell(e[0],e[1],15,21,s*.15);x.fillStyle=css(mix(skin,sk2,.15));x.fill(p);shade(x,p,e[0]+s*12,e[1],e[0]-s*10,e[1],sk2,.8)}}
  // 얼굴 = 구면 위의 영역
  const wide=c.cut=='bob'?60:c.cut=='twin'?70:76,fr=c.cut=='short'?22:c.cut=='beanie'?26:15,F=[];const edge=(lon,lat)=>{const p=P(lon,lat);if(p[2]<0){const l=Math.hypot(p[0],p[1])||1;return[p[0]/l*104,p[1]/l*98]}return[p[0],p[1]]};
  for(let l=-wide;l<=wide;l+=10)F.push(edge(l,fr+Math.cos(l/wide*1.3)*4));
  for(let a=fr-14;a>=-34;a-=12)F.push(edge(wide+(a<-20?-6:0),a));
  const jw=[[50,-50],[32,-62],[12,-68],[-12,-68],[-32,-62],[-50,-50]];jw.forEach(q=>F.push(edge(...q)));
  for(let a=-34;a<=fr-14;a+=12)F.push(edge(-wide+(a<-20?6:0),a));
  const face=spline(F);x.fillStyle=css(skin);x.fill(face);
  shade(x,face,light*-10,-40,light*-118,46,sk2,.75);shade(x,face,0,20,0,112,sk2,.35);
  glow(x,face,light*62,-14,0,86,cool>.4?'#EAF4FF':'#FFF1DC',.75);
  // 앞머리 그림자
  x.save();x.clip(face);x.lineWidth=20;x.strokeStyle=css(sk2,.32);x.beginPath();for(let l=-wide;l<=wide;l+=10){const q=edge(l,fr);l==-wide?x.moveTo(q[0],q[1]):x.lineTo(q[0],q[1])}x.stroke();x.restore();
  // 볼
  for(const s of[-1,1]){const q=P(s*40,-27);if(q[2]>.12){const w=clamp(q[2]*1.25);x.save();x.translate(q[0],q[1]);x.scale(w,1);glow(x,null,0,0,2,30,'#F0705F',.62*blush);x.restore()}}
  // 코·입
  const ink=mix('#5A2B2E',sk2,.12);x.lineCap='round';x.lineJoin='round';
  {const q=P(0,-17,1.06);x.strokeStyle=css(mix(sk2,'#A8483C',.45));x.lineWidth=4.2;x.beginPath();x.arc(q[0],q[1]-3,5,.25*Math.PI,.8*Math.PI);x.stroke()}
  {const q=P(0,-36,1.0),w=clamp(q[2]);x.save();x.translate(q[0],q[1]);x.scale(w,1);x.strokeStyle=css(ink);x.lineWidth=4.6;
   const oo=(a,b)=>{const p=ell(0,2,a,b);x.fillStyle='#6A2430';x.fill(p);x.save();x.clip(p);x.fillStyle='#E8736F';x.beginPath();x.ellipse(0,b*.95,a*.9,b*.6,0,0,TAU);x.fill();x.restore();x.lineWidth=3;x.stroke(p)};
   if(mouth=='smile'){x.beginPath();x.moveTo(-14,-2);x.quadraticCurveTo(0,10,14,-2);x.stroke()}
   else if(mouth=='flat'){x.beginPath();x.moveTo(-10,2);x.quadraticCurveTo(0,0,10,2);x.stroke()}
   else if(mouth=='sad'){x.beginPath();x.moveTo(-12,5);x.quadraticCurveTo(0,-4,12,5);x.stroke()}
   else if(mouth=='o')oo(8,10);else if(mouth=='O')oo(13,17);
   else if(mouth=='grin'){const p=new Path2D('M-23 -7 Q0 -1 23 -7 Q20 21 0 22 Q-20 21 -23 -7Z');x.fillStyle='#6A2430';x.fill(p);x.save();x.clip(p);x.fillStyle='#FFF8F0';x.fillRect(-20,-8,40,9);x.fillStyle='#E8736F';x.beginPath();x.ellipse(0,21,15,9,0,0,TAU);x.fill();x.restore();x.lineWidth=3;x.stroke(p)}
   x.restore()}
  // 눈
  for(const s of[-1,1]){const q=P(s*25,-9);if(q[2]<.1)continue;const w=clamp(q[2]*1.12,0,1);x.save();x.translate(q[0],q[1]);x.scale(w,1);
    const o=clamp(open,0,1.35);if(o<.18){x.strokeStyle=css('#33202A');x.lineWidth=5;x.beginPath();x.arc(0,-5,12,.15*Math.PI,.85*Math.PI);x.stroke()}
    else{const rx=11.5*(o>1?1+(o-1)*.35:1),ry=15.5*Math.min(o,1.25);const lx=look[0]*4,ly=look[1]*4,p=ell(lx,ly,rx,ry);x.fillStyle='#2B1A26';x.fill(p);x.save();x.clip(p);
      const g=x.createLinearGradient(0,ly-ry,0,ly+ry);g.addColorStop(.35,'rgba(120,70,60,0)');g.addColorStop(1,'rgba(176,104,78,.95)');x.fillStyle=g;x.fillRect(-30,-30,60,60);
      if(snowEye){x.fillStyle=css('#BFD8EE',.55*snowEye);x.beginPath();x.ellipse(lx,ly-ry*.35,rx*.85,ry*.62,0,0,TAU);x.fill();x.fillStyle='#fff';for(let i=0;i<9;i++){const u=(i*.37+G.t*.9+i*i*.13)%1;x.globalAlpha=snowEye;x.beginPath();x.arc(lx+((i*.618)%1*2-1)*rx*.75,ly-ry+u*ry*1.6,1.25,0,TAU);x.fill()}x.globalAlpha=1}
      x.restore();x.fillStyle='#fff';x.beginPath();x.ellipse(lx+light*3.4,ly-ry*.38,3.9*hi,4.8*hi,0,0,TAU);x.fill();x.globalAlpha=.75;x.beginPath();x.arc(lx-light*3.8,ly+ry*.42,1.9*hi,0,TAU);x.fill();x.globalAlpha=1;
      x.strokeStyle='#33202A';x.lineWidth=4;x.beginPath();x.moveTo(lx-rx-1.5,ly-ry*.55);x.quadraticCurveTo(lx,ly-ry*1.28,lx+rx+1.5,ly-ry*.55);x.stroke()}
    x.restore();
    const e=P(s*26,13+brow*5);x.save();x.translate(e[0],e[1]);x.scale(w,1);x.rotate(s*(brow<0?.22:-.06));x.strokeStyle=css(mix(hair,sk2,.25));x.lineWidth=5.5;x.beginPath();x.moveTo(-11,1);x.quadraticCurveTo(0,-5,11,1);x.stroke();x.restore()}
  if(c.glasses)for(const s of[-1,1]){const q=P(s*26,-10,1.05);if(q[2]<0)continue;x.strokeStyle='#3A3550';x.lineWidth=4.5;x.stroke(ell(q[0],q[1],24*clamp(q[2]*1.1),23));const m=P(0,-7,1.08);x.beginPath();x.moveTo(q[0]-s*24*clamp(q[2]*1.1),q[1]-4);x.lineTo(m[0],m[1]);x.stroke()}
  // 앞머리 결
  if(isH){const B=[],n=c.cut=='bob'?9:7;const top=[[-100,-26],[-84,-72],[-44,-107],[0,-114],[44,-107],[84,-72],[100,-26]];
    top.forEach(q=>B.push(q));const fr2=c.cut=='bob'?wide+6:wide+4;const jag=[];for(let i=0;i<=n*2;i++){const l=lerp(fr2,-fr2,i/(n*2));const la=(i%2?fr-(c.cut=='bob'?4.5:9)+Math.sin(i*2.1)*2:fr+(c.cut=='bob'?2.5:4))+Math.abs(l)*-.12;const e=edge(l,la);jag.push([e[0]+sway*(i%2?10:2),e[1]])}
    if(c.cut=='bob'){const s=sway*24;const rs=edge(wide+4,-6),rb=edge(wide+2,-40),ls=edge(-wide-4,-6),lb=edge(-wide-2,-40);B.push([106,10],[108+s,58],[96+s,80],[rb[0]+4+s*.8,76],[rb[0]-2,rb[1]-6],[rs[0],rs[1]]);jag.forEach(q=>B.push(q));B.push([ls[0],ls[1]],[lb[0]+2,lb[1]-6],[lb[0]-4+s*.8,76],[-96+s,80],[-108+s,58],[-106,10])}else{const r0=edge(wide+6,-4),l0=edge(-wide-6,-4);if(P(88,-4)[2]>-.3)B.push([Math.max(r0[0],0)+8,4]);jag.forEach(q=>B.push(q));B.push([Math.min(l0[0],0)-8,4])}
    const b=spline(B,true,.8);x.fillStyle=css(hair);x.fill(b);shade(x,b,light*40,-90,light*-110,40,mix(hair,'#0A0614',.55),.75);
    x.save();x.clip(b);x.lineCap='round';for(let i=0;i<26;i++){const l=lerp(-84,84,i/25)+n1(i*3)*4,a=edge(l*.86,58+n1(i)*5),e=edge(l,38+n1(i*5)*7),k=Math.exp(-Math.pow((l*light*-1+-28)/40,2));x.strokeStyle=css(mix(c.hi,'#CFE0F5',cool*.5),.2+.65*Math.exp(-Math.pow((l-light*30)/38,2)));x.lineWidth=3.2+n1(i*9);x.beginPath();x.moveTo(a[0],a[1]);x.quadraticCurveTo((a[0]+e[0])/2*1.03,(a[1]+e[1])/2-3,e[0],e[1]);x.stroke()}
    x.strokeStyle=css(mix(hair,'#000',.5),.35);x.lineWidth=2;for(let i=1;i<n*2;i+=2){const j=jag[i+1]||jag[i];x.beginPath();x.moveTo(j[0],j[1]);x.quadraticCurveTo(j[0]*.9,j[1]-24,j[0]*.72,j[1]-50);x.stroke()}x.restore()}
  else{const L=edge(-78,24),Q=edge(78,24),M=edge(0,30);const hat=spline([[-108,-20],[-98,-74],[-50,-122],[0,-132],[50,-122],[98,-74],[108,-20],[Q[0]+8,-22],[M[0],M[1]-10],[L[0]-8,-22]]);x.fillStyle=css(c.hat);x.fill(hat);shade(x,hat,light*40,-110,light*-110,0,c.hat2,1);
    x.save();x.clip(hat);x.strokeStyle=css(c.hat2,.55);x.lineWidth=3;for(let i=-6;i<=6;i++){x.beginPath();x.moveTo(i*7,-132);x.quadraticCurveTo(i*19,-90,i*18,-20);x.stroke()}x.restore();
    const br=limb([[-106,-22],[L[0]*.5,M[1]+1-6],[M[0],M[1]-4],[Q[0]*.5,M[1]+1-6],[106,-22]],28,28);x.fillStyle=css(mix(c.hat,'#D8453A',.75));x.fill(br);shade(x,br,light*60,-30,light*-110,-10,'#8E2B2E',.8);const pp=ell(0,-142,26,24);x.fillStyle=css(c.hat);x.fill(pp);shade(x,pp,light*8,-156,light*-20,-124,c.hat2,1)}
  x.restore()}
// 뒷머리 (뒷모습). tilt>0 : 올려다봄
export function headBack(x,c,{tilt=0,turn=0,sway=0,rim='#EAF3FF',rimA=.8,light=-1}={}){const s=sway*26,ty=tilt*22;x.save();x.translate(0,ty*.5);lick(x,c,sway);x.restore();
  if(c.cut=='twin')for(const q of[-1,1]){const p=spline([[q*86,-40+ty],[q*120,-54+ty],[q*150+s*.4,-16+ty],[q*148+s,40+ty],[q*122+s,72+ty],[q*108+s,30+ty]]);x.fillStyle=css(c.hair);x.fill(p);shade(x,p,q*100,-60,q*140,60,'#1D0F14',.8);x.fillStyle='#F4C64A';x.fill(ell(q*97,-40+ty,11,13))}
  if(c.cut!='bob'){x.fillStyle=css(mix(c.skin,c.sk2,.4));for(const q of[-1,1])x.fill(ell(q*102+turn*14,-4+ty*.6,13,20))}
  const bot=c.cut=='bob'?96:c.cut=='beanie'?62:70;
  const p=spline(c.cut=='bob'?[[-106,-14],[-90,-72],[-44,-110],[0,-118],[44,-110],[90,-72],[106,-14],[112+s*.6,44+ty*.6],[106+s,84+ty],[64+s,96+ty],[0+s*.8,92+ty],[-64+s,96+ty],[-106+s,84+ty],[-112+s*.6,44+ty*.6]]:[[-104,-8],[-90,-68],[-44,-108],[0,-114],[44,-108],[90,-68],[104,-8],[94,40],[58,bot-4+ty*.7],[0,bot+8+ty*.7],[-58,bot-4+ty*.7],[-94,40]]);
  x.fillStyle=css(c.hair);x.fill(p);shade(x,p,0,-60,0,100,mix(c.hair,'#0A0614',.6),.9);
  x.save();x.clip(p);x.lineCap='round';for(let i=0;i<24;i++){const a=lerp(-1.25,1.25,i/23),q=Math.sin(a);x.strokeStyle=css(c.hi,.2+.4*Math.exp(-Math.pow((q-light*.4)/.35,2)));x.lineWidth=3;x.beginPath();x.moveTo(q*52+turn*20,-80+ty+Math.abs(q)*22);x.quadraticCurveTo(q*98+turn*10,-40+ty,q*108+s*.4,10+ty+n1(i*4)*12);x.stroke()}
  for(let i=0;i<7;i++){x.strokeStyle=css(rim,rimA*.055);x.lineWidth=3+i*6;x.beginPath();x.arc(light*-4,4,113,light<0?Math.PI*.98:Math.PI*1.45,light<0?Math.PI*1.55:Math.PI*2.02);x.stroke()}x.restore();
  if(c.cut=='beanie'){const h=spline([[-108,8],[-98,-66],[-50,-118],[0,-128],[50,-118],[98,-66],[108,8],[50,22],[0,26],[-50,22]]);x.fillStyle=css(c.hat);x.fill(h);shade(x,h,0,-90,0,40,c.hat2,1);const br=limb([[-106,6],[0,24],[106,6]],30,30);x.fillStyle=css(mix(c.hat,'#D8453A',.75));x.fill(br);shade(x,br,0,0,0,44,'#8E2B2E',.8);const pp=ell(0,-138,26,24);x.fillStyle=css(c.hat);x.fill(pp);shade(x,pp,0,-150,0,-118,c.hat2,1)}}
// 손 (벙어리 느낌의 둥근 손)
export function handAt(x,c,px,py,r=22,rot=0,{fist=0,cool=0}={}){x.save();x.translate(px,py);x.rotate(rot);const sk=mix(c.skin,'#C9D6EA',cool*.2);const th=ell(-r*.75,-r*.1,r*.34,r*.6,-.6);x.fillStyle=css(sk);x.fill(th);const p=spline(fist?[[-r*.8,0],[-r*.6,-r*.8],[r*.5,-r*.85],[r*.85,0],[r*.55,r*.8],[-r*.55,r*.8]]:[[-r*.7,r*.4],[-r*.75,-r*.6],[-r*.35,-r*1.2],[r*.35,-r*1.25],[r*.8,-r*.6],[r*.7,r*.5],[0,r*.85]]);x.fill(p);shade(x,p,0,-r,r*.6,r*1.1,c.sk2,.8);
  x.strokeStyle=css(c.sk2,.75);x.lineWidth=Math.max(1.6,r*.09);x.lineCap='round';for(const o of[-.22,.14,.46]){x.beginPath();x.moveTo(o*r,-r*(fist?.8:1.08));x.lineTo(o*r*.9,-r*(fist?.25:.5));x.stroke()}x.restore()}
// 목도리
export function scarf(x,c,{y=0,w=1,blow=0,tail=1,back=0}={}){const col=c.scarf;x.save();x.translate(0,y);x.scale(w,1);const dk='#8E2430';
  if(tail&&!back){const p=limb([[26,20],[34+blow*20,60],[30+blow*50,108]],34,40);x.fillStyle=css(mix(col,dk,.18));x.fill(p);shade(x,p,20,20,50,120,dk,.8);x.strokeStyle=css('#F5B9A0',.7);x.lineWidth=5;for(const q of[84,94]){x.beginPath();x.moveTo(12+blow*42,q+4);x.lineTo(50+blow*42,q);x.stroke()}}
  const p=spline([[-72,-14],[-30,-4],[0,0],[30,-4],[72,-14],[78,14],[40,36],[0,42],[-40,36],[-78,14]]);x.fillStyle=css(col);x.fill(p);shade(x,p,-20,-10,30,46,dk,.9);x.save();x.clip(p);x.strokeStyle=css(dk,.35);x.lineWidth=3;for(let i=-4;i<=4;i++){x.beginPath();x.moveTo(i*17,-16);x.quadraticCurveTo(i*19+4,14,i*15,44);x.stroke()}x.strokeStyle=css('#FF9C86',.55);x.lineWidth=4;x.beginPath();x.moveTo(-72,-8);x.quadraticCurveTo(0,12,72,-8);x.stroke();x.restore();
  if(tail&&back){const b=blow;const q=limb([[18,18],[40+b*50,50+b*-6],[56+b*120,84-b*50]],32,40);x.fillStyle=css(col);x.fill(q);shade(x,q,20,10,60+b*90,90,dk,.7)}x.restore()}
// 전신 (작은 등장인물). dir: 'f'|'b'. 단위: 머리 R=100, 총 높이 약 520
export function kid(x,c,{dir='b',arms=[[.35,.5],[.35,.5]],legs=[0,0],knee=[0,0],bob=0,lean=0,headO={},drop=0,shadow=1,squash=0,scale=1,px=0,py=0,shoe='#F4F0E8',flip=1,scarfBlow=0,air=0}={}){
  x.save();x.translate(px,py);x.scale(scale*flip,scale);
  if(shadow){x.save();x.globalAlpha=.34*shadow;x.scale(1,.2);soft(x,0,0,150-air*.3,'#2D3350',1);x.restore()}
  x.translate(0,-bob-air);const hip=-150;
  // 다리
  for(const s of[-1,1]){const i=s<0?0:1,sw=legs[i],kn=knee[i];const hx=s*32,kx=hx+sw*20,ky=hip+62-Math.abs(sw)*8-kn*20,fx=hx+sw*48,fy=-16-kn*46;const p=limb([[hx,hip-6],[kx,ky],[fx,fy]],58,42);x.fillStyle=css(mix(c.pant,'#1E2036',s*sw<0?.12:0));x.fill(p);shade(x,p,hx-26,hip,hx+34,-10,'#1C1E38',.8);
    const sh=dir=='b'?spline([[fx-26,fy-12],[fx+26,fy-12],[fx+31,fy+10],[fx+24,fy+19],[fx-24,fy+19],[fx-31,fy+10]]):spline([[fx-26,fy-10],[fx+26,fy-10],[fx+35,fy+12],[fx+22,fy+22],[fx-22,fy+22],[fx-35,fy+12]]);x.fillStyle=css(shoe);x.fill(sh);shade(x,sh,fx,fy-10,fx,fy+30,'#8C90A8',.9)}
  x.save();x.translate(0,hip);x.rotate(lean);x.translate(0,-hip);
  const arm=(i)=>{const s=i?1:-1,[sp,el]=arms[i];const sx=s*66,sy2=-296+drop*10,a=sp*Math.PI,b=a+el*Math.PI*.6;const ex=sx+s*Math.sin(a)*62,ey=sy2+Math.cos(a)*62,hx2=ex+s*Math.sin(b)*60,hy=ey+Math.cos(b)*60;handAt(x,c,hx2+s*Math.sin(b)*16,hy+Math.cos(b)*16,21,-s*b+Math.PI);const p=limb([[sx-s*14,sy2-4],[ex,ey],[hx2,hy]],58,46);x.fillStyle=css(mix(c.top,c.top2,.12));x.fill(p);shade(x,p,sx-20,sy2-20,ex+22,ey+50,c.top2,.95);x.strokeStyle=css(c.top2,.6);x.lineWidth=5;const nx=Math.cos(b)*22,ny=-s*Math.sin(b)*22*-1;x.beginPath();x.moveTo(hx2-s*nx,hy+ny*s*-1*-1);x.lineTo(hx2+s*nx,hy-ny*s);x.stroke()};
  const upF=[0,1].map(i=>arms[i][0]>.62);if(dir=='b')[0,1].forEach(i=>arm(i));
  // 몸통
  const b=spline([[-54,-330+drop*8],[0,-340+drop*8],[54,-330+drop*8],[82,-296+drop*10],[88,-220],[92,-148],[60,-134],[0,-130],[-60,-134],[-92,-148],[-88,-220],[-82,-296+drop*10]]);x.fillStyle=css(c.top);x.fill(b);shade(x,b,-60,-320,80,-120,c.top2,1);bristle(x,b,-90,-330,180,200,'#FFF2D8',{n:26,a:.16,ang:1.4,len:70,lw:5,seed:4});
  x.save();x.clip(b);x.fillStyle=css(c.top2,.5);x.fillRect(-100,-154,200,30);x.strokeStyle=css(c.top2,.6);x.lineWidth=3;for(let i=-90;i<90;i+=12){x.beginPath();x.moveTo(i,-154);x.lineTo(i,-126);x.stroke()}x.restore();
  if(dir!='b')[0,1].forEach(i=>arm(i));
  if(c.scarf&&dir=='b')scarf(x,c,{y:-342+drop*8,w:.86,back:1,blow:scarfBlow});
  x.save();x.translate(0,-418+drop*14);x.rotate(headO.tiltR||0);if(dir=='b')headBack(x,c,headO);else head(x,c,headO);x.restore();
  if(dir!='b'){if(c.scarf)scarf(x,c,{y:-342+drop*10,w:.86,blow:scarfBlow});else{x.strokeStyle=css(c.top2,.7);x.lineWidth=12;x.lineCap='round';x.beginPath();x.arc(0,-346+drop*10,40,.25*Math.PI,.75*Math.PI);x.stroke()}}
  x.restore();x.restore()}

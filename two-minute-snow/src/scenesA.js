import {W,H,G,TAU,clamp,lerp,inv,smooth,ss,eOut,eIn,eIO,eBack,keys,rng,h1,h2,n1,n2,fbm,mix,css,mk,cache,put,blurred,speck,shade,glow,soft,spline,poly,hand,rr,ell,limb,painterly,bristle,crayon,circ,scribble,write} from './engine.js';
import {CAST,head,headBack,handAt,scarf,kid} from './kid.js';
import {sky,WINTER,CLEAR,fillShade,tree,school,far,yard,goal,grain,snowfall,vig} from './art.js';
import {VO} from './vo.js';
import {HITS} from './hits.js';
const at=(x,X,Y,s,f,r=0)=>{x.save();x.translate(X,Y);x.rotate(r);x.scale(s,s);f();x.restore()};
export const blink=(t,s=0)=>{const p=3.1,u=((t+s)%p);return u<.16?Math.abs(u-.08)/.08:1};
// ── 1. 겨울 학교, 제목 ──
export function s1(x,t){const z=keys(t,[[0,1],[7.2,1.13,k=>k],[9.6,9,k=>k*k*k*k*.9+k*.1]]),F=[1128,716];const lay=(d,f)=>{x.save();const s=1+(z-1)*d;x.translate(lerp(W/2,F[0],0)+0,0);x.translate(-W/2,0);x.translate(F[0]+(W/2-F[0])*ss(7,9.4,t),F[1]+(H/2-F[1])*ss(7,9.4,t));x.scale(s,s);x.translate(-F[0],-F[1]);f();x.restore()};
  lay(.25,()=>put(x,sky('s1',2300,1000,{...WINTER,sun:[1700,760,520,'#F6DDBE']}),-190+t*4,-80));
  lay(.45,()=>put(x,cache('far1',2100,500,c=>{far(c,2100,470)}),-90,330));
  lay(1,()=>{put(x,cache('yard1',2200,460,c=>yard(c,2200,0,460)),-140,770);put(x,cache('school1',1660,560,c=>{c.translate(30,60);school(c)},Math.min(G.S*1.6,3)),296,436,1660*.8,560*.8);
    put(x,cache('trees1',1920,560,c=>{for(const[X,h,s]of[[90,300,3],[235,230,8],[1690,240,5],[1840,310,12]])tree(c,X,540,h,s)}),0,268);
    goal(x,250,880,1.0);goal(x,1450,872,.85)});
  lay(1.5,()=>{put(x,cache('fg1',1100,1100,c=>{tree(c,60,1180,900,21,'#3E3A50','#6D6884',.05)}),-190,60);put(x,cache('fg2',900,1100,c=>{tree(c,800,1180,820,33,'#3E3A50','#6D6884',-.05)}),1190,120)});
  // 제목
  const o=1-ss(6.9,7.7,t);if(o>0){x.save();x.globalAlpha=o;write(x,'2분짜리 눈',W/2,300,{size:236,t0:VO.title[0],t1:VO.title[1],color:'#FFFDF6',halo:'rgba(52,66,100,.55)'});write(x,'지은이  최선유',W/2,405,{size:78,t0:VO.name[0],t1:VO.name[1],color:'#FFFDF6',halo:'rgba(52,66,100,.7)'});
    const k=eOut(inv(VO.title[1],VO.title[1]+.9,t));if(k>0)crayon(x,Array.from({length:30},(_,i)=>[W/2-300+i*20.7,330+Math.sin(i*.33)*5]),'#FFFDF6',6,{k,dens:.6});x.restore()}
  if(t>8.6){x.fillStyle=`rgba(255,222,160,${ss(8.6,9.5,t)*.85})`;x.fillRect(0,0,W,H)}}
// ── 교실 ──
function drawing(c,X,Y,w,h,i){const q=(a,b)=>[X+a*w,Y+b*h];const p=hand([[X,Y],[X+w,Y],[X+w,Y+h],[X,Y+h]],1,i);c.save();c.translate(X+w/2,Y+h/2);c.rotate((h1(i)-.5)*.1);c.translate(-X-w/2,-Y-h/2);c.fillStyle='rgba(70,50,50,.25)';c.fillRect(X+4,Y+6,w,h);c.fillStyle=css(['#FFFDF4','#FCEFD2','#E7F1F4','#FBE4DC'][i%4]);c.fill(p);
  const col=['#E2574C','#3E8FC1','#F0A92E','#5CA25A','#8A62B8'];const s=i*17;if(i%4==0){crayon(c,circ(...q(.5,.42),w*.2),col[2],4,{seed:s});for(let k=0;k<8;k++){const a=k/8*TAU;crayon(c,[[X+w*(.5+.27*Math.cos(a)),Y+h*.42+w*.27*Math.sin(a)],[X+w*(.5+.38*Math.cos(a)),Y+h*.42+w*.38*Math.sin(a)]],col[2],3,{seed:s+k})}crayon(c,[q(.05,.85),q(.3,.8),q(.6,.86),q(.95,.8)],col[3],6,{seed:s})}
  else if(i%4==1){crayon(c,[q(.2,.85),q(.2,.45),q(.5,.18),q(.8,.45),q(.8,.85),q(.2,.85)],col[0],4,{seed:s});crayon(c,[q(.43,.85),q(.43,.6),q(.58,.6),q(.58,.85)],col[1],4,{seed:s+2})}
  else if(i%4==2){crayon(c,circ(...q(.5,.3),w*.13),col[4],4,{seed:s});crayon(c,[q(.5,.45),q(.5,.72),q(.36,.92)],col[4],4,{seed:s+1});crayon(c,[q(.5,.72),q(.64,.92)],col[4],4,{seed:s+2});crayon(c,[q(.26,.5),q(.5,.55),q(.76,.45)],col[4],4,{seed:s+3})}
  else{for(let k=0;k<3;k++){crayon(c,circ(...q(.25+k*.25,.38+k%2*.12),w*.09),col[k],5,{seed:s+k});crayon(c,[q(.25+k*.25,.5+k%2*.12),q(.25+k*.25,.9)],col[3],4,{seed:s+k+5})}}
  c.fillStyle=css(col[i%5]);c.beginPath();c.arc(X+w/2,Y+7,5,0,TAU);c.fill();c.restore()}
export function clock(x,X,Y,R,min,sec=0,{rim='#D8584A',big=0}={}){x.save();x.translate(X,Y);x.scale(R/100,R/100);x.save();x.translate(9,14);soft(x,0,0,140,'#3A2A3A',.35);x.restore();const o=ell(0,0,100),f=ell(0,0,86);x.fillStyle=css(rim);x.fill(o);shade(x,o,-40,-60,60,100,mix(rim,'#3A1430',.6),.95);x.fillStyle='#FFFCF3';x.fill(f);shade(x,f,-20,-30,50,110,'#C9BFCB',.7);x.save();x.clip(f);x.strokeStyle='rgba(60,30,50,.22)';x.lineWidth=9;x.beginPath();x.arc(-5,-7,92,0,TAU);x.stroke();x.restore();
  x.fillStyle='#39344A';x.font='25px Gaegu';x.textAlign='center';x.textBaseline='middle';for(let i=1;i<=12;i++){const a=i/12*TAU;x.fillText(i,Math.sin(a)*63,-Math.cos(a)*63+1)}x.strokeStyle='#39344A';for(let i=0;i<60;i++){const a=i/60*TAU,l=i%5?4:8;x.lineWidth=i%5?1.2:2.6;x.beginPath();x.moveTo(Math.sin(a)*81,-Math.cos(a)*81);x.lineTo(Math.sin(a)*(81-l),-Math.cos(a)*(81-l));x.stroke()}
  x.lineCap='round';const hnd=(a,l,w,c)=>{x.strokeStyle='rgba(60,40,60,.22)';x.lineWidth=w;x.beginPath();x.moveTo(3,5);x.lineTo(3+Math.sin(a)*l,5-Math.cos(a)*l);x.stroke();x.strokeStyle=c;x.beginPath();x.moveTo(-Math.sin(a)*8,Math.cos(a)*8);x.lineTo(Math.sin(a)*l,-Math.cos(a)*l);x.stroke()};
  hnd((11+min/60)/12*TAU,40,8,'#39344A');hnd(min/60*TAU,62,5.5,'#39344A');hnd(sec/60*TAU,70,2.2,'#D8453A');x.fillStyle='#D8453A';x.beginPath();x.arc(0,0,5.5,0,TAU);x.fill();x.restore()}
export function room(c){ // 뒷벽(정면) + 왼쪽 창문벽(원근)
  const wall=poly([[470,0],[W+300,0],[W+300,650],[470,650]]);fillShade(c,wall,'#F1E1C2','#C99B84',600,100,2300,700,.75);bristle(c,wall,470,0,1800,650,'#FFF6E0',{n:260,a:.22,len:170,lw:9,ang:1.4,seed:3});
  const low=hand([[470,470],[W+300,470],[W+300,650],[470,650]],1,5);fillShade(c,low,'#9CC2B0','#4F8582',600,440,2200,720,.7);c.fillStyle='#F7EFDD';c.fillRect(470,462,1800,11);
  // 게시판
  const bd=hand([[760,96],[1560,96],[1560,412],[760,412]],1.5,6);c.fillStyle='rgba(80,50,50,.22)';c.fillRect(768,108,800,316);fillShade(c,bd,'#5E9A84','#2F6463',760,96,1560,480,.7);c.strokeStyle='#C98F55';c.lineWidth=14;c.stroke(bd);c.strokeStyle='#F0BE84';c.lineWidth=3;c.stroke(hand([[755,91],[1565,91],[1565,417],[755,417]],1,7));
  c.font='46px Gaegu';c.textAlign='center';[...'우리반솜씨'].forEach((g,i)=>{const X=1000+i*82+(i>1?20:0);c.fillStyle=['#F6C445','#F08A6C','#F7F0E0','#9BD0E8','#F6C445'][i];c.beginPath();c.arc(X,142,30,0,TAU);c.fill();c.fillStyle='#3B3448';c.fillText(g,X,158)});
  for(let i=0;i<12;i++)drawing(c,792+(i%6)*127,188+(i/6|0)*112,104,90,i+(i/6|0));
  // 사물함
  for(let i=0;i<12;i++){const X=700+i*106,p=hand([[X,500],[X+100,500],[X+100,642],[X,642]],1,i+30);fillShade(c,p,['#E8B06A','#E39B5F','#EDBE7C'][i%3],'#A85E45',X,500,X+110,680,.8);c.fillStyle='#FFF7E6';c.fillRect(X+28,516,44,20);c.fillStyle='#8A5540';c.beginPath();c.arc(X+84,575,5,0,TAU);c.fill()}c.fillStyle='#C98F55';c.fillRect(690,488,1600,13);
  // 바닥
  const fl=poly([[470,650],[W+300,650],[W+300,1200],[-400,1200]]);fillShade(c,fl,'#D79E68','#8E5648',700,640,1500,1300,.85);c.save();c.clip(fl);c.strokeStyle='rgba(110,60,50,.28)';c.lineWidth=2.5;for(let i=-6;i<40;i++){c.beginPath();c.moveTo(470+i*60,650);c.lineTo(-400+i*190,1200);c.stroke()}for(let i=0;i<60;i++){const v=h1(i),Y=650+v*v*430;c.fillStyle=`rgba(255,226,180,${.1+h1(i+4)*.12})`;c.fillRect(200+h1(i+9)*1800,Y,60+140*v,4+v*8)}c.restore();
  // 왼쪽 벽
  const lw=poly([[470,0],[470,650],[-400,1200],[-400,0]]);fillShade(c,lw,'#E8CFA8','#B07F70',470,300,-300,600,.6);
  const pj=(u,v)=>{const X=lerp(470,-400,u),b=lerp(650,1200,u),tp=lerp(20,-330,u);return[X,lerp(tp,b,v)]};
  for(const[a,b]of[[.05,.27],[.33,.62],[.7,1.2]]){const q=(u,v)=>pj(lerp(a,b,u),lerp(.12,.62,v));const p=poly([q(0,0),q(1,0),q(1,1),q(0,1)]);const o=poly([q(-.06,-.03),q(1.06,-.03),q(1.06,1.03),q(-.06,1.03)]);fillShade(c,o,'#FBF6EA','#B9A6A6',q(0,0)[0],0,q(1,0)[0]-60,800,.5);const g=c.createLinearGradient(0,100,0,800);g.addColorStop(0,'#C4D4E3');g.addColorStop(1,'#F3F4EF');c.fillStyle=g;c.fill(p);glow(c,p,q(.5,.6)[0],q(.5,.6)[1],0,360,'#FFFFFF',.8);
    c.strokeStyle='#FBF6EA';c.lineWidth=lerp(7,20,a);for(const l of[[[.5,0],[.5,1]],[[0,.3],[1,.3]]]){c.beginPath();c.moveTo(...q(...l[0]));c.lineTo(...q(...l[1]));c.stroke()}
    const sl=poly([q(-.08,1.03),q(1.08,1.03),q(1.08,1.09),q(-.08,1.09)]);fillShade(c,sl,'#D9A56E','#8E5B45',0,400,0,900,.5)}
  // 화분
  const f=pj(.3,.62);for(const[X,Y,s]of[[f[0]+6,f[1]-2,.8]]){const p=hand([[X-24*s,Y-40*s],[X+24*s,Y-40*s],[X+18*s,Y],[X-18*s,Y]],1,3);for(let i=0;i<9;i++){const a=-Math.PI/2+(i-4)*.26;const l=spline([[X,Y-40*s],[X+Math.cos(a-.13)*50*s,Y-40*s+Math.sin(a-.13)*50*s],[X+Math.cos(a)*88*s,Y-40*s+Math.sin(a)*88*s],[X+Math.cos(a+.13)*50*s,Y-40*s+Math.sin(a+.13)*50*s]]);fillShade(c,l,'#6FA765','#2F6B58',X-10,Y-110,X+30,Y,.8)}fillShade(c,p,'#D9714F','#8A3A3A',X-14,Y-40,X+26,Y,.9)}
  // 햇빛
  c.save();c.globalCompositeOperation='soft-light';for(const[a,b]of[[.05,.27],[.33,.62]]){const A=pj(a,.62),B=pj(b,.62);const p=poly([pj(a,.12),pj(b,.12),B,[B[0]+980,1100],[A[0]+900,900],A]);const g=c.createLinearGradient(200,300,1300,1000);g.addColorStop(0,'rgba(235,245,255,.75)');g.addColorStop(1,'rgba(235,245,255,0)');c.fillStyle=g;c.fill(p)}c.restore()}
export function desk(x,X,Y,s){x.save();x.translate(X,Y);x.scale(s,s);for(const q of[-1,1]){const l=hand([[q*150-9,10],[q*150+9,10],[q*158+9,330],[q*158-9,330]],1,4);fillShade(x,l,'#9AA3B4','#5B6278',q*150-9,0,q*150+16,200,.8)}
  const fr=hand([[-176,6],[176,6],[170,86],[-170,86]],1.5,5);fillShade(x,fr,'#C78A54','#7E4A3C',-120,0,190,120,.8);const tp=hand([[-150,-66],[150,-66],[186,0],[-186,0]],1.5,6);fillShade(x,tp,'#EBB878','#B9754C',-150,-60,240,40,.7);bristle(x,tp,-180,-66,360,66,'#FFE3B4',{n:40,a:.35,len:90,lw:4,seed:7});const ed=hand([[-186,0],[186,0],[186,13],[-186,13]],.8,8);x.fillStyle='#F6D09A';x.fill(ed);x.restore()}
export function bust(x,c,o,{armL,armR,scarfOn=1,prop}={}){ // 앉은 상반신. 원점=책상 윗면 뒤쪽
  const dr=o.drop||0;const b=spline([[-60,-150+dr],[0,-164+dr],[60,-150+dr],[112,-112+dr],[132,10],[0,30],[-132,10],[-112,-112+dr]]);x.fillStyle=css(c.top);x.fill(b);shade(x,b,-70,-150,130,40,c.top2,1);bristle(x,b,-120,-150,240,170,'#FFF0D0',{n:24,a:.2,ang:1.4,len:60,lw:5,seed:4});
  x.save();x.translate(o.hx||0,-250+dr+(o.hy||0));head(x,c,o);x.restore();if(c.scarf&&scarfOn){scarf(x,c,{y:-143+dr,w:.95,tail:1})}else{x.strokeStyle=css(c.top2,.8);x.lineWidth=13;x.lineCap='round';x.beginPath();x.arc(0,-166+dr,42,.22*Math.PI,.78*Math.PI);x.stroke()}
  const arm=(p,s)=>{if(!p)return;const[el,hd,rot,f]=p;const q=limb([[s*104,-96+dr],el,hd],66,50);x.fillStyle=css(mix(c.top,c.top2,.1));x.fill(q);shade(x,q,s*104-30,-110,el[0]+30,el[1]+30,c.top2,.9);handAt(x,c,hd[0],hd[1],27,rot,{fist:f})};arm(armL,-1);prop&&prop();arm(armR,1)}
export function classKids(x,t){const T=13.35,ex=ss(T,T+.35,t),jump=(d)=>{const k=inv(T+.25+d,T+.75+d,t);return Math.sin(k*Math.PI)*34};
  const seat=(n,X,Y,s,sd,pose)=>{at(x,X,Y-jump(sd*.12)*s,s,()=>{const re=ss(T+.15+sd*.12,T+.4+sd*.12,t);bust(x,CAST[n],{yaw:lerp(pose.yaw,-.62,re),pitch:lerp(pose.pitch,.05,re),open:(t<T?blink(t,sd*1.7):1)*lerp(.85,1.2,re),mouth:re>.5?(sd%2?'O':'grin'):pose.m||'flat',hy:Math.sin(t*1.7+sd)*2,sway:re*(1-re)*3,light:-1},{armL:[[-120,-10],[-50,-12],1.5,1],armR:[[120,-10],[50,-14],-1.5,1]})});desk(x,X,Y+18*s,s)};
  // 창가의 친구 (먼저 발견)
  at(x,560,700,.92,()=>{const up=ss(T-.55,T-.1,t);kid(x,CAST.a,{dir:'f',shadow:0,bob:up*Math.abs(Math.sin((t-T)*9))*26*(1-ss(T+1,T+1.6,t)),arms:[[lerp(.06,.62,up),lerp(.05,.02,up)],[lerp(.06,.5,up),lerp(.05,.6,up)]],headO:{yaw:lerp(-.75,t>T-.15?.12:-.75,ss(T-.3,T,t)),pitch:.05,open:1.15*(t<T?blink(t,.4):1),mouth:t>T-.1?'grin':'flat',light:-1}})});
  desk(x,560,712,.86);
  seat('e',900,680,.74,1,{yaw:.3,pitch:-.2});seat('c',1230,676,.74,2,{yaw:-.2,pitch:-.28});seat('d',1570,684,.78,3,{yaw:.25,pitch:-.1,m:'smile'});
  seat('b',760,880,1.06,4,{yaw:.35,pitch:-.2,m:'smile'})}
export function s2(x,t){const z=1.02+(t-9)*.012,sh=t>13.35&&t<14?Math.sin(t*70)*5*(1-inv(13.35,14,t)):0;x.save();x.translate(W/2+sh,H/2);x.scale(z,z);x.translate(-W/2-(t-9)*5,-H/2);
  put(x,cache('room',W+200,H+40,c=>{room(c)}),0,0);clock(x,640,190,62,20+(t-9)/60,(t*1)%60|0);classKids(x,t);
  // 주인공
  const T=13.35,re=ss(T+.45,T+.8,t),br=Math.sin(t*1.9)*2.5;at(x,1290,905+br,1.62,()=>{const wr=Math.sin(t*9)*5*(t<T?1:0);bust(x,CAST.hero,{yaw:lerp(.34,.28,re),pitch:lerp(-.3,-.12,re),roll:lerp(.1,.02,re),hx:lerp(14,0,re),open:(t<T?blink(t,1.2):1)*lerp(.72,1.2,re),mouth:re>.5?'o':'flat',light:-1,look:[lerp(.3,0,re),lerp(.8,0,re)]},{armR:[[150,-20],[lerp(92,100,re),lerp(-158,-110,re)],-.35,1],armL:null});
});
  desk(x,1290,955,1.62);const nb=hand([[1140,884],[1390,884],[1412,944],[1118,944]],1,3);x.fillStyle='#FFFDF6';x.fill(nb);shade(x,nb,1150,880,1420,980,'#C9B7C0',.6);x.strokeStyle='rgba(90,130,180,.45)';x.lineWidth=2;for(let i=1;i<5;i++){x.beginPath();x.moveTo(1138-i*3,884+i*12);x.lineTo(1392+i*3,884+i*12);x.stroke()}crayon(x,circ(1250,918,16,9),'#5C6E9A',2.5,{dens:.8});crayon(x,circ(1250,901,10,7),'#5C6E9A',2.5,{dens:.8});
  {const wr=t<T?Math.sin(t*9)*6:0,c=CAST.hero,q=limb([[1070,830],[1090,900],[1168+wr,934]],94,74);fillShade(x,q,c.top,c.top2,1060,820,1150,990,.9);x.lineCap='round';x.strokeStyle='#F2B233';x.lineWidth=12;x.beginPath();x.moveTo(1192+wr,868);x.lineTo(1236+wr,928);x.stroke();x.strokeStyle='#3A3448';x.lineWidth=6;x.beginPath();x.moveTo(1237+wr,930);x.lineTo(1241+wr,935);x.stroke();handAt(x,c,1206+wr,922,34,1.25,{fist:1})}
  x.restore();
  // 외침
  if(t>13.4){const k=t-13.4;const S=eBack(clamp(k/.3));const sk=Math.sin(t*38)*.012*(1-clamp(k/1.2));const word=(s,X,Y,sz,d,c)=>{const q=eBack(clamp((k-d)/.25));if(k<d)return;x.save();x.translate(X,Y);x.rotate(-.1+sk);x.scale(q,q);x.font=`${sz}px Gaegu`;x.wordSpacing='-46px';x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';x.strokeStyle='#FFFDF6';x.lineWidth=sz*.2;x.strokeText(s,0,0);x.fillStyle=c;x.fillText(s,0,0);x.fillStyle=speck(x,'#7A1F2C',.28);x.fillText(s,0,0);x.restore()};
    x.save();x.translate(530,250);for(let i=0;i<13;i++){const a=-3.3+i*.26,r0=122,r1=170+30*h1(i);const kk=eOut(clamp(k/.25));crayon(x,[[Math.cos(a)*r0*1.5,Math.sin(a)*r0*.62],[Math.cos(a)*lerp(r0,r1,kk)*1.5,Math.sin(a)*lerp(r0,r1,kk)*.62]],'#FFFDF6',10,{seed:i,dens:.8})}x.restore();
    word('야!',800,128,170,0,'#E2463B');word('눈 온다!',1110,248,190,.42,'#2F5FA8')}
  vig(x,'#5A3A3A',.32)}
// ── 3. 고개를 돌리니 (클로즈업) ──
export function s3(x,t){const u=t-15;put(x,blurred('roomB',W+200,H+40,c=>{room(c);clock(c,640,190,62,20,0)},15),-60-u*7,0);
  const cool=ss(.7,1.9,u);x.fillStyle=`rgba(214,230,246,${cool*.34})`;x.fillRect(0,0,W,H);for(let i=0;i<14;i++)soft(x,h1(i)*W,h1(i+30)*H*.7,40+h1(i+7)*70,'#FFF6E0',.12);
  const zk=eIO(inv(3.5,5.7,u));const S=4.1*Math.pow(9.2,zk);const yaw=keys(u,[[0,.46],[.55,.56,eOut],[1.35,-.56,eIO],[1.7,-.5],[6,-.44]]),pit=keys(u,[[0,-.3],[.6,-.38],[1.4,.02,eIO],[3,.06]]),sway=keys(u,[[.55,0],[.95,1.3],[1.4,1.0],[1.8,-.7],[2.2,.35],[2.6,-.12],[3,0]]);
  const E=[27,14];x.save();x.translate(lerp(1270,W/2,zk),H*.5);x.scale(S,S);const cx=lerp(0,-6.5,zk),cy=lerp(8,4.2,zk);x.translate(-cx,-cy);
  const op=keys(u,[[0,.7],[.75,.7],[.95,.12],[1.15,.4],[1.5,1.25],[2.6,1.2],[2.68,.1],[2.8,1.22]]);
  x.save();x.translate(0,240);const b=spline([[-70,-150],[0,-160],[70,-150],[150,-105],[180,60],[-180,60],[-150,-105]]);fillShade(x,b,CAST.hero.top,CAST.hero.top2,-120,-140,160,20,1);x.restore();
  x.save();x.rotate(keys(u,[[0,.06],[1,.0],[1.5,-.05],[3,-.02]]));head(x,CAST.hero,{yaw,pitch:pit,open:op,mouth:u>1.35?'o':'flat',sway,cool:cool*.75,snowEye:ss(1.5,2.4,u),light:-1,look:[lerp(0,-.5,cool),0],brow:cool});x.restore();
  x.save();x.translate(sway*3,0);scarf(x,CAST.hero,{y:96,w:1.12,blow:sway*.25});x.restore();x.restore();
  // 눈 그림자
  if(u>1.2)snowfall(x,t,{n:70,r:[5,12],v:[700,1100],a:.16*ss(1.2,2.2,u)*(1-zk),streak:.012,seed:4});
  if(zk>.55){ // 눈동자 속 창문과 싸라기눈
    const a=ss(.55,.92,zk);x.save();x.globalAlpha=a;eyeWorld(x,t);x.restore()}
  if(u>5.5){x.fillStyle=`rgba(240,246,251,${ss(5.5,6,u)})`;x.fillRect(0,0,W,H)}
  vig(x,'#3A2A48',.35);write(x,'친구들 외침에\n고개를 돌리니',470,500,{size:112,t0:VO.l1[0],t1:VO.l1[1],out:18.7,lh:1.15,color:'#FFFDF6',halo:'rgba(74,44,58,.85)'})}
function eyeWorld(x,t){x.fillStyle='#2B1A26';x.fillRect(0,0,W,H);const p=ell(W/2,H*.5,820,1000);const g=x.createLinearGradient(0,200,0,H);g.addColorStop(0,'#2B1A26');g.addColorStop(1,'#A8644C');x.fillStyle=g;x.fill(p);x.save();x.clip(p);x.strokeStyle='rgba(255,190,140,.12)';x.lineWidth=7;for(let i=0;i<110;i++){const a=(i+h1(i)*.8)/110*TAU;x.lineWidth=3+h1(i+3)*9;x.beginPath();x.moveTo(W/2+Math.cos(a)*(330+h1(i+9)*160),H*.6+Math.sin(a)*(330+h1(i+9)*160));x.lineTo(W/2+Math.cos(a)*900,H*.6+Math.sin(a)*900);x.stroke()}x.restore();
  const wq=new Path2D('M430 130 Q960 40 1490 130 Q1560 450 1490 830 Q960 930 430 830 Q360 450 430 130Z');x.save();x.clip(wq);put(x,sky('s1',2300,1000,{...WINTER,sun:[1700,760,520,'#F6DDBE']}),-200,-60);x.fillStyle='rgba(120,150,190,.18)';x.fillRect(0,0,W,H);snowfall(x,t,{n:170,r:[3,10],v:[520,1000],seed:2});x.restore();
  x.strokeStyle='#2B1A26';x.lineWidth=46;x.beginPath();x.moveTo(960,90);x.quadraticCurveTo(985,480,960,880);x.moveTo(395,430);x.quadraticCurveTo(960,390,1525,430);x.stroke();x.lineWidth=30;x.stroke(wq);soft(x,1640,250,150,'#FFFFFF',.35);x.fillStyle='rgba(255,255,255,.88)';x.beginPath();x.ellipse(1640,250,50,72,.3,0,TAU);x.fill();x.beginPath();x.arc(1590,390,17,0,TAU);x.fill()}
// ── 4a. 하얀 좁쌀 같은 싸라기눈 ──
const BN=Array.from({length:120},(_,i)=>({t:21.1+i*.076+h1(i)*.05,x:90+h1(i*3.3)*1740,r:lerp(9,20,h1(i*1.7)),d:(h1(i*2.2)-.4)*190,e:lerp(150,300,h1(i*9.1))}));
export function s4a(x,t){const u=t-21;put(x,blurred('macroBg',W+200,H+200,c=>{put(c,sky('s1',2300,1000,{...WINTER,sun:[1700,760,520,'#F6DDBE']}),-100,-100,2300,1300);c.save();c.translate(0,440);far(c,2100,330);c.restore();yard(c,2120,770,500);for(const[X,h,s]of[[260,420,3],[1650,480,5],[1900,380,12]])tree(c,X,830,h,s)},11),-100+u*4,-90-u*6);
  x.fillStyle='rgba(104,128,168,.30)';x.fillRect(0,0,W,H);
  snowfall(x,t*.8,{n:240,r:[2,5],v:[420,760],wind:.09,a:.8,seed:1});
  // 창턱
  const lg=cache('ledge',W,240,c=>{const p=hand([[-10,60],[W+10,60],[W+10,240],[-10,240]],2,3);fillShade(c,p,'#8C5A4A','#472A3A',0,60,0,260,.95);const tp=hand([[-10,24],[W+10,24],[W+10,96],[-10,96]],1.5,4);fillShade(c,tp,'#C98567','#8A5048',0,20,300,130,.7);bristle(c,tp,0,24,W,72,'#FFD9B8',{n:260,a:.25,len:190,lw:5,seed:8});bristle(c,p,0,96,W,140,'#E09A7A',{n:160,a:.16,len:200,lw:5,seed:9});c.fillStyle='rgba(255,236,214,.6)';c.fillRect(0,23,W,4)});
  put(x,lg,0,H-215);const Y=H-150;
  for(const b of BN){const v=1150,dt=t-b.t;if(dt<-1.0||dt>2.6)continue;const yy=Y+h1(b.x)*36;let X,y,a=1;if(dt<0){X=b.x+dt*60;y=yy+dt*v;x.strokeStyle='rgba(255,255,255,.28)';x.lineWidth=b.r*1.3;x.lineCap='round';x.beginPath();x.moveTo(X,y);x.lineTo(X-2.2,y-44);x.stroke()}else{const g=1500;let q=dt,vy=b.e*1.6,X0=b.x,vx=b.d;for(let k=0;k<3;k++){const T=2*vy/g;if(q<T){y=yy-(vy*q-.5*g*q*q);X=X0+vx*q;break}q-=T;X0+=vx*T;vy*=.42;vx*=.5;y=yy;X=X0}a=1-ss(1.9,2.5,dt)}
    if(dt>=0){x.fillStyle=`rgba(50,20,40,${.3*a})`;x.beginPath();x.ellipse(X+4,yy+b.r*.7,b.r*1.1,b.r*.35,0,0,TAU);x.fill()}grain(x,X,y,b.r,(dt<0?dt*4:Math.min(dt,1)*b.d*.05)+b.x,a,b.x|0)}
  // 아주 가까운 알갱이
  for(let i=0;i<13;i++){const z=lerp(26,78,h1(i*2.7)),V=lerp(300,620,z/80),ph=h1(i*4.1)*1500,y=((ph+u*V)%1500)-200,c=Math.floor((ph+u*V)/1500),X=h1(i*6.1+c*9)*W+y*.08;grain(x,X,y,z,t*(.6+h1(i))*(i%2?1:-1)+i,z>55?.86:1,i+1)}
  if(u<.6){x.fillStyle=`rgba(240,246,251,${1-ss(0,.6,u)})`;x.fillRect(0,0,W,H)}
  vig(x,'#26305A',.38);write(x,'하얀 좁쌀 같은 싸라기눈이',W/2,470,{size:118,t0:VO.l2[0],t1:VO.l2[1],out:29.3,color:'#FFFFFF',halo:'rgba(38,50,92,.8)'})}
// ── 4b. 창문을 톡톡 ──
export function outside(c){put(c,sky('s1',2300,1000,{...WINTER,sun:[1700,760,520,'#F6DDBE']}),-160,-130);c.save();c.translate(0,250);far(c,1920,360);c.restore();yard(c,1920,600,500);for(const[X,h,s]of[[330,330,3],[1560,300,5],[1700,380,12],[130,280,8]])tree(c,X,650,h,s);goal(c,560,690,1);goal(c,1200,690,1)}
function frame(c){const bar=(a,b,w,h,i)=>{const p=hand([[a,b],[a+w,b],[a+w,b+h],[a,b+h]],1.2,i);fillShade(c,p,'#F3E7D2','#A88C8E',w>h?a:a-6,w>h?b-4:b,w>h?a:a+w*1.5,w>h?b+h*1.5:b,.8);bristle(c,p,a,b,w,h,'#fff',{n:50,a:.3,len:120,lw:4,ang:w>h?0:Math.PI/2,seed:i})};
  bar(-10,-10,W+20,70,1);bar(-10,-10,104,H+20,2);bar(W-94,-10,104,H+20,3);bar(932,40,56,900,4);bar(80,286,W-160,34,5);const s=hand([[-10,856],[W+10,856],[W+10,H+10],[-10,H+10]],2,6);fillShade(c,s,'#DDA76E','#8A5346',0,850,300,1120,.9);bristle(c,s,0,856,W,220,'#FFE0B0',{n:200,a:.25,len:220,lw:6,seed:5});c.fillStyle='rgba(255,242,214,.75)';c.fillRect(0,855,W,6)}
export function s4b(x,t){const u=t-30,z=1+u*.008;x.save();x.translate(W/2,H/2);x.scale(z,z);x.translate(-W/2,-H/2);put(x,blurred('out',1920,1080,outside,3.5),0,0);x.fillStyle='rgba(120,146,184,.20)';x.fillRect(0,0,W,H);snowfall(x,t,{n:330,r:[1.6,4.6],v:[620,1150],wind:.12,seed:7});
  // 유리에 부딪히는 알갱이
  x.lineCap='round';for(const h of HITS){const d=t-h.t;if(d<-.16||d>2.4)continue;const X=h.x,Y=h.y,r=h.r;if(d<0){const q=-d/.16;x.strokeStyle='rgba(255,255,255,.6)';x.lineWidth=r*1.1;x.beginPath();x.moveTo(X-50*q,Y-210*q);x.lineTo(X-50*q-9,Y-210*q-38);x.stroke();grain(x,X-50*q,Y-210*q,r*(1-.35*q),h.x)}
    else{const k=clamp(d/.5);if(k<1){x.strokeStyle=`rgba(255,255,255,${.85*(1-k)})`;x.lineWidth=4*(1-k)+.6;x.beginPath();x.arc(X,Y,r+eOut(k)*(h.m?92:52),0,TAU);x.stroke();if(h.m){x.beginPath();x.arc(X,Y,r+eOut(k)*52,0,TAU);x.stroke()}for(let i=0;i<6;i++){const a=i/6*TAU+h.x;x.beginPath();x.moveTo(X+Math.cos(a)*(16+eOut(k)*34),Y+Math.sin(a)*(16+eOut(k)*34));x.lineTo(X+Math.cos(a)*(22+eOut(k)*52),Y+Math.sin(a)*(22+eOut(k)*52));x.stroke()}}
      if(d<.8)grain(x,X+(h.x%2>1?1:-1)*(30+h.r*4)*d*2,Y-190*d+900*d*d,r*.95,d*9,1-ss(.6,.8,d));const m=1-inv(.1,2.4,d);x.fillStyle=`rgba(255,255,255,${.55*m})`;x.beginPath();x.ellipse(X,Y+d*7,r*.7*m,r*.85*m,0,0,TAU);x.fill()}}
  put(x,cache('frame',W,H,frame),0,0);
  for(const h of HITS)if(h.m){const d=t-h.t;if(d>0&&d<1.1){const q=eBack(clamp(d/.2)),a=1-ss(.7,1.1,d);x.save();x.globalAlpha=a;x.translate(h.x+(h.x>1000?70:-70),h.y-46-d*18);x.rotate(h.x>1000?.14:-.14);x.scale(q,q);x.font='98px Gaegu';x.textAlign='center';x.lineJoin='round';x.strokeStyle='rgba(62,88,140,.9)';x.lineWidth=15;x.strokeText('톡',0,0);x.fillStyle='#fff';x.fillText('톡',0,0);x.restore()}}
  // 입김
  const f=.5+.5*Math.sin(u*1.6);soft(x,985,640,170,'#FFFFFF',.2+.16*f);
  // 아이들 뒷모습
  const K=[['c',330,1.5,.5],['b',640,1.55,.15],['hero',985,1.78,-1],['a',1330,1.6,.3],['d',1650,1.5,.75]];
  for(const[n,X,s,d]of K){const e=d<0?1:eBack(inv(d,d+.45,u)),hop=Math.abs(Math.sin(u*4.2+X))*16*(n=='hero'?.35:1);if(e<=0)continue;x.save();x.translate(X,1205+(1-e)*420-hop);x.scale(s,s);const c=CAST[n];const b=spline([[-66,-150],[0,-160],[66,-150],[122,-104],[140,60],[-140,60],[-122,-104]]);fillShade(x,b,mix(c.top,'#4B4F78',.2),mix(c.top2,'#2A2A50',.3),0,-150,0,40,1);
    const hu=n=='hero'||n=='b';if(hu)for(const q of[-1,1]){const p=limb([[q*110,-80],[q*158,-140],[q*138,-236]],52,42);fillShade(x,p,mix(c.top,'#4B4F78',.15),c.top2,q*90,-60,q*160,-240,.6);handAt(x,c,q*138,-262,24,q*.12,{cool:.6})}
    if(c.scarf)scarf(x,c,{y:-158,w:.95,back:1,blow:.1});x.save();x.translate(0,-238);x.rotate(Math.sin(u*2+X)*.03);headBack(x,c,{tilt:.35,rimA:1.5,light:X<960?1:-1});x.restore();x.restore()}
  x.restore();vig(x,'#2B2B55',.36);write(x,'창문을 톡톡 두드리며\n쏟아진다.',W/2,160,{size:104,t0:VO.l3[0],t1:VO.l3[1],out:38.3,color:'#FFFFFF',halo:'rgba(46,62,106,.9)'})}

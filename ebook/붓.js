// 마른 붓 과슈 느낌을 픽셀 단위로 흉내 내는 붓 엔진. 좌표계는 800×1142.
const W=800,H=1142;let S=1.9,PW,PH,cv,cx,mk,mx;
let sd=7;const R=(a=1,b)=>{sd=(sd*16807)%2147483647;const r=sd/2147483647;return b===undefined?r*a:a+r*(b-a)};
const N=512,mkNoise=(oct,seed)=>{let q=seed;const rnd=()=>(q=(q*16807)%2147483647)/2147483647,o=new Float32Array(N*N);let amp=1,tot=0;
  for(const f of oct){const g=new Float32Array(f*f).map(rnd);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x*f/N,v=y*f/N,i=u|0,j=v|0,a=u-i,b=v-j,sa=a*a*(3-2*a),sb=b*b*(3-2*b),i1=(i+1)%f,j1=(j+1)%f;
    o[y*N+x]+=amp*((g[j*f+i]*(1-sa)+g[j*f+i1]*sa)*(1-sb)+(g[j1*f+i]*(1-sa)+g[j1*f+i1]*sa)*sb)}tot+=amp;amp*=.62}
  let lo=9,hi=-9;for(const v of o){lo=Math.min(lo,v);hi=Math.max(hi,v)}return o.map(v=>(v-lo)/(hi-lo))};
const nA=mkNoise([16,64,128],11),nB=mkNoise([16,64,128],77),nG=mkNoise([128,256],5),nS=mkNoise([64,128,256],31),nL=mkNoise([4,8,16],91);
const at=(n,x,y)=>n[((y|0)&511)*N+((x|0)&511)];
const smp=(n,x,y)=>{const i=Math.floor(x),a=x-i,r=((y|0)&511)*N;return n[r+(i&511)]*(1-a)+n[r+((i+1)&511)]*a};
const hex=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
const mix=(a,b,t)=>{const p=hex(a),q=hex(b);return '#'+p.map((v,i)=>Math.round(v+(q[i]-v)*t).toString(16).padStart(2,'0')).join('')};
function start(bg='#fffdf8'){PW=Math.round(W*S);PH=Math.round(H*S);cv=document.createElement('canvas');cv.width=PW;cv.height=PH;cx=cv.getContext('2d',{willReadFrequently:true});cx.fillStyle=bg;cx.fillRect(0,0,PW,PH);
  mk=document.createElement('canvas');mk.width=PW;mk.height=PH;mx=mk.getContext('2d',{willReadFrequently:true});return cv}
// 모양을 모으는 붓통
class Shape{constructor(){this.b=[1e9,1e9,-1e9,-1e9];mx.setTransform(1,0,0,1,0,0);mx.clearRect(0,0,PW,PH);mx.setTransform(S,0,0,S,0,0);mx.fillStyle='#fff'}
  ex(x,y,r=0){const b=this.b;b[0]=Math.min(b[0],x-r);b[1]=Math.min(b[1],y-r);b[2]=Math.max(b[2],x+r);b[3]=Math.max(b[3],y+r)}
  poly(p,sm){mx.beginPath();p.forEach(q=>this.ex(q[0],q[1],sm?14:0));if(sm){const n=p.length,m=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];mx.moveTo(...m(p[n-1],p[0]));p.forEach((q,i)=>mx.quadraticCurveTo(q[0],q[1],...m(q,p[(i+1)%n])))}else p.forEach((q,i)=>i?mx.lineTo(...q):mx.moveTo(...q));mx.closePath();mx.fill();return this}
  rect(x,y,w,h){return this.poly([[x,y],[x+w,y],[x+w,y+h],[x,y+h]])}
  ell(x,y,a,b=a,r=0){this.ex(x,y,Math.max(a,b));mx.beginPath();mx.ellipse(x,y,a,b,r,0,7);mx.fill();return this}
  // 굵기가 변하는 곡선
  line(p,w0,w1=w0){const q=[];if(p.length<3)p=[p[0],[(p[0][0]+p[1][0])/2,(p[0][1]+p[1][1])/2],p[1]];const n=p.length;
    for(let i=0;i<n-1;i++){const a=p[Math.max(0,i-1)],b=p[i],c=p[i+1],d=p[Math.min(n-1,i+2)],k=Math.max(3,Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/3));for(let t=0;t<k;t++){const u=t/k,u2=u*u,u3=u2*u;q.push([0,1].map(j=>.5*(2*b[j]+(c[j]-a[j])*u+(2*a[j]-5*b[j]+4*c[j]-d[j])*u2+(3*b[j]-a[j]-3*c[j]+d[j])*u3)))}}
    q.push(p[n-1]);mx.lineCap='round';mx.strokeStyle='#fff';q.forEach((a,i)=>{const w=w0+(w1-w0)*i/(q.length-1);this.ex(a[0],a[1],w);if(i){mx.lineWidth=w;mx.beginPath();mx.moveTo(...q[i-1]);mx.lineTo(...a);mx.stroke()}});return this}
  text(t,x,y,font,al='center'){mx.font=font;mx.textAlign=al;mx.fillText(t,x,y);this.ex(x,y,mx.measureText(t).width+60);return this}}
// c 색으로 칠하기. a:붓 방향 r:가장자리 거칠기 d:마른 정도 v:색 얼룩 o:불투명도
function P(c,f,{a=0,r=2.2,d=.32,v=.16,o=1,mul=0,to=null,inside=null}={}){const s=new Shape();f(s);if(inside){mx.globalCompositeOperation='destination-in';const keep=s.b.slice();inside(s);s.b=keep;mx.globalCompositeOperation='source-over'}
  const m=r*2+3,x0=Math.max(0,Math.floor((s.b[0]-m)*S)),y0=Math.max(0,Math.floor((s.b[1]-m)*S)),x1=Math.min(PW,Math.ceil((s.b[2]+m)*S)),y1=Math.min(PH,Math.ceil((s.b[3]+m)*S)),w=x1-x0,h=y1-y0;if(w<1||h<1)return;
  const M=mx.getImageData(x0,y0,w,h).data,im=cx.getImageData(x0,y0,w,h),D=im.data,A=hex(c),B=to?hex(to):null,ca=Math.cos(a),sa=Math.sin(a),off=R(500)|0,k=1/S,rr=r*S*2;
  for(let j=0;j<h;j++){const Y=(j+y0)*k,g=B?Math.min(1,Math.max(0,(Y-s.b[1])/(s.b[3]-s.b[1]))):0;for(let i=0;i<w;i++){const X=(i+x0)*k;
    const dx=((at(nA,X*2+off,Y*2)-.5)*rr)|0,dy=((at(nB,X*2,Y*2+off)-.5)*rr)|0,ii=i+dx,jj=j+dy;if(ii<0||jj<0||ii>=w||jj>=h)continue;
    const al=M[(jj*w+ii)*4+3];if(al<8)continue;const u=X*ca+Y*sa,q=-X*sa+Y*ca;
    const st=smp(nS,u*.09+off,q*1.7+off),gr=at(nG,X*1.9,Y*1.9),bl=at(nL,X*.7+off,Y*.7);
    let cov=al/255*o;const t=st*.62+gr*.38;if(t>1-d*.62)cov*=Math.max(0,1-(t-(1-d*.62))*7);if(cov<=0)continue;
    const z=1+((st-.5)*.9+(bl-.5)*1.1+(gr-.5)*.35)*v*1.7,p=(j*w+i)*4;
    for(let e=0;e<3;e++){let col=(B?A[e]+(B[e]-A[e])*g:A[e])*z+(z-1)*18;if(mul)col=D[p+e]*A[e]/255;D[p+e]=D[p+e]*(1-cov)+Math.max(0,Math.min(255,col))*cov}}}
  cx.putImageData(im,x0,y0)}
// 그림 둘레를 붓 자국 남긴 흰 종이로
function edge(m=26){P('#fffdf8',s=>{s.rect(-20,-20,W+40,m+20).rect(-20,H-m,W+40,m+30).rect(-20,-20,m+20,H+40).rect(W-m,-20,m+30,H+40)},{r:7,d:.12,v:0});cx.fillStyle='#fffdf8';for(const q of[[0,0,W,14],[0,H-14,W,14],[0,0,14,H],[W-14,0,14,H]])cx.fillRect(...q.map(v=>v*S))}
// 은은한 빛 번짐
const G=(c,x,y,r,o=.5)=>{const [p,q,u]=hex(c),g=cx.createRadialGradient(x*S,y*S,0,x*S,y*S,r*S);[[0,1],[.4,.62],[.75,.2],[1,0]].forEach(([t,a])=>g.addColorStop(t,`rgba(${p},${q},${u},${a*o})`));cx.fillStyle=g;cx.fillRect((x-r)*S,(y-r)*S,2*r*S,2*r*S)};
const wash=(c,to,x=0,y=0,w=W,h=H,o={})=>{P(mix(c,'#ffffff',.18),s=>s.rect(x-10,y,w+20,h),{d:0,v:.05,to:mix(to||c,'#ffffff',.18)});P(c,s=>s.rect(x-10,y,w+20,h),{to:to||c,d:.42,v:.075,r:5,...o})};
// 잎, 꽃: 짧은 붓 자국을 뭉쳐 찍기
const dabs=(c,x,y,rx,ry,n,z,o={})=>P(c,s=>{for(let i=0;i<n;i++){const t=R(6.283),k=Math.sqrt(R());s.ell(x+Math.cos(t)*rx*k,y+Math.sin(t)*ry*k,z*R(.7,1.5),z*R(.4,.8),R(-1.2,1.2))}},{r:3,d:.4,v:.22,a:R(3),...o});
const tree=(x,y,rx,ry,cs,n=60)=>{dabs(cs[0],x,y,rx,ry,n*1.5,rx*.2);dabs(cs[1],x-rx*.1,y-ry*.12,rx*.9,ry*.85,n,rx*.13);dabs(cs[2],x-rx*.2,y-ry*.3,rx*.7,ry*.6,n*.8,rx*.08)};

// ── 사람 ── 발이 (0,0), 키 250
const POSE={
 stand:{},
 back:{},
 walk:{knL:[-16,-62],ftL:[-26,-6],knR:[16,-64],ftR:[20,-2]},
 up:{elL:[-44,-206],haL:[-38,-248],elR:[44,-206],haR:[38,-248]},
 crouch:{dy:78,hipL:[-14,-108],hipR:[14,-108],knL:[-30,-124],ftL:[-20,-82],knR:[30,-124],ftR:[20,-82]},
 sit:{dy:92,knL:[-24,-150],ftL:[-20,-94],knR:[24,-150],ftR:[20,-94]},          // 무릎 세우고 앞보기
 chair:{dy:50,knL:[-17,-104],ftL:[-18,-54],knR:[17,-104],ftR:[18,-54]},
 floor:{dy:104,hipL:[-14,-114],hipR:[14,-114],knL:[-42,-122],ftL:[12,-106],knR:[42,-122],ftR:[-12,-104]},
 side:{dy:92,hipL:[-8,-112],hipR:[8,-112],knL:[44,-146],ftL:[56,-96],knR:[36,-140],ftR:[46,-94]}};
function fig(x,y,s,o){const J={head:[0,-224],neck:[0,-200],shL:[-21,-188],shR:[21,-188],hipL:[-13,-116],hipR:[13,-116],elL:[-31,-150],haL:[-29,-110],elR:[31,-150],haR:[29,-110],knL:[-14,-62],ftL:[-15,-5],knR:[14,-62],ftR:[15,-5],dy:0,...POSE[o.pose||'stand'],...o.j};
  const fx=o.fx||1,lean=o.lean||0,T=p=>{const yy=p[1]+J.dy,k=p[1]<-116?-(p[1]+116)*lean:0;return [x+(p[0]+k)*s*fx,y+yy*s]},t=n=>T(J[n]),L=(a,b,c)=>[t(a),t(b),t(c)];
  const sk=o.skin||'#f2c7a3',top=o.top||'#e8b63a',pt=o.pants||'#3d5a80',hc=o.hc||'#33251f',sh=o.shoe||'#f7f3ea',dir=(o.dir||0),view=o.view||(o.pose==='back'?'back':'front'),q={r:1.3*Math.min(1.2,s),d:.2,v:.13};
  const leg=(h,k,f)=>{if(o.skirt||o.shorts){P(sk,g=>g.line([t(k),t(f)],11*s,8*s),q);if(o.shorts)P(pt,g=>g.line([t(h),t(k)],19*s,17*s),q)}else P(pt,g=>g.line([t(h),t(k),t(f)],20*s,13*s),q);
    const p=J[f];P(sh,g=>g.ell(...T([p[0]+(dir*4)+(f==='ftL'?-2:2),p[1]+2]),11*s,6*s),q)};
  const sleeve=(a,b,c)=>{P(sk,g=>{g.line([t(b),t(c)],9*s,7*s);g.ell(...t(c),6*s,7*s)},q);P(mix(top,'#000000',o.dk||.05),g=>o.short?g.line([t(a),[(t(a)[0]+t(b)[0]*2)/3,(t(a)[1]+t(b)[1]*2)/3]],16*s,16*s):g.line([t(a),t(b),[(t(b)[0]+t(c)[0]*5)/6,(t(b)[1]+t(c)[1]*5)/6]],16*s,12*s),q)};
  const arms=o.arms||'front';
  if(o.sit3)0;
  if(arms==='back'||arms==='split')sleeve('shL','elL','haL');if(arms==='back')sleeve('shR','elR','haR');
  const legsF=o.pose==='sit'||o.pose==='side'||o.pose==='crouch'||o.pose==='chair'||o.pose==='floor';
  if(!legsF){leg('hipL','knL','ftL');leg('hipR','knR','ftR')}
  P(sk,g=>g.line([t('neck'),T([J.neck[0],J.neck[1]+14])],12*s,14*s),q);
  // 몸통
  const hem=o.long||0,wd=o.wide||0,bt=[T([J.shL[0]-3,J.shL[1]-5]),T([-9,-199]),T([9,-199]),T([J.shR[0]+3,J.shR[1]-5]),T([24+wd,-150]),T([21+wd,-108+hem]),T([-21-wd,-108+hem]),T([-24-wd,-150])];
  if(o.skirt&&!legsF)P(pt,g=>g.poly([T([-18-wd,-120]),T([18+wd,-120]),T([30+wd,-62+(o.skL||0)]),T([0,-56+(o.skL||0)]),T([-30-wd,-62+(o.skL||0)])]),q);
  P(top,g=>g.poly(bt),{...q,a:1.5});P(mix(top,'#1b2a55',.3),g=>g.poly([T([8,-196]),T([22,-190]),T([26+wd,-150]),T([22+wd,-108+hem]),T([10,-108+hem])]),{...q,d:.5,o:.45,a:1.5});
  if(o.stripe)P(o.stripe,g=>{for(let i=0;i<5;i++)g.line([T([-21,-178+i*15]),T([21,-178+i*15])],4*s)},{...q,inside:g=>g.poly(bt)});
  if(o.apron)P(o.apron,g=>g.poly([T([-13,-176]),T([13,-176]),T([20,-104+hem]),T([-20,-104+hem])]),q);
  if(legsF){if(o.skirt)P(pt,g=>g.poly([t('hipL'),t('hipR'),t('knR'),T([J.knR[0],J.knR[1]+16]),T([J.knL[0],J.knL[1]+16]),t('knL')],1),q);leg('hipR','knR','ftR');leg('hipL','knL','ftL')}
  if(arms==='split')sleeve('shR','elR','haR');if(arms==='front'){sleeve('shL','elL','haL');sleeve('shR','elR','haR')}
  if(o.straps)P(o.straps,g=>{g.line([T([-13,-198]),T([-15,-150])],5*s);g.line([T([13,-198]),T([15,-150])],5*s)},q);
  // 머리
  const hs=o.hs||1,hd=J.head,ti=o.tilt||0,Hh=(a,b)=>{const c=Math.cos(ti),n=Math.sin(ti);return T([hd[0]+(a*c-b*n)*hs,hd[1]+(a*n+b*c)*hs])},E=s*hs,hair=o.hair||'bob',bk=view==='back',px=dir*6;
  const qh={r:1.6*Math.min(1.2,s),d:.22,v:.2,a:1.4};
  if(!bk){
    if(hair==='bob')P(hc,g=>g.poly([Hh(-25,-8),Hh(-20,-29),Hh(0,-34),Hh(20,-29),Hh(25,-8),Hh(26,20),Hh(14,27),Hh(-14,27),Hh(-26,20)],1),qh);
    if(hair==='long')P(hc,g=>g.poly([Hh(-25,-8),Hh(-20,-29),Hh(0,-34),Hh(20,-29),Hh(26,-8),Hh(30,30),Hh(26,54),Hh(8,36),Hh(-14,54),Hh(-30,40)],1),qh);
    if(hair==='tails')P(hc,g=>{g.ell(...Hh(-29,6),8*E,15*E,.35);g.ell(...Hh(29,6),8*E,15*E,-.35)},qh);
    if(hair==='hijab')P(hc,g=>g.poly([Hh(-27,-6),Hh(-20,-31),Hh(0,-36),Hh(20,-31),Hh(27,-6),Hh(28,26),Hh(34,44),Hh(0,52),Hh(-34,44),Hh(-28,26)],1),qh);
    if(hair==='curl'||hair==='perm')P(hc,g=>{for(let i=0;i<9;i++){const w=3.5+i*.71;g.ell(...Hh(Math.cos(w)*21,-8+Math.sin(w)*20),9*E)}},qh);
    P(sk,g=>{if(hair!=='hijab')g.ell(...Hh(-20+px*.5,2),4*E,6*E).ell(...Hh(20+px*.5,2),4*E,6*E);g.poly([Hh(-21,-10),Hh(-15,-25),Hh(0,-28),Hh(15,-25),Hh(21,-10),Hh(19,8),Hh(10+px*.3,21),Hh(px*.5,25),Hh(-10+px*.3,21),Hh(-19,8)],1)},{...q,d:.1,v:.08});
    P('#e8836b',g=>g.ell(...Hh(-11+px*1.1,8),5.5*E,3.6*E).ell(...Hh(11+px*1.1,8),5.5*E,3.6*E),{r:2,d:.55,o:.42});
    if(o.beard)P(hc,g=>g.poly([Hh(-20,2),Hh(-17,17),Hh(-8,27),Hh(px*.4,30),Hh(8,27),Hh(17,17),Hh(20,2),Hh(12,9),Hh(px,7),Hh(-12,9)],1),{...qh,d:.3});
    const ink='#33241f',iq={r:.35,d:.05,v:0},ey=o.shut?1:0;
    P(ink,g=>{if(ey){g.line([Hh(-12+px,0),Hh(-8+px,2.4),Hh(-4.5+px,0)],1.7*E);g.line([Hh(4.5+px,0),Hh(8+px,2.4),Hh(12+px,0)],1.7*E)}else{g.ell(...Hh(-8.2+px,0+(o.dn||0)),1.9*E,2.7*E).ell(...Hh(8.2+px,0+(o.dn||0)),1.9*E,2.7*E)}
      const b=o.sad?1.6:0;g.line([Hh(-12.5+px,-6.5+b),Hh(-5+px,-7.6-b)],1.4*E,1*E);g.line([Hh(5+px,-7.6-b),Hh(12.5+px,-6.5+b)],1*E,1.4*E)},iq);
    P(mix(sk,'#a04a30',.45),g=>g.line([Hh(px*1.25,2),Hh(px*1.45+dir*1.4+.6,7)],1.3*E),iq);
    if(o.open)P('#9c3b34',g=>g.ell(...Hh(px*1.05,14.5),4*E,3.6*E),iq);else P(o.beard?'#f3d3bd':'#a5453a',g=>g.line(o.sad?[Hh(-3.5+px*1.05,15.4),Hh(px*1.05,14),Hh(3.5+px*1.05,15.4)]:[Hh(-5+px*1.05,13),Hh(px*1.05,15.8),Hh(5+px*1.05,13)],1.6*E),iq);
    const lit=mix(hc,'#ffffff',.2);
    if(hair==='bob'||hair==='long')P(hc,g=>g.poly([Hh(-23,2),Hh(-24,-18),Hh(-12,-33),Hh(8,-34),Hh(23,-20),Hh(24,0),Hh(19,-6),Hh(14,-15),Hh(4,-12),Hh(-8,-11),Hh(-17,-9)],1),qh);
    if(hair==='tails'||hair==='short')P(hc,g=>g.poly([Hh(-23,0),Hh(-24,-18),Hh(-12,-33),Hh(8,-34),Hh(23,-20),Hh(23,0),Hh(18,-11),Hh(6,-17),Hh(-6,-14),Hh(-16,-12)],1),qh);
    if(hair==='curl'||hair==='perm')P(hc,g=>{for(let i=0;i<12;i++){const w=3.3+i*.29;g.ell(...Hh(Math.cos(w)*20,-7+Math.sin(w)*21),R(6.5,9)*E)}for(let i=0;i<5;i++)g.ell(...Hh(-13+i*6.5,-19+R(-2,2)),6.5*E)},qh);
    if(hair==='hijab')P(hc,g=>g.poly([Hh(-25,4),Hh(-23,-20),Hh(-10,-34),Hh(10,-34),Hh(23,-20),Hh(25,4),Hh(20,-4),Hh(15,-19),Hh(0,-24),Hh(-15,-19),Hh(-20,-4)],1).poly([Hh(-24,8),Hh(-12,24),Hh(0,28),Hh(12,24),Hh(24,8),Hh(30,38),Hh(0,48),Hh(-30,38)],1),qh);
    if(o.glass)P('#5b4a46',g=>{for(const c of[-8.2,8.2])for(let i=0;i<14;i++)g.line([Hh(c+px+Math.cos(i*.45)*6.4,Math.sin(i*.45)*6),Hh(c+px+Math.cos(i*.45+.45)*6.4,Math.sin(i*.45+.45)*6)],1*E)},iq);
    P(lit,g=>{for(let i=0;i<5;i++)g.line([Hh(-14+i*6,-31+Math.abs(i-2)*1.6),Hh(-17+i*7.4,-21+R(3))],1.3*E,.6*E)},{r:1,d:.5,v:0,o:.7});
  }else{
    P(hc,g=>{if(hair==='bob')g.poly([Hh(-24,-8),Hh(-20,-29),Hh(0,-34),Hh(20,-29),Hh(24,-8),Hh(26,20),Hh(12,26),Hh(-12,26),Hh(-26,20)],1);else if(hair==='long')g.poly([Hh(-24,-8),Hh(-20,-29),Hh(0,-34),Hh(20,-29),Hh(24,-8),Hh(27,40),Hh(0,54),Hh(-27,40)],1);
      else if(hair==='curl'||hair==='perm'){for(let i=0;i<14;i++)g.ell(...Hh(Math.cos(i*.45)*18,-6+Math.sin(i*.45)*18),9*E);g.ell(...Hh(0,-6),20*E)}else if(hair==='hijab')g.poly([Hh(-25,-6),Hh(-18,-30),Hh(0,-35),Hh(18,-30),Hh(25,-6),Hh(33,44),Hh(0,56),Hh(-33,44)],1);
      else{g.poly([Hh(-22,-8),Hh(-19,-29),Hh(0,-34),Hh(19,-29),Hh(22,-8),Hh(18,12),Hh(0,18),Hh(-18,12)],1);if(hair==='tails')g.ell(...Hh(-28,6),8*E,15*E,.35).ell(...Hh(28,6),8*E,15*E,-.35)}},qh);
    P(mix(hc,'#ffffff',.2),g=>{for(let i=0;i<6;i++)g.line([Hh(-13+i*5,-26+Math.abs(i-2.5)*2),Hh(-17+i*7,-4+R(8))],1.6*E,.7*E)},{r:1,d:.55,v:0,o:.6})}
  if(o.scarf)P(o.scarf,g=>{g.line([T([-16,-198]),T([0,-190]),T([16,-198])],13*s);g.line([T([9,-192]),T([15,-152])],11*s)},q);
  return n=>t(n)}
const D={ // 등장인물
 danbi:{hair:'bob',hc:'#2f2320',top:'#f0b429',pants:'#2f5d62'},
 nadim:{hair:'curl',hc:'#33201a',skin:'#dda079',top:'#2c7da0',pants:'#5b4a3f'},
 yasmin:{hair:'tails',hc:'#3a2620',skin:'#e2a985',top:'#ef8fa3',pants:'#7d5ba6',skirt:1},
 yusuf:{hair:'short',hc:'#2a1d19',skin:'#cf9168',top:'#4a6fa5',pants:'#39424e',beard:1,hs:.84,wide:2},
 lamia:{hair:'hijab',hc:'#9a5f8f',skin:'#e0a985',top:'#4f5d75',pants:'#3e4a5f',hs:.88,skirt:1,skL:40,long:20},
 granny:{hair:'perm',hc:'#c9c7c4',skin:'#eec3a0',top:'#9c4a5e',pants:'#5a5470',glass:1,hs:.95,wide:3},
 seoyeon:{hair:'long',hc:'#4a3026',top:'#a8c686',pants:'#5c7fa3'},
 dohyun:{hair:'short',hc:'#241c1a',top:'#d1495b',pants:'#4a4e69'},
 minjae:{hair:'short',hc:'#3a2c25',top:'#7fb3b0',pants:'#6b5b4b',glass:1}};
// ── 비둘기 ──
function pig(x,y,s,o={}){const fx=o.fx||1,T=(a,b)=>[x+a*s*fx,y+b*s],c=o.c||'#8b98a8',q={r:1.4*Math.min(1,s+.3),d:.22,v:.16};
  P('#d9735b',g=>{g.line([T(4,-22),T(5,o.lift?-10:-1)],3.6*s);g.line([T(20,-22),T(21,-1),T(30,0)],3.6*s);if(!o.lift)g.line([T(5,-1),T(14,0)],3.4*s)},q);
  P(c,g=>g.poly([T(-74,-30),T(-40,-44),T(-18,-70),T(10,-86),T(28,-116),T(48,-124),T(62,-112),T(60,-90),T(56,-56),T(34,-24),T(0,-18),T(-34,-24),T(-76,-20)],1),q);
  P(o.w||mix(c,'#ffffff',.3),g=>g.poly([T(-62,-32),T(-24,-54),T(4,-72),T(24,-58),T(14,-36),T(-20,-28)],1),q);
  if(!o.plain){P('#4d8f7a',g=>g.poly([T(22,-98),T(60,-96),T(58,-76),T(18,-80)],1),{...q,o:.85});P('#95699c',g=>g.poly([T(18,-82),T(58,-78),T(54,-66),T(16,-70)],1),{...q,o:.7});P(mix(c,'#1c2430',.6),g=>{g.line([T(-30,-50),T(-22,-34)],6*s);g.line([T(-10,-60),T(-4,-38)],6*s)},q)}
  P('#4b4844',g=>g.poly([T(60,-110),T(76,-104),T(60,-101)]),{...q,r:.5});P('#ec8a3e',g=>g.ell(...T(50,-109),5*s),{r:.4,d:0,v:0});P('#241d1a',g=>g.ell(...T(50.5,-109),2.6*s),{r:.3,d:0,v:0});
  if(o.thread)P('#d23b2e',g=>{for(let i=0;i<3;i++)g.line([T(-1,-15+i*3),T(11,-13+i*3)],2.4*s);g.line([T(4,-9),T(-12,2),T(-34,-3),T(-52,6)],2.4*s,1.6*s)},{r:.7,d:.1})}
function fly(x,y,s,o={}){const r=o.rot||0,fx=o.fx||1,ca=Math.cos(r),sa=Math.sin(r),T=(a,b)=>[x+(a*ca-b*sa)*s*fx,y+(a*sa+b*ca)*s],c=o.c||'#ffffff',q={r:.7,d:.15,v:.1};
  P(o.dk||mix(c,'#5a6c86',.35),g=>g.poly([T(2,-3),T(10,-24),T(34,-42),T(30,-22),T(16,-1)]),q);
  P(c,g=>{g.poly([T(-22,1),T(-4,-6),T(16,-8),T(26,-12),T(34,-9),T(40,-6),T(33,-4),T(22,3),T(4,7),T(-18,6)]);g.poly([T(-18,1),T(-44,2),T(-40,12),T(-16,7)]);g.poly([T(12,-2),T(6,-22),T(-14,-46),T(-22,-50),T(-20,-28),T(-10,-6)])},q)}
const ring=(cx0,cy,rx,ry,n,cs,z=.8)=>{for(let i=0;i<n;i++){const t=i/n*6.283+R(.25),d=Math.sin(t),k=R(.86,1.12);fly(cx0+Math.cos(t)*rx*k,cy+d*ry*k,z*(.62+.3*d+R(.12)),{c:cs[i%cs.length],rot:Math.cos(t)*.25,fx:d>0?1:-1})}};
// ── 사물 ──
function hut(x,y,w,h,c,rf,o={}){P(c,s=>s.rect(x,y,w,h),{a:1.55,r:1.8,v:.1});P(mix(c,'#31507a',.45),s=>s.rect(x+w*.7,y,w*.3,h),{a:1.55,o:.4,d:.45});
  if(o.flat){P(rf,s=>s.rect(x-4,y-8,w+8,13),{r:1.5})}else{const p=[[x-9,y+4],[x+w*.12,y-h*.0-w*.27],[x+w*.88,y-w*.27],[x+w+9,y+4]];P(rf,s=>s.poly(p),{r:2.4,v:.14});P(mix(rf,'#5a1f12',.35),s=>{for(let i=1;i<w/9;i++){const t=i/(w/9);s.line([[x+w*.12+t*w*.76,y-w*.26],[x-8+t*(w+16),y+2]],1.8,2.6)}},{r:1.6,d:.5})}
  const n=Math.max(1,Math.round(w/44)),g=o.lit;for(let i=0;i<n;i++)for(let j=0;j<Math.max(1,Math.min(o.rows||2,Math.floor(h/46)));j++){const X=x+w*(i+.5)/n-9,Y=y+16+j*44;P(R()<(g||0)?'#ffd977':(o.gl||'#6e97ad'),s=>s.rect(X,Y,18,21),{r:1,d:.18});P('#fbf5e6',s=>{s.line([[X+9,Y],[X+9,Y+21]],1.8);s.line([[X,Y+10],[X+18,Y+10]],1.4)},{r:.6,d:.2})}}
const tank=(x,y,s,c='#2f86b5')=>{P('#596066',g=>g.rect(x-32*s,y-10*s,64*s,10*s));P(c,g=>g.rect(x-28*s,y-66*s,56*s,58*s),{a:1.55});P(mix(c,'#12304f',.5),g=>g.rect(x+8*s,y-66*s,20*s,58*s),{a:1.55,o:.5});P(mix(c,'#ffffff',.35),g=>g.ell(x,y-66*s,28*s,8*s));P(mix(c,'#0d2540',.4),g=>{g.line([[x-28*s,y-44*s],[x+28*s,y-44*s]],2*s);g.line([[x-28*s,y-26*s],[x+28*s,y-26*s]],2*s)},{o:.7})};
const crane=(x,y,s,c='#c4574a')=>P(c,g=>{const l=(a,b,w=5)=>g.line([[x+a[0]*s,y+a[1]*s],[x+b[0]*s,y+b[1]*s]],w*s);l([-24,0],[-10,-170]);l([24,0],[10,-170]);l([-20,-50],[16,-100],3);l([20,-50],[-16,-100],3);l([-20,-50],[20,-50],3);l([0,-170],[0,-225]);l([-64,-178],[150,-206]);l([0,-225],[150,-206],2.5);l([0,-225],[-64,-178],2.5);l([112,-202],[112,-130],2);g.rect(x-78*s,y-190*s,28*s,24*s);g.rect(x+102*s,y-132*s,20*s,16*s)},{r:1,d:.25});
const ship=(x,y,s,c='#27496d')=>{P(c,g=>g.poly([[x-90*s,y-26*s],[x+96*s,y-26*s],[x+74*s,y+8*s],[x-72*s,y+8*s]]),{r:1.2});P('#f6efe0',g=>g.rect(x-60*s,y-60*s,52*s,34*s),{r:1.2});P('#d1495b',g=>g.rect(x-40*s,y-78*s,14*s,18*s),{r:1})};
function flag(x,y,len,s,o={}){const rot=o.rot||0,ca=Math.cos(rot),sa=Math.sin(rot),T=(a,b)=>[x+a*ca-b*sa,y+a*sa+b*ca],c=o.c||'#f7c325';P('#7a5236',g=>g.line([[x,y],T(0,-len)],7*s,5*s),{r:1});const top=-len+4,f=[[0,top],[60,top-26],[124,top+8],[190,top-10],[250,top-22],[240,top+36],[256,top+92],[190,top+118],[128,top+100],[64,top+92],[0,top+120]].map(([a,b])=>T(a*s,top+(b-top)*s));
  P(c,g=>g.poly(f),{r:2.5,a:.2,v:.18});P(mix(c,o.st===0?'#000000':'#a8480f',.5),g=>g.poly([T(60*s,top-20*s),T(116*s,top+4*s),T(128*s,top+100*s),T(84*s,top+94*s)]),{o:.45,d:.5,r:4,a:1.4});
  if(o.st!==0)P('#cf3a2c',g=>{for(let i=0;i<17;i++){const a=8+i*14,w=Math.sin(a/42)*13;g.line([T(a*s,top+(13-w*.9)*s),T((a+8)*s,top+(13-Math.sin((a+8)/42)*12)*s)],2.4*s)}for(let i=0;i<16;i++){const a=8+i*15;g.line([T(a*s,top+(98-Math.sin(a/52-.6)*-10)*s),T((a+8)*s,top+(98-Math.sin((a+8)/52-.6)*-10)*s)],2.4*s)}},{r:.7,d:.15,inside:g=>g.poly(f)})}
const snowf=(n,z=4)=>P('#ffffff',s=>{for(let i=0;i<n;i++)s.ell(R(W),R(H),R(z*.3,z))},{r:1.4,d:.15,v:0});
const shadow=(x,y,a,b=a*.2,o=.32)=>P('#23405e',s=>s.ell(x,y,a,b),{o,d:.45,r:3});

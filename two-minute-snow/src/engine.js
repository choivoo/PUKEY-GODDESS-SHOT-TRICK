// ── 그림 엔진: 난수, 이징, 질감 타일, 붓터치, 크레용 ──
export const W=1920,H=1080,TAU=Math.PI*2;
export const G={S:1,frame:0,t:0};              // S = 출력 배율 (1=1080p, 2=4K)
export const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x;
export const lerp=(a,b,k)=>a+(b-a)*k;
export const inv=(a,b,x)=>clamp((x-a)/(b-a));
export const smooth=k=>k*k*(3-2*k);
export const ss=(a,b,x)=>smooth(inv(a,b,x));
export const eOut=k=>1-Math.pow(1-k,3), eIn=k=>k*k*k, eIO=k=>k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;
export const eBack=k=>{const c=1.9;return 1+(c+1)*Math.pow(k-1,3)+c*Math.pow(k-1,2)};
export function keys(t,ks){ if(t<=ks[0][0])return ks[0][1];
  for(let i=1;i<ks.length;i++) if(t<ks[i][0]){const a=ks[i-1],b=ks[i];return lerp(a[1],b[1],(b[2]||smooth)((t-a[0])/(b[0]-a[0])))}
  return ks[ks.length-1][1]; }
export function rng(seed){let a=(seed*2654435761)>>>0||1;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export const h1=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)};
export const h2=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)};
export function n1(x){const i=Math.floor(x),f=smooth(x-i);return lerp(h1(i),h1(i+1),f)*2-1}
export function n2(x,y){const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j);
  return lerp(lerp(h2(i,j),h2(i+1,j),u),lerp(h2(i,j+1),h2(i+1,j+1),u),v)}
export function fbm(x,y,o=5){let a=.5,s=0;for(let i=0;i<o;i++){s+=a*n2(x,y);x=x*2.03+17.1;y=y*2.03+9.2;a*=.5}return s}
export const boil=(fps=8)=>Math.floor(G.t*fps);
// 색
const cc={};
export function rgb(c){ if(Array.isArray(c))return c; if(cc[c])return cc[c];if(c.length==4)c='#'+c[1]+c[1]+c[2]+c[2]+c[3]+c[3];const n=parseInt(c.slice(1),16);return cc[c]=[n>>16,n>>8&255,n&255]}
export const mix=(a,b,k)=>{a=rgb(a);b=rgb(b);return[0,1,2].map(i=>lerp(a[i],b[i],k))};
export const css=(c,a=1)=>{c=rgb(c);return`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`};
// 캔버스 & 캐시
export function mk(w,h,s=G.S){const c=document.createElement('canvas');c.width=Math.ceil(w*s);c.height=Math.ceil(h*s);const x=c.getContext('2d');x.scale(s,s);c.ww=w;c.hh=h;return[c,x]}
const store=new Map();
export function cache(key,w,h,draw,s=G.S){let c=store.get(key);if(!c){const[a,x]=mk(w,h,s);draw(x,w,h);store.set(key,a);c=a}return c}
export function dropCache(){store.clear()}
export const put=(x,c,dx=0,dy=0,w=c.ww,h=c.hh)=>x.drawImage(c,dx,dy,w,h);
export function blurred(key,w,h,draw,r){ // 저해상도에서 흐림 → 확대
  return cache(key,w,h,(x)=>{const s=Math.min(1,4/r)*1;const[c,y]=mk(w+r*4,h+r*4,s);y.translate(r*2,r*2);draw(y,w,h);
    const[c2,z]=mk(w+r*4,h+r*4,s);z.setTransform(1,0,0,1,0,0);z.filter=`blur(${r*s}px)`;z.drawImage(c,0,0);x.drawImage(c2,-r*2,-r*2,w+r*4,h+r*4)},Math.min(1,8/r)*Math.min(G.S,1))}
// 알갱이 타일
const tiles={};
function speckTile(dens,seed){const k=dens.toFixed(2)+seed+G.S;if(tiles[k])return tiles[k];
  const n=Math.round(300*G.S),cell=1.25*G.S,c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d'),im=x.createImageData(n,n),r=rng(seed*97+Math.round(dens*1000));
  const m=Math.floor(n/cell),g=new Float32Array(m*m);for(let i=0;i<m*m;i++)g[i]=r();
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const u=i/n*m,v=j/n*m,a=u|0,b=v|0,fu=u-a,fv=v-b;
    const q=lerp(lerp(g[b*m+a],g[b*m+(a+1)%m],fu),lerp(g[((b+1)%m)*m+a],g[((b+1)%m)*m+(a+1)%m],fu),fv);
    im.data[(j*n+i)*4+3]=255*clamp((dens*1.15-q)*3+.35)}
  x.putImageData(im,0,0);return tiles[k]=c}
const pats={};
export function speck(ctx,color,dens,off=0){dens=clamp(Math.round(dens*25)/25,.04,1);const cs=css(mix(color,color,0)),k=cs+dens+G.S;let p=pats[k];
  if(!p){const t=speckTile(dens,3),c=document.createElement('canvas');c.width=t.width;c.height=t.height;const y=c.getContext('2d');y.drawImage(t,0,0);y.globalCompositeOperation='source-in';y.fillStyle=cs;y.fillRect(0,0,c.width,c.height);p=pats[k]=c}
  const q=ctx.createPattern(p,'repeat');const m=ctx.getTransform().inverse();q.setTransform(m.translate(off*83%300,off*47%300));return q}
// 알갱이 명암 (선형/원형)
export function shade(ctx,path,x0,y0,x1,y1,color,a=1,n=9){ctx.save();ctx.clip(path);
  const L=Math.hypot(x1-x0,y1-y0)||1,B=6000;const g=ctx.createLinearGradient(x0,y0,x1,y1);g.addColorStop(0,css(color,0));g.addColorStop(1,css(color,.55*a));ctx.fillStyle=g;ctx.fill(path);
  ctx.translate(x0,y0);ctx.rotate(Math.atan2(y1-y0,x1-x0));
  for(let i=0;i<n;i++){ctx.fillStyle=speck(ctx,color,.11*a*(9/n)*1.0,i*7);ctx.fillRect(L*(i+.4)/n,-B/2,B,B)}ctx.restore()}
export function glow(ctx,path,cx,cy,r0,r1,color,a=1,n=8){ctx.save();if(path)ctx.clip(path);
  const g=ctx.createRadialGradient(cx,cy,r0,cx,cy,r1);g.addColorStop(0,css(color,.6*a));g.addColorStop(1,css(color,0));ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,r1,0,TAU);ctx.fill();
  for(let i=0;i<n;i++){ctx.fillStyle=speck(ctx,color,.1*a,i*5+2);ctx.beginPath();ctx.arc(cx,cy,lerp(r0,r1*.95,(i+.5)/n),0,TAU);ctx.fill()}ctx.restore()}
export function soft(ctx,cx,cy,r,color,a=1){const g=ctx.createRadialGradient(cx,cy,0,cx,cy,r);for(let i=0;i<=6;i++){const k=i/6;g.addColorStop(k,css(color,a*Math.pow(1-k,2)*(1+k)))}ctx.fillStyle=g;ctx.fillRect(cx-r,cy-r,2*r,2*r)}
// 경로
export function spline(pts,closed=true,ten=.5){const p=new Path2D(),n=pts.length,g=i=>closed?pts[(i+n)%n]:pts[clamp(i,0,n-1)];p.moveTo(pts[0][0],pts[0][1]);
  for(let i=0;i<(closed?n:n-1);i++){const a=g(i-1),b=g(i),c=g(i+1),d=g(i+2),k=ten/3*1.0*1;p.bezierCurveTo(b[0]+(c[0]-a[0])*k,b[1]+(c[1]-a[1])*k,c[0]-(d[0]-b[0])*k,c[1]-(d[1]-b[1])*k,c[0],c[1])}
  if(closed)p.closePath();return p}
export function poly(pts){const p=new Path2D();pts.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]));p.closePath();return p}
export function hand(pts,amp=2,seed=1,div=60){ // 손으로 자른 듯한 다각형
  const out=[];for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(L/div));
    for(let k=0;k<n;k++){const u=k/n,s=k?amp:amp*.4;out.push([lerp(a[0],b[0],u)+(h2(i*9+k,seed)-.5)*2*s,lerp(a[1],b[1],u)+(h2(i*9+k,seed+50)-.5)*2*s])}}return poly(out)}
export function rr(x,y,w,h,r){const p=new Path2D();p.roundRect(x,y,w,h,r);return p}
export function ell(x,y,a,b=a,r=0){const p=new Path2D();p.ellipse(x,y,Math.abs(a),Math.abs(b),r,0,TAU);return p}
export function limb(pts,w0,w1=w0){ // 굵기가 변하는 팔다리
  const n=18,c=[],m=pts.length-1;const at=u=>{const f=u*m,i=Math.min(m-1,f|0),k=f-i,g=j=>pts[clamp(j,0,m)],a=g(i-1),b=g(i),d=g(i+1),e=g(i+2);
    return[0,1].map(q=>.5*((2*b[q])+(-a[q]+d[q])*k+(2*a[q]-5*b[q]+4*d[q]-e[q])*k*k+(-a[q]+3*b[q]-3*d[q]+e[q])*k*k*k))};
  for(let i=0;i<=n;i++)c.push(at(i/n));const L=[],R=[];
  c.forEach((p,i)=>{const a=c[Math.max(0,i-1)],b=c[Math.min(n,i+1)],d=Math.hypot(b[0]-a[0],b[1]-a[1])||1,w=lerp(w0,w1,i/n)/2,nx=-(b[1]-a[1])/d*w,ny=(b[0]-a[0])/d*w;L.push([p[0]+nx,p[1]+ny]);R.unshift([p[0]-nx,p[1]-ny])});
  const e=c[n],s=c[0],ae=Math.atan2(c[n][1]-c[n-1][1],c[n][0]-c[n-1][0]),as=Math.atan2(c[0][1]-c[1][1],c[0][0]-c[1][0]);
  const cap=(o,ang,w)=>[1,2,3,4,5].map(i=>{const q=ang+Math.PI/2-i/6*Math.PI;return[o[0]+Math.cos(q)*w/2,o[1]+Math.sin(q)*w/2]});
  return poly([...L,...cap(e,ae,w1),...R,...cap(s,as,w0)])}
// 붓터치 화가: 밑그림의 색을 집어 획으로 다시 칠한다
export function painterly(ctx,src,w,h,{sizes=[46,22,10],cover=[2.2,1.6,1.1],ang=()=>0,jit=9,seed=1,detail=.35,a=.8}={}){
  const q=.5,cw=Math.ceil(w*q),ch=Math.ceil(h*q),c=document.createElement('canvas');c.width=cw;c.height=ch;const y=c.getContext('2d',{willReadFrequently:true});y.drawImage(src,0,0,cw,ch);
  const D=y.getImageData(0,0,cw,ch).data,r=rng(seed);const px=(X,Y)=>{const i=((clamp(Y*q|0,0,ch-1))*cw+clamp(X*q|0,0,cw-1))*4;return[D[i],D[i+1],D[i+2]]};
  ctx.drawImage(src,0,0,w,h);ctx.lineCap='round';
  sizes.forEach((sz,li)=>{const N=Math.round(w*h/(sz*sz*3)*cover[li]);for(let i=0;i<N;i++){const X=r()*w,Y=r()*h,c0=px(X,Y);
    if(li){const e=px(X+sz,Y),f=px(X,Y+sz),d=Math.abs(c0[0]-e[0])+Math.abs(c0[1]-e[1])+Math.abs(c0[0]-f[0])+Math.abs(c0[1]-f[1]);if(r()>detail+d/60)continue}
    const an=ang(X/w,Y/h)+(r()-.5)*.7,L=sz*(1.4+r()*2),dx=Math.cos(an),dy=Math.sin(an),l=(r()-.5)*2*jit,bend=(r()-.5)*sz*.8,bn=sz>14?6:4;
    for(let b=0;b<bn;b++){const o=(b/(bn-1)-.5)*sz*.85,j=l+(r()-.5)*jit,s0=r()*L*.25,s1=L-r()*L*.3;
      ctx.strokeStyle=`rgba(${c0[0]+j|0},${c0[1]+j|0},${c0[2]+j*.8|0},${a*(.45+r()*.5)})`;ctx.lineWidth=sz/bn*(1+r()*.7);
      const ax=X-dx*L/2-dy*o,ay=Y-dy*L/2+dx*o;ctx.beginPath();ctx.moveTo(ax+dx*s0,ay+dy*s0);ctx.quadraticCurveTo(ax+dx*L/2-dy*bend,ay+dy*L/2+dx*bend,ax+dx*s1,ay+dy*s1);ctx.stroke()}}})}
// 붓결: 도형 안쪽에 얇은 획
export function bristle(ctx,path,x,y,w,h,color,{n=60,a=.18,ang=0,len=80,lw=3,seed=1}={}){ctx.save();ctx.clip(path);const r=rng(seed);ctx.lineCap='round';
  for(let i=0;i<n;i++){const X=x+r()*w,Y=y+r()*h,L=len*(.4+r()),q=ang+(r()-.5)*.25;ctx.strokeStyle=css(color,a*(.3+r()));ctx.lineWidth=lw*(.4+r());ctx.beginPath();ctx.moveTo(X,Y);ctx.quadraticCurveTo(X+Math.cos(q)*L/2+(r()-.5)*6,Y+Math.sin(q)*L/2+(r()-.5)*6,X+Math.cos(q)*L,Y+Math.sin(q)*L);ctx.stroke()}ctx.restore()}
// 크레용 선
export function crayon(ctx,pts,color,w=9,{seed=1,k=1,dens=.6,jit=1.6,pass=3}={}){const n=pts.length;if(k<=0)return;const len=[0];for(let i=1;i<n;i++)len.push(len[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));const T=len[n-1]*k;
  const b=boil(6)%3;ctx.lineCap='round';ctx.lineJoin='round';for(let p=0;p<pass;p++){ctx.strokeStyle=speck(ctx,color,dens,p*13+b*31+seed);ctx.lineWidth=w*(1-p*.18);ctx.beginPath();
    for(let i=0;i<n;i++){const o=seed*11+p*7+b*3,x=pts[i][0]+n1(i*.7+o)*jit*2,y=pts[i][1]+n1(i*.7+o+40)*jit*2;if(len[i]>T){const u=(T-len[i-1])/(len[i]-len[i-1]||1);ctx.lineTo(lerp(pts[i-1][0],pts[i][0],u),lerp(pts[i-1][1],pts[i][1],u));break}i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke()}}
export function circ(cx,cy,r,ry=r,a0=-1.6,n=40,over=.35){const o=[];for(let i=0;i<=n;i++){const a=a0+(TAU+over)*i/n,q=1+Math.sin(a*3+cx)*.018;o.push([cx+Math.cos(a)*r*q,cy+Math.sin(a)*ry*q])}return o}
export function scribble(ctx,path,x,y,w,h,color,{gap=13,ang=-.7,lw=11,seed=1,k=1,dens=.4}={}){ctx.save();ctx.clip(path);const R=Math.hypot(w,h)/2,cx=x+w/2,cy=y+h/2,c=Math.cos(ang),s=Math.sin(ang),pts=[];let f=1;for(let d=-R;d<R;d+=gap){for(const e of[-R*f,R*f])pts.push([cx+c*e-s*d,cy+s*e+c*d]);f=-f}
  crayon(ctx,pts,color,lw,{seed,k,dens,jit:4,pass:2});ctx.restore()}
// 손글씨 자막: 낭송에 맞춰 한 글자씩
export function write(ctx,str,x,y,{size=86,t0,t1,out=1e9,color='#2A2F45',align='center',font='Pen',halo=null,lh=1.05,ls=0}){const t=G.t;if(t<t0-.1||t>out+.8)return;
  const oa=1-ss(out,out+.7,t);ctx.save();ctx.font=`${size}px ${font}`;ctx.textBaseline='alphabetic';const lines=str.split('\n'),tot=str.replace(/\s/g,'').length;let idx=0;
  lines.forEach((ln,li)=>{const ws=[...ln].map(c=>ctx.measureText(c).width+ls),w=ws.reduce((a,b)=>a+b,0);let X=align=='center'?x-w/2:align=='right'?x-w:x;const Y=y+li*size*lh;
    [...ln].forEach((c,i)=>{if(c!=' '){const s=lerp(t0,t1,idx/tot),k=ss(s,s+.38,t);if(k>0){ctx.save();ctx.globalAlpha=k*oa;ctx.translate(X+ws[i]/2,Y+(1-k)*14+n1(idx*3.3)*size*.018);ctx.rotate(n1(idx*7.7+1)*.03+(1-k)*.08);ctx.textAlign='center';
        if(halo){ctx.shadowColor=halo;ctx.shadowBlur=size*.28*G.S}ctx.fillStyle=color;ctx.fillText(c,0,0);if(halo)ctx.fillText(c,0,0);ctx.restore()}idx++}X+=ws[i]})});ctx.restore()}

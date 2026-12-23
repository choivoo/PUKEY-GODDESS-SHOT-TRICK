// ── 배경 미술 ──
import {W,H,G,TAU,clamp,lerp,inv,smooth,ss,rng,h1,h2,n1,n2,fbm,mix,css,rgb,mk,cache,put,speck,shade,glow,soft,spline,poly,hand,rr,ell,limb,painterly,bristle,blurred} from './engine.js';
// 구름 하늘: fbm 밑그림 → 붓터치
export function sky(key,w,h,{top,bot,cl,sh,seed=1,cover=.5,scale=1,sun=null,edge=.18,flat=1.9,sizes=[54,26,12]}){return cache('sky'+key,w,h,(x)=>{
  const q=.34,cw=Math.ceil(w*q),ch=Math.ceil(h*q),c=document.createElement('canvas');c.width=cw;c.height=ch;const y=c.getContext('2d'),im=y.createImageData(cw,ch);const T=rgb(top),B=rgb(bot),C=rgb(cl),D=rgb(sh);
  for(let j=0;j<ch;j++)for(let i=0;i<cw;i++){const X=i/q/420*scale,Y=j/q/420*scale*flat,v=j/ch;const wx=fbm(X+seed*7,Y+3,4)*1.7,wy=fbm(X+9,Y+seed*5,4)*1.2;const n=fbm(X+wx+seed*31,Y+wy,5),n3=fbm(X+wx+seed*31-.16,Y+wy-.22,5);
    const m=smooth(clamp((n-(1-cover)*.95)/edge)),lit=clamp((n-n3)*4.2+.55);const o=(j*cw+i)*4;let s=0;if(sun){const d=Math.hypot(i/q-sun[0],j/q-sun[1]);s=Math.exp(-d*d/(sun[2]*sun[2]))}
    for(let k=0;k<3;k++){let a=lerp(T[k],B[k],Math.pow(v,.9));let cc=lerp(D[k],C[k],lit);if(sun){a=lerp(a,rgb(sun[3])[k],s*.8);cc=lerp(cc,rgb(sun[3])[k],s*.65)}im.data[o+k]=lerp(a,cc,m)}im.data[o+3]=255}
  y.putImageData(im,0,0);painterly(x,c,w,h,{sizes,seed,ang:(u,v)=>(n2(u*4+seed,v*4)-.5)*1.5,jit:6,cover:[2,1.8,1.4],detail:.3})})}
export const WINTER={top:'#8FA4BC',bot:'#D5DCDD',cl:'#EEF0EC',sh:'#93A2B8',cover:.62,seed:3};
export const CLEAR={top:'#7FA6C9',bot:'#E9E3D4',cl:'#FBF6EC',sh:'#A9B8CB',cover:.52,seed:8,edge:.25};
export function paper(x,w,h,a=.5,seed=1){x.save();const r=rng(seed);x.globalAlpha=a;for(let i=0;i<w*h/2600;i++){x.strokeStyle=r()>.5?'rgba(255,255,255,.12)':'rgba(40,30,60,.07)';x.lineWidth=.6+r();const X=r()*w,Y=r()*h,q=r()*TAU,l=8+r()*26;x.beginPath();x.moveTo(X,Y);x.quadraticCurveTo(X+Math.cos(q)*l*.5+r()*8,Y+Math.sin(q)*l*.5,X+Math.cos(q)*l,Y+Math.sin(q)*l);x.stroke()}x.restore()}
export function fillShade(x,p,c,sh,x0,y0,x1,y1,a=.8){x.fillStyle=css(c);x.fill(p);shade(x,p,x0,y0,x1,y1,sh,a)}
// 벌거벗은 겨울나무
export function tree(x,bx,by,h,seed,color='#5B5668',hi='#8F8BA0',lean=0){const r=rng(seed);const br=(X,Y,a,L,w,d)=>{const mx=X+Math.cos(a+.08)*L*.5+(r()-.5)*L*.14,my=Y+Math.sin(a+.08)*L*.5,ex=X+Math.cos(a)*L,ey=Y+Math.sin(a)*L;const p=limb([[X,Y],[mx,my],[ex,ey]],w,w*.62);x.fillStyle=css(mix(color,hi,r()*.35));x.fill(p);if(w>9){shade(x,p,X-w*.3,Y,X+w*.55,Y+2,'#2C2A40',.8)}
    if(d>0){const n=d>4?2:2+(r()>.55);for(let i=0;i<n;i++){const s=n==2?(i?1:-1):(i-1);br(ex,ey,a+s*(.28+r()*.3)+(r()-.5)*.15,L*(.66+r()*.2),w*.6,d-1)}if(d>2&&r()>.3)br(mx,my,a+(r()>.5?1:-1)*(.6+r()*.4),L*.5,w*.36,d-2)}};br(bx,by,-Math.PI/2+lean,h*.27,h*.055,6)}
// 학교
export function school(x,{lit=1}={}){ // 0..1600 x 0..470, 바닥 y=470
  const r=rng(5);const wall='#EDE3CF',sh='#A79DAE';
  const body=hand([[0,96],[1600,96],[1600,470],[0,470]],1.5,3);fillShade(x,body,wall,sh,0,96,0,620,.55);bristle(x,body,0,96,1600,380,'#FFFFFF',{n:220,a:.2,ang:0,len:120,lw:5,seed:2});bristle(x,body,0,96,1600,380,'#B9A58E',{n:200,a:.13,ang:0,len:90,lw:5,seed:6});
  for(const y of[208,330,452]){const p=hand([[0,y],[1600,y],[1600,y+11],[0,y+11]],1,y);fillShade(x,p,'#7FB3A6','#3F7A78',0,y,1600,y,.6)}
  x.fillStyle=css('#CFC4B4');x.fill(hand([[-14,82],[1614,82],[1614,98],[-14,98]],1.5,9));
  const win=(X,Y,w,h,on,i)=>{const p=hand([[X,Y],[X+w,Y],[X+w,Y+h],[X,Y+h]],.8,i);x.fillStyle=css(on?'#FFD98C':'#7C93AD');x.fill(p);shade(x,p,X,Y,X+w*.4,Y+h*1.2,on?'#E99A4C':'#4F6484',.75);if(!on){x.save();x.clip(p);x.fillStyle=css('#D5E2EC',.4);x.beginPath();x.moveTo(X+w*.1,Y+h);x.lineTo(X+w*.45,Y);x.lineTo(X+w*.7,Y);x.lineTo(X+w*.35,Y+h);x.fill();x.restore()}
    if(on&&r()>.35){x.save();x.clip(p);x.fillStyle=css('#B8643C',.55);for(let k=0;k<3;k++){const q=X+w*(.2+.3*k),s=5+r()*2;x.beginPath();x.arc(q,Y+h-9,s,0,TAU);x.rect(q-s,Y+h-6,s*2,8);x.fill()}x.restore()}
    x.strokeStyle=css('#F7F3E8');x.lineWidth=3;x.strokeRect(X,Y,w,h);x.beginPath();x.moveTo(X+w/2,Y);x.lineTo(X+w/2,Y+h);x.moveTo(X,Y+h*.34);x.lineTo(X+w,Y+h*.34);x.stroke();x.fillStyle=css('#8D8496',.45);x.fillRect(X-3,Y+h+2,w+6,4)};
  for(let f=0;f<3;f++)for(let i=0;i<16;i++){const X=26+i*98;if(i>=7&&i<=8)continue;win(X,122+f*122,76,68,lit&&(f==1?i%5!=3:h2(i,f)>.58),i+f*20)}
  // 가운데 탑
  const tw=hand([[676,20],[924,20],[924,470],[676,470]],1.5,12);fillShade(x,tw,'#F4EBD8',sh,676,40,960,520,.6);bristle(x,tw,676,20,248,450,'#fff',{n:60,a:.25,ang:1.5,len:90,lw:5});x.fillStyle='#7FB3A6';x.fill(hand([[664,6],[936,6],[936,24],[664,24]],1.2,14));
  const ck=ell(800,92,42);x.fillStyle='#FFFDF6';x.fill(ck);shade(x,ck,790,70,830,150,'#B7B2C4',.7);x.strokeStyle='#5C6E86';x.lineWidth=7;x.stroke(ck);x.lineCap='round';x.lineWidth=5;x.beginPath();x.moveTo(800,92);x.lineTo(800-9,92-20);x.stroke();x.lineWidth=3.5;x.beginPath();x.moveTo(800,92);x.lineTo(800+28,92+17);x.stroke();
  win(706,166,86,66,1,91);win(808,166,86,66,1,92);win(706,270,86,56,0,93);win(808,270,86,56,1,94);
  const pc=hand([[656,346],[944,346],[944,366],[656,366]],1,15);fillShade(x,pc,'#7FB3A6','#3F7A78',656,340,944,380,.7);const dr=hand([[712,372],[888,372],[888,470],[712,470]],1,16);x.fillStyle='#5E7690';x.fill(dr);shade(x,dr,712,372,860,500,'#2E3E5C',.9);x.strokeStyle='#E8EDEB';x.lineWidth=4;for(const X of[712,756,800,844,888]){x.beginPath();x.moveTo(X,372);x.lineTo(X,470);x.stroke()}
  x.fillStyle='#EDE3CF';for(const X of[668,914]){const p=hand([[X,366],[X+18,366],[X+18,470],[X,470]],.6,X);fillShade(x,p,'#F7F0E0',sh,X,366,X+22,366,.8)}
  // 옥상 태극 깃대 대신 피뢰침·물탱크
  const wt=hand([[1210,40],[1290,40],[1290,84],[1210,84]],1,21);fillShade(x,wt,'#C6CAD0','#7E8296',1210,40,1300,90,.8);x.strokeStyle='#8D90A2';x.lineWidth=4;x.beginPath();x.moveTo(800,6);x.lineTo(800,-46);x.stroke();
  shade(x,rr(0,0,1600,470,1),0,430,0,475,'#6B6680',.5)}
// 먼 산과 아파트
export function far(x,w,base,{c1='#A9B6C6',c2='#97A5BA',c3='#8797AE'}={}){const pts=[[-20,base+10]];for(let i=0;i<=40;i++)pts.push([i/40*(w+40)-20,base-120-fbm(i*.21+4,2,4)*190]);pts.push([w+20,base+10]);const m=poly(pts);x.fillStyle=css(c1);x.fill(m);shade(x,m,0,base-240,0,base+30,mix(c1,'#E6E6E4',.7),.9);bristle(x,m,0,base-260,w,260,'#fff',{n:160,a:.14,ang:.3,len:90,lw:6,seed:8});
  const r=rng(11);for(let g=0;g<4;g++){let X=[-30,430,1180,1610][g]*w/1920;for(let i=0;i<4;i++){const ww=54+r()*30,hh=150+r()*110;const p=hand([[X,base-hh],[X+ww,base-hh],[X+ww,base+10],[X,base+10]],1,g*9+i);fillShade(x,p,mix(c2,c3,r()),mix(c1,'#E6E6E4',.55),X,base-hh*.6,X,base+20,.9);x.fillStyle=css('#D9E1E6',.4);for(let a=0;a<hh/17-2;a++)for(let b=0;b<3;b++)if(r()>.2)x.fillRect(X+8+b*(ww-16)/3,base-hh+12+a*17,(ww-16)/3-6,7);X+=ww+10+r()*16}}}
// 운동장
export function yard(x,w,y0,h,{c='#D9C3A0',c2='#A98F78',lines=1,seed=2}={}){const[a,b]=mk(w,h,.5);const g=b.createLinearGradient(0,0,0,h);g.addColorStop(0,css(mix(c,'#E9E2D6',.5)));g.addColorStop(.25,css(c));g.addColorStop(1,css(mix(c,c2,.55)));b.fillStyle=g;b.fillRect(0,0,w,h);const r=rng(seed);
  for(let i=0;i<70;i++){const v=Math.pow(r(),1.6),Y=v*h,X=r()*w,s=lerp(.25,1.6,v);b.fillStyle=css(r()>.5?mix(c,'#fff',.35):mix(c,c2,.8),.2+r()*.2);b.beginPath();b.ellipse(X,Y,150*s*(1+r()),11*s*(1+r()),0,0,TAU);b.fill()}
  x.save();x.translate(0,y0);painterly(x,a,w,h,{sizes:[40,18,8],seed,ang:()=>0,jit:8,cover:[2,1.4,1],detail:.4});x.beginPath();x.rect(0,0,w,h);x.clip();
  if(lines){x.strokeStyle=speck(x,'#FFFBF0',.55);x.lineWidth=9;x.beginPath();x.ellipse(w*.5,h*.42,w*.24,h*.17,0,0,TAU);x.stroke();x.lineWidth=7;x.beginPath();x.moveTo(-20,h*.42);x.lineTo(w+20,h*.42);x.stroke()}
  for(let i=0;i<500;i++){const v=r();x.fillStyle=css(r()>.5?'#8E765F':'#F6EAD0',.5);x.beginPath();x.ellipse(r()*w,v*h,1+v*3.2,.6+v*1.6,0,0,TAU);x.fill()}x.restore()}
export function goal(x,X,Y,s,flip=1){x.save();x.translate(X,Y);x.scale(s*flip,s);x.strokeStyle='rgba(255,255,255,.4)';x.lineWidth=1.6;for(let i=0;i<=16;i++){x.beginPath();x.moveTo(i*15,-112);x.lineTo(i*15-30,-6);x.stroke()}for(let j=0;j<8;j++){x.beginPath();x.moveTo(-j*4.2,-112+j*15);x.lineTo(240-j*4.2,-112+j*15);x.stroke()}x.lineCap='round';x.strokeStyle='#8D92A6';x.lineWidth=9;x.beginPath();x.moveTo(2,0);x.lineTo(2,-112);x.lineTo(242,-112);x.lineTo(242,0);x.stroke();x.strokeStyle='#FBFAF4';x.lineWidth=7;x.beginPath();x.moveTo(0,0);x.lineTo(0,-114);x.lineTo(240,-114);x.lineTo(240,0);x.stroke();x.restore()}
// 싸라기눈 알갱이 하나 (좁쌀 모양). 크면 자세히
export function grain(x,X,Y,r,rot=0,a=1,seed=1){if(r<3.2){x.fillStyle=`rgba(255,255,255,${a})`;x.beginPath();x.arc(X,Y,r,0,TAU);x.fill();return}
  const k=(seed*7%6)|0,b=Math.max(8,Math.ceil(r*1.35)),q=b>40?120:b>16?48:24;const c=cache(`gr${k}_${q}`,q*2,q*2,(z)=>{z.translate(q,q);const R=q*.72,o=[];for(let i=0;i<9;i++){const an=i/9*TAU,m=R*(.84+h1(k*31+i)*.3);o.push([Math.cos(an)*m,Math.sin(an)*m*(.86+h1(k)*.18)])}const p=spline(o);z.fillStyle='#F7FAFD';z.fill(p);shade(z,p,-R*.3,-R*.4,R*.9,R*1.05,'#8FA9CC',.95);
    for(let i=0;i<7;i++){const u=(h1(k*13+i)-.5)*R*1.2,v=(h1(k*17+i)-.5)*R*1.2,s=R*(.14+h1(i+k)*.16);z.fillStyle='rgba(255,255,255,.65)';z.beginPath();z.arc(u-s*.2,v-s*.2,s,0,TAU);z.fill();z.strokeStyle='rgba(120,150,190,.35)';z.lineWidth=R*.03;z.beginPath();z.arc(u,v,s,.1,1.9);z.stroke()}glow(z,p,-R*.35,-R*.4,0,R*.7,'#FFFFFF',1)});
  x.save();x.globalAlpha*=a;x.translate(X,Y);x.rotate(rot);x.drawImage(c,-r*1.39,-r*1.39,r*2.78,r*2.78);x.restore()}
// 내리는 싸라기눈 (화면 전체, 층별)
export function snowfall(x,t,{n=260,r=[1.6,4.5],v=[620,1150],wind=.1,a=1,dens=1,seed=0,w=W,h=H,streak=.0075}={}){x.save();x.lineCap='round';for(let i=0;i<n;i++){if(h1(i*3.7+seed)>dens)continue;const z=h1(i*1.91+seed+5),R=lerp(r[0],r[1],z*z),V=lerp(v[0],v[1],z),ph=h1(i*5.3+seed+9)*(h+120),y=((ph+t*V)%(h+120))-60,cyc=Math.floor((ph+t*V)/(h+120));const X=((h1(i*7.7+cyc*13.1+seed)*(w+300)-150)+y*wind)+n1(t*1.3+i)*6;
    const al=a*lerp(.55,.98,z);if(streak){x.strokeStyle=`rgba(255,255,255,${al*.3})`;x.lineWidth=R*1.25;x.beginPath();x.moveTo(X,y);x.lineTo(X-V*streak*wind,y-V*streak);x.stroke()}grain(x,X,y,R,t*3+i,al,i)}x.restore()}
// 크레용 그림(게시판용)
export function vig(x,color='#1C2140',a=.4){const g=x.createRadialGradient(W/2,H*.48,H*.45,W/2,H*.5,W*.64);g.addColorStop(0,css(color,0));g.addColorStop(1,css(color,a));x.fillStyle=g;x.fillRect(0,0,W,H)}

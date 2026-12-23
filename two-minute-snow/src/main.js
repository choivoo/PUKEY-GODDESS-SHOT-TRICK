import {W,H,G,mk,clamp,ss,cache,put,rng,dropCache} from './engine.js';
import * as A from './scenesA.js';
let B={};try{B=await import('./scenesB.js')}catch(e){console.log('B',e.message)}
export const FPS=24,DUR=120;
// [시작, 끝, 장면, 다음 장면과 겹치는 시간]
const TL=[[0,9.6,A.s1],[9,15,A.s2],[15,21,A.s3],[21,30,A.s4a],[30,39.9,A.s4b],[39,48,B.s5,'crayon'],[48,52.5,B.s6a],[52.5,56.25,B.s6b],[56.25,60,B.s6c],[60,66,B.s7],[66,72,B.s8a],[72,76.5,B.s8b],[76.5,81.8,B.s8c],[81,87.8,B.s9a],[87,94.8,B.s9b],[94,106.5,B.s9c],[105,120,B.s10]];
let tmp;const cv=document.getElementById('c');
export function init(S){G.S=S;cv.width=W*S;cv.height=H*S;tmp=mk(W,H,S);dropCache()}
export function render(f){const t=f/FPS;G.t=t;G.frame=f;const x=cv.getContext('2d');x.setTransform(G.S,0,0,G.S,0,0);x.globalAlpha=1;x.globalCompositeOperation='source-over';x.filter='none';
  const act=TL.filter(s=>t>=s[0]&&t<s[1]&&s[2]);if(!act.length){x.fillStyle='#000';x.fillRect(0,0,W,H)}
  act.forEach((s,i)=>{if(!i){x.save();s[2](x,t);x.restore();return}const[c,y]=tmp;const p=act[i-1],k=clamp((t-s[0])/(p[1]-s[0]));y.setTransform(G.S,0,0,G.S,0,0);y.globalCompositeOperation='source-over';y.globalAlpha=1;y.clearRect(0,0,W,H);y.save();s[2](y,t);y.restore();
    if(s[3]=='crayon'){y.globalCompositeOperation='destination-in';const[m,z]=mk(W,H,G.S/2);z.lineCap='round';z.lineJoin='round';z.strokeStyle='#000';z.lineWidth=210;const pts=[];for(let q=0;q<=12;q++)pts.push(q%2?[W+200,-160+q*112]:[-200,-160+q*112-40]);const n=12*k;z.beginPath();pts.forEach((q,j)=>{if(j<=n)j?z.lineTo(...q):z.moveTo(...q);else if(j-1<n){const a=pts[j-1],e=n-j+1;z.lineTo(a[0]+(q[0]-a[0])*e,a[1]+(q[1]-a[1])*e)}});z.stroke();y.drawImage(m,0,0,W,H);x.save();x.drawImage(c,0,0,W,H);x.restore()}
    else{x.save();x.globalAlpha=ss(0,1,k);x.drawImage(c,0,0,W,H);x.restore()}});
  post(x,t)}
function post(x,t){ // 빛 번짐 + 종이결 + 필름 그레인
  const s=.125,[b,y]=mk(W,H,s);y.filter=`brightness(.92) contrast(1.35) blur(3px)`;y.drawImage(cv,0,0,W,H);x.save();x.globalCompositeOperation='screen';x.globalAlpha=.13;x.imageSmoothingQuality='high';x.drawImage(b,0,0,W,H);x.restore();
  const pt=cache('paperTex',W,H,(c)=>{const w=c.canvas.width,h=c.canvas.height,im=c.createImageData(w,h),r=rng(77),k=G.S;const lo=new Float32Array(256*256).map(()=>r());for(let j=0;j<h;j++)for(let i=0;i<w;i++){const a=lo[((j/k/2.2|0)&255)*256+((i/k/2.2|0)&255)],e=lo[((j/k/7|0)&255)*256+((i/k/1.3|0)&255)];const v=128+(a-.5)*44+(e-.5)*30;const o=(j*w+i)*4;im.data[o]=im.data[o+1]=im.data[o+2]=v;im.data[o+3]=255}c.putImageData(im,0,0)},1);
  x.save();x.globalCompositeOperation='soft-light';x.globalAlpha=.34;x.drawImage(pt,0,0,W,H);x.restore();
  let k=1;if(t<1.2)k=ss(0,1.2,t);if(t>117.6)k=1-ss(117.6,119.7,t);if(k<1){x.fillStyle=`rgba(${t<2?'16,18,34':'20,18,30'},${1-k})`;x.fillRect(0,0,W,H)}}
window.mv={init,render,FPS,DUR,TL};window.ready=1;

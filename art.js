{
// 모든 그림은 여기서 SVG로 그린다. 화면 크기는 1200×700, 표지만 1200×950.
const RED='#d63c2f', YEL='#ffc928';
let uid=0, seed=1;
const R=(a=1,b)=>{seed=(seed*16807)%2147483647;const r=seed/2147483647;return b===undefined?r*a:a+r*(b-a)};
const pick=a=>a[Math.floor(R(a.length))];
const rep=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const g=(x,y,s,body,r=0,fx=1)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s*fx} ${s})">${body}</g>`;
const rect=(x,y,w,h,f,o='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${o}/>`;
const path=(d,f,o='')=>`<path d="${d}" fill="${f}" ${o}/>`;
const line=(d,c,w=3,o='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${o}/>`;
const circ=(x,y,r,f,o='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${o}/>`;
const ell=(x,y,a,b,f,o='')=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" ${o}/>`;
const grad=(stops,o='x1="0" y1="0" x2="0" y2="1"',t='linear')=>{const id='g'+uid++;
  return [`<${t}Gradient id="${id}" ${o}>${stops.map(([p,c,a=1])=>`<stop offset="${p}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</${t}Gradient>`,`url(#${id})`]};
const clip=(shape,body)=>{const id='k'+uid++;return `<clipPath id="${id}">${shape}</clipPath><g clip-path="url(#${id})">${body}</g>`};
const glow=(x,y,r,c,a=.8)=>{const [d,f]=grad([[0,c,a],[1,c,0]],'','radial');return d+circ(x,y,r,f)};
const sky=(h,...st)=>{const [d,f]=grad(st);return d+rect(0,0,1200,h,f)};

// ── 새 ──────────────────────────────────────────
const fly=(x,y,s,r=0,c='#fff',d='#b9c4d0',fx=1)=>g(x,y,s,
  path('M3,-1Q4,-24 24,-34Q22,-14 13,0Z',d)+path('M-17,1Q-4,-8 11,-5Q19,-8 22,-1Q14,6 1,7L-24,11L-22,4Z',c)+path('M-6,0Q-24,-20 -14,-42Q6,-28 9,0Z',c)+path('M-14,-42Q-20,-32 -16,-20L-9,-24Z',d),r,fx);
const flock=(cx,cy,rx,ry,n,cs=['#fff'],k=1,d='#b9c4d0')=>rep(n,i=>{const t=i/n*6.283+R(.3),dep=Math.sin(t),j=R(.82,1.14);
  return fly((cx+Math.cos(t)*rx*j).toFixed(1),(cy+dep*ry*j).toFixed(1),((.62+.3*dep+R(.16))*k).toFixed(2),(Math.cos(t)*14).toFixed(0),pick(cs),d,dep>0?1:-1)});
// 서 있는 비둘기, 발밑이 (0,0)
const pigeon=(x,y,s,o={})=>{const c=o.c||'#8d9bab',dk=o.d||'#667486',body='M-78,-38Q-40,-46 -22,-74Q-6,-102 18,-104Q26,-132 48,-131Q70,-129 68,-106Q66,-92 60,-78Q58,-30 14,-22Q-22,-18 -40,-28L-82,-26Z';
  const foot=(a,l)=>line(`M${a},-26L${a+2},${-l}M${a+2},${-l}l17,1M${a+2},${-l}l11,5M${a+2},${-l}l-10,3`,'#e0705c',5);
  return g(x,y,s,(o.lift?foot(2,14):foot(2,3))+foot(24,3)
   +path(body,c)+clip(`<path d="${body}"/>`,path('M-90,-22Q0,-52 66,-50L70,-10L-90,-10Z','#000','opacity=".14"')+(o.plain?'':path('M14,-104Q40,-92 68,-104L62,-76Q40,-64 12,-82Z','#4e9a86')+path('M12,-86Q40,-70 64,-82L60,-68Q36,-58 8,-76Z','#9a6aa8')))
   +path('M-72,-36Q-34,-46 -14,-72Q10,-84 26,-62Q22,-34 -10,-32Q-40,-30 -72,-36Z',o.w||'#a9b5c2')
   +(o.plain?'':line('M-34,-52Q-22,-42 -26,-34M-14,-62Q0,-48 -6,-34',dk,8))
   +path('M66,-116l17,8l-17,5Z','#4a4e57')+circ(64,-112,4,'#fff')+circ(52,-114,6,'#f08a3c')+circ(53,-114,3,'#1a1a1a')
   +(o.thread?line('M-6,-14q12,-6 16,0t-14,6q12,-4 16,2q-34,24 -60,6t-46,6',RED,3.5):''),0,o.fx||1)};

// ── 사람. 발밑이 (0,0), 아이 키 약 200 ──────────────
const person=(x,y,s,o={})=>{
  const sk=o.skin||'#f3c39f',hc=o.hc||'#2a211f',top=o.top||'#3d8fa3',pt=o.pants||'#34495e',L=o.sit?0:(o.legs||60),h=o.head||1,lk=o.look||0,B=-L;
  const legs=o.sit?path('M-34,-8Q-40,-34 -8,-34L30,-34Q46,-24 40,-2L-30,0Z',pt)+ell(-22,-2,17,8,o.shoe||'#fff')+ell(34,-2,17,8,o.shoe||'#fff')
    :line(`M-13,${B}L${-13-(o.step||0)},-8`,pt,20)+line(`M13,${B}L${13+(o.step||0)},-8`,pt,20)+ell(-15-(o.step||0),-4,14,8,o.shoe||'#fff')+ell(17+(o.step||0),-4,14,8,o.shoe||'#fff');
  const bd=`M-22,${B-74}Q0,${B-84} 22,${B-74}L${o.wide?46:33},${B+(o.skirt?26:6)}Q0,${B+(o.skirt?34:12)} ${o.wide?-46:-33},${B+(o.skirt?26:6)}Z`;
  const body=path(bd,top)+clip(`<path d="${bd}"/>`,path(`M8,${B-90}Q2,${B-30} 14,${B+40}L60,${B+40}L60,${B-90}Z`,'#000','opacity=".13"')+(o.stripe?rep(5,i=>rect(-50,B-66+i*17,100,6,o.stripe)):''));
  const arm=([ex,ey,hx,hy],i)=>{const sx=i?22:-22;return line(`M${sx},${B-64}Q${ex},${ey-L} ${hx},${hy-L}`,o.arm||top,15)+circ(hx,hy-L,8.5,sk)};
  const arms=o.arms||[[-36,-40,-34,-14],[36,-40,34,-14]];
  const cy=-104;let hair='',back='';
  if(o.hair==='bob'){back=path('M-40,-100Q-44,-144 0,-144Q44,-144 40,-100L42,-74Q0,-62 -42,-74Z',hc);hair=path(`M-36,-100Q-38,-140 0,-141Q38,-140 36,-100Q30,-118 ${12+lk},-120Q-20,-118 -36,-100Z`,hc)}
  if(o.hair==='curl')hair=[[-30,-112,13],[-24,-128,14],[-8,-138,15],[10,-138,15],[25,-128,14],[31,-112,12],[-10,-124,13],[8,-125,13],[-20,-117,9],[20,-117,9]].map(a=>circ(...a,hc)).join('');
  if(o.hair==='short')hair=path(`M-36,-98Q-40,-142 0,-142Q40,-142 36,-98Q32,-114 24,-118Q0,-110 -26,-120Q-33,-112 -36,-98Z`,hc);
  if(o.hair==='tails'){back=ell(-44,-92,13,20,hc)+ell(44,-92,13,20,hc);hair=path(`M-36,-98Q-38,-142 0,-142Q38,-142 36,-98Q24,-122 0,-122Q-24,-122 -36,-98Z`,hc)}
  if(o.hair==='perm')hair=[[-33,-104,14],[-30,-122,15],[-15,-136,15],[3,-141,15],[20,-134,15],[32,-120,14],[34,-103,12]].map(a=>circ(...a,hc)).join('');
  if(o.hair==='hijab'){back=path('M-42,-100Q-42,-148 0,-148Q42,-148 42,-100Q44,-72 34,-52Q0,-38 -34,-52Q-44,-72 -42,-100Z',hc)}
  const face=o.back?circ(0,cy,35,hc)+(o.hair==='curl'?rep(11,i=>circ(Math.cos(i*.57)*30,cy+Math.sin(i*.57)*28,13,hc))+circ(0,cy,30,hc)+circ(-10,cy-6,9,'#fff','opacity=".06"'):'')
    :circ(-34+lk*.4,cy+2,7,sk)+circ(34+lk*.4,cy+2,7,sk)+ell(0,cy,o.hair==='hijab'?29:35,o.hair==='hijab'?31:35,sk)
     +(o.brow?line(`M${-18+lk},-112l12,-1M${6+lk},-113l12,1`,hc,4):'')
     +(o.shut?line(`M${-17+lk},-101q5,5 10,0M${7+lk},-101q5,5 10,0`,'#2a211f',3):circ(-12+lk,-101,3.6,'#221c1b')+circ(12+lk,-101,3.6,'#221c1b'))
     +(o.glass?`<g fill="none" stroke="#444" stroke-width="2.5"><circle cx="${-12+lk}" cy="-101" r="10"/><circle cx="${12+lk}" cy="-101" r="10"/><path d="M${-2+lk},-101h4"/></g>`:'')
     +ell(-21+lk,-91,6,4,'#e8695a','opacity=".4"')+ell(21+lk,-91,6,4,'#e8695a','opacity=".4"')
     +(o.beard?path(`M-33,-98Q-30,-68 0,-67Q30,-68 33,-98Q24,-86 0,-88Q-24,-86 -33,-98Z`,hc):'')
     +(o.mood==='sad'?line(`M${-6+lk},-84q6,-5 12,0`,'#7a2f28',3):o.mood==='open'?ell(lk,-84,6,7,'#8e2f2a'):line(`M${-8+lk},-87q8,8 16,0`,o.beard?'#f3d9c9':'#7a2f28',3));
  const head=g(0,B-(h-1)*-70,h,back,0)+'';
  const top2=g(0,B-70*(1-h),h,back+face+(o.back&&o.hair!=='bob'?(o.hair==='tails'?ell(-44,-92,13,20,hc)+ell(44,-92,13,20,hc):''):hair)+(o.back&&o.hair==='bob'?path('M-41,-100Q-44,-144 0,-144Q44,-144 41,-100L42,-72Q0,-60 -42,-72Z',hc):''),o.tilt||0);
  const scarf=o.scarf?path(`M-26,${B-78}Q0,${B-62} 26,${B-78}L27,${B-62}Q0,${B-48} -27,${B-62}Z`,o.scarf)+path(`M10,${B-60}l18,4l4,44l-18,2Z`,o.scarf):'';
  return g(x,y,s,legs+(o.armsBack?arms.map(arm).join(''):'')+body+top2+scarf+(o.armsBack?'':arms.map(arm).join('')),o.rot||0,o.fx||1)};
const danbi={hair:'bob',top:'#ef6f53',pants:'#2f4a63'};
const nadim={hair:'curl',hc:'#2b1c18',skin:'#e2a77d',top:'#2f7f78',pants:'#4a4038',brow:1};
const yusuf={hair:'short',hc:'#1f1715',skin:'#d89c72',top:'#3a5a86',pants:'#2b3440',beard:1,brow:1,legs:92,head:.85};
const lamia={hair:'hijab',hc:'#8b5fa0',skin:'#e4ad86',top:'#56406e',skirt:1,legs:84,head:.86};
const yasmin={hair:'tails',hc:'#33211b',skin:'#e6ae87',top:'#f7a6b8',pants:'#7d4d8c',legs:40};
const granny={hair:'perm',hc:'#c9ccd2',top:'#8f4a6b',pants:'#54506b',glass:1,legs:44};
const shade=(x,y,w)=>ell(x,y,w,w*.17,'#000','opacity=".2"');

// ── 집과 동네 ─────────────────────────────────────
const windows=(x,y,w,h,lit,glass)=>{const n=Math.max(1,Math.floor(w/46)),m=Math.max(1,Math.floor(h/58)),cw=w/n;
  return rep(m,j=>rep(n,i=>{const on=R()<lit,X=x+i*cw+cw*.24,Y=y+16+j*56;return rect(X.toFixed(1),Y,(cw*.52).toFixed(1),30,on?'#ffe08a':glass)+rect((X+cw*.24).toFixed(1),Y,2.5,30,'#fff','opacity=".5"')}))};
const tank=(x,y,s,c=YEL)=>g(x,y,s,rect(-30,-12,60,12,'#59636b')+rect(-28,-62,56,52,c,'rx="7"')+rect(8,-62,20,52,'#000','rx="7" opacity=".15"')+ell(0,-62,28,8,c)+ell(0,-63,15,4,'#fff','opacity=".5"')+line('M-28,-42h56M-28,-28h56','#000',2,'opacity=".18"'));
const house=(x,y,w,h,c,rf,o={})=>rect(x,y,w,h+400,c)+rect(x+w*.72,y,w*.28,h+400,'#000','opacity=".12"')
  +(o.gable?path(`M${x-9},${y+3}L${x+w*.2},${y-30}H${x+w*.8}L${x+w+9},${y+3}Z`,rf)+path(`M${x+w*.62},${y-30}H${x+w*.8}L${x+w+9},${y+3}H${x+w*.7}Z`,'#000','opacity=".14"'):rect(x-5,y-9,w+10,13,rf)+(o.tank?tank(x+w*.3,y-8,.62,pick([YEL,'#3f8fc0','#e8edf0'])):''))
  +windows(x,y,w,h,o.lit??.3,o.glass||'#46677c');
const town=(y,n,cs,rs,o={})=>rep(n,i=>{const w=R(86,150),X=-40+i*(1280/n)+R(-14,14);const d=o.valley?-Math.abs(X+w/2-600)*o.valley:0;
  return house(+X.toFixed(0),+(y+d+R(-28,28)).toFixed(0),+w.toFixed(0),o.h||130,pick(cs),pick(rs),{gable:R()<.45,tank:R()<.55,lit:o.lit,glass:o.glass})});
const crane=(x,y,s,c)=>g(x,y,s,line('M-26,0L-12,-170M26,0L12,-170M-22,-50H22M-18,-100H18M-22,-50L18,-100M22,-50L-18,-100M-12,-170H12M0,-170V-220M-60,-176L150,-206M0,-220L150,-206M0,-220L-60,-176',c,6)+rect(-72,-184,34,24,c)+line('M112,-200V-120',c,3)+rect(100,-120,24,18,c));
const boat=(x,y,s,c)=>g(x,y,s,path('M-90,-26H96L74,8H-72Z',c)+rect(-60,-62,56,36,'#f5f7f7')+rect(-52,-54,40,12,'#35566a')+rect(-40,-82,16,20,RED)+line('M50,-26V-96M50,-92L10,-26',c,4));
const flag=(x,y,s,o={})=>g(x,y,s,line('M0,0L0,-330',o.pole||'#7b563b',9)+path('M2,-328Q60,-368 120,-330T244,-336Q232,-280 250,-218Q190,-190 128,-216T2,-206Z',o.c||YEL)+path('M120,-330Q92,-270 128,-216Q100,-200 60,-208Q88,-270 64,-346Q92,-346 120,-330Z','#000','opacity=".1"')+(o.c?'':line('M10,-318Q62,-354 120,-319T234,-326M10,-216Q66,-200 128,-227T240,-226',RED,3.5,'stroke-dasharray="11 9"')),o.r||0,o.fx||1);
const rail=(y,c='#cfe0df',d='#90b0b2')=>rect(-10,y,1220,16,c)+rect(-10,y+16,1220,54,d)+rep(17,i=>rect(i*76-20,y+26,48,34,c));
const snowfall=(n,h=700,c='#fff')=>rep(n,()=>circ(R(1200).toFixed(0),R(h).toFixed(0),R(1.5,5.5).toFixed(1),c,`opacity="${R(.5,1).toFixed(2)}"`));
const star=n=>rep(n,()=>circ(R(1200).toFixed(0),R(260).toFixed(0),R(1,2.6).toFixed(1),'#fff','opacity=".7"'));

// ── 장면 ─────────────────────────────────────────
const aleppo=gone=>{
  const st=gone?[[0,'#7e8a99'],[.6,'#c3b9b3'],[1,'#dcc9b8']]:[[0,'#f08c4a'],[.45,'#ffc36b'],[1,'#ffe9b0']];
  const c1=gone?['#a89f9b','#b3a9a3']:['#e9b26c','#efbe7c'],c2=gone?['#8c8381','#978d89','#80797a']:['#d08a4e','#dc9a5c','#c67c46'],dk=gone?'#645e62':'#8e4a34';
  const dome=(x,y,r,c)=>path(`M${x-r},${y}Q${x-r},${y-r*1.15} ${x},${y-r*1.25}Q${x+r},${y-r*1.15} ${x+r},${y}Z`,c)+path(`M${x+r*.3},${y}Q${x+r*.5},${y-r*.9} ${x},${y-r*1.25}Q${x+r},${y-r*1.15} ${x+r},${y}Z`,'#000','opacity=".12"')+line(`M${x},${y-r*1.25}v-22`,c,4);
  const min=(x,y,h,c)=>rect(x-15,y-h,30,h+300,c)+rect(x+4,y-h,11,h+300,'#000','opacity=".14"')+rect(x-23,y-h,46,11,c)+rect(x-10,y-h-36,20,38,c)+path(`M${x-13},${y-h-34}Q${x},${y-h-66} ${x+13},${y-h-34}Z`,c);
  const box=(x,y,w,c)=>rect(x,y,w,700,c)+rect(x+w*.7,y,w*.3,700,'#000','opacity=".13"')+rect(x-4,y-8,w+8,11,c)+rep(Math.floor(w/44),i=>rep(3,j=>path(`M${x+16+i*42},${y+58+j*70}v-20q9,-14 18,0v20Z`,dk,'opacity=".7"')))+(R()<.6?g(x+w*.25,y-8,1,line('M0,0V-16',dk,4)+ell(4,-24,15,9,'#f4ead8','transform="rotate(-30 4 -24)"')):'');
  let s=sky(700,...st)+(gone?'':glow(860,300,330,'#fff6cf',.95)+circ(860,300,62,'#fff8dc'))
   +min(170,430,190,c1[0])+dome(300,430,72,c1[1])+min(1040,440,150,c1[1])+dome(930,440,52,c1[0])+rep(12,i=>box(i*108-30,410+R(50),112,pick(c1)))
   +flock(600,215,gone?300:370,gone?105:125,gone?34:44,gone?['#fff','#eef1f4']:['#fff','#fff4df','#7b6a74','#94707a'],1.15,gone?'#8e98a5':'#c98f6b')
   +rep(10,i=>(gone&&(i===4||i===5))?'':box(i*128-46,500+R(46),132,pick(c2)));
  if(gone){
    s+=path('M452,494H736V700H452Z','#f4efe9')+`<path d="M452,700V494H736V700" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="16 14"/>`
     +line('M640,494V424H700V494','#fff',4,'stroke-dasharray="12 11"')+line('M520,494V330','#fff',4,'stroke-dasharray="12 11"')+line('M520,334q60,-24 104,4v56q-50,-22 -104,2','#fff',4,'stroke-dasharray="12 11"')
     +path('M400,700Q440,660 500,668L540,644L590,668L640,650L700,672Q760,664 790,700Z','#8a8181')+path('M560,700L600,662L660,690L720,676L770,700Z','#6d6568');
  }else{
    s+=rect(350,560,500,200,'#a75f3c')+rect(338,548,524,20,'#c87b4c')+rect(690,560,160,200,'#000','opacity=".14"')
     // 비둘기 집
     +rect(690,440,130,110,'#7e4630')+rect(680,428,150,16,'#5d3022')+rep(3,i=>rep(2,j=>path(`M${702+i*40},${496+j*44}v-22q13,-16 26,0v22Z`,'#3b1e18')))+pigeon(745,429,.34,{c:'#fff',w:'#eee',plain:1})+pigeon(735,496,.24,{fx:-1})
     +flag(505,500,.86,{c:'#2d2430',r:9,pole:'#5b3626'})
     +person(490,552,1.12,{hair:'short',hc:'#e9e4dc',skin:'#cf9469',top:'#f2e6cf',pants:'#6a4a3c',beard:1,legs:82,head:.86,look:7,skirt:1,arms:[[-34,-60,14,-46],[34,-78,28,-84]]})
     +person(600,552,.8,{...nadim,top:'#d9503f',legs:46,look:-6,mood:'open',arms:[[-44,-70,-46,-128],[44,-70,46,-128]]})
     +pigeon(655,552,.3,{fx:-1});
  }
  return s};

const A={
cover(){return ['0 0 1200 950',sky(1000,[0,'#ff9e7d'],[.3,'#ffc08a'],[.52,'#ffe0a6'],[.7,'#ffe9c4'])
  +glow(905,520,300,'#fff',.85)+circ(905,520,58,'#fffbe8')
  +path('M0,566Q160,500 330,548T640,558V640H0Z','#d98d8a')+path('M700,566Q900,520 1200,552V640H700Z','#e39c8e')
  +rect(0,566,1200,240,'#3f8a9b')+rect(0,566,1200,26,'#f3bd97','opacity=".55"')+rep(26,i=>rect(R(740,1040)-60,580+i*8,R(30,130),3,'#ffe9c4','opacity=".7"'))
  +crane(180,600,.72,'#8d3f4d')+crane(1080,592,.6,'#a8505a')+boat(610,628,.62,'#2b4c66')+boat(770,612,.36,'#7d3d4b')
  +flock(600,392,420,72,40,['#fff','#fff','#6b4a63','#fff6e6'],1.05,'#d78f86')
  +town(690,11,['#f7e3d2','#e8b7a4','#9ec7c4','#f2cfae'],['#c65b4c','#3f7f8a','#8b4a5b'],{valley:.17,lit:.45,glass:'#54707f'})
  +town(792,9,['#fff1e2','#7fb5b5','#f0a58c','#cfe2dc'],['#a9403c','#2f6673','#d4774f'],{valley:.2,lit:.4,glass:'#3f5c70'})
  +rect(0,884,1200,130,'#2f6f74')+rect(0,870,1200,22,'#a9d3c9')+rect(0,892,1200,10,'#000','opacity=".18"')
  +tank(330,872,1.7,'#3f8fc0')+pigeon(342,762,.42)
  +shade(500,874,54)+shade(700,874,50)
  +flag(562,876,1.1,{r:-5})
  +person(500,874,1.02,{...nadim,look:7,arms:[[6,-34,57,-46],[46,-56,54,-78]]})
  +person(690,874,1,{...danbi,skirt:1,look:-6,mood:'open',arms:[[-46,-60,-50,-28],[44,-80,56,-126]]})
  +pigeon(812,873,.4,{c:'#fff',w:'#e6eaee',plain:1,fx:-1})
  +g(945,872,1,rep(3,i=>rect(i*62-20,-34,54,34,['#b8563f','#c9674a','#a94a3a'][i])+rep(5,j=>line(`M${i*62-10+j*9},-34q${j%2?-6:6},-14 ${j%2?-3:4},-${26+R(14)}`,'#3f8f5c',6))))]},
classroom(){const c=['#ef6f53','#ffc928','#5d8fc4','#e9e4da','#8b5fa0','#63a87c'];
  return ['0 0 1200 700',rect(0,0,1200,700,'#f5e3b8')+rect(0,470,1200,230,'#c98f5a')+rep(7,i=>line(`M0,${492+i*30}H1200`,'#a96f42',2,'opacity=".5"'))
  +rect(235,70,730,330,'#8a5a38')+rect(250,85,700,300,'#2e6a57')+path('M250,85H950L250,330Z','#fff','opacity=".06"')+rect(235,396,730,16,'#a36c44')
  +`<text x="455" y="272" text-anchor="middle" font-family="Gaegu,cursive" font-weight="700" font-size="170" fill="#f6f7f0">나딤</text>`+rep(9,i=>ell(515+R(-46,46),268+R(-14,14),R(10,26),4,'#fff','opacity=".14"'))
  +rect(560,388,36,9,'#fff')+rect(840,386,60,14,'#4a6ea0')
  +rep(2,i=>rect(1010+i*110,90,96,270,'#fff')+rect(1018+i*110,98,80,254,'#a9dbe8')+circ(1056+i*110,190,26,'#fff','opacity=".7"'))
  +rect(34,110,160,220,'#fff')+rep(6,i=>rect(48+(i%2)*70,126+Math.floor(i/2)*66,60,54,c[i]))
  +path('M1010,360L1200,360V700H620Z','#fff3c4','opacity=".35"')
  +shade(700,512,56)+person(700,510,1.38,{...nadim,top:'#6b7d5c',mood:'sad',look:0,scarf:'#53644a',arms:[[-40,-44,-20,-40],[40,-44,20,-40]]})
  +line('M664,352L672,424M736,352L728,424','#d63c2f',9)
  +rep(7,i=>{const x=60+i*180,h=['bob','short','tails','bob','short','bob','short'][i];return person(x,742+(i%2)*14,1.35,{hair:h,back:1,hc:i===3?'#2a211f':pick(['#2a211f','#3a2a22','#1f1b1e']),top:i===3?'#ef6f53':c[i%6]})})
  +rep(7,i=>rect(i*180-20,672,160,40,'#e0ab6e')+rect(i*180-20,672,160,7,'#f3c78e'))]},
roof(){return ['0 0 1200 700',sky(700,[0,'#9fd8e6'],[.6,'#dff3ee'],[1,'#fff'])+ell(260,120,120,26,'#fff','opacity=".8"')+ell(930,80,150,24,'#fff','opacity=".8"')
  +rect(0,300,1200,120,'#4fa3b5')+crane(1050,318,.62,'#d66a4e')+crane(160,316,.5,'#d66a4e')+boat(330,350,.4,'#2b4c66')
  +town(380,10,['#fff','#f4d9c6','#bfe0dc','#ffe6a8'],['#d9654e','#3f8fa0','#7a8f9a'],{lit:0,glass:'#6d94a6'})
  +rail(450)+rect(0,520,1200,180,'#5fae9a')+rect(0,520,1200,12,'#000','opacity=".15"')
  +line('M-10,150Q300,200 600,150T1210,150','#5b6b70',4)
  +[[40,168,250,'#fff'],[935,150,230,'#fff'],[305,176,110,'#ffc9b8']].map(([x,y,w,c])=>path(`M${x},${y}Q${x+w/2},${y+14} ${x+w},${y-4}Q${x+w+14},${y+140} ${x+w-8},${y+270}Q${x+w/2},${y+246} ${x+6},${y+276}Q${x-12},${y+130} ${x},${y}Z`,c)+path(`M${x+w*.62},${y+6}Q${x+w*.7},${y+130} ${x+w*.58},${y+256}L${x+w-8},${y+270}Q${x+w+14},${y+140} ${x+w},${y-4}Z`,'#17586b','opacity=".1"')+rect(x+16,y-10,9,24,RED)+rect(x+w-26,y-12,9,24,RED)).join('')
  +tank(620,540,2.9,YEL)
  +shade(420,622,95)+shade(795,622,95)+shade(610,640,70)
  +person(420,620,1.55,{...danbi,sit:1,look:9,mood:'open',arms:[[-30,-30,10,-22],[50,-40,72,-24]]})
  +g(536,574,1,line('M0,0L36,-13M0,-12L36,3','#23282c',7)+circ(-6,2,8,'none','stroke="#23282c" stroke-width="5"')+circ(-6,-14,8,'none','stroke="#23282c" stroke-width="5"'))
  +person(795,620,1.55,{...nadim,sit:1,look:-9,top:'#6b7d5c',arms:[[-50,-40,-76,-28],[30,-30,-8,-20]]})
  +pigeon(610,640,.92,{lift:1,thread:1})]},
aleppo(){return ['0 0 1200 700',aleppo(false)]},
aleppo2(){return ['0 0 1200 700',aleppo(true)]},
alley(){const n=13;return ['0 0 1200 700',sky(700,[0,'#58b7cf'],[.5,'#c4ecec'],[1,'#fff6d5'])+circ(610,150,52,'#fffbe0')
  +rect(380,250,440,130,'#3d93a8')+boat(560,290,.4,'#2b4c66')+crane(720,270,.4,'#d66a4e')
  +path('M455,322H745L980,700H220Z','#d9d2c4')
  +rep(n,i=>{const t=i/n,k=t*t*.55+t*.45,y=322+k*378,w=145+k*235,h=6+k*17;return path(`M${600-w},${y}H${600+w}L${600+w+h*.7},${y+h}H${600-w-h*.7}Z`,'#b5ab9d')+line(`M${600-w},${y}H${600+w}`,'#f5efe2',2+k*2)})
  +path('M0,0H190L470,238V322L190,700H0Z','#f0b48c')+path('M190,0L470,238V322L190,700Z','#dc9473')+path('M1200,0H1010L730,238V322L1010,700H1200Z','#7fc0b8')+path('M1010,0L730,238V322L1010,700Z','#5ba39f')
  +rect(30,130,120,140,'#7d4a3b')+rect(40,140,48,120,'#ffe3a0')+rect(94,140,48,120,'#ffe3a0')+path('M235,150L310,196V300L235,300Z','#7d4a3b')+path('M345,214L390,244V304L345,312Z','#7d4a3b')
  +rect(1050,120,120,140,'#2c6468')+rect(1060,130,48,120,'#d7f3ee')+rect(1114,130,48,120,'#d7f3ee')+path('M965,150L890,196V300L965,300Z','#2c6468')+path('M855,214L810,244V304L855,312Z','#2c6468')
  +rect(20,430,130,110,'#3f8fc0')+rep(5,i=>line(`M${40+i*22},430q${R(-14,14)},-30 ${R(-20,20)},-${R(40,70)}`,'#3a8f5a',9))
  +line('M300,700V60M900,700V60','#59636b',15)+line('M300,84Q600,150 900,84M300,66Q600,120 900,66','#3a444b',3)
  +path('M306,168Q600,222 894,168Q900,240 892,312Q600,366 308,312Q300,240 306,168Z',YEL)+path('M700,205Q800,194 894,168Q900,240 892,312Q800,338 712,346Q690,280 700,205Z','#000','opacity=".08"')
  +`<path id="bn1" d="M330,232Q600,280 870,232" fill="none"/><path id="bn2" d="M330,288Q600,338 870,288" fill="none"/>`
  +['우리 동네에','난민이 웬 말이냐'].map((t,i)=>`<text font-family="Do Hyeon,sans-serif" font-size="54" fill="#cf2413"><textPath href="#bn${i+1}" startOffset="50%" text-anchor="middle">${t}</textPath></text>`).join('')
  +path('M400,470Q600,500 800,470L850,540Q600,580 350,540Z','#5a4a6a','opacity=".25"')
  +shade(690,500,32)+person(690,500,.74,{...nadim,mood:'sad',look:-4})+rect(712,440,22,32,'#fff','opacity=".95"')
  +shade(490,690,70)+person(490,686,1.42,{...danbi,skirt:1,mood:'sad',look:-9,step:6})+person(355,700,1.42,{hair:'tails',hc:'#5a3a26',top:'#8b5fa0',look:7,step:5})]},
ship(){return ['0 0 1200 700',sky(700,[0,'#0c1c33'],[.7,'#2c4a68'],[1,'#50708a'])+star(40)
  +path('M250,-20H1240V500H420Q300,240 250,-20Z','#15202e')+path('M250,-20H320Q370,260 480,500H420Q300,240 250,-20Z','#33475c')+path('M396,420H1240V500H430Z','#7b2a27')
  +rep(6,i=>circ(560+i*120,120,15,i%3?'#4a5f74':'#ffd87a'))+glow(560,120,110,'#ffd87a',.35)+glow(920,120,110,'#ffd87a',.35)
  +line('M430,60V-10M430,60Q420,280 330,500','#8596a6',4)
  +path('M820,500L1010,150H1050L880,500Z','#5f7285')+rep(12,i=>line(`M${830+i*16},${486-i*28}h46`,'#9db0c0',4))
  +rep(9,i=>g(862+i*17,474-i*32,.3,circ(0,-60,14,'#e6c3a4')+path('M-22,0Q-24,-46 0,-48Q24,-46 22,0Z',pick(['#d8d3c6','#8a94a0','#5d6673']))+circ(20,-44,17,'#c9b89a')))
  +rect(0,490,1200,210,'#9fb4c6')+path('M0,500Q300,480 600,500T1200,494V540H0Z','#dbe6ee')
  +rep(46,i=>{const r=Math.floor(i/16),x=(i%16)*78+R(-20,20)+r*24,y=530+r*32;return g(x,y,.44+r*.1,path('M-30,0Q-34,-78 0,-84Q34,-78 30,0Z',pick(['#e8e3d6','#6d7884','#4d5764','#a39a8c','#7e6a5c']))+circ(0,-100,20,pick(['#3a3030','#e8e3d6','#5f4a40']))+(i%2?path('M-34,-90Q-40,-140 -4,-134Q26,-126 20,-86Z','#c8b48c')+line('M-30,-108L18,-112',"#7d6646",4):''))})
  +path('M0,618Q300,592 640,612T1200,606V700H0Z','#f3f8fb')
  +rep(6,i=>ell(690+i*34,640+(i%2)*12,9,5,'#b4c8d6'))
  +shade(600,676,70)+person(600,674,1.42,{hair:'bob',top:'#e9e4d8',pants:'#5c5a66',skirt:1,scarf:RED,mood:'sad',look:-7,shoe:'#4a3b34',arms:[[-42,-46,-30,-20],[52,-70,74,-88]]})
  +person(745,684,1.75,{hair:'short',hc:'#241f20',back:1,top:'#59616d',pants:'#3b4049',legs:88,head:.82,shoe:'#2b2626',arms:[[-44,-46,-50,-8],[44,-50,30,-60]]})+path('M712,410Q706,340 770,342Q836,346 822,420Q770,440 712,410Z','#cbb68c')+line('M714,388Q770,402 824,384M766,342V428','#7d6646',5)
  +snowfall(150)]},
storm(){const n=12;return ['0 0 1200 700',sky(700,[0,'#0b2230'],[.6,'#1d4a55'],[1,'#2b6265'])
  +path('M0,120Q200,60 420,120T820,90T1200,130V0H0Z','#081922')
  +town(300,10,['#1b3d49','#214853','#17343f'],['#10272f'],{lit:.02,glass:'#0e2630',valley:-.1})
  +path('M420,250H700L1080,700H120Z','#3f6f73')
  +rep(n,i=>{const t=i/n,k=t*t*.6+t*.4,y=250+k*450,l=420-k*300,r=700+k*380;return path(`M${l},${y}H${r}l${8+k*14},${8+k*20}H${l-8-k*14}Z`,'#28525a')+line(`M${l},${y}H${r}`,'#a9d8d4',2+k*3,'opacity=".7"')+rep(3,()=>line(`M${l+R(r-l)},${y+2}q4,10 -4,${10+k*22}`,'#d8f3ef',3,'opacity=".5"'))})
  +path('M0,120L330,230V330L60,700H0Z','#102d38')+path('M1200,60L790,220V320L1110,700H1200Z','#143540')
  +rect(1010,260,110,130,'#ffd97a')+glow(1060,330,230,'#ffd97a',.5)+line('M1065,260V390M1010,325H1120','#143540',7)
  +person(985,560,1.32,{hair:'short',hc:'#55565c',top:'#7a6b54',legs:80,head:.86,look:-8,mood:'open',arms:[[-50,-60,-84,-52],[36,-44,34,-14]]})
  +(()=>{const [d,f]=grad([[0,'#fff3bd',.85],[1,'#fff3bd',0]],'x1="0" y1="0" x2="1" y2="0"');return d+path('M482,560L860,400V700H760Z',f)})()
  +g(330,120,1,path('M0,30Q90,-60 180,10T380,-30Q360,60 400,120Q300,150 210,100T20,150Q40,90 0,30Z',YEL)+path('M180,10Q160,60 210,100Q160,84 110,104Q130,40 90,-14Q140,-22 180,10Z','#000','opacity=".14"')+`<text x="60" y="78" transform="rotate(-7 60 78)" font-family="Do Hyeon,sans-serif" font-size="50" fill="#cf2413" opacity=".85">난민이  웬 말</text>`+line('M0,30q-60,-10 -90,30M380,-30q50,-30 90,-10','#e8e3d6',4),-8)
  +shade(640,612,95)
  +lam(745,570)
  +g(640,612,1,person(26,-86,1.24,{...granny,mood:'sad',shut:1,rot:10,legs:36,armsBack:1,arms:[[-50,-50,-62,-24],[30,-40,20,-20]]})
     +person(0,0,1.62,{...yusuf,mood:'open',look:-7,rot:-5,step:9,arms:[[-46,-34,-14,-20],[46,-34,24,-10]]})
     +line('M44,-206Q-6,-196 -34,-166','#8f4a6b',21)+circ(-36,-164,11,'#f3c39f')+line('M52,-96Q80,-80 76,-46','#54506b',24)+rect(60,-66,32,46,'#f4f1e8','rx="6"')+line('M58,-54h36M58,-36h36',RED,4))
  +shade(300,682,60)+shade(420,694,60)
  +person(296,686,1.32,{...nadim,top:'#6b7d5c',look:8,mood:'open',arms:[[-34,-30,-4,-26],[36,-30,10,-20]]})+g(296,552,.36,path('M-30,40Q-34,-26 0,-30Q34,-26 30,40Z','#8d9bab')+circ(0,-34,24,'#5d7f86')+circ(-8,-38,6,'#f08a3c')+circ(-8,-38,3,'#111')+path('M-22,-34l-18,6l18,6Z','#444'))
  +person(425,692,1.36,{...danbi,top:YEL,look:8,mood:'open',arms:[[-36,-40,-20,-16],[50,-50,34,-56]]})+g(476,564,1,rect(-24,-10,40,20,'#d63c2f','rx="4"')+path('M14,-15H28V15H14Z','#e8edf0'),-14)
  +rep(130,()=>{const x=R(-60,1240),y=R(-30,700),l=R(24,74);return line(`M${x.toFixed(0)},${y.toFixed(0)}l${(-l*.5).toFixed(0)},${l.toFixed(0)}`,'#d8f3ef',R(1,3).toFixed(1),'opacity=".42"')})]},
notebook(){const nm=[['단비','دانبي'],['도현','دوهيون'],['서연','سويون'],['민재','مينجاي']];
  return ['0 0 1200 700',rect(0,0,1200,700,'#e6a765')+rep(9,i=>line(`M0,${40+i*84}Q400,${20+i*84+R(30)} 700,${44+i*84}T1200,${36+i*84}`,'#c98746',3,'opacity=".5"'))+path('M860,0H1200V700H1080Z','#fff0c0','opacity=".35"')
  +g(600,350,1,path('M-345,-222H345V252H-345Z','#8a4c22','opacity=".35" transform="translate(14 18)"')+rect(-348,-232,696,470,'#17586b','rx="8"')+path('M-336,-220Q-170,-240 0,-214V226Q-170,204 -336,224Z','#fff')+path('M336,-220Q170,-240 0,-214V226Q170,204 336,224Z','#fff')+path('M-60,-222L0,-214V226L-60,216Z','#17586b','opacity=".12"')
   +rep(9,i=>line(`M-316,${-160+i*42}Q-160,${-174+i*42} -14,${-154+i*42}M316,${-160+i*42}Q160,${-174+i*42} 14,${-154+i*42}`,'#a9cfe0',2))
   +line('M0,-204V218',RED,4,'stroke-dasharray="15 11"')
   +nm.map(([k,a],i)=>`<text x="-180" y="${-108+i*84}" text-anchor="middle" font-family="Gaegu,cursive" font-weight="700" font-size="62" fill="#1d3a6b">${k}</text><text x="170" y="${-112+i*84}" text-anchor="middle" direction="rtl" font-family="Aref Ruqaa,serif" font-size="60" fill="#8a2d1f">${a}</text>`).join(''),-3)
  +g(1010,470,1,rect(-14,-150,28,220,YEL)+rect(4,-150,10,220,'#000','opacity=".12"')+path('M-14,70L0,108L14,70Z','#f3d3a4')+path('M-5,94L0,108L5,94Z','#222')+rect(-14,-176,28,28,'#f7a6b8'),24)
  +[[160,150,RED],[205,196,'#63a87c'],[140,226,YEL],[1050,150,'#8b5fa0'],[1096,190,RED],[186,560,'#5d8fc4']].map(([x,y,c])=>ell(x+4,y+6,24,17,'#8a4c22','opacity=".35"')+ell(x,y,24,17,c)+ell(x-7,y-6,8,4,'#fff','opacity=".6"')).join('')
  +g(190,410,.8,path('M0,30Q30,-10 80,-30Q60,20 20,40Z','#fff')+line('M-10,50Q30,10 74,-26','#9aa7b3',3))
  +g(690,730,1,line('M40,60Q30,-10 -10,-66','#2f7f78',84)+path('M-50,-70Q-60,-130 -30,-142Q14,-150 32,-112Q40,-80 26,-58Q-14,-40 -50,-70Z','#e2a77d')+line('M-34,-132Q-54,-158 -48,-184M-14,-138Q-28,-168 -36,-186','#e2a77d',19)+line('M-66,-228L6,-96','#2b4c66',10)+path('M-72,-238l12,8l-8,6Z','#222'))]},
snow(){return ['0 0 1200 700',sky(700,[0,'#5f8fb5'],[.38,'#a9c6d8'],[.62,'#ffd9c2'],[.8,'#fff0dc'])+glow(330,330,240,'#fff4d6',.9)
  +rect(0,356,1200,120,'#244e66')+rect(0,356,1200,10,'#ffd9c2','opacity=".6"')+crane(170,372,.56,'#8c4a4e')+crane(1040,372,.66,'#8c4a4e')+boat(800,392,.4,'#122f42')
  +flock(620,170,420,96,34,['#fff','#fff','#5f7285','#eef4f8'],1.1,'#a9bccb')
  +town(440,10,['#e6d3cd','#b9d2d8','#f0dcc4'],['#fff'],{lit:.55,glass:'#58788c',valley:.05})
  +rail(500,'#fff','#8fb0c0')+rect(0,570,1200,130,'#e8f1f6')+path('M0,582Q300,566 600,580T1200,574V700H0Z','#fff')
  +tank(1010,600,2.1,'#3f8fc0')+path('M948,470Q1010,446 1072,470Q1076,484 1050,480Q1010,488 972,480Q946,486 948,470Z','#fff')+pigeon(976,466,.5)+pigeon(1050,466,.47,{c:'#fdfdfd',w:'#dfe6ec',plain:1,fx:-1})
  +snowfall(120)+flag(588,648,1.26,{r:-5})
  +[[180,48],[282,52],[405,44],[520,50],[690,50],[820,54]].map(([x,w])=>ell(x,648,w,9,'#7fa3b8','opacity=".5"')).join('')
  +person(180,646,1.25,{...yusuf,look:7,arms:[[-36,-40,-34,-10],[36,-70,18,-88]]})+person(285,648,1.18,{...lamia,look:7})
  +person(520,648,1.2,{...nadim,look:7,mood:'open',scarf:RED,arms:[[6,-30,54,-44],[46,-54,51,-76]]})
  +person(690,648,1.18,{...danbi,skirt:1,look:7,mood:'open',arms:[[-36,-40,-36,-14],[48,-84,62,-126]]})
  +person(405,650,1.05,{...yasmin,look:4,mood:'open',arms:[[-48,-76,-56,-122],[48,-76,56,-122]]})
  +person(815,648,1.16,{...granny,scarf:YEL,look:7,arms:[[-36,-40,-32,-12],[42,-40,44,-24]]})+line('M867,568V646','#6b4a34',8)
  ]}
};

const S={
pigeon(){return ['0 0 460 270',ell(230,238,150,14,'#17586b','opacity=".18"')+pigeon(238,236,1.62,{lift:1,thread:1})]},
machine(){return ['0 0 460 290',ell(230,268,200,13,'#17586b','opacity=".2"')+rect(36,232,388,32,'#a5693f')+rect(36,232,388,8,'#c98a58')
  +path('M76,232V206H384V232Z','#1f2a33')+path('M300,206V128Q300,112 282,112H146V168H112V92Q112,64 142,64H336Q366,64 366,94V206Z','#26343f')+path('M340,64Q366,66 366,94V206H340Z','#000','opacity=".25"')+path('M130,76H330','none','stroke="#fff" stroke-width="4" opacity=".25" stroke-linecap="round"')
  +`<text x="235" y="100" text-anchor="middle" font-family="Do Hyeon,sans-serif" font-size="24" fill="${YEL}">흥남수선</text>`
  +circ(384,120,40,'#3a4b58')+circ(384,120,27,'#26343f')+circ(384,120,7,YEL)+rect(122,168,14,18,'#9fb0bc')+line('M129,186V210','#dfe7ec',3)+rect(114,204,32,5,'#dfe7ec')
  +rect(252,34,26,30,RED,'rx="3"')+rect(247,28,36,7,'#e8c79a')+rect(247,60,36,6,'#e8c79a')+line('M256,42Q190,18 140,62Q118,110 129,190Q131,212 92,214T34,222Q10,240 22,268',RED,3)
  +path('M40,214Q90,198 160,212L176,232H30Z','#5d8fc4')+line('M52,221Q100,210 150,219',RED,2.5,'stroke-dasharray="7 5"')]},
pair(){return ['0 0 1200 300',line('M-10,210Q300,262 600,238T1210,200',RED,5)+pigeon(536,241,.95)+pigeon(698,235,.9,{c:'#fff',w:'#cfdde6',plain:1,fx:-1})]}
};

let k=11;
for(const el of document.querySelectorAll('[data-art],[data-spot]')){
  seed=(k+=97)*7919;
  const [vb,body]=(A[el.dataset.art]||S[el.dataset.spot])();
  el.innerHTML=`<svg viewBox="${vb}" preserveAspectRatio="xMidY${el.dataset.art==='cover'?'Max':'Mid'} slice" aria-hidden="true">${body}</svg>`;
}
function lam(x,y){return person(x,y,1.36,{...lamia,look:-8,mood:'open',arms:[[-46,-64,-66,-66],[40,-60,-40,-86]]})}

// 종이 결
const cv=document.createElement('canvas');cv.width=cv.height=180;const cx=cv.getContext('2d');
if(cx){const im=cx.createImageData(180,180);for(let i=0;i<im.data.length;i+=4){const v=200+Math.random()*55;im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=120}
  cx.putImageData(im,0,0);document.documentElement.style.setProperty('--grain',`url(${cv.toDataURL()})`)}

// 읽던 장 기억하기 (이 브라우저에만)
const store={get(){try{return localStorage.getItem('nadim-ch')}catch{return null}},set(v){try{localStorage.setItem('nadim-ch',v)}catch{}}};
const last=store.get(),re=document.getElementById('resume');
if(last&&/^c[2-8]$/.test(last)){re.href='#'+last;re.hidden=false}
const chapters=new IntersectionObserver(es=>es.forEach(e=>e.isIntersecting&&store.set(e.target.id)),{rootMargin:'-45% 0px -50% 0px'});
document.querySelectorAll('main section').forEach(s=>chapters.observe(s));
}

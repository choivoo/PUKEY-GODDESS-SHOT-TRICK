// multi-layer energy beam: white core, plasma sheath, braided filaments, streak turbulence, soft corona
uniform vec2 A,B; uniform vec3 col,hot; uniform float wA,wB,amp,head,tail; out vec4 o;
void main(){ vec2 p=uv*res; vec2 D=B-A; float L=max(length(D),1.); vec2 d=D/L, n=vec2(-d.y,d.x); vec2 q=p-A; float s=dot(q,d)/L, y=dot(q,n);
 float sc=clamp(s,0.,1.); float w=mix(wA,wB,sc); float env=smoothstep(0.,.12,s)*mix(1.,smoothstep(1.,.88,s),step(wB,wA*1.5));
 float u=s*L/(w*9.);
 float off=(fbm(vec3(u*1.1-t*7.,seed,t*1.3))-.5)*amp*w*env*2.6; float yy=y-off;
 float m=smoothstep(-.004,.006,s)*smoothstep(head,head-.03,s)*smoothstep(tail-.05,tail+.02,s);
 float over=max(max(-s,s-head),0.)*L; 
 float a=abs(yy)/w;
 float core=exp(-a*a*11.)*2.4; float sh=exp(-a*1.7)*(.45+1.1*fbm(vec3(u*2.2-t*13.,yy/w*1.3,seed+t)));
 float fil=0.; for(int i=0;i<4;i++){float fi=float(i); float ph=u*(1.1+.35*fi)-t*(5.+2.*fi)+fi*1.7+seed; float yo=sin(ph)*w*(.9+.45*fi)*env*(.4+n3(vec3(u*.8-t*3.,fi,seed))); fil+=exp(-abs(yy-yo)/(w*.10))*.8*n3(vec3(u*3.-t*14.,fi*5.,seed));}
 float cor=.16/(1.+a*a*.12)*exp(-a*.12);
 vec3 c=hot*core+col*(sh*1.5+fil*1.6+cor);
 float hd=head<.995?exp(-pow(length(p-(A+D*head))/(w*3.2),2.))*3.:0.;
 o=vec4(c*m+(hot*.6+col)*hd,1.); }

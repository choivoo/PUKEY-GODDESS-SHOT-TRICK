// translucent spell dome: fresnel rim, hex lattice, rotating rune ring, hit ripples
uniform vec2 C; uniform float R0,on,ang; uniform vec3 col,hot; uniform vec4 hit[6]; out vec4 o;
float hex(vec2 p){p=abs(p);return max(dot(p,normalize(vec2(1.,1.732))),p.x);}
void main(){ vec2 p=(uv*res-C)/R0; float r=length(p); float z=sqrt(max(1.-r*r,0.)); 
 float grow=smoothstep(r-.12,r+.12,on*1.25); float inb=smoothstep(1.,.992,r);
 float fr=pow(1.-z,2.6); vec3 N=vec3(p,z); 
 float n=fbm(vec3(p*2.4+vec2(t*.3,-t*.5),t*.5+seed)); float vein=pow(1.-abs(n*2.-1.),9.);
 vec2 sp=vec2(atan(N.x,N.z),asin(clamp(N.y,-1.,1.)))*7.; vec2 rr=vec2(1.,1.732),h=rr*.5; vec2 a=mod(sp,rr)-h,b=mod(sp-h,rr)-h; vec2 g=dot(a,a)<dot(b,b)?a:b; vec2 id=sp-g;
 float he=smoothstep(.40,.5,hex(g)); float tw=.25+.75*pow(n3(vec3(id*3.1,t*1.7+seed)),2.);
 float an=atan(p.y,p.x)+ang; float ring=0.; for(int i=0;i<3;i++){float R1=.93-.075*float(i); float dir=i==1?-1.:1.; float k=an*dir*(i==2?1.6:1.); 
   ring+=smoothstep(.008,.0,abs(r-R1))*.8; float cell=k*12.; float gl=n3(vec3(floor(cell)*7.3,float(i)*3.,1.)); ring+=smoothstep(.03,.0,abs(r-R1+.037))*step(.35,fract(cell))*step(.35,n3(vec3(fract(cell)*4.+floor(cell)*9.,(r-R1)*90.,gl*20.)))*.8; }
 float hits=0.; float hot2=0.; for(int i=0;i<6;i++){ if(hit[i].w>0.){ float d=length(uv*res-hit[i].xy)/R0; float ag=hit[i].z; float w=exp(-ag*2.6)*hit[i].w; hits+=w*exp(-pow((d-ag*1.1)*13.,2.))*2.; hits+=w*exp(-pow((d-ag*.7)*18.,2.)); hot2+=w*exp(-d*d*30.)*2.; he*=1.+w*exp(-d*d*6.)*9.; } }
 float e=fr*1.5+vein*.30*(.3+fr)+he*tw*(.05+.33*fr)+ring*.55*0.8+.015+hits*(.3+he);
 vec3 c=(col*e+hot*(pow(fr,3.)*1.1+hot2))*inb*grow; float rim=exp(-pow((r-1.)*26.,2.))*.9*on; c+=col*rim+hot*exp(-pow((r-1.)*90.,2.))*on; 
 float wave=exp(-pow((r-on*1.25)*14.,2.))*(1.-on)*3.*inb; o=vec4(c+hot*wave,clamp(e*.25,0.,.5)*inb*grow); }

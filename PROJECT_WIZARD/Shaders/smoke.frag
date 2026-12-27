// swirling volumetric-look smoke / fog. mode 0: ground fog, 1: vortex around C, 2: expanding puff
uniform vec2 C; uniform float R0,dens,mode,twist; uniform vec3 colA,colB; uniform vec2 L; uniform vec3 lcol; uniform float lrad; out vec4 o;
void main(){ vec2 px=uv*res; vec2 p=(px-C)/R0; float r=length(p); float mask;
 vec2 q=p; if(mode>.5){float a=twist/(r+.45)+t*.5*sign(twist); float c=cos(a),s=sin(a); q=mat2(c,-s,s,c)*p;}
 vec3 b=mode<.5?vec3(px.x/R0*1.2+t*.22,px.y/R0*2.6,t*.18+seed):vec3(q*1.7,t*.45+seed);
 vec3 w=vec3(fb3(b*1.3),fb3(b*1.3+5.2),fb3(b*1.1+9.)); float n=fbm(b+w*1.5); float n2=fb3(b+w*1.5+vec3(normalize(L-px+.01)*.12,0.));
 if(mode<.5) mask=smoothstep(-1.,.55,p.y); else if(mode<1.5) mask=smoothstep(1.25,.35,r)*smoothstep(.0,.3,r+.08); else mask=smoothstep(1.1,.2,r);
 float d=smoothstep(.34,.78,n*1.05+.12*mask)*mask*dens; d=clamp(d,0.,.97);
 float li=clamp((n-n2)*3.+.55,0.,1.6); float lg=1./(1.+pow(length(px-L)/lrad,2.)*3.);
 vec3 c=mix(colB,colA,clamp(n*1.3-.2,0.,1.))*(.45+.8*li)+lcol*lg*li*1.4; o=vec4(c*d,d); }

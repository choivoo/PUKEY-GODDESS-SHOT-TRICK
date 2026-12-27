// 3-D water sphere: rg refraction offset, b highlight, a coverage
uniform vec2 C; uniform float R0; uniform vec2 L; out vec4 o;
float hf(vec3 p){return fb3(p*1.6+vec3(0,t*.9,t*.6))+.35*n3(p*4.5-vec3(t*1.6));}
void main(){ vec2 p=(uv*res-C)/R0; float wob=(fb3(vec3(normalize(p+1e-4)*1.6,t*1.1+seed))-.5)*.34; float r=length(p)/(1.+wob); 
 if(r>1.){o=vec4(0,0,0,0);return;} float z=sqrt(1.-r*r); vec3 N=vec3(p/(1.+wob),z); vec3 q=N; float e=.03;
 vec3 g=vec3(hf(q+vec3(e,0,0))-hf(q-vec3(e,0,0)),hf(q+vec3(0,e,0))-hf(q-vec3(0,e,0)),hf(q+vec3(0,0,e))-hf(q-vec3(0,0,e)))/(2.*e); N=normalize(N-g*.26);
 vec3 l=normalize(vec3((L-C)/R0,1.1)); vec3 hv=normalize(l+vec3(0,0,1)); float sp=pow(max(dot(N,hv),0.),70.)*3.+pow(max(dot(N,normalize(vec3(-.5,-.8,.6))),0.),40.)*1.3; float fr=pow(1.-max(N.z,0.),2.2);
 float ca=pow(1.-abs(fbm(vec3(q.xy*3.-g.xy*.5,t*.8))*2.-1.),10.); 
 o=vec4(-N.xy*(.55+.4*(1.-z)),sp+fr*.75+ca*.45,smoothstep(1.,.965,r)); }

// raymarched rotating fire vortex; o0 = volume behind the wizard, o1 = in front of him
uniform vec2 C; uniform float R0,power,spin,flare,H; uniform vec3 tint; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
vec3 bb(float x){return vec3(1.,.24,.028)*x*.80+vec3(1.,.50,.10)*x*x*x*.7;}
void main(){ vec2 p=(uv*res-C)/R0; vec3 acc[2]; acc[0]=vec3(0);acc[1]=vec3(0); float tr[2]; tr[0]=1.;tr[1]=1.;
 const int N=30; float ds=5.6/float(N); float jit=h1(vec3(gl_FragCoord.xy,seed+fract(t)*91.));
 for(int i=0;i<N;i++){ float z=2.8-(float(i)+jit)*ds; float pr=1./(1.+z*.16); vec3 q=vec3(p.x/pr,(p.y)/pr+z*.32,z); 
  float r=length(q.xz), up=-q.y; float rad=1.+flare*up*.5+.12*sin(up*3.+t*2.); float a=atan(q.z,q.x);
  float tw=a+t*spin+up*1.5; vec3 nq=vec3(cos(tw)*r*2.1,up*2.0-t*4.2,sin(tw)*r*2.1);
  float n=fb3(nq+fbm(nq*1.6+t)*.95); float shell=exp(-pow((r-rad)*2.5,2.)); 
  float dn=shell*smoothstep(.60,.90,n+.08*shell)*smoothstep(H,H*.45,up)*smoothstep(-1.1,-.55,up)*power;
  int k=z>0.?0:1; float ab=dn*ds*3.2; acc[k]+=tr[k]*bb(clamp(dn*1.15,0.,1.3))*tint*ab*1.25; tr[k]*=exp(-ab*.9); }
 o0=vec4(acc[0],1.-tr[0]); o1=vec4(acc[1],1.-tr[1]); }

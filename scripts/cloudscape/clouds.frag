#version 300 es
precision highp float;
uniform vec2 R; uniform vec2 O; uniform float seed; uniform int alphaOnly;
uniform vec3 sunDir, sunCol, ambTop, ambBot, skyTop, skyMid, skyLow, haze; uniform float hz,expo,amb,tall, cover, camY, pitch, fov, sunGlow;
out vec4 o;
float h1(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
vec3 h3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453);}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float wor(vec3 x){vec3 i=floor(x),f=fract(x);float d=1.;for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int c=-1;c<=1;c++){vec3 g=vec3(a,b,c);vec3 r=g+h3(i+g)-f;d=min(d,dot(r,r));}return 1.-sqrt(d);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s/.94;}
// Cumulus: flat-ish bases, billowing tops made of round lumps on lumps.
float dens(vec3 p,bool fine){
 vec3 q=p+vec3(seed*13.7,0,seed*5.3);
 float big=fbm(vec3(q.x*.34,q.y*.12+seed,q.z*.34));
 float top=mix(-.7,tall,smoothstep(.5-cover*.3,.92-cover*.12,big));
 float hgt=(top-p.y);
 float base=smoothstep(-1.6,-.6,p.y);
 float d=min(hgt*.55,1.)*base;
 if(d<-.8)return 0.;
 vec3 w=q+.35*vec3(vn(q*1.1),vn(q*1.1+9.),vn(q*1.1+4.));
 float b=wor(w*.85)*.62+wor(w*1.9+3.)*.27;
 d+=(b-.52)*1.15;
 if(d<-.12)return 0.;
 b=wor(w*4.1+1.)*.6+wor(w*8.3)*.3;
 d+=(b-.45)*.32;
 if(fine)d+=(wor(w*17.)-.5)*.09+(vn(w*34.)-.5)*.05;
 return clamp(d*3.2,0.,1.);}
float light(vec3 p){float t=.06,s=0.;for(int i=0;i<9;i++){s+=dens(p+sunDir*t,false)*t*.55;t*=1.5;}return s;}
void main(){
 vec2 uv=((gl_FragCoord.xy+O)-.5*R)/R.x;
 vec3 rd=normalize(vec3(uv.x*fov,uv.y*fov+pitch,1.));vec3 ro=vec3(0,camY,0);
 float sd=max(dot(rd,sunDir),0.);
 float e=clamp(uv.y/(R.y/R.x)+.5,0.,1.);
 vec3 sky=mix(skyLow,skyMid,smoothstep(.15,.6,e));sky=mix(sky,skyTop,smoothstep(.55,1.,e));
 sky+=sunCol*sunGlow*(.22*pow(sd,6.)+.35*pow(sd,40.));
 float cir=fbm(vec3(rd.x*3./(abs(rd.y)+.35),rd.y*9.,seed+2.)*vec3(1.4,2.6,1.));
 sky=mix(sky,sky+.22*(sunCol*.5+.5),smoothstep(.52,.85,cir)*smoothstep(.0,.25,rd.y)*.7);
 float jt=h1(vec3(gl_FragCoord.xy+O,seed)+.5);float t=2.5+jt*.12;float T=1.;vec3 C=vec3(0);
 float ph=.55+1.6*pow(sd,7.)+.5*pow(sd,2.);
 for(int i=0;i<520;i++){
  vec3 p=ro+rd*t;float st=max(.022,t*.0045);
  if(p.y>4.6&&rd.y>0.)break;if(p.y>4.4){t+=max(.05,(p.y-4.4)/max(.02,-rd.y)*.98);continue;}if(p.y<-2.2&&rd.y<0.)break;if(t>60.||T<.012)break;
  float d=dens(p,t<14.);
  if(d>.004){float l=light(p);float sh=exp(-l*1.7)*.8+exp(-l*.45)*.16;float pow_=1.-.65*exp(-d*3.);
   float hh=clamp((p.y+1.2)/(tall+1.),0.,1.);
   vec3 c=sunCol*sh*ph*pow_*1.5+mix(ambBot,ambTop,hh)*amb*(.5+.6*hh);
   c=mix(c,haze,1.-exp(-max(0.,t-4.)*hz));
   float a=1.-exp(-d*st*7.5);C+=T*a*c;T*=1.-a;}
  else st*=2.;
  t+=st*(.75+.5*h1(vec3(gl_FragCoord.xy+O,float(i))));}
 C*=expo;C=C/(1.+max(vec3(0),C-0.8)*.7);
 float A=1.-T;
 if(alphaOnly==1){o=vec4(A>0.001?clamp(C/A,0.,1.):vec3(1),A);}
 else{o=vec4(clamp(C+sky*T,0.,1.),1);}
}

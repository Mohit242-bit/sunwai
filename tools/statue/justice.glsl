// Our own Lady Justice, sculpted in maths (signed distances, in metres, y up, she faces +z).
// Modelled on the Greek caryatids: a woman who is also a pillar. No scan and no bought model.
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
float ell(vec3 p,vec3 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/max(b,1e-5);}
float cap(vec3 p,vec3 a,vec3 b,float r,float s){vec3 q=p-a,d=b-a;float h=clamp(dot(q,d)/dot(d,d),0.,1.);return length(q-d*h)-mix(r,s,h);}
float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float tube(float x){return pow(abs(cos(x)),.62);}            // round ridges and sharp valleys, like carved cloth
float hash(float n){return fract(sin(n*91.7)*4375.5);}
float wob(float x){return sin(x)+.6*sin(x*2.3+1.7)+.35*sin(x*4.1+.6);}

const vec3 HEAD=vec3(0.,1.642,.022);
vec3 toHead(vec3 p){p-=HEAD;p.yz=rot(.13)*p.yz;p.xz=rot(-.10)*p.xz;return p*9.6;}

float head(vec3 p){
  vec3 q=toHead(p),m=vec3(abs(q.x),q.y,q.z);
  float d=ell(q-vec3(0,.25,-.12),vec3(.72,.86,.92));
  d=smin(d,ell(q-vec3(0,-.40,.19),vec3(.50,.68,.60)),.24);
  d=smin(d,length(q-vec3(0,-.92,.56))-.150,.30);
  d=smin(d,length(m-vec3(.33,-.24,.45))-.20,.30);
  d=smin(d,cap(m,vec3(.08,.20,.75),vec3(.40,.17,.58),.07,.06),.16);
  d=smax(d,-ell(m-vec3(.29,.01,.88),vec3(.19,.115,.17)),.13);
  float n=smin(cap(q,vec3(0,.22,.775),vec3(0,-.31,.985),.058,.066),length(m-vec3(.078,-.355,.865))-.050,.08);
  n=smin(n,length(q-vec3(0,-.335,.975))-.070,.08);
  d=smin(d,n,.13);
  // eyes: a plain ball with an upper and a lower lid
  vec3 e=m-vec3(.285,-.005,.60);
  float ball=smax(length(e)-.170,-(length(e-vec3(-.006,.004,.186))-.058),.012);   // with a carved pupil, as in Roman portraits
  float upper=max(length(e)-.198,-(e.y-.078+1.25*e.x*e.x)),lower=max(length(e)-.190,(e.y+.066-.8*e.x*e.x));
  d=smin(d,min(ball,min(smax(upper,-e.z-.02,.02),smax(lower,-e.z-.02,.02))),.018);
  // mouth
  float up=smin(ell(m-vec3(.060,-.592,.775),vec3(.125,.046,.085)),ell(q-vec3(0,-.604,.785),vec3(.10,.040,.08)),.05);
  float lo=ell(q-vec3(0,-.700,.755),vec3(.150,.060,.095));
  d=smin(d,up,.075);d=smin(d,lo,.08);
  d=smax(d,-cap(m,vec3(0,-.648,.890),vec3(.200,-.640,.765),.010,.007),.024);
  d=smax(d,-(length(q-vec3(0,-.80,.82))-.08),.10);
  // neck
  float nk=cap(q,vec3(0,-.75,-.20),vec3(0,-2.35,-.34),.40,.50);
  nk=smin(nk,cap(m,vec3(.38,-.62,-.18),vec3(.09,-1.80,.10),.08,.06),.24);
  d=smin(d,nk,.20);
  // hair: parted in the middle, combed back in waves to a knot
  float hs=ell(q-vec3(0,.30,-.20),vec3(.83,.93,1.0));
  float ph=(q.z*.95+m.x*.80+.055*sin(m.x*11.+q.z*5.))*11.;
  hs-=.030*tube(ph)+.014*tube(ph*2.1+.8);
  hs+=.05*exp(-m.x*m.x*420.)*smoothstep(-.6,.4,q.z);
  hs=smax(hs,-ell(q-vec3(0,-.22,1.02),vec3(.60,.92,.62)),.07);
  hs=smax(hs,-(q.y+.62+.35*q.z),.10);
  vec3 a=vec3(.05,1.02,.52),b=vec3(.60,.58,.52),c=vec3(.735,.02,.10),g=vec3(.50,-.38,-.62);
  float roll=min(min(cap(m,a,b,.10,.155),cap(m,b,c,.155,.18)),cap(m,c,g,.18,.15));
  float tw=(q.y*1.25-q.z*.7+m.x*.55+.05*sin(q.y*9.))*10.;
  roll-=.034*tube(tw)+.012*tube(tw*2.3);
  hs=smin(hs,roll,.05);
  vec3 k=q-vec3(0,-.02,-1.22);
  float kn=ell(k,vec3(.40,.37,.34))-.030*tube(atan(k.y,k.x)*3.5+length(k.xy)*9.);
  hs=smin(hs,kn,.06);
  d=smin(d,hs,.025);
  // a plain diadem
  float dia=abs(ell(q-vec3(0,.36,-.17),vec3(.90,1.00,1.03)))-.022;
  float rise=q.y-.66-.18*q.z;
  dia=smax(dia,abs(rise-.05-.10*exp(-m.x*m.x*5.))-.085-.10*exp(-m.x*m.x*5.),.02);
  dia=smax(dia,-(q.z+.25),.03);
  d=smin(d,dia,.012);
  return d/9.6;
}

float torso(vec3 p){
  float d=ell(p-vec3(0,1.265,-.004),vec3(.150,.190,.104));
  d=smin(d,ell(p-vec3(0,1.10,0),vec3(.124,.12,.094)),.05);
  d=smin(d,ell(p-vec3(-.008,.965,0),vec3(.172,.14,.128)),.07);
  d=smin(d,length(vec3(abs(p.x),p.yz)-vec3(.070,1.298,.076))-.055,.045);
  d=smin(d,cap(vec3(abs(p.x),p.yz),vec3(.0,1.445,-.012),vec3(.158,1.418,-.012),.046,.050),.07);
  d=smin(d,cap(p,vec3(0,1.44,-.016),vec3(0,1.52,-.010),.062,.05),.05);
  return d;
}

const vec3 SR=vec3(-.170,1.415,-.010),ER=vec3(-.335,1.285,.085),HR=vec3(-.420,1.500,.185);   // her right arm, holding the scales up
const vec3 SL=vec3(.172,1.412,-.012),EL=vec3(.262,1.130,.010),HL=vec3(.120,1.075,.225);       // her left arm, holding the file

float body(vec3 p){
  float th=atan(p.x,p.z);
  float t=torso(p);
  // ---- dress above the belt: soft U folds between the shoulders, then straight folds
  float U=length((p.xy-vec2(0.,1.60))*vec2(.86,1.));
  float front=smoothstep(-.02,.06,p.z);
  float up=smoothstep(1.20,1.30,p.y);
  float f1=mix(.0062*tube(th*13.+.5*wob(p.y*7.)),.0052*tube(U*104.+.6*wob(p.x*11.+1.))*(.55+.45*sin(U*31.+p.x*17.)),up*front);
  float dress=t-.007-f1;
  dress=smax(dress,-(length((p-vec3(0,1.535,.045))*vec3(1.,.95,.8))-.100),.018);   // the neckline
  // ---- skirt
  float y=clamp(p.y,0.,1.08),s=1.-y/1.08;
  float w=th+.16*sin(2.*th+1.3)+.07*sin(5.*th+.4)+.035*wob(y*3.4+th*1.5);
  vec3 kq=p-vec3(.088,.0,.0);
  float leg=cap(p,vec3(.080,.95,.030),vec3(.098,.545,.150),.088,.064);
  leg=smin(leg,cap(p,vec3(.098,.545,.150),vec3(.118,.09,.045),.064,.046),.03);
  float calm=smoothstep(.0,.075,leg);
  float amp=mix(.007,.036,pow(s,.85))*mix(.10,1.,calm);
  float rx=mix(.140,.235,smoothstep(0.,1.,s*1.02))+.030*sin(clamp(s*3.4,0.,3.14));
  float rz=mix(.104,.200,smoothstep(0.,1.,s))+.030*sin(clamp(s*3.4,0.,3.14));
  float n=tube(w*9.5)*.75+tube(w*21.+1.1)*.25;
  vec2 c=p.xz-vec2(.006,.004);
  float r=length(c),e=1./length(vec2(sin(th)/rx,cos(th)/rz));
  float skirt=(r-(e-.018+amp*n*1.25))*.80;
  float flare=.030*smoothstep(.10,.0,p.y);skirt-=flare*.6;
  skirt=smin(skirt,leg-.010-.0035*tube(p.y*26.+p.x*58.+wob(p.y*5.))*(.5+.5*sin(p.y*17.+p.x*20.)),.055);
  skirt=smax(skirt,p.y-1.085,.02);skirt=smax(skirt,-(p.y-.022-.010*n),.012);
  // ---- the overfold: cloth hanging from the belt to the hip, with a zigzag edge
  float z=abs(fract(w*3.1/3.14159+.13)-.5)*2.;
  float hem=.845+.050*z+.045*sin(th*1.+.5);
  float of=t-.019-.0125*tube(w*9.5+.4)-.030*smoothstep(1.06,.86,p.y);
  of=smax(of,hem-p.y,.010);of=smax(of,p.y-1.115,.03);
  float d=smin(dress,skirt,.012);
  d=smin(d,of,.006);
  // ---- belt
  float belt=smax(t-.020,abs(p.y-1.128-.006*sin(th*2.))-.013,.010);
  d=smin(d,belt,.004);
  // ---- mantle: from her left shoulder across the body to her right hip, and round the back
  vec2 dir=normalize(vec2(-.330,-.470)),nor=vec2(-dir.y,dir.x);
  float a1=dot(p.xy-vec2(.150,1.440),nor),along=dot(p.xy-vec2(.150,1.440),dir);
  if(p.z<0.)a1=a1*.9;
  a1+=.030*sin(along*5.2);
  float wd=.070+.030*smoothstep(.1,.55,along);
  float prof=sqrt(max(0.,1.-a1*a1/(wd*wd)));
  float man=t-.012-.034*prof-.0135*prof*tube(a1*92./(1.+along*.7)+.6*wob(along*6.))-.0035*prof*tube(a1*205.+1.3*wob(along*8.)+1.);
  man=smax(man,abs(a1)-wd,.012);man=smax(man,-(p.y-.93),.03);
  d=smin(d,man,.006);
  // ---- arms
  float ar=cap(p,SR,ER,.050,.040);ar=smin(ar,cap(p,ER,HR,.040,.026),.02);
  vec3 sm=mix(SR,ER,.52);
  float sl=cap(p,SR+vec3(.01,.0,0),mix(SR,ER,.86),.062,.066);
  sl=smin(sl,cap(p,sm+vec3(.02,-.02,-.01),sm+vec3(.035,-.125,-.015),.050,.030),.06);
  float ax=dot(p-SR,normalize(ER-SR));
  sl-=.0062*tube(ax*70.+p.z*44.+wob(p.y*12.)*.6)*(.55+.45*sin(ax*33.+p.z*30.));
  sl=smax(sl,ax-.178-.012*sin(atan(p.y-sm.y,p.z-sm.z)*3.),.010);
  ar=smin(ar,sl,.006);
  float al=cap(p,SL,EL,.050,.041);al=smin(al,cap(p,EL,HL,.041,.027),.025);
  float bl=cap(p,SL,mix(SL,EL,.80),.064,.070)-.0062*tube(dot(p-SL,normalize(EL-SL))*64.+p.x*52.+p.z*20.+wob(p.y*9.)*.6)*(.55+.45*sin(p.y*37.+p.z*25.));
  al=smin(al,bl,.010);
  // the mantle's free end falls from her left forearm
  vec3 q=p-vec3(.262,0.,.030);
  float fall=clamp((1.12-p.y)/.72,0.,1.);
  float an=atan(q.x,q.z);
  float zz=.440+.075*(1.-tube(an*2.75))+.035*clamp(q.z/.1,-1.,1.);
  float sh=ell(vec3(q.x-.012*fall,0.,q.z),vec3(.046+.022*fall,1.,.078+.030*fall))-.0;
  sh=length(vec2((q.x-.006*fall)/(.046+.020*fall),q.z/(.074+.026*fall)))-1.;sh*=.046;
  sh-=.0135*tube(an*5.5+wob(p.y*4.)*.35)*(.5+.7*fall);
  sh=smax(sh,p.y-1.150,.03);sh=smax(sh,zz-p.y,.012);
  al=smin(al,sh*.85,.012);
  d=smin(d,ar,.018);d=smin(d,al,.014);
  // ---- hands
  vec3 h=p-HR;h.xy=rot(.25)*h.xy;
  float fist=box(h-vec3(0,.020,0),vec3(.024,.030,.020),.016);
  for(int i=0;i<4;i++){float fy=.043-float(i)*.0165;fist=smin(fist,cap(h,vec3(-.020,fy,.016),vec3(.018,fy-.002,.026),.0088,.0082),.005);}
  fist=smin(fist,cap(h,vec3(.022,.018,.010),vec3(.006,.050,.028),.0095,.008),.006);
  d=smin(d,fist,.012);
  vec3 g=p-HL;
  float pl=box(g-vec3(-.012,-.002,.004),vec3(.034,.015,.028),.012);
  for(int i=0;i<4;i++){float fx=-.036+float(i)*.0165;pl=smin(pl,cap(g,vec3(fx,-.004,.024),vec3(fx-.004,.028,.047),.0088,.0074),.005);}
  d=smin(d,pl,.012);
  // ---- feet
  float ft=smin(cap(p,vec3(.125,.040,.10),vec3(.138,.022,.262),.036,.022),cap(p,vec3(-.075,.038,.08),vec3(-.088,.020,.236),.036,.022),.01);
  for(int i=0;i<5;i++){float k=float(i);ft=smin(ft,length(p-vec3(.116+k*.0125,.016,.282-k*k*.0022))-.0105,.006);ft=smin(ft,length(p-vec3(-.066-k*.0125,.016,.256-k*k*.0022))-.0105,.006);}
  d=smin(d,ft,.006);
  d=max(d,-p.y);
  return d;
}

export const vertex=`
attribute vec3 origin;
varying vec3 wPos, norm, record;
varying vec2 coord;
varying vec3 dyes;
void main(){
 vec4 local=vec4(position,1.);
 vec3 n=normal;
 dyes=vec3(1.);
 #ifdef USE_INSTANCING
  local=instanceMatrix*local;
  mat3 m=mat3(instanceMatrix);
  n=m*(n/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
 #endif
 #ifdef USE_INSTANCING_COLOR
  dyes=instanceColor;
 #endif
 wPos=(modelMatrix*local).xyz;
 norm=normalize((vec4(normalMatrix*n,0.)*viewMatrix).xyz);
 coord=uv;
 record=origin;
 gl_Position=projectionMatrix*viewMatrix*vec4(wPos,1.);
}`

export const surface=`
varying vec3 wPos,norm,record,dyes;
varying vec2 coord;
uniform sampler2D pulpPhoto,sunInk,sunMap,zest,grain,cells,sticker,canopy;
uniform mat4 sunMatrix;
uniform vec3 sun;
uniform vec4 fruits[6];
uniform int fruitCount;
uniform sampler2D oak,garden;
uniform vec3 focal;
uniform vec2 viewSize;
uniform float action,studio,variant,wetness;
const float pi=3.14159265359;
float sat(float v){return clamp(v,0.,1.);}
float sq(float v){return v*v;}
float rng(vec2 p){return fract(52.982*.999*fract(dot(p,vec2(.06711056,.00583715))));}
vec2 spin(vec2 p){return mat2(-.73737,.67549,-.67549,-.73737)*p;}
vec3 environment(vec3 d,float level){
 vec2 uv=vec2(atan(d.x,-d.z)/(2.*pi)+.012,.5-asin(clamp(d.y,-1.,1.))/pi);
 vec3 c=textureLod(garden,uv,level).rgb;
 return c*vec3(1.09,1.04,.94);
}
float leaves(vec3 p){
 vec2 uv=.5+(p.xz-sun.xz*p.y/sun.y)*vec2(.093,.116)+vec2(.05,-.059);
 float edge=smoothstep(.096,.42,length(uv-.5));
 return 1.-(1.-textureLod(canopy,uv,4.27).r)*(.26+.58*edge)*(studio==1.?.22:1.);
}
float floorLight(vec3 p){
 vec2 uv=(sunMatrix*vec4(p,1.)).xy*.5+.5;
 if(max(abs(uv.x-.5),abs(uv.y-.5))>.498)return 1.;
 float softness=studio==1.?1.92:1.;
 float pen=0.;
 if(action>.5)return 1.-textureLod(sunInk,uv,3.126+softness).r;
 vec2 d=vec2(.714,.70);
 float z=(sunMatrix*vec4(p,1.)).z*.5+.5;
 float nearGap=clamp((z-texture2D(sunMap,uv).r)*20.,0.,1.75);
 float size=.0034+.0097*min(1.1,nearGap);
 float centre=textureLod(sunInk,uv,4.2).r;
 float wide=textureLod(sunInk,uv,5.6).r;
 if(wide<.001&&centre<.001)return 1.;
 size=mix(.0138,size,smoothstep(.64,.99,centre))*softness;
 for(int i=0;i<10;i++){
  float s=(float(i)+.5)*.1;
  pen+=textureLod(sunInk,uv+d*sqrt(s)*size,log2(max(1.,size*790.))).r;
  d=spin(d);
 }
 return 1.-sat(pen*.084+centre*.09+wide*.07);
}
float shadow(vec3 p,vec3 n,float bias){
 vec3 tc=(sunMatrix*vec4(p+n*bias,1.)).xyz*.5+.5;
 if(max(abs(tc.x-.5),abs(tc.y-.5))>.496)return 1.;
 float block=0.,count=0.;
 if(action>.5){
  vec2 s=vec2(.0016,.00083);
  float mask=texture2D(sunMap,tc.xy).r+.00062<tc.z?.34:0.;
  mask+=texture2D(sunMap,tc.xy+s).r+.00091<tc.z?.22:0.;
  mask+=texture2D(sunMap,tc.xy-s.yx).r+.00091<tc.z?.22:0.;
  mask+=texture2D(sunMap,tc.xy+vec2(-s.y,s.x)).r+.00091<tc.z?.22:0.;
  return 1.-mask;
 }
 float angle=6.28*rng(gl_FragCoord.xy);
 vec2 d=vec2(cos(angle),sin(angle));
 for(int i=0;i<6;i++){
  float f=tc.z-texture2D(sunMap,tc.xy+d*(.00032+.0013*float(i))).r-.00042;
  if(f>0.){block+=f;count+=1.;}
  d=spin(d);
 }
 if(count<.5)return 1.;
 float gap=block/count*19.9;
 float radius=.00063+min(.033,gap*(studio==1.?.025:.0098));
 float occ=0.;
 for(int i=0;i<16;i++){
  vec2 u=d*sqrt((float(i)+.5)*.0625)*radius;
  float dz=tc.z-texture2D(sunMap,tc.xy+u).r;
  occ+=smoothstep(.00012,.00059,dz-length(u)*.45*(1.-max(0.,dot(n,sun))));
  d=spin(d);
 }
 return 1.-occ*.0625;
}
vec3 bump(vec3 n,vec2 grad){
 vec3 dx=dFdx(wPos),dy=dFdy(wPos),a=cross(dy,n),b=cross(n,dx);
 float det=dot(dx,a);
 return normalize(n-(a*grad.x+b*grad.y)*(sign(det)/max(abs(det),1e-10)));
}
vec3 raiseUV(vec3 n,vec2 uv,vec2 grad){
 return bump(n,vec2(dot(dFdx(uv),grad),dot(dFdy(uv),grad)));
}
vec4 tri(sampler2D tex,vec3 p,vec3 w){
 return texture2D(tex,p.yz)*w.x+texture2D(tex,p.zx)*w.y+texture2D(tex,p.xy)*w.z;
}
vec3 weights(vec3 p){
 vec3 a=p*p;a*=a;a*=a;
 return a/max(.00001,a.x+a.y+a.z);
}
vec3 grainBump(vec3 n,vec3 p,vec3 g){
 return bump(n,vec2(dot(dFdx(p),g),dot(dFdy(p),g)));
}
vec3 blendSurface(sampler2D tex,vec3 p,vec3 w,out vec4 values){
 vec4 x=texture2D(tex,p.yz),y=texture2D(tex,p.zx),z=texture2D(tex,p.xy);
 values=x*w.x+y*w.y+z*w.z;
 return vec3(0.,x.rg-.5)*w.x+vec3(y.g-.5,0.,y.r-.5)*w.y+vec3(z.rg-.5,0.)*w.z;
}
float glint(vec3 n,vec3 v,vec3 l,float power){
 return pow(sat(dot(normalize(l+v),n)),power);
}
vec3 orange(float pigment,float hue){
 vec3 c=vec3(1.,.465,.028)+vec3(.055,.122,.037)*hue;
 if(variant>1.5)c=mix(c,vec3(.57,.059,.022),sat(.58+pigment*.84));
 else if(variant>.5)c+=vec3(.0,.051,.016);
 return c;
}
void main(){
 vec3 n=normalize(norm);
 if(!gl_FrontFacing)n=-n;
 vec3 v=normalize(cameraPosition-wPos);
 float night=step(1.5,studio);
 vec3 key=normalize(vec3(-.74,1.,.64));
 vec3 side=normalize(vec3(.86,.64,-.51));
 vec2 screen=gl_FragCoord.xy/viewSize;
 #ifdef IS_GARDEN
 {
  vec3 dir=-v;
  dir.y+=.513;
  vec3 scene=environment(normalize(dir),1.6);
  scene=mix(vec3(.38,.47,.12),scene*vec3(1.186,1.263,.948),.94);
  gl_FragColor=vec4(scene*mix(vec3(1.),vec3(.132,.178,.255),night),1.);
  return;
 }
 #endif
 #if defined(IS_LINEN) || defined(IS_TOWEL) || defined(IS_CHINA) || defined(IS_HARVEST) || defined(IS_TUMBLER) || defined(IS_WATER)
 {
  vec2 p=wPos.xz;
  float day=leaves(wPos),fill=sat(n.y*.58+.45);
  vec4 grainVal=texture2D(grain,p*.14);
  vec3 albedo=vec3(.956,.918,.827);
  float crease=0.,shine=0.;
  float spec=glint(n,v,sun,75.);
  float b=length(p-vec2(3.96,-5.66)),d=length(p-vec2(-2.2,-5.65));
  float alpha=1.;
  vec3 tint=vec3(0.);
  #if defined(IS_LINEN) || defined(IS_TOWEL)
   float yarn=sin(p.x*125.)+cos(p.y*137.);
   albedo+=vec3(.036*(grainVal.r-.5)+.013*yarn);
   float shadow=exp(-sq(b/1.53))+.83*exp(-sq(d/.99));
   shadow+=.57*exp(-sq(length(p-vec2(5.47,-5.04))/2.03));
   vec2 rim=abs(p)-vec2(3.54,2.46);
   float dist=length(max(rim,0.))-.85;
   crease=.85*exp(-max(0.,dist)*3.25)+.85*shadow;
   vec2 rimShadow=abs(p-vec2(.48,.226))-vec2(3.54,2.46);
   float darkEdge=length(max(rimShadow,0.))-.824;
   crease+=.51*(1.-smoothstep(-.13,.263,darkEdge));
   #ifdef IS_TOWEL
    vec2 grid=abs(fract(coord*vec2(7.5,5.44))-.5);
    float band=min(grid.x,grid.y);
    float line=1.-smoothstep(.064,.094,band);
    line+=.84*(1.-smoothstep(.012,.036,abs(band-.152)));
    albedo=mix(vec3(.96,.945,.875),vec3(.079,.23,.463),sat(line));
    crease=.23*grainVal.g+shadow+.15*sat(1.-n.y);
   #endif
  #endif
  #ifdef IS_CHINA
   float h=wPos.y+.21;
   float ring=1.-smoothstep(.0,.016,abs(h-1.363));
   float stripe=1.-smoothstep(.017,.029,abs(h-1.236+.004*sin(coord.x*96.)));
   float k=abs(fract(coord.x*42.)-.5);
   float leafShape=length(vec2(k*2.9,(h-.917)*4.34));
   float petals=(1.-smoothstep(.87,.935,leafShape))*(.62+.38*cos(k*17.));
   float motif=(1.-smoothstep(.13,.21,length(vec2(k,(h-.917)*1.8))))+.33*petals;
   float line=1.-smoothstep(.01,.025,abs(h-.647));
   albedo=mix(vec3(.956,.941,.866),vec3(.052,.197,.409),sat(ring+stripe+motif+line));
   crease=.36*exp(-max(h,0.)*4.)+.24*sat(1.-b*.5);
   tint=environment(reflect(-v,n),2.)*.18;
   shine=spec*1.6;
  #endif
  #ifdef IS_HARVEST
   vec4 t=tri(zest,record*.5,weights(record));
   albedo=vec3(1.,.51,.035)+vec3(.097,.175,.064)*(t.a+t.b-1.2);
   crease=.67*sat(1.57-wPos.y)+.24*sat(.89-b);
   shine=spec*.25;
  #endif
  #if defined(IS_TUMBLER) || defined(IS_WATER)
   vec3 refl=reflect(-v,n);
   float rim=pow(1.-sat(dot(v,n)),2.);
   vec3 env=environment(refl,1.3);
   float caustic=pow(abs(sin(coord.x*38.+.25*sin(wPos.y*3.))),6.);
   albedo=mix(vec3(.9,.969,.988),env,.68);
   tint=vec3(.18,.22,.21)+env*env*env*.33;
   shine=spec*1.7+caustic*.21+pow(sat(dot(normalize(refl),key)),28.)*.55;
   alpha=sat(.18+.64*rim+shine+sat(abs(n.y)-.23));
   #ifdef IS_WATER
    albedo=mix(vec3(.151,.321,.25),env,.52);
    tint*=.71;alpha=.67;
   #endif
  #endif
  vec3 ambient=vec3(.245,.261,.304)+vec3(.146,.154,.163)*fill;
  vec3 light=vec3(.98,.901,.715)*day*sat((dot(n,sun)+.23)/1.23);
  vec3 result=(albedo*sqrt(ambient+light)+tint+shine)*(1.-min(.83,crease*.76));
  gl_FragColor=vec4(result*mix(vec3(1.),vec3(.229,.239,.303),night),alpha);
  return;
 }
 #endif
 #ifdef IS_TABLE
 {
  vec2 t=wPos.xz;
  vec2 sideUV=t.yx+vec2(.036,-.018)*wPos.y;
  vec2 uv=vec2(sideUV.x-.032*sideUV.y,sideUV.y+.032*sideUV.x)*vec2(.115,.083)+vec2(.374,.437);
  uv+=vec2(.36*abs(n.z),.11*abs(n.x))*wPos.y;
  float defocus=smoothstep(.72,4.42,abs(t.y-focal.z));
  vec3 rings=texture2D(oak,uv,defocus*2.76).rgb;
  vec4 small=texture2D(grain,uv*vec2(1.64,.49),defocus*2.2);
  vec4 dust=texture2D(grain,t*.647,defocus*1.72);
  float lum=dot(rings,vec3(.3,.55,.15));
  float detail=.053*(small.g-.5)+.026*(dust.g-.5)+.024*(small.b-.47);
  detail-=.087*smoothstep(.85,1.,dust.r+small.g*.23);
  vec3 board=rings*vec3(1.27,1.22,1.096)+vec3(.048,.03,.008)+vec3(.43,.468,.376)*(lum-.51)+detail;
  board*=1.-.098*abs(n.x);
  float mask=floorLight(wPos);
  float shade=leaves(wPos);
  vec2 rim=abs(t)-vec2(3.54,2.46);
  float dist=length(max(rim,0.))+min(max(rim.x,rim.y),0.)-.72;
  float groove=exp(-abs(dist+.102)*9.4);
  float wall=1.-smoothstep(.021,.4,4.26+t.x+.86*wPos.y);
  wall=max(wall,1.-smoothstep(.022,.215,3.18+t.y+.38*wPos.y));
  wall*=1.-smoothstep(.06,.35,wPos.y);
  float ao=1.-.243*groove;
  vec3 warm=vec3(0.);
  for(int j=0;j<6;j++){
   if(j>=fruitCount)break;
   vec4 o=fruits[j];
   float h=max(.0,o.y-o.w);
   float r=length(t-o.xz)/max(.01,o.w);
   float strength=exp(-h*2.97);
   float core=exp(-r*r*3.45);
   float spread=exp(-r*r*.983);
   float edge=exp(-sq(r-.72)*4.92);
   ao*=1.-(.633*core+.372*spread)*strength;
   warm+=vec3(.235,.051,-.047)*edge*strength;
  }
  float keyLight=sat(dot(n,sun)*1.22)*mask*(1.-wall)*shade;
  float hemi=sat(.46+.54*n.y);
  vec3 sky=mix(vec3(.25,.201,.169),vec3(.372,.409,.487),hemi);
  vec3 sunlight=vec3(1.24,1.16,1.015)*keyLight;
  if(studio==1.){board=mix(board,vec3(lum+.268),.54);sky=vec3(.55,.6,.67);sunlight=vec3(.88)*keyLight;}
  if(night>.5){sky*=vec3(.25,.237,.238);sunlight*=vec3(.614,.441,.31)*(1.-smoothstep(1.,6.5,length(t)));}
  float high=glint(n,v,sun,44.)+glint(n,v,key,19.)*.3;
  float fres=pow(1.-sat(dot(n,v)),4.);
  float sheen=(.043+fres*.084)*(.78+(small.r-.5)*.24);
  vec3 glaze=vec3(1.,.949,.854)*(high*.27*keyLight+sheen*(.66+.34*shade))*(1.-.7*night);
  vec3 c=board*sqrt(sky+sunlight)+glaze+warm*(1.-night*.46);
  c*=ao;
  c*=1.-.116*smoothstep(.37,.84,length(screen-.5));
  gl_FragColor=vec4(c,1.);
  return;
 }
 #endif
 #ifdef IS_CONTACT
  float a=length(coord-.5)*2.;
  gl_FragColor=vec4(.128,.065,.016,dyes.r*pow(max(0.,1.-a*a),2.));return;
 #endif
 vec3 base=vec3(.99,.48,.015);
 vec3 macroN=n;
 float shine=.25,polish=49.,wrap=.16,ao=1.,translucent=0.,alpha=1.;
 float fine=0.;
 #ifdef IS_SKIN
  vec3 d=normalize(record);
  vec3 w=weights(d);
  vec4 pores;
  vec3 grad=blendSurface(zest,record*.418+.46,w,pores);
  vec4 g=tri(grain,record*.315+.276,w);
  vec4 sm=tri(grain,record*1.38+.25,w);
  float valley=pores.b-.665;
  float mottling=pores.a-.5;
  float socket=smoothstep(.93,.9994,d.y);
  float brown=smoothstep(.75,1.,1.-pores.b)*smoothstep(.02,.46,.54-pores.a);
  float slope=smoothstep(-.4,.91,d.y);
  float hue=mottling*.88+(g.r-.49)*.84+(sm.r-.5)*.29+valley*.72+.36*slope-.16;
  base=vec3(1.033,.448,.008)+vec3(.084,.166,.046)*hue+vec3(.15,.16,.045)*valley;
  if(variant>.5)base+=vec3(.002,.052,.016);
  if(variant>1.5)base=mix(base,vec3(.72,.17,.025),smoothstep(.43,.88,g.r+sm.b*.22-.1)*.84);
  base=mix(base,vec3(.72,.64,.057),socket*.46);
  base*=1.-.47*brown;
  base+=.027*(g.b-.51)+.018*(sm.a-.5);
  float smallPit=smoothstep(.995,1.,abs(d.y));
  ao*=1.-smallPit*.38;
  n=grainBump(n,record,grad*1.41);
  shine=.228+valley*.18+wetness*.148;
  polish=69.+wetness*47.;
  wrap=.24;
  fine=.165+wetness*.19;
  translucent=.11;
 #endif
 #if defined(IS_PITH) || defined(IS_EDGE) || defined(IS_FIBER)
  vec3 w=weights(normalize(record+vec3(.0001)));
  vec4 g=tri(grain,record*.84+.6,w);
  vec4 h=tri(grain,record*2.71,w);
  vec4 sponge=tri(grain,record*.405-.067,w);
  vec3 grad=(vec3(h.g,g.g,h.b)-.5)*1.12+(vec3(g.b,g.a,sponge.g)-.5)*.67;
  n=grainBump(n,record,grad);
  float lumps=(g.b-.45)*.49+(g.r-.5)*.23+(h.g-.48)*.36-.039;
  float foam=1.-smoothstep(.14,.43,g.g*.5+h.b*.5);
  lumps-=foam*.29+smoothstep(.59,.83,sponge.g*.47+g.b*.58)*.28;
  base=vec3(.969,.883,.739)+lumps*vec3(.31,.52,.67);
  ao=.81+(sponge.b-.46)*.24;
  #ifdef IS_EDGE
   float band=smoothstep(.71,.91,coord.y+g.b*.115-.057);
   float craters=smoothstep(.47,.86,g.b*.49+h.g*.38+h.b*.23);
   base+=vec3(.03,.045,.086)*(1.-craters);
   base=mix(base,vec3(.987,.491,.078),band);
   ao=(.66+.29*coord.y)*(1.-craters*.26);
   shine=.027;
   if(coord.x>.5){
    ao=.96;wrap=.54;
    base=mix(vec3(.992,.894,.685)+lumps*vec3(.183,.29,.45),vec3(.993,.504,.031),smoothstep(.875,.955,coord.y+(g.b-.5)*.064));
   }
  #endif
  #ifdef IS_FIBER
   base+=vec3(.036,.054,.107);
   ao=.98;
  #endif
  shine=.035;polish=12.;wrap=.39;translucent=.45;
 #endif
 #ifdef IS_STRAND
  float textureHeight=texture2D(grain,vec2(coord.x*.165,coord.y*.272)).g;
  base=mix(vec3(.941,.742,.453),vec3(1.,.959,.808),.54+coord.y*.46);
  base+=(textureHeight-.5)*vec3(.035,.082,.11);
  shine=.115;polish=42.;fine=.025;wrap=.4;translucent=.25;
  ao=.89+.08*coord.y;
 #endif
 #ifdef IS_LEAF
  float u=coord.x,vv=coord.y*2.-1.;
  vec4 g=texture2D(grain,coord*vec2(.91,.42)+.11);
  vec4 h=texture2D(grain,coord*vec2(.38,.148));
  float serration=sin(u*81.+sin(u*26.)*.45+vv*6.);
  float row=u*10.54-abs(vv)*(.75+.46*u)-vv*vv*.52+.32*sin(u*8.6)+.14*sin(vv*4.5)+step(0.,vv)*.37;
  float r=fract(row+.5)-.5;
  float mid=exp(-abs(vv)*67.)*(1.-.78*u);
  float vein=exp(-abs(r)*54.)*(1.-abs(vv)*.96);
  float ribs=smoothstep(.8,1.,g.b)*.26+.5*exp(-abs(fract(row*5.7+h.r*.6)-.5)*62.);
  float light=(h.r-.48)*.42+(g.b-.48)*.41+.24*u+.12*abs(vv)+.09*serration;
  base=mix(vec3(.105,.241,.021),vec3(.355,.531,.055),light+.28);
  base=mix(base,vec3(.72,.78,.235),mid*.8+vein*.37+ribs*.28);
  base=mix(base,vec3(.46,.51,.035),smoothstep(.975,1.,abs(vv))*.51);
  n=raiseUV(n,coord,vec2(.064*sin(r*6.28)+.24*(g.g-.5),.045*sign(vv)*mid+.065*(g.a-.5)));
  shine=.25;polish=86.;fine=.074;wrap=.14;translucent=.29;
 #endif
 #if defined(IS_CALYX) || defined(IS_STEM)
  vec4 g=texture2D(grain,coord*.52);
  float a=g.r+.48*g.g+.18*sin(coord.x*53.);
  base=mix(vec3(.164,.132,.011),vec3(.62,.54,.11),a*.82);
  #ifdef IS_STEM
   base=mix(vec3(.169,.071,.015),vec3(.72,.474,.211),a*.96);
  #endif
  n=raiseUV(n,coord,(g.gb-.5)*.029);
  shine=.055;ao=.89;
 #endif
 #ifdef IS_LABEL
  vec4 decal=texture2D(sticker,coord);
  base=gl_FrontFacing?decal.rgb:vec3(.947,.917,.834);
  shine=.14;polish=41.;
 #endif
 #ifdef IS_FLESH
  vec2 u=coord;
  vec4 a=texture2D(grain,u*vec2(.38,.66));
  vec4 b=texture2D(grain,u*vec2(.52,1.56)+.1);
  vec2 flow=vec2(u.x*.74,u.y*.51)+vec2(a.r*.011,b.b*.01);
  vec4 pulp=texture2D(cells,flow);
  float shell=smoothstep(.81,.985,record.x);
  float white=smoothstep(.375,.745,a.b*.56+b.r*.52+(b.g-.5)*.24);
  white=max(white,smoothstep(.67,.88,abs(u.y-.5)*1.8)*.96);
  white=clamp(white+record.z*.34+record.y*.16,0.,1.);
  float strand=texture2D(grain,u*vec2(.63,.077)+.02*a.r).b;
  white=sat(white*.72+smoothstep(.61,.849,strand)*.42);
  base=orange(a.r-.38,(pulp.b-.4)*1.72+(a.b-.48)*.93);
  float sideWhite=(1.-shell)*.48;
  white=mix(white*.39,white,shell);
  white=max(white,(1.-smoothstep(.08,.2,record.x))*.88);
  vec2 texel=vec2(.084+.396*(1.-record.x),.128+.456*u.y);
  vec3 flesh=texture2D(pulpPhoto,texel+vec2(a.r*.008,b.b*.012)).rgb;
  vec3 rindless=mix(flesh,base,.63)+vec3(.075,.034,.021);
  if(variant>1.5)rindless=mix(base,rindless,.25);
  base=mix(rindless,base,shell);
  base=mix(base,vec3(1.,.931,.79)+(b.g-.5)*.138,white);
  float film=.052+sideWhite*(.25+.29*strand)+.14*smoothstep(.69,.85,strand);
  base=mix(base,vec3(.993,.914,.78),film);
  n=raiseUV(n,flow,(pulp.rg-.5)*1.12+(b.gb-.5)*.086);
  shine=.32-.23*white;fine=.156*(1.-white);polish=83.;wrap=.44;translucent=.52;
  ao*=1.-.32*record.z;
 #endif
 #ifdef IS_CUT
  vec2 xy=coord*2.-1.;
  float radius=length(xy),angle=atan(xy.x,xy.y);
  vec4 g=texture2D(grain,coord);
  vec2 st=record.xy*vec2(1.71,1.58)+vec2(.07*g.r,.014*g.b);
  vec4 h=texture2D(cells,st);
  float f=abs(fract(angle*(10./6.283185)+.006*sin(radius*7.+angle*3.)+.005*(g.r-.5))-.5);
  float wall=1.-smoothstep(.002,.019,(.5-f)*radius+.016*(g.r-.52));
  float pith=max(wall,1.-smoothstep(.071,.151,radius+.046*(g.b-.51)));
  pith=max(pith,smoothstep(.853,.912,radius+g.r*.028));
  vec3 photo=texture2D(pulpPhoto,record.xy).rgb;
  vec3 fresh=vec3(.978,.464,.03)+vec3(.051,.28,.05)*(h.b-.5);
  fresh=mix(fresh,photo*vec3(1.09,.927,.65),.74);
  if(variant>1.5)fresh=mix(fresh,vec3(.65,.069,.018)+vec3(.25,.15,.17)*(photo.g-.41),.53+.42*smoothstep(.32,.68,g.r));
  if(variant==1.)fresh+=vec3(.018,.051,.003);
  base=mix(fresh,vec3(.982,.902,.689)+(g.g-.5)*.15,pith*.87);
  float pit=1.-smoothstep(.0,.049,radius+.065*(g.b-.5));
  base=mix(base,vec3(.77,.57,.327)+.52*(g.g-.5),pit*.75);
  vec2 grainScale=(h.rg-.5)*.51*(1.-pith)+.018*(g.gb-.5);
  n=raiseUV(n,st,grainScale);
  shine=.18-pith*.13;polish=132.;fine=.326*(1.-pith);wrap=.34;translucent=.22;
  ao=.935-.03*wall-.11*pit;
 #endif
 #if defined(IS_DROP) || defined(IS_DEW) || defined(IS_POOL)
  vec3 refl=reflect(-v,n);
  float rim=pow(1.-sat(dot(n,v)),2.5);
  float lamp=glint(n,v,normalize(vec3(-.52,.83,.62)),155.);
  float spot=glint(n,v,side,133.);
  float cap=pow(sat(dot(n,normalize(vec3(.35,-.65,.91)))),11.);
  vec3 ink=dyes;
  #ifdef IS_DEW
   ink=vec3(.80,.285,.022);
  #endif
  vec3 c=mix(ink*.76,vec3(1.,.95,.783),rim*.93+sat(refl.y)*.17);
  float light=lamp*2.4+spot*1.44+cap*.66;
  alpha=.38+.52*rim+light;
  #ifdef IS_POOL
   alpha=.67+rim*.27+light;
   c=mix(dyes,vec3(1.,.945,.768),rim*.64)*(.66+.34*shadow(wPos,n,.012));
  #endif
  #ifdef IS_DROP
   alpha=.79+light;
  #endif
  gl_FragColor=vec4(c+light,sat(alpha));
  return;
 #endif
 #ifdef IS_DUST
  gl_FragColor=vec4(dyes,.84);return;
 #endif
 float occ=shadow(wPos,macroN,.0048)*leaves(wPos);
 float hemi=sat(macroN.y*.5+.5);
 float lit=sat((dot(n,sun)+wrap)/(1.+wrap));
 float diffuse=sat((dot(n,key)+.26)/1.26);
 float contact=smoothstep(-.04,.45,wPos.y);
 float facing=sat(dot(n,v));
 float fresnel=pow(1.-facing,3.);
 float exposure=studio==1.?1.07:1.;
 vec3 ambient=mix(vec3(.291,.174,.081),vec3(.313,.354,.416),hemi);
 ambient*=1.-night*.49;
 vec3 irradiance=ambient+mix(vec3(.388,.375,.327),vec3(.24,.25,.29),night)*diffuse;
 irradiance+=vec3(.88,.841,.75)*lit*occ+vec3(.196,.207,.22)*sat(dot(n,side));
 irradiance+=translucent*vec3(.29,.156,.036)*(1.-lit)*(.32+.68*occ);
 float back=pow(sat(dot(-v,sun)*.6+.4),1.4);
 irradiance+=translucent*back*vec3(.52,.38,.145);
 float shadowing=ao*mix(.19,1.,contact);
 vec3 color=base*base*irradiance*exposure*shadowing;
 float tight=glint(n,v,key,polish)*.56+glint(n,v,sun,polish*1.74)*occ+glint(n,v,side,polish*.72)*.44;
 float broad=glint(n,v,key,10.)*.24+glint(n,v,sun,11.)*occ*.285;
 float gloss=glint(n,v,normalize(vec3(-.39,.74,.565)),420.)+glint(n,v,sun,521.)*occ;
 float reflected=(tight+broad)*shine+gloss*fine;
 #if defined(IS_SKIN) || defined(IS_CUT) || defined(IS_LEAF)
  vec3 env=environment(reflect(-v,n),2.96);
  color+=env*env*shine*(.085+.43*fresnel)*shadowing;
 #endif
 #ifdef IS_FLESH
  color*=vec3(.807,.763,.728);
 #endif
 #ifdef IS_CUT
  color*=vec3(.897,.834,.77);
  reflected*=.87;
 #endif
 #if defined(IS_PITH) || defined(IS_EDGE) || defined(IS_STRAND)
  color*=vec3(.81,.825,.858);
 #endif
 color+=vec3(1.,.977,.903)*reflected*shadowing*(.85+1.04*fresnel);
 color+=vec3(.38,.384,.393)*fresnel*(.14+.26*hemi)*shine;
 color+=base*vec3(.05,.018,.002)*sat(-macroN.y)*contact;
 gl_FragColor=vec4(sqrt(max(color,vec3(0.))),alpha);
}`

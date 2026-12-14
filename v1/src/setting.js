import {T,V,PI,TAU,sin,cos,sqrt,grid,geometry,random} from './math.js'
import {Shape,foliage} from './fruit.js'

export const tray={x:4.26,z:3.18,r:.72,height:.415}
function board(){
 const {x,z,r}=tray
 const levels=[
  [-.29,0],[-.18,0],[-.145,.002],[-.118,.007],[-.083,.019],[-.056,.04],[-.035,.069],[-.021,.106],[-.016,.14],
  [.007,.344],[.017,.371],[.033,.392],[.052,.406],[.081,.414],[.104,.415],[.123,.409],[.148,.392],[.163,.37],
  [.171,.344],[.166,-.136],[.158,-.164],[.135,-.185],[.089,-.203],[.033,-.211]
 ]
 const pos=[],uv=[],indices=[],N=28,ring=4*(N+1)
 const corners=[[1,1],[-1,1],[-1,-1],[1,-1]]
 for(let j=0;j<levels.length;j++){
  const [offset,height]=levels[j]
  for(let k=0;k<4;k++){
   const [u,v]=corners[k]
   for(let i=0;i<=N;i++){
    const th=(k+i/N)*PI/2
    pos.push((x-r)*u+(r+offset)*cos(th),height,(z-r)*v+(r+offset)*sin(th))
    uv.push(offset,j/levels.length)
    const a=pos.length/3-1,b=j*ring+(a+1)%ring
    if(!j)indices.push(ring*levels.length,b,a)
    else indices.push(a-ring,b-ring,b,a-ring,b,a)
   }
  }
 }
 pos.push(0,0,0);uv.push(-1,0)
 const geo=geometry(pos,indices,null,uv)
 return geo
}

function add(scene,g,m,x=0,y=0,z=0){
 const o=new T.Mesh(g,m)
 o.position.set(x,y,z);scene.add(o)
 return o
}

function turned(scene,mat,profile,x,y,z){
 const p=profile.map(([x,y])=>new T.Vector2(x,y))
 return add(scene,new T.LatheGeometry(p,112),mat,x,y,z)
}

function stillLife(scene,mat){
 const bowlX=3.96,bowlZ=-5.66
 const bowl=[[.03,.044],[.87,.044],[.91,0],[1.02,0],[1.045,.082],[1.08,.12],[1.33,.23],[1.51,.34],[1.67,.51],[1.84,.79],[1.98,1.15],[2.015,1.29],[2.01,1.36],[1.99,1.39],[1.955,1.39],[1.93,1.37],[1.88,1.2],[1.65,.67],[1.43,.44],[1.28,.35],[.91,.24],[0,.24]]
 turned(scene,mat('CHINA'),bowl,bowlX,-.21,bowlZ)
 const rng=random(12)
 const group=new T.Group()
 for(const [x,y,z,rad] of [[-.87,.99,-.29,.89],[.72,1.07,-.52,.98],[.14,1.13,.91,.89],[-.07,2.21,-.19,.88]]){
  const fruit=new T.Group(),shape=new Shape(0,213+Math.trunc(1200*rng()))
  const geo=grid(52,36,(u,v)=>{
   const a=u*TAU,t=PI*(v-.5)
   const d=new V(sin(a)*cos(t),sin(t),cos(a)*cos(t))
   const p=shape.at(d)
   p.rest=d;return p
  })
  add(fruit,geo,mat('HARVEST'))
  const sprig=foliage(shape,mat)
  fruit.add(sprig.root)
  fruit.rotation.set(.65*rng(),TAU*rng(),.86*(rng()-.5))
  fruit.scale.setScalar(rad)
  fruit.position.set(bowlX+x,y,bowlZ+z)
  group.add(fruit)
 }
 scene.add(group)
 const cloth=grid(116,84,(u,v)=>{
  const a=8*u+.52*sin(v*8.)+.16*cos(11*u+5*v)
  const b=13*v+.63*sin(11*u)
  const h=.14+.083*sin(a*3.1)+.055*cos(b)+.03*sin(a*2.7+b+.5)+.028*cos(17.*a+v)
  return new V(5.88*(u-.5)+.04*sin(7*v),h+.24*v+.14*sin(PI*v),4.3*(v-.5)+.057*sin(u*11))
 },true)
 const napkin=add(scene,cloth,mat('TOWEL'),-4.9,-.185,-5.24)
 napkin.rotation.y=.265
 for(let j=0;j<2;j++){
  const layer=napkin.clone()
  layer.position.y-=.14+.073*j
  layer.position.x+=.048-j*.066
  layer.rotation.y+=.028*(j+1)
  scene.add(layer)
 }
 const glass=[[.001,0],[.752,0],[.81,.027],[.838,.1],[.849,.33],[.963,2.76],[.958,2.795],[.932,2.803],[.921,2.78],[.91,2.53],[.794,.32],[.768,.233],[.702,.203],[.001,.203]]
 turned(scene,mat('TUMBLER'),glass,-2.2,-.208,-5.65)
 const water=[[.012,.23],[.776,.23],[.84,1.39],[.83,1.401],[.012,1.401]]
 turned(scene,mat('WATER'),water,-2.2,-.208,-5.65)
 return group.children
}

const lensVertex=`
varying vec2 vUV;
void main(){
 vUV=uv;
 gl_Position=vec4(position.xy,1.,1.);
}`
const lensFragment=`
varying vec2 vUV;
uniform sampler2D frame;
uniform vec2 radius;
void main(){
 vec2 d=vec2(1.,0.);
 vec3 c=vec3(0.);
 float sum=0.;
 for(int i=0;i<16;i++){
  vec2 offset=radius*d*sqrt((float(i)+.5)/16.);
  vec3 pixel=textureLod(frame,vUV+offset,1.58).rgb;
  float weight=1.+1.8*pow(max(pixel.r,max(pixel.g,pixel.b)),5.);
  c+=weight*pixel*pixel;
  sum+=weight;
  d=mat2(-.73737,.67549,-.67549,-.73737)*d;
 }
 gl_FragColor=vec4(sqrt(c/sum),1.);
}`
export class Setting {
 constructor(stage){
  const mat=k=>stage.material(k)
  const background=this.background=new T.Scene()
  this.stage=stage
  this.dirty=true
  this.target=new T.WebGLRenderTarget(1,1,{minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true})
  const radius=this.radius=new T.Vector2()
  const lens=new T.ShaderMaterial({uniforms:{frame:{value:this.target.texture},radius:{value:radius}},
   vertexShader:lensVertex,fragmentShader:lensFragment,depthWrite:false,depthTest:true})
  const back=add(stage.scene,new T.PlaneGeometry(2,2),lens)
  back.frustumCulled=false;back.renderOrder=1000
  this.base=add(stage.scene,board(),mat('TABLE'))
  this.sky=add(background,new T.SphereGeometry(28,36,24),mat('GARDEN'))
  const linen=add(background,new T.PlaneGeometry(22,16),mat('LINEN'),0,-.214,.76)
  linen.rotation.x=-PI/2
  this.harvest=stillLife(background,mat)
  this.bowl=[]
  background.traverse(o=>{if(o.isMesh&&(o.material===mat('CHINA')||o.material===mat('HARVEST')))this.bowl.push(o)})
 }
 serve(amount){
  if(this.amount===amount)return
  this.amount=amount
  for(let i=0;i<this.harvest.length;i++)this.harvest[i].visible=i<5-amount
  this.dirty=true
 }
 pick(){
  const o=this.harvest[Math.max(0,4-Math.max(1,this.amount))]
  return {point:o.position.clone(),rotation:o.quaternion.clone(),size:o.scale.x}
 }
 paint(){
  if(!this.dirty)return
  const {w,h,aspect,camera,renderer,worldH}=this.stage
  const scale=Math.min(1,1016/Math.max(w,h))
  this.target.setSize(Math.round(w*scale),Math.round(h*scale))
  const aperture=.033/Math.max(2.2,worldH)
  this.radius.set(aperture/aspect,aperture)
  this.sky.position.copy(camera.position)
  renderer.setRenderTarget(this.target)
  renderer.render(this.background,camera)
  this.dirty=false
 }
}

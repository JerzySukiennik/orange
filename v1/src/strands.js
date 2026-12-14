import {T,V,PI,TAU,min,max,sin,cos,sqrt,abs,mix,smooth,clamp,random,mesh,disposeTree} from './math.js'

const a=new V(),b=new V(),up=new V(),across=new V(),point=new V(),tangent=new V(),lever=new V()
const w1=new V(),w2=new V(),w3=new V(),w4=new V()

export class Filaments {
 constructor(rings,sides=5){
  this.capacity=rings;this.sides=sides
  this.geo=new T.BufferGeometry()
  this.pos=new Float32Array(rings*sides*3)
  this.norm=new Float32Array(this.pos.length)
  this.uv=new Float32Array(rings*sides*2)
  this.ind=new (rings*sides<65536?Uint16Array:Uint32Array)(rings*sides*6)
  this.cs=[];this.sn=[]
  for(let i=0;i<sides;i++){this.cs.push(cos(i*TAU/sides));this.sn.push(sin(i*TAU/sides))}
  for(const [key,data,size] of [['position',this.pos,3],['normal',this.norm,3],['uv',this.uv,2]]){
   this.geo.setAttribute(key,new T.BufferAttribute(data,size).setUsage(T.DynamicDrawUsage))
  }
  this.geo.setIndex(new T.BufferAttribute(this.ind,1).setUsage(T.DynamicDrawUsage))
  this.reset()
 }
 reset(){this.rings=0;this.length=0}
 ring(p,axis,normal,width,flat,progress,tone){
  if(this.rings===this.capacity)return
  const side=this.sides,first=this.rings*side
  this.rings++
  across.crossVectors(axis,normal)
  if(across.lengthSq()<1e-8)across.set(1,0,0).cross(axis)
  if(across.lengthSq()<1e-8)across.set(0,0,1)
  across.normalize()
  up.crossVectors(axis,across).normalize()
  for(let i=0;i<side;i++){
   const j=first+i,x=this.cs[i],y=this.sn[i]
   w1.copy(across).multiplyScalar(x).addScaledVector(up,y*flat)
   w2.copy(p).addScaledVector(w1,width).toArray(this.pos,3*j)
   w1.copy(across).multiplyScalar(x*flat).addScaledVector(up,y).normalize().toArray(this.norm,3*j)
   this.uv[j*2]=progress;this.uv[j*2+1]=tone
   if(progress>0){
    const k=first+(i+1)%side
    const l=this.length,I=this.ind
    I[l]=j-side;I[l+1]=k-side;I[l+2]=j
    I[l+3]=j;I[l+4]=k-side;I[l+5]=k
    this.length+=6
   }
  }
 }
 path(pts,radial,radius,tone=.7,flat=.78){
  for(let i=0;i<pts.length;i++){
   tangent.subVectors(pts[min(i+1,pts.length-1)],pts[max(i-1,0)]).normalize()
   this.ring(pts[i],tangent,radial[i],radius[i],flat,i/(pts.length-1),tone)
  }
 }
 finish(){
  const g=this.geo
  g.setDrawRange(0,this.length)
  for(const att of [g.attributes.position,g.attributes.normal,g.attributes.uv,g.index]){
   att.clearUpdateRanges()
   att.addUpdateRange(0,max(1,att===g.index?this.length:att.itemSize*this.rings*this.sides))
   att.needsUpdate=true
  }
  g.boundingSphere=null
  return g
 }
 bake(){
  const g=this.finish()
  for(const name of Object.keys(g.attributes)){
   const old=g.getAttribute(name)
   g.setAttribute(name,new T.BufferAttribute(old.array.slice(0,this.sides*this.rings*old.itemSize),old.itemSize))
  }
  g.setIndex(new T.BufferAttribute(this.ind.slice(0,this.length),1))
  return g
 }
}

export function lace(shape,index,half){
 const rng=random(shape.seed+267*index+82),f=new Filaments(3300,5)
 const bottom=half>0?.502:.006,top=half<0?.498:.994
 const range=top-bottom
 const tasks=[],strips=f.geo.userData.strips=[]
 for(let k=0;k<(half?34:47);k++){
  const main=k<11
  const length=(main?.22+rng()*.52:.036+rng()*.18)*range
  const t=bottom+rng()*(range-length)
  const u=k<6?(k%2?.049:.951)+.045*(rng()-.5):rng()
  tasks.push({u,t,du:(rng()-.5)*(main?.26:.34),length,width:main?.0042+.0084*rng():.0021+.0041*rng(),level:main?2:1,phase:TAU*rng()})
 }
 for(let k=0;k<tasks.length&&f.rings<3190;k++){
  const {u,t,du,length,width,level,phase}=tasks[k]
  const steps=max(6,Math.ceil(length*121)),line=[],normals=[],radii=[]
  const curl=.01+rng()*.073
  const tone=.31+.65*rng()
  const direction=cos(phase)>0?1:-1
  const peel=rng()>.57
  let fork=0
  for(let j=0;j<=steps;j++){
   const s=j/steps,v=clamp(t+length*s,bottom,top)
   const wav=sin(s*5+phase)-sin(phase)+.28*sin(s*11)+.13*sin(27*s)+.06*sin(71*s)
   const x=clamp(u+du*s+curl*wav,.011,.989)
   const taper=.046+.95*sin(PI*s)**.61
   const drift=peel?smooth(.61,.96,s)*width*2.35:0
   const h=.0021+width*.24+.0026*sin(s*12+phase)+drift+.0018*rng()
   const p=shape.fleshPoint(index,x,v,1,h)
   const normal=p.clone().normalize()
   const rad=width*taper*(.81+.22*sin(s*14+phase)+.26*rng())
   line.push(p);normals.push(normal);radii.push(rad)
   if(level>0&&fork<6&&rng()<.135&&s<.93&&j>1){
    const depth=(.013+rng()*.092)*(rng()<.24?-1:1)
    if(v+depth>bottom&&v+depth<top){
     tasks.push({u:x,t:v,du:(.035+rng()*.18)*(rng()<.5?1:-1),length:depth,width:rad*(.44+.36*rng()),level:level-1,phase:rng()*TAU})
     fork++
    }
   }
  }
  const offset=f.length
  f.path(line,normals,radii,tone,level===2?.52:.79)
  if(level===2){
   const data=[]
   for(let j=0;j<line.length;j++)data.push(line[j].x,line[j].y,line[j].z,radii[j])
   strips.push({offset,count:f.length-offset,data,tone})
  }
 }
 return f.bake()
}

function ligament(f,from,to,gravity,width,rip,seed,density,shred){
 tangent.subVectors(to,from)
 const dist=tangent.length()
 if(dist<.012)return
 tangent.divideScalar(dist)
 const tense=clamp(dist/rip)
 const hung=dist*(.11-.095*tense)
 const slack=min(.085,dist*.21)*(1.-tense*.895)
 const phase=seed*48.129
 lever.set(sin(phase),cos(phase*.31),sin(phase*.61)).projectOnPlane(tangent).normalize()
 const segments=shred?6:clamp(Math.ceil(10+dist*8),10,23)
 for(let i=0;i<=segments;i++){
  const s=i/segments
  const wave=sin(s*PI)
  const ext=shred?1-s:sq(2*s-1)
  const flare=shred?.91*(1-s)**.6+.04:.45+.92*ext*ext
  const bend=slack*(.47*sin(phase+s*5)+.19*sin(s*10+phase*.31)+.071*sin(s*28+phase))
  const roll=(.008+width*.65)*wave*density
  point.lerpVectors(from,to,s).addScaledVector(lever,wave*bend+roll*sin(phase+s*6.3)).addScaledVector(gravity,hung*wave+roll*cos(phase+s*7))
  const r=width*flare*(.99+.17*sin(phase+25*s)+.11*sin(s*49+phase))*(1-tense*.36)
  f.ring(point,tangent,lever,r,.63+.20*sin(phase+s*PI),s,.4+seed*.57)
 }
}
function sq(x){return x*x}

export class Bridges {
 constructor(mat,seed,capacity=6000){
  this.f=new Filaments(capacity)
  this.node=mesh(this.f.geo,mat('STRAND'),'links')
  this.node.frustumCulled=false
  this.node.visible=false
  this.pins=[];this.random=random(seed);this.gravity=new V(0,-1,0)
 }
 attach(start,id,thickness=.009){
  const next=this.random
  const radius=thickness*(.37+next()**2*1.72)
  const rip=.144+next()**1.7*.48+(next()<.16?.42:0)
  this.pins.push({start,id,radius,rip,bias:next(),broken:false})
 }
 update(endAt,gravity){
  const f=this.f
  f.reset()
  let burst=0
  for(let i=0;i<this.pins.length;i++){
   const q=this.pins[i],r=q.radius
   if(!endAt(q,w3))continue
   const len=q.start.distanceTo(w3)
   if(len>.013&&len<=q.rip&&!q.broken){
    ligament(f,q.start,w3,gravity,r,q.rip,q.bias,1,false)
    if(r>.006){
     w4.copy(w3).addScaledVector(gravity,r*2)
     ligament(f,q.start,w4,gravity,r*.35,q.rip,q.bias*.823,1.52,false)
    }
   }else if(len>q.rip){
    if(!q.broken)burst++
    q.broken=true
    if(len<q.rip+.27){
     w4.lerpVectors(q.start,w3,min(.49,.07/len)).addScaledVector(gravity,.011)
     ligament(f,q.start,w4,gravity,r*.73,.19,q.bias,.57,true)
     w4.lerpVectors(w3,q.start,min(.33,.041/len)).addScaledVector(gravity,.021)
     ligament(f,w3,w4,gravity,r*.71,.17,1-q.bias,.45,true)
    }
   }
   if(f.rings>f.capacity-70)break
  }
  f.finish()
  this.node.visible=f.length>0
  return burst
 }
 remove(){disposeTree(this.node)}
}

import {T,V,Q,X,Y,Z,PI,TAU,sin,cos,min,max,sqrt,abs,clamp,random} from './math.js'

const pose=new T.Object3D(),tint=new T.Color(),p=new V(),a=new V(),b=new V(),u=new V()
const rnd=()=>Math.random()-.5
const standard=[1,.52,.037],moro=[.63,.133,.036],oil=[1,.805,.23],water=[.871,.85,.77],crumb=[1,.869,.629]

function batch(n,mat,layers=false){
 const o=new T.InstancedMesh(new T.SphereGeometry(1,12,8),mat,n)
 o.setColorAt(0,tint.setRGB(1,1,1))
 o.count=0;o.frustumCulled=false;o.instanceMatrix.setUsage(T.DynamicDrawUsage)
 if(layers)o.layers.enable(1)
 o.renderOrder=5
 return o
}
function place(inst,i,c){
 pose.updateMatrix()
 inst.setMatrixAt(i,pose.matrix)
 if(c)inst.setColorAt(i,tint.setRGB(c[0],c[1],c[2]))
}
function flush(inst,n){
 inst.count=n;inst.instanceMatrix.needsUpdate=true
 if(inst.instanceColor)inst.instanceColor.needsUpdate=true
}
export class Moisture {
 constructor(cluster,material,initial=true){
  this.cluster=cluster
  this.drops=[]
  this.inst=batch(214,material('DEW'))
  cluster.root.add(this.inst)
  this.active=false
  if(initial){
   const rng=random(cluster.shape.seed+3)
   for(let j=0;j<68;j++){
    const t=rng()*TAU,y=rng()*1.89-.94,s=sqrt(1-y*y)
    this.add(new V(s*sin(t),y,s*cos(t)),.0035+.017*rng()**4)
   }
  }
  this.update()
 }
 add(dir,r){
  const rind=this.cluster.rind
  if(this.drops.length>=212)this.drops.shift()
  if(this.cluster.half*dir.y<0)return
  const face=rind.triangle(dir)
  if(!rind.mask[face])return
  this.drops.push({dir,face,r,t:0})
 }
 spray(local){
  for(let i=0;i<49;i++){
   const k=i%6===0?.97:.59
   const dir=local.clone().add(a.set(rnd(),rnd(),rnd()).multiplyScalar(k)).normalize()
   this.add(dir,.005+.036*Math.random()**3)
  }
  this.update()
 }
 crop(){
  this.drops=this.drops.filter(d=>this.cluster.rind.mask[d.face])
  this.update()
 }
 update(){
  const {shape}=this.cluster
  let i=0
  for(const d of this.drops){
   shape.at(d.dir,-.001-d.r*.18,pose.position)
   pose.quaternion.setFromUnitVectors(Z,d.dir)
   pose.scale.set(d.r,d.r*(1+d.r*3.2),d.r*.69)
   place(this.inst,i++)
  }
  flush(this.inst,i)
 }
 save(){return this.drops.map(d=>[...d.dir.toArray(),d.r])}
 load(drops){
  this.drops=[]
  for(const [x,y,z,r] of drops)this.add(new V(x,y,z),r)
  this.update()
 }
}

export class Liquid {
 constructor(stage){
  this.stage=stage
  this.droplets=batch(312,stage.material('DROP'))
  this.pools=batch(245,stage.material('POOL'))
  this.pools.renderOrder=2
  this.zest=batch(184,stage.material('DUST'))
  stage.scene.add(this.droplets,this.pools,this.zest)
  this.flying=[];this.stains=[];this.type=0;this.quiet=true
 }
 clear(){
  this.stains.length=this.flying.length=0;this.quiet=true
  this.droplets.count=this.pools.count=this.zest.count=0
 }
 get juice(){return this.type===2?moro:standard}
 emit(point,normal,amount,mode='juice',strength=1){
  const isPith=mode==='zest',isMist=mode==='mist'
  const color=mode==='oil'?oil:isPith?crumb:isMist?water:this.juice
  const count=Math.ceil(amount)
  for(let i=0;i<count;i++){
   const dir=new V(rnd()*1.8,rnd()*1.38+.21,rnd()*1.8).addScaledVector(normal,isPith?.61:1.04)
   const pos=point.clone().addScaledVector(dir,.056)
   const vel=dir.multiplyScalar((isPith?1.52:2.9)*strength*(.37+Math.random()))
   const r=(.006+Math.random()**2*.032)*(isPith?.61:isMist?.38:mode==='oil'?.59:1)
   const hue=.88+Math.random()*.17
   this.flying.push({pos,vel,r,mode,ttl:.73+Math.random()*.66,c:color.map(x=>hue*x)})
  }
  if(this.flying.length>310)this.flying.splice(0,this.flying.length-310)
  this.quiet=false
 }
 stain(x,z,r,c){
  if(this.stains.length>234)this.stains.shift()
  if(r>.028){
   for(let i=this.stains.length-1;i>=0;i--){
    const s=this.stains[i]
    if(abs(s.c[1]-c[1])<.11&&Math.hypot(s.x-x,s.z-z)<.64*s.r+.43*r&&s.r<.36){
     s.r=sqrt(s.r*s.r+r*r*.86)
     s.age=.08
     return
    }
   }
  }
  this.stains.push({x,z,r,c,f:.69+Math.random()*.28,age:0,a:Math.random()*PI})
 }
 puddles(dt){
  let j=0,live=false
  for(const s of this.stains){
   s.age+=dt
   const k=min(1,s.age*7)
   const r=s.r*(1-(1-k)**3)
   pose.position.set(s.x,.003+(j%8)*.0004,s.z)
   pose.rotation.set(0,s.a,0);pose.scale.set(r,min(.016,r*.21),r*s.f)
   place(this.pools,j++,s.c)
   if(k<1)live=true
  }
  flush(this.pools,j)
  return live
 }
 load(stains){
  this.clear()
  this.stains=stains.map(s=>({...s}))
  this.puddles(1)
 }
 save(){return this.stains.map(s=>({...s}))}
 tick(dt){
  if(this.quiet)return false
  let j=0,k=0
  const live=this.flying
  for(let i=live.length-1;i>=0;i--){
   const d=live[i],p=d.pos
   d.ttl-=dt
   p.addScaledVector(d.vel,dt)
   d.vel.y-=13.2*dt
   const fluff=d.mode==='zest'
   if(fluff)d.vel.multiplyScalar(1-dt*1.6)
   if(p.y<.014||d.ttl<=0){
    if(p.y<.014&&!fluff&&d.mode!=='oil'&&(d.mode!=='mist'||Math.random()<.18)){
     this.stain(p.x,p.z,d.r*2.03,d.c)
    }
    live[i]=live[live.length-1]
    live.pop()
    continue
   }
   const r=d.r*min(1,d.ttl*5)
   pose.position.copy(p)
   pose.quaternion.setFromUnitVectors(Y,a.copy(d.vel).normalize())
   pose.scale.set(r,r*(fluff?1.56:1+d.vel.length()*.13),fluff?r*.4:r)
   if(fluff&&k<184)place(this.zest,k++,d.c)
   else place(this.droplets,j++,d.c)
  }
  flush(this.zest,k);flush(this.droplets,j)
  const more=this.puddles(dt)
  this.quiet=!more&&!live.length
  return !this.quiet
 }
}

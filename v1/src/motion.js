import RAPIER from '../vendor/rapier.js'
import {V,Q,Y,TAU,abs,sin,cos,min,max,sqrt,clamp,mix} from './math.js'
import {tray} from './setting.js'

const fruitGroup=0x00010007,floorGroup=0x00040003
const zero=new V(),a=new V(),b=new V(),p=new V(),v=new V(),w=new V(),axis=new V(),spin=new Q()
export const step=1/100
export function makeGround(world){
 const floor=world.createRigidBody(RAPIER.RigidBodyDesc.fixed())
 function box(x,y,z,dx,dy,dz,angle=0,roughness=.83){
  const block=RAPIER.ColliderDesc.cuboid(dx,dy,dz).setTranslation(x,y,z).setRotation(spin.setFromAxisAngle(Y,angle))
  world.createCollider(block.setRestitution(.18).setFriction(roughness).setCollisionGroups(floorGroup),floor)
 }
 const {x,z,r,height}=tray
 box(0,-.339,0,11,.125,8.6,0,1.12)
 box(0,-.104,0,x,.104,z)
 for(const i of [-1,1]){
  box(i*(x+.073),.114,0,.088,height-.114,z-r)
  box(0,.114,i*(z+.073),x-r,height-.114,.088)
  for(const j of [-1,1])for(let n=0;n<8;n++){
   const h=Math.PI*(n+.5)/16
   const u=cos(h)*i,l=sin(h)*j
   box((x-r)*i+(r+.073)*u,.114,(z-r)*j+(r+.073)*l,.088,height-.114,.091,-Math.atan2(l,u))
  }
 }
}
function pieceHull(c){
 const {rind,half}=c
 const scale=1-c.drain*.147
 const cloud=[]
 const round=half?.022:c.skin>.998?.136:.036
 function append(x,y,z){
  const f=scale-round
  cloud.push(x*f,half?y*(f-round)+half*round:y*f,z*f)
 }
 if(c.skin>.998){
  const count=half?280:502
  for(let i=0;i<count;i++){
   const y=half?half*(i+.33)/count:1-2*(i+.5)/count
   const r=sqrt(1-y*y),t=i*2.39996323
   c.shape.at(a.set(sin(t)*r,y,cos(t)*r),0,b)
   append(b.x,b.y,b.z)
  }
  if(half)for(let k=0;k<69;k++){
   c.shape.at(a.set(sin(k*TAU/69),0,cos(k*TAU/69)),0,b)
   append(b.x,0,b.z)
  }
 }else{
  const {pos,index,len,edges,everts}=rind.shell
  const gap=max(1,Math.trunc(len/741))
  for(let j=0;j<len;j+=gap){
   const k=3*index[j]
   append(pos[k],pos[k+1],pos[k+2])
  }
  for(let j=0;j<edges;j+=9){
   const k=3*everts[j]
   append(pos[k],pos[k+1],pos[k+2])
  }
  for(const wedge of c.wedges){
   if(wedge.parent!==c.root||!wedge.visible)continue
   const att=wedge.children[0].geometry.attributes.position
   const inc=max(1,Math.trunc(att.count/125))
   for(let j=0;j<att.count;j+=inc){
    a.fromBufferAttribute(att,j)
    append(a.x,a.y,a.z)
   }
  }
 }
 const mass=(half?.5:1)*(.18*c.skin+.82*c.available/c.shape.count)*(1-c.drain*.41)
 const desc=cloud.length>=12&&RAPIER.ColliderDesc.roundConvexHull(new Float32Array(cloud),round)
 return (desc||RAPIER.ColliderDesc.ball(.17)).setMass(max(.09,mass)*16).setCollisionGroups(fruitGroup)
  .setFriction(half?.71:.78).setRestitution(half?.175:.325)
}

export class RollingBody{
 constructor(table,cluster){
  this.table=table
  this.cluster=cluster
  this.world=table.world
  const pos=cluster.offset
  const body=this.body=this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
   .setTranslation(pos.x,pos.y,pos.z).setRotation(cluster.root.quaternion)
   .setLinearDamping(cluster.half?1.58:.89).setAngularDamping(cluster.half?2.16:1.04).setCanSleep(true))
  body.setSoftCcdPrediction(.142)
  this.refresh()
  this.quiet=0;this.lastImpact=-1
  this.speed=new V()
  body.sleep()
 }
 refresh(){
  const c=this.cluster
  if(!c.mount.visible){this.body.setEnabled(false);return}
  if(this.skin===c.rind.remaining&&this.pieces===c.available&&this.loss===c.drain)return
  this.skin=c.rind.remaining;this.pieces=c.available;this.loss=c.drain
  this.radius=(.89+.107*min(1,c.skin*2.34))*(1-c.drain*.147)
  if(this.collider)this.world.removeCollider(this.collider,false)
  this.collider=this.world.createCollider(pieceHull(c),this.body)
  this.body.recomputeMassPropertiesFromColliders()
  this.quiet=0
  this.body.wakeUp()
 }
 hold(suspended=false){
  if(!this.cluster.mount.visible)return
  this.drive=this.guide=null
  this.fixed=true
  this.suspended=suspended
  this.body.setLinvel(zero,true);this.body.setAngvel(zero,true)
  this.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased,true)
  this.collider.setCollisionGroups(suspended?0:fruitGroup)
  this.quiet=0
  this.speed.set(0,0,0)
 }
 place(){
  const c=this.cluster
  this.body.setTranslation(c.offset,true)
  this.body.setRotation(c.root.quaternion,true)
  if(this.fixed){
   this.body.setNextKinematicTranslation(c.offset)
   this.body.setNextKinematicRotation(c.root.quaternion)
  }
 }
 free(velocity=null,spin=null){
  this.refresh()
  if(!this.cluster.mount.visible)return
  this.fixed=this.suspended=false
  this.place()
  this.body.setBodyType(RAPIER.RigidBodyType.Dynamic,true)
  this.collider.setCollisionGroups(fruitGroup)
  this.body.setLinvel(velocity||zero,true)
  this.body.setAngvel(spin||zero,true)
  this.speed.copy(velocity||zero)
  this.quiet=0
  this.body.wakeUp()
 }
 push(x,z){
  if(!this.cluster.mount.visible||this.fixed)return
  this.guide=this.drive=null
  const body=this.body
  const u=v.copy(body.linvel())
  u.y=0;u.x+=x;u.z+=z;u.clampLength(0,5.75)
  const omega=w.set(u.z/this.radius,0,-u.x/this.radius)
  u.y=body.linvel().y
  body.setLinvel(u,true);body.setAngvel(omega,true)
  this.quiet=0
 }
 startDrag(){
  this.drive=new V().copy(this.body.worldCom())
  this.guide=null
  this.quiet=0
  this.body.wakeUp()
  return this.drive.clone()
 }
 drag(start,dx,dz){
  if(!this.drive)return
  this.drive.set(start.x+dx,0,start.z+dz)
  this.body.wakeUp()
 }
 stopDrag(vx,vz){
  if(!this.drive)return
  const position=this.body.worldCom()
  const speed=this.body.linvel()
  const dx=(this.drive.x-position.x)*7+vx*.31+speed.x*.23
  const dz=(this.drive.z-position.z)*7+vz*.31+speed.z*.23
  this.drive=null
  this.push(dx-speed.x,dz-speed.z)
 }
 expose(direction){
  const c=this.cluster,eye=this.table.stage.eye
  if(this.fixed||!c.mount.visible)return
  const src=c.worldDir(new V(),direction)
  const pos=this.body.worldCom()
  let best=-Infinity,choice
  for(let k=0;k<48;k++){
   const dx=cos(k*TAU/48),dz=sin(k*TAU/48)
   axis.set(dz,0,-dx)
   for(let j=1;j<=39;j++){
    const angle=j*.107
    const dist=angle*this.radius
    const x=pos.x+dx*dist,z=pos.z+dz*dist
    const edge=max(0,abs(x)-tray.x+.99)+max(0,abs(z)-tray.z+1.)
    a.copy(src).applyAxisAngle(axis,angle)
    const score=a.dot(eye)-.027*dist-.018*(x*x+z*z)-edge*1.14
    if(score>best){
     best=score
     choice={x:dx,z:dz,dist,remaining:dist,last:new V().copy(pos),time:0}
    }
   }
  }
  this.guide=choice;this.drive=null
  this.body.wakeUp();this.quiet=0
 }
 toss(){
  if(!this.cluster.mount.visible||this.fixed)return
  const {body}=this
  const pos=body.worldCom()
  this.guide=this.drive=null
  const sign=pos.x>.16?-1:1
  const x=sign*(.73+Math.random()*.93),z=pos.z>0?-.63:.68
  this.body.setLinvel(v.set(x,7.23,z),true)
  this.body.setAngvel(w.set(z*2.1,Math.random()*1.92-.96,-x*1.83),true)
  this.quiet=0
 }
 get moving(){return !this.fixed&&this.body.isEnabled()&&!this.body.isSleeping()}
 steer(){
  const {body,drive,guide}=this
  if(!this.moving)return
  v.copy(body.linvel());w.copy(body.angvel())
  const pos=body.worldCom()
  if(drive||guide){
   if(drive){
    p.set(drive.x-pos.x,0,drive.z-pos.z).multiplyScalar(23).clampLength(0,6.45)
   }else{
    guide.time+=step
    guide.remaining-=(pos.x-guide.last.x)*guide.x+(pos.z-guide.last.z)*guide.z
    guide.last.copy(pos)
    if(guide.remaining<.02||guide.time>1.46){
     this.guide=null
     p.set(0,0,0)
    }else{
     const velocity=min(4.76,sqrt(guide.remaining*25.4),guide.time*24+.43)
     p.set(guide.x*velocity,0,guide.z*velocity)
    }
   }
   const margin=this.cluster.half?.52:.87
   if(Math.sign(p.x)===Math.sign(pos.x))p.x*=clamp((tray.x-margin-abs(pos.x))*3.23)
   if(Math.sign(p.z)===Math.sign(pos.z))p.z*=clamp((tray.z-margin-abs(pos.z))*3.23)
   v.x=mix(v.x,p.x,.39);v.z=mix(v.z,p.z,.39)
   const r=this.radius*(this.cluster.half?.81:1)
   w.x=mix(w.x,p.z/r,.39);w.z=mix(w.z,-p.x/r,.39);w.y*=.67
   if(!drive&&!this.guide){v.x*=.14;v.z*=.14;w.multiplyScalar(.14)}
   body.setLinvel(v,true);body.setAngvel(w,true)
  }else if(abs(v.y)<.39&&pos.y<this.radius+.077){
   const speed=Math.hypot(v.x,v.z)
   const decel=1-min(1,step*(.62+this.loss*.21)/max(.01,speed))
   v.x*=decel;v.z*=decel;w.y*=.919
   if(!this.cluster.half){w.x*=decel;w.z*=decel}
   body.setLinvel(v,false);body.setAngvel(w,false)
  }
 }
 update(dt){
  const {body,cluster:c}=this
  if(!body.isEnabled()||this.fixed)return false
  const speed=body.linvel(),ang=body.angvel(),pos=body.translation()
  const bump=this.speed.y< -1.32?speed.y-this.speed.y:0
  const hit=Math.hypot(this.speed.x-speed.x,this.speed.z-speed.z)
  if(this.table.clock-this.lastImpact>.154&&(bump>1.64||!this.drive&&!this.guide&&hit>1.57&&v.copy(this.speed).length()>1.4)){
   this.lastImpact=this.table.clock
   this.table.foley.play('impact',clamp(max(bump,hit)*.093,.15,.86),c.half?1.12:.87,pos.x,.074)
   c.scoot(min(2.4,bump*.36+hit*.17))
  }
  this.speed.copy(speed)
  const slow=this.speed.lengthSq()<.0049&&w.copy(ang).lengthSq()<.022
  this.quiet=slow&&!this.guide&&!this.drive?this.quiet+dt:0
  if(this.quiet>.24)body.sleep()
  const turn=body.rotation()
  if(c.offset.distanceToSquared(pos)>1e-13||c.root.quaternion.angleTo(spin.copy(turn).normalize())>.000002){
   c.offset.copy(pos)
   c.root.quaternion.copy(spin.copy(turn).normalize())
   c.changed=true
  }
  return !body.isSleeping()
 }
}

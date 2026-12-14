import RAPIER from '../vendor/rapier.js'
import {makeGround,RollingBody,step} from './motion.js'
import {tray} from './setting.js'
import {T,V,Q,X,Y,Z,clamp,sin,cos,min,max,sqrt,abs,disposeTree} from './math.js'

const a=new V(),v=new V(),b=new V(),n=new V()
const tmp=new T.Object3D(),color=new T.Color()
const ready=RAPIER.init()
const looseGroup=0x00020007
function hull(node,tag){
 node.updateWorldMatrix(true,true)
 const rt=new Q(),ctr=new V(),inv=new Q()
 node.getWorldQuaternion(rt)
 inv.copy(rt).invert()
 const cloud=[]
 const bounds=new T.Box3()
 node.traverse(obj=>{
  if(!obj.geometry||!obj.visible||['fiber','core','lint','links'].includes(obj.userData.tag))return
  const g=obj.geometry,att=g.attributes.position
  const ids=g.index
  const length=min(ids?ids.count:att.count,g.drawRange.count)
  const stride=Math.max(1,Math.floor(length/520))
  for(let i=0;i<length;i+=stride){
   a.fromBufferAttribute(att,ids?ids.getX(i):i).applyMatrix4(obj.matrixWorld).applyQuaternion(inv)
   if(!isFinite(a.x+a.y+a.z))continue
   bounds.expandByPoint(a)
   cloud.push(a.x,a.y,a.z)
  }
 })
 if(!cloud.length)return null
 bounds.getCenter(ctr)
 const size=bounds.getSize(new V())
 for(let i=0;i<cloud.length;i+=3){
  cloud[i]-=ctr.x;cloud[i+1]-=ctr.y;cloud[i+2]-=ctr.z
 }
 const pts=[]
 for(let i=0;i<74;i++){
  const y=1-2*(i+.5)/74,r=sqrt(1-y*y)
  const x=cos(2.39996323*i)*r,z=sin(2.39996323*i)*r
  let mx=-Infinity,k=0
  for(let j=0;j<cloud.length;j+=3){
   const f=x*cloud[j]+y*cloud[j+1]+z*cloud[j+2]
   if(f>mx){mx=f;k=j}
  }
  const pad=tag==='label'||tag==='leaf'?.012:.003
  pts.push(cloud[k]+x*pad,cloud[k+1]+y*pad,cloud[k+2]+z*pad)
 }
 const extent=size.length()*.5
 return {points:new Float32Array(pts),size,extent,ctr:ctr.applyQuaternion(rt),rt}
}

export class Table {
 constructor(stage,foley){
  this.stage=stage;this.foley=foley
  this.items=[];this.mounts=[]
  this.held=null;this.clock=0;this.acc=0
  this.shadows=new T.InstancedMesh(new T.PlaneGeometry(1,1),stage.material('CONTACT'),80)
  this.shadows.frustumCulled=false;this.shadows.count=0;this.shadows.renderOrder=1
  stage.scene.add(this.shadows)
 }
 async start(){
  await ready
  const world=this.world=new RAPIER.World({x:0,y:-41,z:0})
  world.timestep=step
  world.numSolverIterations=6
  makeGround(world)
 }
 addMount(cluster){
  const mount=cluster.physics=new RollingBody(this,cluster)
  this.mounts.push(mount)
 }
 removeMount(cluster){
  const m=cluster.physics
  const i=this.mounts.indexOf(m)
  if(i>=0){this.world.removeRigidBody(m.body);this.mounts.splice(i,1)}
 }
 clearMounts(){
  for(const m of this.mounts)this.world.removeRigidBody(m.body)
  this.mounts.length=0
 }
 releaseNode(node,tag,velocity,spin,held=false){
  const data=hull(node,tag)
  if(!data)return null
  const root=new T.Group()
  this.stage.scene.add(root)
  root.position.copy(data.ctr)
  root.quaternion.copy(data.rt)
  root.attach(node)
  const item={root,node,tag,extent:data.extent,size:data.size,points:data.points,pressed:0,loss:0}
  this.create(item,held)
  if(!held)this.throw(item,velocity,spin)
  return item
 }
 create(item,held=false){
  const {root,points,tag}=item
  this.stage.scene.add(root)
  root.visible=true
  root.updateMatrixWorld(true)
  const {x,y,z}=root.position
  const thin=tag==='label'||tag==='leaf'||tag==='stem'||tag==='thread'
  const edible=tag==='wedge'
  const body=item.body=this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
   .setTranslation(x,y,z).setRotation(root.quaternion).setLinearDamping(thin?2.75:.87)
   .setAngularDamping(thin?4:2.55).setCanSleep(true))
  const desc=RAPIER.ColliderDesc.convexHull(points)||RAPIER.ColliderDesc.ball(max(.03,item.extent*.63))
  item.collider=this.world.createCollider(desc.setCollisionGroups(looseGroup).setFriction(.86)
    .setMass(thin?.087:edible?1.28:max(.082,min(.62,item.extent*.36))).setRestitution(thin?.071:edible?.14:.24),body)
  body.setSoftCcdPrediction(.18)
  item.recent=this.clock;item.hitAt=-1;item.speed=0;item.quiet=0
  item.root.name=item.tag
  this.items.push(item)
  if(held)this.grab(item)
 }
 grab(item){
  if(this.held&&this.held!==item)this.throw(this.held)
  this.held=item
  item.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased,true)
  item.collider.setCollisionGroups(0)
  item.body.setLinvel(a.set(0,0,0),true);item.body.setAngvel(a,true)
  item.recent=this.clock
 }
 move(item,pos){
  item.root.position.copy(pos)
  item.root.position.y=max(.095,pos.y)
  item.root.position.x=clamp(pos.x,-tray.x+.12,tray.x-.12)
  item.root.position.z=clamp(pos.z,-tray.z+.12,tray.z-.12)
  item.body.setTranslation(item.root.position,true)
  item.body.setRotation(item.root.quaternion,true)
  item.root.updateMatrixWorld(true)
 }
 throw(item,velocity=null,spin=null){
  if(!item||!item.body)return
  if(this.held===item)this.held=null
  const body=item.body,pos=item.root.position
  const q=item.root.quaternion
  pos.x=clamp(pos.x,-tray.x+.082,tray.x-.082)
  pos.z=clamp(pos.z,-tray.z+.082,tray.z-.082)
  for(const m of this.mounts){
   if(!m.cluster.mount.visible)continue
   const contact=m.collider.contactShape(item.collider.shape,pos,q,.004)
   if(contact&&contact.distance<0)pos.addScaledVector(contact.normal1,.013-contact.distance)
  }
  let bottom=0
  const cloud=item.points
  for(let i=0;i<cloud.length;i+=3)bottom=min(bottom,a.fromArray(cloud,i).applyQuaternion(q).y)
  pos.y=max(pos.y,-bottom+.019)
  body.setTranslation(pos,true);body.setRotation(q,true)
  body.setBodyType(RAPIER.RigidBodyType.Dynamic,true)
  item.collider.setCollisionGroups(looseGroup)
  const vel=v.set(0,0,0)
  if(velocity)vel.copy(velocity)
  const margin=.15+item.extent*.32
  if(abs(pos.x)>tray.x-margin&&vel.x*pos.x>0)vel.x*=-.22
  if(abs(pos.z)>tray.z-margin&&vel.z*pos.z>0)vel.z*=-.22
  body.setLinvel(vel.clampLength(0,5.32),true)
  body.setAngvel(spin?b.copy(spin).clampLength(0,13):b.set(0,0,0),true)
  item.quiet=0;item.recent=this.clock
 }
 take(item){
  const i=this.items.indexOf(item)
  if(i<0)return
  if(this.held===item)this.held=null
  this.world.removeRigidBody(item.body);item.body=null
  this.items.splice(i,1)
  item.root.removeFromParent()
 }
 clear(){
  this.held=null
  for(const i of this.items.slice())this.take(i)
  this.shadows.count=0
 }
 snapshot(){
  return this.items.map(i=>({i,p:i.root.position.clone(),q:i.root.quaternion.clone(),s:i.root.scale.clone(),loss:i.loss}))
 }
 restore(list){
  this.clear()
  for(const {i,p,q,s,loss} of list){
   i.root.position.copy(p);i.root.scale.copy(s);i.root.quaternion.copy(q)
   i.loss=loss;i.pressed=0
   this.create(i);i.body.sleep()
  }
  this.contacts()
 }
 contacts(){
  let count=0
  for(const item of this.items){
   if(count===80)break
   const pos=item.root.position
   const scale=max(.08,item.extent)
   const k=clamp(1-(pos.y-scale*.2)/(scale*1.6))
   if(k<=0)continue
   if(abs(pos.x)>tray.x||abs(pos.z)>tray.z)continue
   tmp.position.set(pos.x,.004,pos.z)
   tmp.rotation.set(-Math.PI*.5,0,0)
   tmp.scale.setScalar(scale*2.7+.23);tmp.updateMatrix()
   this.shadows.setMatrixAt(count,tmp.matrix)
   this.shadows.setColorAt(count,color.setRGB(k*(item.tag==='thread'?.072:.45),0,0))
   count++
  }
  this.shadows.count=count
  this.shadows.instanceMatrix.needsUpdate=true
  if(this.shadows.instanceColor)this.shadows.instanceColor.needsUpdate=true
 }
 tick(dt){
  this.clock+=dt
  let wake=false
  for(const m of this.mounts){
   if(!m.cluster.mount.visible){
    if(m.body.isEnabled())m.body.setEnabled(false)
    continue
   }
   if(m.fixed){m.place();continue}
   m.refresh()
   if(m.moving)wake=true
  }
  if(!wake&&!this.items.some(i=>i===this.held||!i.body.isSleeping()||i.pressed>.002)){
   this.foley.motion(0)
   if(!this.items.length)this.shadows.count=0
   return false
  }
  this.acc=min(.071,this.acc+dt)
  while(this.acc>=step){
   for(const m of this.mounts)m.steer()
   this.world.step()
   this.acc-=step
  }
  let moving=false
  let roll=0,pan=0
  for(const m of this.mounts){
   moving=m.update(dt)||moving
   if(m.moving&&abs(m.speed.y)<.8&&m.cluster.offset.y<m.radius+.165){
    const amount=Math.hypot(m.speed.x,m.speed.z)
    if(amount>roll){roll=amount;pan=m.cluster.offset.x}
   }
  }
  this.foley.motion(roll,pan-this.stage.focus.x)
  for(const item of this.items){
   const body=item.body
   if(item===this.held)continue
   const pos=body.translation(),speed=body.linvel(),spin=body.angvel()
   if(item.pressed>.001){
    item.pressed*=Math.exp(-dt*20)
    const p=item.pressed
    item.root.scale.set(1-p*.43,1+p*.12,1+p*.09).multiplyScalar(1-.17*item.loss)
    moving=true
   }
   if(item.tag!=='thread'&&item.speed< -1.35&&speed.y-item.speed>1.2&&this.clock-item.hitAt>.29){
    const edible=item.tag==='wedge'
    this.foley.play(edible?'pop':'thud',clamp(-item.speed*.052,.09,.46),edible?.88:item.tag==='peel'?1.31:1.55,pos.x,.11)
    item.hitAt=this.clock
   }
   item.speed=speed.y
   if(pos.y<-.42||pos.y>5.3||abs(pos.x)>8.9||abs(pos.z)>6.7){
    this.take(item)
    continue
   }
   const slow=v.copy(speed).lengthSq()<.012&&a.copy(spin).lengthSq()<.23
   item.quiet=slow?item.quiet+dt:0
   if(item.quiet>.31||this.clock-item.recent>6.8&&slow)body.sleep()
   item.root.position.copy(pos);item.root.quaternion.copy(body.rotation())
   if(!body.isSleeping())moving=true
  }
  this.contacts()
  return moving
 }
}

import {T,V,Q,Damped,X,Y,Z,PI,TAU,sin,cos,min,max,sqrt,abs,clamp,smooth,mix,disposeTree} from './math.js'
import {Rind} from './rind.js'
import {foliage,makeLabel} from './fruit.js'
import {Moisture} from './liquid.js'
import {unlink} from './pith.js'

const down=new V(),a=new V(),b=new V(),c=new V(),dq=new Q(),inverse=new Q()
export class Cluster {
 constructor(game,shape,half=0,state=null,source=null){
  this.game=game;this.shape=shape;this.half=half
  const mat=game.mat
  const mount=this.mount=new T.Group(),root=this.root=new T.Group()
  mount.userData.cluster=this
  mount.add(root)
  this.game.stage.scene.add(mount)
  this.offset=new V()
  root.rotation.set(.074,-.112,.106,'YXZ')
  this.rind=new Rind(shape,mat,half,state?.mask,source)
  root.add(this.rind.root)
  this.wedges=[]
  for(let i=0;i<shape.count;i++){
   const part=game.sections.get(shape,i,half)
   root.add(part)
   this.wedges.push(part)
  }
  if(half>=0){
   this.crown=foliage(shape,mat)
   root.add(this.crown.root)
   this.label=makeLabel(shape,mat)
   root.add(this.label.node)
  }
  this.moisture=new Moisture(this,mat,!state)
  this.press=new Damped()
  this.squirt=0
  this.drain=0
  this.bounce=new Damped()
  this.changed=true
  this.available=shape.count
  if(state)this.load(state)
  else this.offset.y=this.support()-.002
  this.sync(0,true)
  this.game.table.addMount(this)
 }
 get currentLabel(){return this.label?.node.parent===this.root&&this.label.node.visible}
 get currentLeaf(){return !!(this.crown&&this.crown.leaf.parent===this.crown.root&&this.crown.leaf.visible&&this.crown.root.parent===this.root)}
 get currentStem(){return this.crown?.root.parent===this.root&&this.crown.root.visible}
 get skin(){return this.rind.left}
 center(out){
  if(this.physics&&!this.physics.fixed&&this.available>0)return out.copy(this.physics.body.worldCom())
  out.copy(this.mount.position)
  if(this.half)out.addScaledVector(a.copy(Y).applyQuaternion(this.root.quaternion),this.half*.364)
  return out
 }
 save(){
  return {seed:this.shape.seed,half:this.half,offset:this.offset.clone(),rot:this.root.quaternion.clone(),mask:this.rind.mask.slice(),
   pulled:this.wedges.map(w=>w.userData.pulled?.slice()||[]),
   wedges:this.wedges.map(w=>w.parent===this.root&&w.visible),drain:this.drain,drops:this.moisture.save(),
   leaf:this.currentLeaf,stem:this.currentStem,label:this.currentLabel}
 }
 load(state){
  this.root.quaternion.copy(state.rot);this.offset.copy(state.offset)
  this.drain=state.drain
  this.available=0
  this.wedges.forEach((w,i)=>{
   w.visible=state.wedges[i]
   if(w.visible)this.available++
   for(const k of state.pulled?.[i]||[])unlink(w,k)
  })
  this.mount.visible=this.available>0||this.rind.remaining>0
  if(this.crown){
   this.crown.leaf.visible=state.leaf
   this.crown.root.visible=state.stem
   this.label.node.visible=state.label
  }
  this.moisture.load(state.drops)
 }
 support(){
  down.copy(Y).applyQuaternion(inverse.copy(this.root.quaternion).invert()).negate()
  let r=.014
  const shell=this.rind.shell
  if(this.rind.remaining){
   const f=shell.index,p=shell.pos
   const stride=shell.len>20000?19:shell.len>3000?7:1
   for(let j=0;j<shell.len;j+=stride){
    const i=3*f[j]
    r=max(r,p[i]*down.x+p[i+1]*down.y+p[i+2]*down.z)
   }
  }
  if(this.skin<.995){
   for(const w of this.wedges){
    if(w.parent!==this.root||!w.visible)continue
    const p=w.children[0].geometry.attributes.position.array
    for(let i=0;i<p.length;i+=33)r=max(r,p[i]*down.x+p[i+1]*down.y+p[i+2]*down.z)
   }
  }
  return r
 }
 worldDir(out,dir){
  return out.copy(dir).applyQuaternion(this.root.quaternion).normalize()
 }
 localDir(out,dir){
  return out.copy(dir).applyQuaternion(inverse.copy(this.root.quaternion).invert()).normalize()
 }
 turnToPeel(){
  if(!this.rind.remaining)return
  const dir=this.rind.bestDirection(this.localDir(b,this.game.stage.eye))
  this.physics.expose(dir)
  this.game.wake()
 }
 frontLeft(){
  this.localDir(a,this.game.stage.eye)
  let count=0,total=0
  const {centers}=this.rind.net,mask=this.rind.mask
  for(let j=0;j<centers.length;j+=5){
   const k=max(0,centers[j].dot(a)-.315)
   total+=k;count+=mask[j]*k
  }
  return count/total
 }
 scoot(power=1){
  this.bounce.v-=.84*power
 }
 toss(){this.physics.toss()}
 position(){
  const m=this.mount,scale=1-this.drain*.147
  m.scale.set((1-this.press.value*.267)*scale,(1+this.press.value*.103+this.bounce.value)*scale,(1+this.press.value*.101-this.bounce.value*.48)*scale)
  m.position.copy(this.offset)
  m.position.y+=(m.scale.y-scale)*max(.02,min(1,this.offset.y))-.001
 }
 sync(dt,immediate=false){
  if(!this.mount.visible)return false
  let dirty=this.changed||immediate
  this.changed=false
  const closed=this.rind.remaining===this.rind.total&&this.available===this.shape.count
  if(closed!==this.closed){
   this.closed=closed
   for(const part of this.wedges){
    if(part.parent!==this.root)continue
    part.children[0].visible=part.children[1].visible=!closed
   }
   dirty=true
  }
  if(this.press.tick(dt,27,.77))dirty=true
  if(this.bounce.tick(dt,33,.61))dirty=true
  if(!dirty)return false
  this.position()
  this.mount.updateMatrixWorld(true)
  if(this.currentLeaf)this.flexLeaf()
  return true
 }
 flexLeaf(){
  const blade=this.crown.leaf.children[0],att=blade.geometry.attributes.position
  blade.userData.original??=att.array.slice()
  const src=blade.userData.original
  const m=blade.matrixWorld.elements
  let moved=false
  for(let i=0;i<src.length;i+=3){
   const x=src[i],y=src[i+1],z=src[i+2]
   const height=m[1]*x+m[5]*y+m[9]*z+m[13]
   const push=height<.028?.028-height:0
   if(push||att.array[i]!==src[i]||att.array[i+1]!==src[i+1]||att.array[i+2]!==src[i+2]){
    att.array[i]=x+push*m[1];att.array[i+1]=y+push*m[5];att.array[i+2]=z+push*m[9]
    moved=true
   }
  }
  if(moved){att.needsUpdate=true;blade.geometry.computeVertexNormals();blade.geometry.boundingSphere=null}
 }
 losePiece(piece){
  this.available--
  if(!this.available&&!this.rind.remaining)this.mount.visible=false
  this.changed=true
 }
 detachDecor(tag,held=false){
  let node
  if(tag==='label'&&this.currentLabel)node=this.label.node
  else if(tag==='leaf'&&this.currentLeaf)node=this.crown.leaf
  else if(tag==='stem'&&this.currentStem)node=this.crown.root
  if(!node)return null
  const velocity=new V(tag==='label'?-1.35:1.75,1.27,-1.4)
  const item=this.game.table.releaseNode(node,tag,velocity,new V(1.3,-1.7,-2.14),held)
  this.game.foley.play(tag==='label'?'rustle':'prick',.56,1.21)
  return item
 }
 checkDecor(){
  if(this.currentLabel){
   const pts=this.label.node.geometry.attributes.position
   for(const k of [14*39+19,13*39+4,15*39+35,3*39+17,26*39+22]){
    if(!this.rind.has(a.fromBufferAttribute(pts,k).normalize())){this.detachDecor('label');break}
   }
  }
  if(this.currentStem&&!this.rind.has(Y))this.detachDecor('stem')
 }
 destroy(){disposeTree(this.mount)}
}

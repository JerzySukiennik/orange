import {T,V,Q,X,Y,Z,sin,cos,min,max,clamp,smooth,abs,mix,disposeTree} from './math.js'
import {Bridges} from './strands.js'
import {tray} from './setting.js'
import {nearFiber,Pluck} from './pith.js'
const p=new V(),a=new V(),b=new V(),c=new V(),d=new V(),rot=new Q(),q=new Q()
const rnd=()=>Math.random()-.5
const pixels=(x,y)=>Math.hypot(x,y)
export class Touch {
 constructor(game){
  this.g=game;this.s=game.stage;this.ui=game.ui
  this.pointers=new Map();this.drag=null;this.pinch=0
  const el=this.el=this.s.canvas
  el.addEventListener('pointerdown',e=>this.down(e))
  el.addEventListener('pointermove',e=>this.move(e))
  el.addEventListener('pointerup',e=>this.up(e))
  el.addEventListener('pointercancel',e=>this.cancel())
  el.addEventListener('lostpointercapture',e=>{if(this.drag?.id===e.pointerId)this.cancel()})
  el.addEventListener('contextmenu',e=>e.preventDefault())
  el.addEventListener('wheel',e=>{
   e.preventDefault()
   if(!this.drag)this.g.zoom(this.s.zoomTarget*Math.exp(-e.deltaY*(e.deltaMode===1?.066:e.ctrlKey?.009:.0018)))
  },{passive:false})
  for(const name of ['gesturestart','gesturechange','gestureend'])el.addEventListener(name,e=>e.preventDefault())
  window.addEventListener('blur',()=>this.cancel())
 }
 hit(x,y){
  const g=this.g,s=this.s
  s.point(x,y)
  const hits=[]
  const visit=(root,cluster,item)=>{
   root.traverseVisible(node=>{
    const tag=node.userData.tag
    if(!node.isMesh||!tag||['lint','fiber','links'].includes(tag))return
    const list=s.ray.intersectObject(node,false)
    if(list.length)hits.push({cluster,item,tag,owner:node.userData.owner,point:list[0].point,distance:list[0].distance,node})
   })
  }
  for(const cluster of g.clusters)visit(cluster.mount,cluster,null)
  for(const item of g.table.items)visit(item.root,null,item)
  hits.sort((a,b)=>a.distance-b.distance)
  return hits[0]||null
 }
 nearest(x,y){
  let k=Infinity,best=this.g.active
  for(const c of this.g.clusters)if(c.mount.visible){
   const z=this.s.project(c.center(a))
   const f=pixels(z.x-x,z.y-y)
   if(f<k){k=f;best=c}
  }
  return best
 }
 down(e){
  if(e.button>2||this.g.busy||!this.g.started)return
  e.preventDefault()
  const x=e.clientX,y=e.clientY
  this.el.setPointerCapture(e.pointerId)
  this.pointers.set(e.pointerId,{x,y})
  if(this.pointers.size===2){
   const entries=[...this.pointers.entries()]
   this.cancel()
   this.pointers=new Map(entries)
   const [u,v]=entries.map(k=>k[1])
   this.pinch=max(1,pixels(u.x-v.x,u.y-v.y));this.startZoom=this.s.zoomTarget
   return
  }
  if(this.pointers.size>2||this.pinch)return
  const g=this.g,s=this.s,ui=this.ui
  const hit=this.hit(x,y)
  const cluster=g.active=hit?.cluster||this.nearest(x,y)
  const mode=e.button!==0||e.shiftKey?'rotate':ui.mode
  const point=hit?.point||cluster.mount.position.clone()
  const item=hit?.item
  const tag=hit?.tag
  const h=this.drag={id:e.pointerId,x,y,x0:x,y0:y,prevX:x,prevY:y,vx:0,vy:0,tm:performance.now(),
   age:0,distance:0,hit,cluster,tag,point,owner:hit?.owner,item,kind:'turn',dirty:false,lastSound:0,wet:-.5,
   changed:false,history:false,local:cluster.root.worldToLocal(point.clone()).normalize()}
  if(!hit&&mode==='peel'&&s.ray.intersectObjects(s.setting.bowl,false).length)h.bowl=true
  if(mode==='cut'){
   if(!g.canCut()){
    this.drag=null;ui.say(cluster.half?'Obie połówki możesz teraz obrać':'Do cięcia potrzebny jest cały owoc');return
   }
   h.kind='slice'
  }else if(mode==='rotate'){
   if(item){this.mark(h);g.table.grab(item);this.hold(h,item)}
   else if(hit)h.liftable=true
  }else if(mode==='mist'){
   h.kind='spray';this.mark(h)
   this.spray(h,hit)
  }else if(mode==='eat'&&hit){
   this.drag=null;g.eat(hit);return
  }else if(mode==='press'&&hit){
   if(item&&item.tag!=='wedge'){
    this.drag=null;ui.say('Ściśnij owoc albo wybraną cząstkę');return
   }
   h.kind='squeeze'
   this.mark(h)
   if(item)g.table.grab(item)
   this.press(h)
   g.foley.play(item||cluster.skin<.9?'pull':'rustle',.35,.86)
  }else if(item){
   this.mark(h);g.table.grab(item)
   this.hold(h,item)
  }else if(hit){
   if(['leaf','stem','label'].includes(tag))h.kind='decor'
   else if(cluster.rind.remaining){
    h.kind='skin'
    if(tag!=='rind'){
     const idx=cluster.rind.triangle(h.local,true),n=cluster.rind.net.centers[idx]
     if(n&&n.dot(h.local)>(cluster.half?.92:.93))h.local.copy(n)
     else h.kind='turnSkin'
    }
   }else if(tag==='wedge'){
    h.kind='segment'
    h.part=cluster.wedges[h.owner]
   }
   if(h.kind!=='turnSkin')cluster.scoot(.21)
  }
  if(!item&&['skin','segment','decor','squeeze','slice'].includes(h.kind)){
   cluster.physics.hold()
   h.braced=true
  }
  this.el.style.cursor=h.kind==='slice'?'crosshair':'grabbing'
  ui.moving(true)
  g.wake()
 }
 mark(h){
  if(!h.history){this.g.remember();h.history=true}
 }
 move(e){
  if(!this.pointers.has(e.pointerId))return
  const x=e.clientX,y=e.clientY
  this.pointers.set(e.pointerId,{x,y})
  if(this.pinch){
   if(this.pointers.size>=2){
    const [u,v]=this.pointers.values()
    this.g.zoom(this.startZoom*pixels(u.x-v.x,u.y-v.y)/this.pinch)
   }
   return
  }
  const h=this.drag
  if(!h||h.id!==e.pointerId)return
  const time=performance.now(),dt=clamp((time-h.tm)*.001,.008,.075)
  const amount=clamp(dt*24,.22,.85)
  h.vx=mix(h.vx,(x-h.x)/dt,amount);h.vy=mix(h.vy,(y-h.y)/dt,amount)
  h.tm=time;h.x=x;h.y=y
  h.dirty=true;this.g.wake()
 }
 up(e){
  this.pointers.delete(e.pointerId)
  if(this.pinch){if(!this.pointers.size)this.pinch=0;return}
  const h=this.drag
  if(!h||h.id!==e.pointerId)return
  if(h.x!==e.clientX||h.y!==e.clientY){
   h.x=e.clientX;h.y=e.clientY
   h.dirty=true
  }
  if(h.dirty)this.apply(h)
  this.release(h)
 }
 tick(dt){
  const h=this.drag
  if(!h)return false
  h.age+=dt
  if(h.dirty)this.apply(h)
  if(h.kind==='segment'&&!h.links&&h.distance<.034&&!h.checked){
   if(h.age<.37)return true
   h.checked=true
   const pos=h.part.worldToLocal(h.point.clone())
   const pick=nearFiber(h.part,pos)
   if(pick){
    this.mark(h)
    h.kind='fiber'
    h.pluck=new Pluck(h.cluster,h.part,pick)
    this.g.foley.play('prick',.26,1.36,h.point.x)
   }
  }
  if(h.kind==='fiber'){
   h.pluck.step(h,min(.028,dt))
   return h.pluck.since<.67||performance.now()-h.tm<400
  }
  if(h.kind==='turn'&&h.liftable&&h.distance<.034&&!h.start){
   if(h.age<.31)return true
   this.mark(h)
   h.kind='lift'
   h.cluster.physics.hold(true)
   h.grab=h.cluster.offset.clone().sub(h.point)
   h.liftHeight=h.cluster.support()*(1-h.cluster.drain*.147)
   this.g.foley.play('rustle',.32,1,h.point.x)
  }
  if(h.kind==='lift'&&h.age<.56){this.lift(h);return true}
  if(h.kind==='squeeze'){this.press(h);return h.age<1.6}
  if(h.kind==='spray'&&h.age<2.1){
   if(h.age-h.wet>.296)this.spray(h,this.hit(h.x,h.y))
   return true
  }
  return false
 }
 apply(h){
  const g=this.g,s=this.s,cluster=h.cluster
  const dx=h.x-h.x0,dy=h.y-h.y0
  const length=pixels(dx,dy)
  h.dirty=false
  h.distance=max(h.distance,length*s.pixel)
  if(h.kind==='slice'){
   if(length>3){
    const center=s.project(cluster.mount.position),r=1.09/s.pixel
    const u=dx/length,v=dy/length
    h.axis=new V().copy(s.right).multiplyScalar(u).addScaledVector(s.up,-v).normalize()
    this.ui.cut({x:center.x-r*u,y:center.y-r*v},{x:center.x+r*u,y:center.y+r*v})
   }
  }else if(h.kind==='turn'||h.kind==='turnSkin'){
   if(!cluster.mount.visible||length<3&&!h.start)return
   if(!h.start){
    this.mark(h)
    h.start=cluster.physics.startDrag()
    h.k=s.pixel
   }
   cluster.physics.drag(h.start,dx*h.k,dy*h.k*1.41)
  }else if(h.kind==='lift'){
   this.lift(h)
  }else if(h.kind==='spray'){
   if(h.age-h.wet>.117)this.spray(h,this.hit(h.x,h.y))
  }else if(h.kind==='skin'){
   if(length>5||h.tear)this.peel(h,dx,dy)
  }else if(h.kind==='decor'){
   if(length>6)this.decor(h)
  }else if(h.kind==='segment'){
   if(length>5||h.links)this.pullSegment(h,dx,dy)
  }else if(h.kind==='hold')this.carry(h)
 }
 peel(h,dx,dy){
  const {cluster}=h,g=this.g,s=this.s
  if(!h.tear){
   this.mark(h)
   const tangent=a.copy(s.right).multiplyScalar(dx).addScaledVector(s.up,-dy).normalize()
   cluster.worldDir(b,h.local)
   tangent.addScaledVector(s.eye,-tangent.dot(b)/max(.29,s.eye.dot(b))).normalize()
   const dir=cluster.localDir(new V(),tangent)
   const eye=cluster.localDir(new V(),s.eye)
   h.tear=cluster.rind.start(h.local,dir,eye)
   cluster.localDir(h.tear.grav,c.copy(Y).negate())
   cluster.root.add(h.tear.root)
   g.foley.play('prick',.48,1.15,h.point.x)
  }
  const length=max(.055,h.distance*.841)
  if(h.tear.advance(length)){
   cluster.changed=true
   cluster.moisture.crop()
   cluster.checkDecor()
   if(length-h.lastSound>.138){
    const velocity=pixels(h.vx,h.vy)*s.pixel
    const tip=h.tear.grip()
    cluster.root.localToWorld(tip)
    const power=clamp(.43+velocity*.135,.38,1)
    g.foley.play('tear',power,clamp(.83+velocity*.061,.86,1.25),tip.x,.085)
    const spray=cluster.root.localToWorld(cluster.shape.at(h.tear.n))
    g.liquid.emit(spray,s.eye,2+power*4,'oil',.6)
    if(h.tear.snaps>2)g.liquid.emit(spray,s.up,3,'zest',.64)
    h.lastSound=length
   }
  }
 }
 finishPeel(h){
  const {cluster,tear}=h,g=this.g,s=this.s
  const node=tear.release()
  const sign=h.x>h.x0?1:-1
  const vel=this.velocity(h,1.2)
  vel.x+=sign*.77;vel.y+=.36;vel.z-=.46
  const spin=new V(rnd()*5,-sign*2.7,rnd()*7)
  const item=g.table.releaseNode(node,'peel',vel,spin)
  if(!item)disposeTree(node)
  cluster.moisture.crop()
  cluster.checkDecor()
  cluster.scoot(.35)
  cluster.changed=true
  if(!cluster.rind.remaining&&!cluster.available)cluster.mount.visible=false
  g.foley.play('pull',.69,1.02,h.point.x)
  g.liquid.emit(h.point,s.up,6,'zest',.72)
 }
 lift(h){
  const pos=this.s.onPlane(h.x,h.y,h.point,this.s.eye,p).add(h.grab)
  const lift=smooth(.3,.463,h.age)
  pos.y=clamp(pos.y+.31*lift,h.liftHeight+.035,h.liftHeight+1.79)
  pos.x=clamp(pos.x,1-tray.x,tray.x-1)
  pos.z=clamp(pos.z,.91-tray.z,tray.z-.91)
  h.cluster.offset.copy(pos)
  h.cluster.changed=true
 }
 hold(h,item){
  h.kind='hold';h.item=item
  h.grab=new V().copy(item.root.position).sub(this.s.onPlane(h.x,h.y,h.point))
  h.lift=0
 }
 carry(h){
  const target=this.s.onPlane(h.x,h.y,h.point,this.s.eye,p).add(h.grab)
  h.lift=min(1,h.distance*2.8)
  target.addScaledVector(this.s.eye,.48*h.lift)
  target.y=max(target.y,min(h.item.extent*.63,.42))
  this.g.table.move(h.item,target)
 }
 decor(h){
  this.mark(h)
  const item=h.cluster.detachDecor(h.tag,true)
  if(item){
   this.hold(h,item)
   h.grab.copy(item.root.position).sub(h.point)
   this.carry(h)
  }
 }

 pullSegment(h,dx,dy){
  const g=this.g,s=this.s,{cluster,part,owner}=h
  if(!h.links){
   this.mark(h)
   const f=cluster.shape
   const links=h.links=new Bridges(g.mat,755+owner*21,2300)
   for(let j=0;j<82;j++){
    const u=j%2?.014:.986
    const latitude=(.07+links.random()*.86)*(cluster.half?.5:1)+(cluster.half>0?.5:0)
    const r=links.random()**.59*.91+.085
    const pt=f.fleshPoint(owner,u,latitude,r)
    const neighbor=cluster.wedges[(owner+(u>.5?1:9))%10]
    if(r>.23&&(neighbor.parent!==cluster.root||!neighbor.visible))continue
    links.attach(pt,j,.0087)
   }
   cluster.root.add(links.node)
   h.grav=cluster.localDir(new V(),a.copy(Y).negate())
   h.follow=(pin,out)=>{out.copy(pin.start).applyMatrix4(part.matrix);return true}
   h.outward=cluster.worldDir(new V(),new V(sin(part.userData.angle),0,cos(part.userData.angle)))
   g.foley.play('prick',.42,1.05)
  }
  const span=s.pixel*pixels(dx,dy),k=smooth(.03,.52,span)
  p.copy(s.right).multiplyScalar(dx*s.pixel).addScaledVector(s.up,-dy*s.pixel)
  p.addScaledVector(h.outward,.19*k)
  p.addScaledVector(s.eye,.25*k)
  part.position.copy(p).applyQuaternion(q.copy(cluster.root.quaternion).invert())
  part.quaternion.setFromAxisAngle(Y,clamp(dx*s.pixel,-.5,.5)*.49)
  part.updateMatrix()
  const breaks=h.links.update(h.follow,h.grav)
  if(breaks)g.foley.play('tear',.43,1.17,h.point.x,.13)
  if(span>.62){
   const item=this.takeSegment(h,true)
   if(item){
    this.hold(h,item)
    h.grab.addScaledVector(s.eye,-.48)
   }
  }
 }
 takeSegment(h,held=false){
  const {cluster,part}=h,g=this.g
  h.links?.remove();h.links=null
  cluster.losePiece(part)
  const vel=this.velocity(h,1.62)
  vel.addScaledVector(h.outward,.98)
  const item=g.table.releaseNode(part,'wedge',vel,new V(-1.6,rnd()*7,rnd()*3),held)
  g.foley.play('pull',.82,.9,h.point.x)
  g.liquid.emit(h.point,this.s.eye,7,'juice',.6)
  cluster.scoot(.53)
  return item
 }
 spray(h,hit){
  const g=this.g,s=this.s
  h.wet=h.age
  const pnt=hit?.point||s.onPlane(h.x,h.y,a.set(0,.31,0),Y)
  if(hit?.cluster){
   const cluster=hit.cluster
   const n=cluster.root.worldToLocal(pnt.clone()).normalize()
   cluster.moisture.spray(n)
   s.uniforms.wetness.value=min(1,s.uniforms.wetness.value+.156)
  }
  g.liquid.emit(pnt,s.eye,30,'mist',.61)
  g.foley.play('mist',.61,1.05,pnt.x,.19)
 }
 press(h){
  const {item,cluster}=h,g=this.g
  const amount=clamp(.19+h.age*1.04+h.distance*.93)
  const force=item?1:cluster.skin<.85||cluster.half?.85:.56
  if(item){
   item.pressed=amount
   item.root.scale.set(1-amount*.43,1+amount*.12,1+amount*.09).multiplyScalar(1-.17*item.loss)
  }else cluster.press.goal=amount*force
  const juicy=item||cluster.half||cluster.skin<.96
  if(h.age>.09&&h.age-h.wet>.177&&h.age<1.46){
   h.wet=h.age
   const normal=p.copy(h.point).sub(item?item.root.position:cluster.mount.position).normalize()
   normal.y+=.36;normal.normalize()
   if(juicy&&(item?item.loss:cluster.drain)<1){
    const quantity=5+23*amount
    g.liquid.emit(h.point,normal,quantity,'juice',.68+.54*amount)
    g.foley.play('juice',.4+.49*amount,.92+amount*.12,h.point.x,.255)
    if(item)item.loss=min(1,item.loss+amount*.1)
    else cluster.drain=min(1,cluster.drain+amount*.054)
   }else if(!juicy){
    g.liquid.emit(h.point,normal,9,'oil',.61)
    g.foley.play('rustle',.35,.76,h.point.x,.26)
   }
  }
 }
 velocity(h,k=1){
  const time=performance.now()-h.tm
  const factor=this.s.pixel*k*(1.-smooth(20,162,time))
  return new V().copy(this.s.right).multiplyScalar(h.vx*factor).addScaledVector(this.s.up,-h.vy*factor).clampLength(0,5.75)
 }
 release(h){
  const g=this.g,s=this.s,ui=this.ui,{kind,cluster,item}=h
  this.drag=null
  if(kind==='skin'){
   if(!h.tear){
    const side=h.x>s.w*.5?-1:1
    h.distance=.24
    this.peel(h,side*16,22)
   }
   this.finishPeel(h)
  }else if(kind==='decor'){
   this.mark(h);cluster.detachDecor(h.tag)
  }else if(kind==='fiber'){
   if(h.distance<.047){
    h.pluck.cancel()
    g.history.pop()
    ui.say('Przytrzymaj, a potem pociągnij za białą nitkę')
   }else{
    h.pluck.step(h,1/60)
    h.pluck.release(this.velocity(h,.54))
   }
  }else if(kind==='segment'){
   if(h.links&&h.distance>.11)this.takeSegment(h)
   else{
    h.links?.remove()
    h.part.position.set(0,0,0);h.part.quaternion.identity()
    if(h.history)g.history.pop()
    cluster.scoot(.34)
    ui.say('Pociągnij cząstkę dalej od środka',1500)
   }
  }else if(kind==='turn'||kind==='turnSkin'){
   if(h.start){
    const f=h.k*(1-smooth(24,125,performance.now()-h.tm))
    cluster.physics.stopDrag(clamp(h.vx*f,-8,8),clamp(h.vy*f*1.41,-8,8))
   }else if(h.bowl)g.add()
   else if(kind==='turnSkin'||cluster.half&&h.hit)cluster.turnToPeel()
   else if(h.hit&&h.liftable){
    this.mark(h)
    const center=cluster.center(a)
    const tap=b.copy(center).sub(h.point);tap.y=0
    tap.clampLength(.86,1.52).multiplyScalar(1.48)
    cluster.physics.push(tap.x,tap.z)
   }
  }else if(kind==='lift'){
   const force=this.velocity(h,1.17)
   force.y=clamp(force.y,-4.65,5.75)
   force.x=clamp(force.x,-4.4,4.4)
   cluster.physics.free(force,new V(force.z*.66,.17,-force.x*.66))
  }else if(kind==='hold'){
   const vel=this.velocity(h,1.34)
   const spin=new V(vel.y,-vel.x,rnd()*3).multiplyScalar(1.33)
   if(h.distance<.066&&kind==='hold'){vel.y=2.42;spin.x=3}
   g.table.throw(item,vel,spin)
  }else if(kind==='slice'){
   ui.cut(null)
   const center=s.project(cluster.mount.position),r=1/s.pixel
   const dx=h.x-h.x0,dy=h.y-h.y0
   const t=clamp(((center.x-h.x0)*dx+(center.y-h.y0)*dy)/(dx*dx+dy*dy||1))
   const miss=pixels(h.x0+dx*t-center.x,h.y0+dy*t-center.y)
   if(h.axis&&h.distance>.41&&miss<r*.93)g.split(h.axis)
   else ui.say('Przeciągnij przez środek pomarańczy')
  }else if(kind==='squeeze'){
   cluster.press.goal=0
   if(item)g.table.throw(item)
   if(h.age<.12){
    g.foley.play('wet',.45,1.21,h.point.x)
    if(item||cluster.skin<.94||cluster.half)g.liquid.emit(h.point,s.eye,14,'juice',.78)
   }
  }
  if(h.braced&&!g.busy)cluster.physics.free()
  this.restoreCursor()
  g.finish()
 }
 restoreCursor(){
  const mode=this.ui.mode
  this.el.style.cursor=mode==='cut'?'crosshair':['mist','eat'].includes(mode)?'pointer':'grab'
 }
 discard(){
  this.pointers.clear();this.pinch=0
  this.drag=null
  this.restoreCursor()
 }
 cancel(){
  const h=this.drag
  this.discard()
  this.ui.cut(null)
  this.ui.moving(false)
  if(!h)return
  if(h.history){this.g.undo();return}
  h.cluster.press.goal=0
  if(h.cluster.physics.fixed)h.cluster.physics.free()
  this.g.finish()
 }
}

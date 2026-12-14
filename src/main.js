import {T,V,Q,X,Y,Z,PI,TAU,sin,cos,min,max,sqrt,abs,clamp,smooth,mix,ease,disposeTree} from './math.js'
import {Foley} from './audio.js'
import {Stage} from './lighting.js'
import {Shape,labelMap} from './fruit.js'
import {Cluster} from './cluster.js'
import {Sections} from './sections.js'
import {Table} from './table.js'
import {Liquid} from './liquid.js'
import {Interface} from './interface.js'
import {Touch} from './touch.js'

const a=new V(),b=new V(),unit=new V(1,1,1)
export class Orchard {
 constructor(){
  this.clusters=[];this.history=[];this.transitions=[]
  this.loose=new Set()
  this.stage=new Stage(document.querySelector('#scene'))
  this.mat=this.stage.material.bind(this.stage)
  this.sections=new Sections(this.mat)
  this.table=new Table(this.stage,this.foley=new Foley())
  this.liquid=new Liquid(this.stage)
  this.mode=0;this.next=378
  this.last=0;this.clock=0;this.raf=0;this.started=false
  this.busy=false;this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  this.draw=this.draw.bind(this)
 }
 async start(){
  await Promise.all([this.stage.start(),this.table.start()])
  this.ui=new Interface(this)
  this.touch=new Touch(this)
  this.reset(0,true)
  const resize=()=>{
   this.stage.resize()
   this.frame()
   this.wake()
  }
  window.addEventListener('resize',resize)
  window.visualViewport?.addEventListener('resize',resize)
  document.addEventListener('visibilitychange',()=>{
   if(!document.hidden){this.last=0;this.wake()}else this.touch.cancel()
  })
  this.stage.canvas.addEventListener('webglcontextrestored',()=>{this.stage.setting.dirty=true;this.wake()})
  await this.stage.prepare(this.active,this.liquid,this.table.shadows)
  this.started=true
  this.draw(performance.now())
  await new Promise(resolve=>requestAnimationFrame(resolve))
  document.documentElement.dataset.ready='true'
 }
 wake(){
  if(!this.started||this.raf)return
  this.raf=requestAnimationFrame(this.draw)
 }
 animate(duration,apply,end=null,transient=null){
  this.transitions.push({time:0,duration:this.reduced?duration*.52:duration,apply,end,transient})
  this.wake()
 }
 animations(dt){
  for(let i=this.transitions.length-1;i>=0;i--){
   const tr=this.transitions[i]
   tr.time+=dt
   const t=min(1,tr.time/tr.duration)
   tr.apply(t)
   if(t>=1){
    this.transitions.splice(i,1)
    if(tr.end)tr.end()
   }
  }
  return this.transitions.length>0
 }
 interrupt(){
  this.touch.discard()
  for(const tr of this.transitions)if(tr.transient)disposeTree(tr.transient)
  this.transitions.length=0;this.busy=false
  this.ui.cut(null)
  this.ui.stage.classList.remove('busy')
  this.ui.moving(false)
 }
 readyToSlice(){
  this.stage.setting.serve(3-this.capacity())
  const target=this.canCut()?this.active:this.clusters.find(c=>this.canCut(c))
  if(target)this.sections.prepare(target.shape)
  else this.sections.release()
 }
 frame(){
  const s=this.stage
  const whole=this.clusters.filter(c=>c.mount.visible)
  const wide=1-smooth(s.minZoom,.85,s.zoomTarget)
  if(!whole.length){
   s.frameTarget=mix(max(1.05,4.7/max(3.66*s.aspect,2.86)),1,wide)
   s.track.set(0,.41,0);this.tilt=mix(.688,1.027,wide)
   return
  }
  const cut=whole.some(c=>c.half)
  const multiple=whole.length>1
  const h=max(3.66,2.86/s.aspect,s.h<540?4.04:3.58),w=h*s.aspect
  const loose=this.table.items.length>0
  let left=Infinity,back=Infinity,right=-Infinity,front=-Infinity
  for(const c of whole){
   const p=c.landing||c.center(a)
   left=min(left,p.x);right=max(right,p.x);back=min(back,p.z);front=max(front,p.z)
  }
  const dx=right-left,dz=front-back
  const midX=.5*(left+right),midZ=.5*(back+front)
  this.tilt=mix(cut?.695:multiple?.537:.426,1.027,wide)
  const itemSpace=loose?max(1.037,3.38/w):1
  const spread=max((dx+2.68)/w,(2.27+dz*sin(this.tilt))*1.51/h)
  const goal=max(itemSpace,spread,cut?1.045:1)
  s.frameTarget=mix(goal,1,wide)
  const zoom=s.zoomTarget
  const rx=clamp((w*goal/zoom-dx-2.55)*.373,0,.91)
  const rz=clamp((h*goal/zoom-3.17-dz*.74)*.51,0,.83)
  const z=midZ-clamp(midZ,-rz,rz)
  const x=midX-clamp(midX,-rx,rx)
  const close=smooth(1.07,1.93,zoom)
  s.track.set(x*(1-wide),mix(cut?.72:.932,.46,wide),z*(1-wide))
  if(this.active?.mount.visible&&close>0){
   const p=this.active.center(a)
   s.track.x=mix(x,p.x,close)
   s.track.z=mix(z,p.z,close)
  }
 }
 draw(now){
  this.raf=0
  const dt=this.last?clamp((now-this.last)*.001,.001,.052):.016
  this.last=now;this.clock+=dt
  const s=this.stage
  let moving=this.touch.tick(dt)
  moving=this.animations(dt)||moving
  moving=this.table.tick(dt)||moving
  for(const c of this.clusters)moving=c.sync(dt)||moving
  this.frame()
  if(s.el!==this.tilt){
   s.el+=(this.tilt-s.el)*(1-Math.exp(-dt*7))
   if(abs(this.tilt-s.el)<.0003)s.el=this.tilt
   s.cameraUpdate();moving=true
  }
  moving=s.tick(dt)||moving
  this.setOcclusion()
  const was=this.liquid.quiet
  moving=this.liquid.tick(dt)||moving
  if(!was&&this.liquid.quiet)this.ui.update()
  s.draw(moving)
  if(moving)this.wake()
  else{this.last=0;this.ui.update()}
 }
 setOcclusion(){
  const {fruits,fruitCount}=this.stage.uniforms
  let i=0
  for(const c of this.clusters){
   if(!c.mount.visible)continue
   const center=c.center(a)
   const r=(c.half?.835:.97)*(.9+.1*min(1,c.skin*7))*min(1,.32+c.available*.118)
   fruits.value[i++].set(center.x,center.y,center.z,r*c.mount.scale.x)
  }
  fruitCount.value=i
 }
 cleanUnused(){
  const active=new Set(this.table.items)
  for(const s of this.history)for(const {i} of s.items)active.add(i)
  for(const i of this.loose)if(!active.has(i)){disposeTree(i.root);this.loose.delete(i)}
  for(const i of active)this.loose.add(i)
 }
 remember(){
  const state={clusters:this.clusters.map(c=>c.save()),active:this.clusters.indexOf(this.active),
   items:this.table.snapshot(),stains:this.liquid.save(),wet:this.stage.uniforms.wetness.value}
  this.history.push(state)
  if(this.history.length>24)this.history.shift()
  this.cleanUnused()
  this.ui.update()
  return state
 }
 undo(){
  if(!this.history.length){this.touch.cancel();return}
  this.interrupt()
  const state=this.history.pop()
  this.table.clearMounts()
  this.table.clear()
  this.clusters.forEach(c=>c.destroy())
  this.clusters=state.clusters.map(data=>new Cluster(this,new Shape(this.mode,data.seed),data.half,data))
  this.active=this.clusters[state.active]||this.clusters[0]
  this.table.restore(state.items)
  this.liquid.load(state.stains)
  this.stage.uniforms.wetness.value=state.wet
  this.cleanUnused()
  this.frame()
  this.ui.select('peel')
  this.readyToSlice()
  this.foley.play('rustle',.35,1.04)
  this.wake()
 }
 reset(type=this.mode,first=false){
  this.interrupt()
  this.table.clearMounts()
  for(const c of this.clusters)c.destroy()
  for(const i of this.table.items)this.loose.add(i)
  this.table.clear()
  this.liquid.clear();this.liquid.type=type
  this.history.length=0;this.cleanUnused()
  this.mode=type
  const shape=this.shape=new Shape(type,this.next)
  this.next=100+Math.floor(Math.random()*910534)
  const u=this.stage.uniforms
  u.variant.value=type;u.wetness.value=0
  u.sticker.value?.dispose();u.sticker.value=labelMap(shape)
  this.active=new Cluster(this,shape)
  this.clusters=[this.active]
  this.frame()
  this.zoom(1)
  this.ui.brand(type);this.ui.select('peel')
  this.readyToSlice()
  if(!first){
   this.foley.unlock()
   this.active.offset.y+=.36
   this.active.physics.free(new V(.081,-1.34,.056),new V(.16,-.26,-.094))
   this.foley.play('rustle',.29,1.08)
  }
  this.wake()
 }
 finish(){
  if(!this.active.mount.visible)this.active=this.clusters.find(c=>c.mount.visible)||this.active
  for(const item of this.table.items)this.loose.add(item)
  this.frame()
  this.ui.moving(false)
  this.ui.update()
  this.readyToSlice()
  this.wake()
 }
 turn(dir){
  if(this.busy||this.touch.drag)return
  const along=dir==='ArrowLeft'||dir==='ArrowRight'
  const k=dir==='ArrowLeft'||dir==='ArrowUp'?-1.41:1.41
  if(!this.active.mount.visible)return
  this.foley.unlock()
  if(this.clock-(this.lastTurn??-1)>.38)this.remember()
  this.lastTurn=this.clock
  this.active.physics.push(along?k:0,along?0:k)
  this.wake()
 }
 toss(){
  if(this.busy||this.touch.drag)return
  this.foley.unlock()
  if(!this.active.mount.visible)return
  this.remember()
  this.active.toss()
  this.foley.play('rustle',.35,1.18)
  this.wake()
 }
 zoom(z){
  const s=this.stage
  this.stage.zoomTarget=clamp(z,s.minZoom,3)
  this.ui.scale(this.stage.zoomTarget)
  this.wake()
 }
 sweep(){
  if(this.busy||this.touch.drag)return
  const scraps=this.table.items.filter(i=>i.tag!=='wedge')
  if(!scraps.length&&!this.liquid.stains.length)return
  this.remember()
  this.liquid.clear()
  this.foley.play('rustle',.7,.87)
  for(const item of scraps){
   const prev=item.root
   const root=prev.clone(true)
   root.traverse(o=>{if(o.geometry)o.geometry=o.geometry.clone()})
   this.stage.scene.add(root)
   this.table.take(item)
   const start=root.position.clone()
   this.animate(.34,t=>{
    root.position.x=start.x+(start.x<0?-1:1)*t*t*3.1
    root.position.y=start.y+sin(PI*t)*.16
    root.scale.setScalar(1-t*t)
   },()=>disposeTree(root),root)
  }
  this.finish()
 }
 capacity(){
  return 3-new Set(this.clusters.filter(c=>c.mount.visible).map(c=>c.shape.seed)).size
 }
 add(){
  if(this.busy||this.touch.drag)return
  if(!this.capacity()){this.ui.say('Na tacy są już trzy owoce');return}
  this.remember()
  const keep=[]
  for(const c of this.clusters){
   if(c.mount.visible)keep.push(c)
   else{this.table.removeMount(c);c.destroy()}
  }
  this.clusters=keep
  const pos=new V()
  let best=-Infinity
  const occupied=this.clusters.map(c=>c.center(new V()))
  for(let i=0;i<96;i++){
   const x=cos(i*2.399963)*sqrt(i/96)*3.27
   const z=sin(i*2.399963)*sqrt(i/96)*2.12
   const space=occupied.reduce((d,q)=>min(d,Math.hypot(x-q.x,z-q.z)),9)
   const score=min(space,2.34)*3.2-.19*abs(x)-.46*abs(z)-.16*abs(x-2.2)
   if(score>best){best=score;pos.set(x,1.565,z)}
  }
  const shape=new Shape(this.mode,this.next)
  this.next=100+Math.floor(Math.random()*910534)
  const next=this.active=new Cluster(this,shape)
  this.clusters.push(next)
  const {point,rotation,size}=this.stage.setting.pick()
  const finish=new Q().setFromEuler(new T.Euler(.16,.33*(pos.x<0?-1:1),-.18))
  this.busy=true
  this.ui.stage.classList.add('busy')
  next.landing=pos
  next.physics.hold(true)
  next.offset.copy(point)
  next.root.quaternion.copy(rotation)
  const startArc=point.clone()
  this.animate(.515,t=>{
   const k=smooth(0,1,t)
   next.offset.lerpVectors(startArc,pos,k)
   next.offset.y+=sin(PI*t)*.81
   next.root.quaternion.copy(rotation).slerp(finish,k)
   next.root.scale.setScalar(mix(size,1,k))
   next.changed=true
  },()=>{
   next.landing=null
   next.physics.free(new V(-pos.x*.38,-1.24,-pos.z*.36),new V(-pos.z*.35,.41,pos.x*.34))
   this.busy=false
   this.ui.stage.classList.remove('busy')
   this.finish()
  })
  this.foley.play('rustle',.58,.89,pos.x)
  this.zoom(1)
  this.ui.select('peel')
  this.finish()
 }
 canCut(c=this.active){return c.mount.visible&&!c.half&&c.available===c.shape.count}
 split(direction){
  if(!this.canCut())return
  this.busy=true
  this.ui.stage.classList.add('busy')
  this.remember()
  const c=this.active,state=c.save(),s=this.stage,initial=state.rot
  const normal=Y.clone().applyQuaternion(initial)
  const center=c.offset.clone(),left=normal.x<0?1:-1
  const requested=direction.clone().cross(s.eye).normalize()
  const others=this.clusters.filter(t=>t!==c&&t.mount.visible).map(t=>t.center(new V()))
  let best=-Infinity
  const across=new V(),mid=new V(clamp(center.x,-2.16,2.16),0,clamp(center.z,-1.99,1.99))
  for(let k=0;k<32;k++){
   const angle=(k-16)*PI/32,dx=cos(angle),dz=sin(angle)
   let score=dx*.77+.83*abs(dx*requested.x+dz*requested.z)
   for(const side of [-1,1]){
    const x=mid.x+dx*side*1.04,z=mid.z+dz*side*1.04
    for(const o of others)score-=max(0,2.05-Math.hypot(o.x-x,o.z-z))*1.85
    score-=min(1,max(0,abs(z)-2.11))*2
   }
   if(score>best){best=score;across.set(dx,0,dz)}
  }
  this.foley.play('cut',.82,1,center.x)
  this.ui.cut(null)
  this.zoom(1)
  this.table.removeMount(c)
  const halves=[left,-left].map((side,i)=>{
   const data={...state,half:side,rot:initial,mask:state.mask.slice(),drops:state.drops.filter(d=>d[1]*side>0)}
   for(let k=0;k<data.mask.length;k++)if(c.rind.net.centers[k].y*side<0)data.mask[k]=0
   const part=new Cluster(this,c.shape,side,data,c.rind)
   part.moisture.crop()
   part.physics.hold(true)
   const angle=new V(i?-.186:.194,.917,i?.32:.385).normalize().multiplyScalar(-side)
   part.finish=new Q().setFromUnitVectors(normal,angle).multiply(initial)
   part.destination=mid.clone().addScaledVector(across,i?1.058:-1.058)
   part.destination.y=1.114+(i?.028:0)
   return part
  })
  this.clusters.splice(this.clusters.indexOf(c),1,...halves)
  c.destroy()
  this.liquid.emit(center,s.eye,21,'juice',.82)
  this.active=halves[0]
  this.animate(.437,t=>{
   const f=smooth(.14,1,t),q=smooth(0,.918,t)
   for(const part of halves){
    part.offset.copy(center).lerp(part.destination,q).addScaledVector(normal,.248*sin(PI*t)*part.half)
    part.offset.y+=sin(PI*t)*.236
    part.root.quaternion.copy(initial).slerp(part.finish,f)
    part.changed=true
   }
  },()=>{
   this.busy=false
   this.ui.stage.classList.remove('busy')
   halves.forEach((part,i)=>{
    const vel=across.clone().multiplyScalar(i?.56:-.61)
    vel.y=-1.
    part.physics.free(vel,new V(i?.22:-.21,i?.53:-.35,i?-.48:.51))
   })
   this.ui.select('peel');this.finish()
  })
 }
 eat(hit){
  const {cluster,item,tag,owner,point}=hit
  if(item&&item.tag!=='wedge'||!item&&tag!=='wedge'){
   this.ui.say('Wybierz odsłoniętą cząstkę');return
  }
  this.remember()
  let node
  if(item){
   const saved=item.root
   node=saved.children[0].clone(true)
   node.traverse(o=>{if(o.geometry)o.geometry=o.geometry.clone()})
   this.stage.scene.add(node)
   node.position.copy(saved.children[0].getWorldPosition(new V()))
   node.quaternion.copy(saved.children[0].getWorldQuaternion(new Q()))
   node.scale.copy(saved.children[0].getWorldScale(new V()))
   this.table.take(item)
  }else{
   node=cluster.wedges[owner]
   cluster.losePiece(node)
   this.stage.scene.attach(node)
   cluster.scoot(.56)
  }
  const pos=node.position.clone(),q=node.quaternion.clone(),sc=node.scale.clone(),s=this.stage
  const to=s.focus.clone().addScaledVector(s.eye,2.44).addScaledVector(s.up,-.92).sub(point)
  this.foley.play('pull',.58,1.04)
  this.liquid.emit(point,s.eye,9,'juice',.58)
  let bit=false
  this.animate(.52,t=>{
   const f=smooth(0,1,t)
   node.position.copy(pos).addScaledVector(to,f).addScaledVector(s.up,.61*sin(PI*t))
   node.quaternion.copy(q).premultiply(new Q().setFromAxisAngle(s.up,1.43*f))
   node.scale.copy(sc).multiplyScalar(1.-smooth(.58,1,t))
   if(!bit&&t>.49){
    bit=true;this.foley.play('wet',.83,1.08)
   }
  },()=>disposeTree(node),node)
  this.finish()
 }
}

export let game
try{
 game=new Orchard()
 await game.start()
}catch(error){
 console.error(error)
 document.querySelector('#loader span').textContent=game?'Nie udało się wczytać pomarańczy.':'Scena wymaga przeglądarki z obsługą WebGL 2.'
 document.querySelector('#retry').hidden=false
}

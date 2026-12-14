import {V,Q,Y,mesh,mix,sin,max,min,abs,clamp,smooth,disposeTree} from './math.js'
import {Filaments} from './strands.js'

const a=new V(),d=new V(),target=new V(),q=new Q()
export function nearFiber(part,point){
 const geo=part.children[1].geometry
 let dist=.24*.24,best
 const paths=geo.userData.strips||[]
 for(let i=0;i<paths.length;i++){
  if(part.userData.pulled?.includes(i))continue
  const pts=paths[i].data
  for(let j=0;j<pts.length;j+=4){
   const ds=a.fromArray(pts,j).distanceToSquared(point)
   if(ds<dist){dist=ds;best={i,k:j/4}}
  }
 }
 return best
}
export function unlink(part,i){
 const geo=part.children[1].geometry
 const strip=geo.userData.strips?.[i]
 if(!strip)return
 const pulled=part.userData.pulled??=[]
 if(pulled.includes(i))return
 pulled.push(i)
 const {offset,count}=strip
 geo.index.array.fill(geo.index.array[offset],offset,offset+count)
 geo.index.needsUpdate=true
}
export class Pluck {
 constructor(cluster,part,pick){
  this.cluster=cluster
  this.part=part
  this.which=pick.i
  const geo=part.children[1].geometry
  const {offset,count,data,tone}=geo.userData.strips[pick.i]
  this.tone=tone
  this.backup=geo.index.array.slice(offset,offset+count)
  unlink(part,pick.i)
  const base=this.base=[],pos=this.pos=[],last=this.last=[],radial=this.radial=[],radii=this.radii=[],len=this.len=[]
  for(let j=0;j<data.length;j+=4){
   const pt=new V().fromArray(data,j)
   len.push(j?len.at(-1)+pt.distanceTo(base.at(-1)):0)
   base.push(pt);pos.push(pt.clone());last.push(pt.clone())
   radial.push(pt.clone().normalize());radii.push(data[j+3]*1.18)
  }
  this.k=clamp(pick.k,1,base.length-2)
  this.f=new Filaments(base.length,7)
  this.node=mesh(this.f.geo,cluster.game.mat('STRAND'),'thread')
  this.node.frustumCulled=false
  cluster.root.add(this.node)
  this.gravity=cluster.localDir(new V(),Y).negate()
  this.peeled=0
  this.since=0
 }
 step(h,dt){
  this.since+=dt
  const {cluster,k,pos,last,base,radii,radial,len,f}=this
  const stage=cluster.game.stage
  const dx=(h.x-h.x0)*stage.pixel,dy=(h.y0-h.y)*stage.pixel
  const lift=smooth(0,.146,this.since)
  const distance=Math.hypot(dx,dy)
  this.peeled=max(this.peeled,distance*2.35+.186*lift)
  target.copy(stage.right).multiplyScalar(dx).addScaledVector(stage.up,dy)
  target.addScaledVector(stage.eye,.138*lift+min(.37,distance*.68))
  target.applyQuaternion(q.copy(cluster.root.quaternion).invert()).add(base[k])
  const size=base.length
  const free=i=>i!==k&&abs(len[i]-len[k])<this.peeled
  for(let i=0;i<size;i++){
   const p=pos[i]
   if(i===k){p.copy(target);continue}
   if(!free(i)){p.copy(base[i]);continue}
   a.subVectors(p,last[i]).multiplyScalar(.82).clampLength(0,.068)
   last[i].copy(p)
   p.add(a).addScaledVector(this.gravity,4.2*dt*dt)
  }
  for(let iter=0;iter<12;iter++){
   for(let j=0;j<size-1;j++){
    const i=iter%2?size-2-j:j
    const l=free(i),r=free(i+1)
    if(!l&&!r)continue
    d.subVectors(pos[i+1],pos[i])
    const length=max(.00001,d.length()),stretch=length-(len[i+1]-len[i])
    d.multiplyScalar(stretch/length*(l&&r?.5:1))
    if(l)pos[i].add(d)
    if(r)pos[i+1].sub(d)
   }
   for(let i=0;i<size;i++)if(free(i)){
    const radius=base[i].length()-.008
    if(pos[i].lengthSq()<radius*radius)pos[i].setLength(radius)
   }
  }
  f.reset()
  f.path(pos,radial,radii,this.tone,.71)
  f.finish()
 }
 cancel(){
  const geo=this.part.children[1].geometry
  geo.index.array.set(this.backup,geo.userData.strips[this.which].offset)
  geo.index.needsUpdate=true
  this.part.userData.pulled.pop()
  disposeTree(this.node)
 }
 release(velocity){
  const game=this.cluster.game
  if(!game.table.releaseNode(this.node,'thread',velocity,new V(.37,1.14,-1.7)))disposeTree(this.node)
  game.foley.play('prick',.26,1.42)
 }
}

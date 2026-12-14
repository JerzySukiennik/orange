import {T,V,PI,sin,cos,min,max,sqrt,abs,atan2,clamp,smooth,random,geometry,mesh,disposeTree} from './math.js'

const dX=Array.from({length:8},(_,i)=>cos(i*PI*.25)),dY=Array.from({length:8},(_,i)=>sin(i*PI*.25))
let net
function sphere(){
 if(net)return net
 const detail=54,base=new T.IcosahedronGeometry(1,detail-1)
 const p=base.attributes.position,rng=random(481)
 const map=new Map(),edges=new Map(),points=[],faces=new Uint32Array(p.count),adj=new Int32Array(p.count).fill(-1)
 for(let i=0;i<p.count;i++){
  const n=new V().fromBufferAttribute(p,i)
  const key=Math.round(n.x*1e5)+','+Math.round(n.y*1e5)+','+Math.round(n.z*1e5)
  if(!map.has(key)){
   map.set(key,points.length)
   points.push(n.add(new V(rng()-.5,rng()-.5,rng()-.5).multiplyScalar(.012)).normalize())
  }
  faces[i]=map.get(key)
 }
 const centers=[]
 for(let i=0;i<faces.length;i+=3){
  const n=points[faces[i]].clone().add(points[faces[i+1]]).add(points[faces[i+2]]).normalize()
  centers.push(n)
  for(let j=0;j<3;j++){
   const a=faces[i+j],b=faces[i+(j+1)%3]
   const key=min(a,b)*points.length+max(a,b)
   if(edges.has(key)){
    const k=edges.get(key)
    adj[k]=i/3;adj[i+j]=Math.floor(k/3)
    edges.delete(key)
   }else edges.set(key,i+j)
  }
 }
 base.dispose()
 net={points,faces,adj,centers,total:centers.length}
 return net
}

import {Shell} from './shell.js'
import {Bridges} from './strands.js'
const tempA=new V(),tempB=new V(),tempC=new V(),tempD=new V()
export class Rind {
 constructor(shape,mat,half=0,mask,source){
  this.mat=mat;this.shape=shape
  const {points,faces,total,centers}=this.net=sphere()
  this.total=this.remaining=total
  const boundary=new Uint8Array(points.length)
  this.mask=new Uint8Array(total).fill(1)
  this.half=half
  if(half){
   for(let i=0;i<total;i++)if(centers[i].y*half<0)this.mask[i]=0
   for(let j=0;j<faces.length;j++){
    const m=this.net.adj[j]
    if(m>=0&&this.mask[m]!==this.mask[Math.floor(j/3)])boundary[faces[j]]=1
   }
   this.total=0
   for(let j=0;j<total;j++)this.total+=this.mask[j]
  }
  if(mask)this.mask.set(mask)
  const size=points.length*3
  const prior=source?.shell
  const pos=prior?prior.pos.slice():new Float32Array(size)
  const inner=prior?prior.inner.slice():new Float32Array(size)
  const orig=prior?prior.origin.slice():new Float32Array(size)
  const q=new V()
  points.forEach((v,i)=>{
   if(prior&&!boundary[i])return
   if(boundary[i])v=v.clone().setY(0).normalize()
   v.toArray(orig,3*i)
   shape.at(v,0,q).toArray(pos,3*i)
   shape.at(v,shape.innerDepth(v),q).toArray(inner,3*i)
  })
  if(prior)this.normals=source.normals
  else{
   const g=geometry(pos,Array.from(faces))
   this.normals=g.attributes.normal.array
   g.dispose()
  }
  this.shell=new Shell(mat,pos,inner,orig,this.normals,total,'rind')
  this.root=this.shell.root
  this.scratch=new Uint8Array(total)
  this.queue=new Int32Array(total)
  this.array=new Int32Array(points.length)
  this.update(true)
 }
 get left(){return this.remaining/this.total}
 update(first=false){
  const {faces,adj,total}=this.net,shell=this.shell,mask=this.mask
  shell.reset()
  for(let i=0;i<total;i++)if(mask[i]){
   const k=i*3,a=faces[k],b=faces[k+1],c=faces[k+2]
   shell.face(a,b,c)
   if(!mask[adj[k]])shell.edge(a,b)
   if(!mask[adj[k+1]])shell.edge(b,c)
   if(!mask[adj[k+2]])shell.edge(c,a)
  }
  shell.finish(first)
  this.remaining=shell.len/3
 }
 triangle(direction,onlySkin=false){
  const centers=this.net.centers
  let best=-2,at=-1
  for(let i=0;i<this.net.total;i++)if(!onlySkin||this.mask[i]){
   const d=centers[i].dot(direction)
   if(d>best){best=d;at=i}
  }
  return at
 }
 has(dir){return !!this.mask[this.triangle(dir)]}
 start(dir,tangent,viewer){
  if(this.remaining<this.total*.965||this.half){
   const f=tangent.clone().projectOnPlane(dir).normalize()
   const b=new V().crossVectors(dir,f).normalize()
   const scores=[0,0,0,0,0,0,0,0]
   const {centers}=this.net
   for(let j=0;j<centers.length;j+=4){
    if(!this.mask[j])continue
    const n=centers[j],z=dir.dot(n)
    if(z<-.12||z>.99)continue
    const tx=n.dot(f),ty=n.dot(b)
    for(let k=0;k<8;k++){
     const x=tx*dX[k]+ty*dY[k],y=ty*dX[k]-tx*dY[k]
     if(x>.04&&abs(y)<.47)scores[k]+=(1-abs(y))*(.86+.44*z)
    }
   }
   let pick=0,best=scores[0]
   for(let k=1;k<8;k++){
    const s=scores[k]*(.72+.22*dX[k])
    if(s>best*1.04){pick=k;best=s}
   }
   if(pick)tangent=f.multiplyScalar(dX[pick]).addScaledVector(b,dY[pick])
  }
  return new Tear(this,dir,tangent,viewer)
 }
 tidy(){
  const {adj,total}=this.net,seen=this.scratch,q=this.queue,mask=this.mask
  seen.fill(0)
  let changed=false
  for(let i=0;i<total;i++){
   if(!mask[i]||seen[i])continue
   let end=1
   q[0]=i;seen[i]=1
   for(let j=0;j<end;j++){
    const a=3*q[j]
    for(let k=a;k<a+3;k++){
     const next=adj[k]
     if(next>=0&&mask[next]&&!seen[next]){
      seen[next]=1;q[end++]=next
     }
    }
   }
   if(end<236||this.remaining<380){
    changed=true
    for(let j=0;j<end;j++)mask[q[j]]=0
   }
  }
  if(changed)this.update()
 }
 bestDirection(eye){
  const {centers}=this.net,mask=this.mask
  let best=0,score=-1
  for(let i=0;i<mask.length;i+=17)if(mask[i]){
   const n=centers[i]
   let k=0
   for(let j=0;j<mask.length;j+=29)if(mask[j])k+=max(0,n.dot(centers[j])-.37)
   k*=1+.09*n.dot(eye)
   if(k>score){best=i;score=k}
  }
  if(score<0)best=mask.indexOf(1)
  return centers[best].clone()
 }
}

class Tear {
 constructor(rind,dir,tangent,view){
  const {total,centers,adj,points,faces}=rind.net
  const seed=rind.triangle(dir,true)
  this.rind=rind
  this.n=centers[seed].clone()
  this.t=tangent.clone().projectOnPlane(this.n).normalize()
  if(this.t.lengthSq()<.001)this.t.set(.2,.8,.42).projectOnPlane(this.n).normalize()
  this.b=new V().crossVectors(this.n,this.t).normalize()
  this.view=view
  this.width=.556+.063*sin(seed*137)
  this.phase=(seed*1.7351)%6.28
  const time=this.time=new Float32Array(total).fill(15),q=rind.queue,mask=rind.mask,seen=rind.scratch
  seen.fill(0)
  const map=this.map=rind.array.fill(-1),vtx=[],ids=this.ids=[]
  q[0]=seed;seen[seed]=1
  let end=1
  for(let j=0;j<end;j++){
   const i=q[j],p=centers[i]
   const u=atan2(p.dot(this.t),p.dot(this.n)),v=Math.asin(clamp(p.dot(this.b),-1,1))
   if(i!==seed&&(u<-.335||u>2.34))continue
   const off=this.offset(u,v)
   const noise=.023*sin(p.x*39+p.z*25)+.018*sin(p.y*68-p.z*51)
   if(i!==seed&&(off+noise>1||off*off+min(u,0)**2*10.6>1+noise))continue
   time[i]=i===seed?0:max(0,u+off*off*.25+noise*.63,-u*.48+off*off*.16-.045)
   ids.push(i)
   const a=i*3
   for(let k=a;k<a+3;k++){
    const m=faces[k],s=adj[k]
    if(map[m]<0){map[m]=vtx.length;vtx.push(m)}
    if(s>=0&&!seen[s]&&mask[s]){q[end++]=s;seen[s]=1}
   }
  }
  if(rind.remaining<3230||ids.length<2150){
   const todo=rind.scratch
   todo.fill(0);let qend=1
   q[0]=seed;todo[seed]=1
   for(let j=0;j<qend&&qend<2800;j++){
    const i=q[j]
    for(let k=i*3;k<i*3+3;k++){
     const next=adj[k]
     if(next>=0&&mask[next]&&!todo[next]){todo[next]=1;q[qend++]=next}
    }
   }
   if(qend<2800){
    for(let j=0;j<qend;j++){
     const i=q[j]
     if(time[i]>=15){
      const p=centers[i]
      const u=atan2(p.dot(this.t),p.dot(this.n))
      if(abs(u)>1.65||p.dot(this.n)<.08)continue
      ids.push(i)
      for(let k=i*3;k<i*3+3;k++){
       const m=faces[k]
       if(map[m]<0){map[m]=vtx.length;vtx.push(m)}
      }
     }
     time[i]=Math.min(.4,Math.max(0,1.04-centers[i].dot(this.n)))
    }
   }
  }
  seen.fill(0);seen[seed]=1;q[0]=seed;end=1
  for(let j=0;j<end;j++){
   const i=q[j]
   for(let k=i*3;k<i*3+3;k++){
    const m=adj[k]
    if(m>=0&&!seen[m]&&time[m]!==15){
     seen[m]=1;time[m]=max(time[i],time[m]);q[end++]=m
    }
   }
  }
  ids.length=0
  for(let j=0;j<end;j++)ids.push(q[j])
  ids.sort((a,b)=>time[a]-time[b])
  this.vertices=vtx
  const size=vtx.length*3
  const rest=new Float32Array(size),params=this.params=new Float32Array(vtx.length*6)
  for(let j=0;j<vtx.length;j++){
   const i=vtx[j],p=points[i],u=atan2(p.dot(this.t),p.dot(this.n)),v=Math.asin(clamp(p.dot(this.b),-1,1))
   const off=this.offset(u,v)
   const k=6*j
   params[k]=u;params[k+1]=v;params[k+2]=off*off*.26
   params[k+3]=rind.shape.radius(p);params[k+4]=rind.shape.innerDepth(p)
   params[k+5]=sin(v*16+u*5+this.phase)
   p.toArray(rest,j*3)
  }
  this.shell=new Shell(rind.mat,new Float32Array(size),new Float32Array(size),rest,new Float32Array(size),ids.length,'peel')
  this.root=this.shell.root
  this.bridges=new Bridges(rind.mat,seed)
  this.root.add(this.bridges.node)
  this.grav=new V(0,-1,0)
  const anch=this.bridges.random
  const spacing=max(3,Math.floor(ids.length/431))
  for(let i=0;i<ids.length;i+=spacing){
   const face=ids[i]
   const m=faces[face*3+Math.floor(anch()*3)]
   const anchor=points[m]
   const pt=rind.shape.at(anchor,rind.shape.pith+.016)
   this.bridges.attach(pt,{face,index:map[m]},.0083)
  }
  this.follow=(pin,out)=>{
   if(rind.mask[pin.id.face])return false
   out.fromArray(this.shell.inside,pin.id.index*3)
   return true
  }
  this.unfurled=0;this.length=0;this.fold=1
 }
 offset(u,v){
  const a=this.phase
  const w=this.width*(.974+.134*sin(u*5.8+a)+.061*sin(u*11.7-a)+.032*sin(u*22+a))
  return abs(v-.108*sin(u*3.2)*cos(a+u)-.028*sin(12*u))* (1+.06*sin(v*15+u*19))/w
 }
 advance(amount){
  const length=clamp(amount,.045,2.4)
  const rind=this.rind,ids=this.ids,time=this.time,mask=rind.mask
  const prev=this.unfurled
  while(this.unfurled<ids.length&&time[ids[this.unfurled]]<=length)mask[ids[this.unfurled++]]=0
  if(prev===this.unfurled&&this.length>0)return false
  this.length=min(length,time[ids[this.unfurled-1]]+.06)
  rind.update()
  this.bend(1)
  this.snaps=this.bridges.update(this.follow,this.grav)
  return true
 }
 bend(fold){
  const {n,t,b,shell,params,unfurled,ids,time,length,rind,map}=this
  const {faces,adj}=rind.net
  const p=tempA,normal=tempB,axis=tempC,along=tempD
  const h=rind.shape.h
  this.fold=fold
  const drift=.094*sin(length*3.2)*cos(this.phase+length)+.023*sin(length*12)
  for(let j=0;j<params.length;j+=6){
   const u=params[j],v=params[j+1],r=params[j+3],thick=params[j+4]
   const cv=cos(v)
   const contour=min(.28,((v-drift)/this.width)**2*.205)
   const arc=max(u,length-.23*params[j+2]-.77*contour)
   const dist=(arc-u)*cv
   const a=cos(arc),q=sin(arc)
   axis.copy(n).multiplyScalar(a).addScaledVector(t,q)
   along.copy(t).multiplyScalar(a).addScaledVector(n,-q)
   const bend=.147+.017*params[j+5]
   const stop=clamp(2.44-arc*.585+this.view.dot(t)*.55+.18*params[j+5],1.13,2.88)
   const edge=min(dist,bend*stop),tail=dist-edge
   const phi=edge/bend
   const st=sin(phi),ct=cos(phi)
   const curve=tail*.65
   const dr=bend*(1-ct)+tail*sin(phi-curve*.41),dt=-bend*st-tail*cos(phi-curve*.41)
   const soft=.6+.19*sin(this.phase)
   const relaxed=(1-fold)*soft
   const k=(arc-u)*.74
   p.copy(axis).multiplyScalar(cv*r+dr*fold+(1-cos(k))*relaxed)
   p.addScaledVector(along,dt*fold-sin(k)*(1-fold)*1.32)
   p.addScaledVector(b,sin(v)*r)
   p.y*=h;p.z*=.993
   const i=j/2
   p.toArray(shell.pos,i)
   const angle=(phi-curve)*fold+k*(1-fold)
   normal.copy(axis).multiplyScalar(cos(angle)*cv).addScaledVector(along,sin(angle)*cv).addScaledVector(b,sin(v)).normalize()
   normal.toArray(shell.normals,i)
   p.addScaledVector(normal,-thick).toArray(shell.inner,i)
  }
  shell.reset()
  const at=time[ids[unfurled-1]]
  for(let j=0;j<unfurled;j++){
   const i=ids[j]*3
   const a=map[faces[i]],d=map[faces[i+1]],c=map[faces[i+2]]
   shell.face(a,d,c)
   if(adj[i]<0||time[adj[i]]>at)shell.edge(a,d)
   if(adj[i+1]<0||time[adj[i+1]]>at)shell.edge(d,c)
   if(adj[i+2]<0||time[adj[i+2]]>at)shell.edge(c,a)
  }
  shell.finish(true)
 }
 grip(out=new V()){
  const idx=this.map[this.rind.net.faces[this.ids[0]*3]]
  return out.fromArray(this.shell.pos,3*idx)
 }
 release(){
  this.bridges.remove()
  const before=this.grip()
  this.bend(.075)
  this.root.position.copy(before.sub(this.grip()))
  this.shell.compact()
  this.rind.tidy()
  return this.root
 }
 cancel(){
  for(let j=0;j<this.unfurled;j++)this.rind.mask[this.ids[j]]=1
  this.rind.update()
  disposeTree(this.root)
 }
}

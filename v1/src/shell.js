import {T,V,sin,cos,min,max,sqrt,abs,mix,clamp,mesh} from './math.js'
import {Filaments} from './strands.js'

const samples=4,levels=[0,.052,.15,.26,.4,.58,.76,.93,1],depth=levels.length
const pa=new V(),pb=new V(),radial=new V(),tangent=new V(),out=new V(),pt=new V(),no=new V()
const tip=new V(),base=new V(),along=new V(),towards=new V(),detail=new V(),rr=new V()
function attr(array,d=3){return new T.BufferAttribute(array,d).setUsage(T.DynamicDrawUsage)}
function renew(g,n,k){
 for(const a of Object.values(g.attributes)){
  a.clearUpdateRanges();a.addUpdateRange(0,max(1,n*a.itemSize));a.needsUpdate=true
 }
 g.setDrawRange(0,k)
 g.index.clearUpdateRanges();g.index.addUpdateRange(0,max(1,k));g.index.needsUpdate=true
 g.boundingSphere=null;g.boundingBox=null
}
function allocate(g,p,origin,n,i){
 g.dispose()
 g.setAttribute('position',attr(p))
 g.setAttribute('origin',attr(origin))
 g.setAttribute('normal',attr(n))
 g.setIndex(attr(i,1))
}
function smoothPoint(src,dst,i,prev,next){
 const l=prev[i],r=next[i]
 if(l<0||r<0)return
 const l2=prev[l]<0?l:prev[l],r2=next[r]<0?r:next[r]
 const l3=prev[l2]<0?l2:prev[l2],r3=next[r2]<0?r2:next[r2]
 for(let j=0;j<3;j++){
  dst[3*i+j]=.266*src[3*i+j]+.212*(src[3*l+j]+src[3*r+j])+.115*(src[3*l2+j]+src[3*r2+j])+.04*(src[3*l3+j]+src[3*r3+j])
 }
}
function interpolate(src,dst,id,p,a,b,q,t){
 const s=1-t,k1=.5*t*s*s,k2=-.5*t*t*s
 for(let j=0;j<3;j++){
  const u=src[3*a+j],v=src[3*b+j]
  dst[3*id+j]=mix(u,v,t*t*(3-2*t))+k1*(v-src[3*p+j])+k2*(src[3*q+j]-u)
 }
}
export class Shell {
 constructor(mat,outer,inner,orig,normals,count,tag){
  this.root=new T.Group()
  this.pos=outer
  this.inner=inner
  this.normals=normals
  this.origin=orig
  this.count=count
  this.size=orig.length/3
  this.tag=tag
  this.prev=new Int32Array(this.size)
  this.next=new Int32Array(this.size)
  this.link=new Int32Array(this.size)
  this.index=new Uint32Array(count*3)
  this.ends=new Uint32Array(count*3)
  this.everts=new Uint32Array(count*3)
  this.eidx=new Uint32Array(count*3)
  this.outerGeo=new T.BufferGeometry()
  this.innerGeo=new T.BufferGeometry()
  this.edgeGeo=new T.BufferGeometry()
  this.skin=mesh(this.outerGeo,mat('SKIN'),tag)
  this.pith=mesh(this.innerGeo,mat('PITH'),tag)
  this.walls=mesh(this.edgeGeo,mat('EDGE'),tag)
  this.fuzz=new Filaments(tag==='peel'?4600:8900,4)
  this.strands=mesh(this.fuzz.geo,mat('STRAND'),'lint')
  this.root.add(this.skin,this.pith,this.walls,this.strands)
  this.reserve(min(count*3,tag==='peel'?384:768))
  this.reset()
 }
 reserve(n){
  this.capacity=n
  const size=(this.size+n*(samples-1))*3
  this.outer=new Float32Array(size);this.inside=new Float32Array(size)
  this.norm=new Float32Array(size);this.inverse=new Float32Array(size)
  this.coord=new Float32Array(size)
  this.faces=new Uint32Array(this.count*3+n*3*(samples-1))
  this.back=new Uint32Array(this.faces.length)
  allocate(this.outerGeo,this.outer,this.coord,this.norm,this.faces)
  allocate(this.innerGeo,this.inside,this.coord,this.inverse,this.back)
  const len=n*samples*depth
  this.wall=new Float32Array(len*3)
  this.wallNormal=new Float32Array(len*3)
  this.wallOrigin=new Float32Array(len*3)
  this.wallIndex=new Uint32Array(n*samples*(depth-1)*6)
  this.wallUV=new Float32Array(len*2)
  allocate(this.edgeGeo,this.wall,this.wallOrigin,this.wallNormal,this.wallIndex)
  this.edgeGeo.setAttribute('uv',attr(this.wallUV,2))
 }
 reset(){
  this.len=0
  this.edges=0
  this.prev.fill(-1);this.next.fill(-1)
 }
 face(a,b,c){
  const j=this.len
  this.index[j]=a;this.index[j+1]=b;this.index[j+2]=c
  this.len+=3
 }
 edge(a,b){
  const e=this.edges++
  this.everts[e]=a;this.ends[e]=b;this.eidx[e]=this.len-3
  this.prev[b]=a;this.next[a]=b;this.link[a]=e
 }
 edgePoint(e,i){
  return i===0?this.everts[e]:i===samples?this.ends[e]:this.size+e*(samples-1)+i-1
 }
 refine(){
  const {prev,next,norm,coord,outer,inside,faces}=this
  for(let j=0;j<this.edges;j++){
   const k=this.everts[j]
   smoothPoint(this.pos,outer,k,prev,next)
   smoothPoint(this.inner,inside,k,prev,next)
   smoothPoint(this.normals,norm,k,prev,next)
   smoothPoint(this.origin,coord,k,prev,next)
  }
  let cursor=this.len
  for(let e=0;e<this.edges;e++){
   const a=this.everts[e],b=this.ends[e],p=prev[a]===-1?a:prev[a],q=next[b]===-1?b:next[b]
   let f=this.eidx[e],corner=-1
   for(let j=0;j<3;j++)if(faces[f+j]===a&&faces[f+(j+1)%3]===b)corner=faces[f+(j+2)%3]
   if(corner===-1){
    const from=max(this.len,cursor-3*samples*3)
    for(let k=cursor-3;k>=from;k-=3)for(let j=0;j<3;j++){
     if(faces[k+j]===a&&faces[k+(j+1)%3]===b){corner=faces[k+(j+2)%3];f=k}
    }
   }
   for(let i=1;i<samples;i++){
    const m=this.edgePoint(e,i),t=i/samples
    interpolate(outer,outer,m,p,a,b,q,t)
    interpolate(inside,inside,m,p,a,b,q,t)
    interpolate(coord,coord,m,p,a,b,q,t)
    interpolate(norm,norm,m,p,a,b,q,t)
   }
   if(corner!==-1)for(let i=0;i<samples;i++){
    const k=i===0?f:cursor
    faces[k]=this.edgePoint(e,i)
    faces[k+1]=this.edgePoint(e,i+1)
    faces[k+2]=corner
    if(i>0)cursor+=3
   }
  }
  return cursor
 }

 rim(){
  const {prev,next,norm,coord,outer,inside,faces,link}=this
  const fuzz=this.fuzz
  fuzz.reset()
  let cursor=0
  for(let e=0;e<this.edges;e++){
   const k=this.everts[e],end=this.ends[e],nextE=link[end]
   for(let j=0;j<samples;j++){
    const m=this.edgePoint(e,j)
    const last=j===0?this.edgePoint(link[prev[k]],samples-1):this.edgePoint(e,j-1)
    const following=this.edgePoint(e,j+1)
    const id=(e*samples+j)*depth
    const to=j+1===samples?nextE*samples*depth:id+depth
    pa.fromArray(outer,3*m);pb.fromArray(inside,3*m)
    radial.fromArray(norm,3*m).normalize()
    rr.fromArray(coord,3*m).normalize()
    tangent.fromArray(outer,3*following).sub(detail.fromArray(outer,3*last)).normalize()
    out.crossVectors(tangent,radial).normalize()
    const {x,y,z}=rr
    const sliced=abs(y)<.0001&&abs(coord[3*following+1])<.00015
    const g=sin(84*x-91*z+29*y)*cos(149*y+77*z-13*x)
    const grain=sin(257*x+218*y+333*z)*cos(421*y-139*z)
    const phase=137*x-251*y+157*z
    const fray=sliced?0:.007*g+.0038*grain
    if(!sliced){
     pa.addScaledVector(out,fray*.53).addScaledVector(radial,grain*.0015)
     pb.addScaledVector(out,fray*1.6).addScaledVector(radial,.0049*g+.0057*grain)
    }
    pa.toArray(outer,3*m);pb.toArray(inside,3*m)
    no.copy(radial).addScaledVector(out,.19).normalize().toArray(norm,3*m)
    for(let d=0;d<depth;d++){
     const idx=id+d,t=levels[d],wave=sin(t*3.14159265)
     const pulp=t*wave
     const bulk=sliced?0:.006*wave+.013*sin(phase+t*4)*pulp+.0035*grain*wave+.009*pulp
     pt.lerpVectors(pa,pb,t).addScaledVector(out,bulk)
     pt.toArray(this.wall,idx*3)
     const turn=sliced?0:.85*Math.pow(1-t,13)-.84*Math.pow(t,10)
     no.copy(out).addScaledVector(radial,turn+wave*g*.24).addScaledVector(tangent,.39*grain*wave).normalize()
     no.toArray(this.wallNormal,idx*3)
     no.copy(rr).multiplyScalar(1-.1*t).toArray(this.wallOrigin,idx*3)
     this.wallUV[2*idx]=sliced?1:0;this.wallUV[2*idx+1]=1-t
     if(d<depth-1){
      const other=to+d,ind=this.wallIndex
      ind[cursor++]=idx;ind[cursor++]=idx+1;ind[cursor++]=other
      ind[cursor++]=idx+1;ind[cursor++]=other+1;ind[cursor++]=other
     }
    }
    if(!sliced&&grain>.29&&g>-.46&&fuzz.rings<fuzz.capacity-7){
     const rootT=.68+.28*g
     base.lerpVectors(pa,pb,rootT).addScaledVector(out,.006)
     const length=.007+.033*grain*grain+.012*g*g
     const size=.0013+.0025*(g*.5+.5)
     along.copy(out).addScaledVector(radial,-.21+.53*g).addScaledVector(tangent,sin(phase)*.71).normalize()
     for(let l=0;l<=5;l++){
      const s=l*.2
      tip.copy(base).addScaledVector(along,length*s).addScaledVector(radial,-s*s*.011+.004*sin(phase+s*6)).addScaledVector(tangent,.006*sin(s*4))
      fuzz.ring(tip,along,radial,size*(1.015-s*s),.61,s,grain)
     }
    }
   }
  }
  fuzz.finish()
  this.strands.visible=fuzz.length>0
  renew(this.edgeGeo,this.edges*samples*depth,cursor)
  this.walls.visible=cursor>0
 }
 finish(){
  if(this.edges>this.capacity)this.reserve(Math.ceil(this.edges*1.36))
  this.outer.set(this.pos);this.inside.set(this.inner);this.norm.set(this.normals);this.coord.set(this.origin)
  this.faces.set(this.index.subarray(0,this.len))
  const count=this.edges?this.refine():this.len
  const verts=this.size+this.edges*(samples-1)
  this.rim()
  for(let j=0;j<count;j+=3){
   this.back[j]=this.faces[j];this.back[j+1]=this.faces[j+2];this.back[j+2]=this.faces[j+1]
  }
  for(let i=0;i<verts*3;i++)this.inverse[i]=-this.norm[i]
  renew(this.outerGeo,verts,count)
  renew(this.innerGeo,verts,count)
  this.pith.visible=this.tag==='peel'
  this.root.visible=count>0
 }
 compact(){
  for(const node of this.root.children){
   const geo=node.geometry
   const len=geo.drawRange.count
   if(!len)continue
   const idx=geo.index.array
   const remap=new Map()
   const active=[]
   const out=[]
   for(let j=0;j<len;j++){
    const old=idx[j]
    if(!remap.has(old)){remap.set(old,active.length);active.push(old)}
    out.push(remap.get(old))
   }
   const small=new T.BufferGeometry()
   for(const [key,a] of Object.entries(geo.attributes)){
    const dest=new Float32Array(active.length*a.itemSize)
    for(let k=0;k<active.length;k++)for(let d=0;d<a.itemSize;d++)dest[k*a.itemSize+d]=a.array[active[k]*a.itemSize+d]
    small.setAttribute(key,new T.BufferAttribute(dest,a.itemSize))
   }
   small.setIndex(out);small.computeBoundingSphere()
   geo.dispose();node.geometry=small
  }
 }
}

import * as T from '../vendor/three.module.min.js'
export {T}
export const V = T.Vector3, Q = T.Quaternion
export const TAU = Math.PI*2, PI = Math.PI
export const {sin,cos,sqrt,exp,abs,pow,min,max,atan2,acos,floor,round} = Math
export const clamp = (x,lo=0,hi=1)=>max(lo,min(hi,x))
export const mix = (a,b,t)=>a+(b-a)*t
export const smooth = (a,b,t)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u)}
export const ease = t=>1-pow(1-t,3)
export function random(seed) {
 let s=seed|0
 return ()=>{
  s=(s+0x6D2B79F5)|0
  let v=Math.imul(s^(s>>>15),1|s)
  v=(v+Math.imul(v^(v>>>7),61|v))^v
  return ((v^(v>>>14))>>>0)/4294967296
 }
}
export const X=new V(1,0,0), Y=new V(0,1,0), Z=new V(0,0,1)
export function mesh(geo,mat,tag,owner) {
 const o=new T.Mesh(geo,mat)
 o.userData={tag,owner}
 o.layers.enable(1)
 return o
}
export function geometry(pos,index,rest,uv,normals) {
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setIndex(index)
 if(rest)geo.setAttribute('origin',new T.Float32BufferAttribute(rest,3))
 if(uv)geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 if(normals)geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 else geo.computeVertexNormals()
 return geo
}
export function grid(w,h,get,flip=false) {
 const p=[],t=[],uv=[],r=[]
 for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
  const u=i/w,v=j/h,a=get(u,v,i,j),k=j*(w+1)+i
  p.push(a.x,a.y,a.z)
  if(a.rest)r.push(a.rest.x,a.rest.y,a.rest.z)
  uv.push(u,v)
  if(i<w&&j<h)flip?t.push(k,k+w+1,k+1,k+1,k+w+1,k+w+2):t.push(k,k+1,k+w+1,k+1,k+w+2,k+w+1)
 }
 return geometry(p,t,r.length?r:null,uv)
}
export function disposeTree(root) {
 const seen=new Set()
 root.traverse(o=>{if(o.geometry&&!o.geometry.userData.shared&&!seen.has(o.geometry)){seen.add(o.geometry);o.geometry.dispose()}
 if(o.isInstancedMesh)o.dispose()})
 root.removeFromParent()
}
export class Damped {
 constructor(value=0){this.value=this.goal=value;this.v=0}
 settle(value=this.goal){this.value=this.goal=value;this.v=0}
 tick(dt,omega=20,damping=.86){
  if(this.value===this.goal&&!this.v)return false
  let n=Math.ceil(dt/.009)
  const d=dt/n
  while(n--){
   this.v+=(omega*omega*(this.goal-this.value)-2*damping*omega*this.v)*d
   this.value+=this.v*d
  }
  if(abs(this.value-this.goal)<.00012&&abs(this.v)<.001)this.settle()
  return true
 }
}

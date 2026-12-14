import {T,V,mesh} from './math.js'
import {wedge} from './fruit.js'

export class Sections {
 constructor(material){
  this.mat=material
  this.cache=new Map()
 }
 prepare(shape){
  if(!shape||this.seed===shape.seed||this.failed||typeof Worker==='undefined')return
  this.release()
  this.seed=shape.seed
  try{
   const w=this.worker=new Worker(new URL('./sections-worker.js',import.meta.url),{type:'module'})
   w.onmessage=({data})=>{
    if(data.seed!==this.seed)return
    this.cache.set(data.side*(data.i+1),data)
    if(this.cache.size===2*shape.count){w.terminate();this.worker=null}
   }
   w.onerror=()=>{this.failed=true;this.release()}
   w.postMessage({seed:shape.seed,type:shape.type})
  }catch{this.failed=true}
 }
 get(shape,i,side){
  const key=side*(i+1)
  const data=side&&shape.seed===this.seed&&this.cache.get(key)
  if(!data)return wedge(shape,i,this.mat,side)
  const root=new T.Group()
  root.name='segment'
  root.userData=data.userData
  for(const entry of data.children){
   const geo=new T.BufferGeometry()
   for(const [name,[array,size]] of Object.entries(entry.attrs)){
    geo.setAttribute(name,new T.BufferAttribute(array,size))
   }
   geo.setIndex(new T.BufferAttribute(entry.index,1))
   if(entry.strips)geo.userData.strips=entry.strips
   geo.boundingSphere=new T.Sphere(new V().copy(entry.center),entry.radius)
   root.add(mesh(geo,this.mat(entry.material),entry.userData.tag,i))
  }
  return root
 }
 release(){
  this.worker?.terminate()
  this.worker=null
  this.cache.clear()
  this.seed=null
 }
}

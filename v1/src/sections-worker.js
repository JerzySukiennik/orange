import {Shape,wedge} from './fruit.js'

self.onmessage=({data})=>{
 const {seed,type}=data
 const shape=new Shape(type,seed)
 for(let i=0;i<shape.count;i++)for(const side of [-1,1]){
  const part=wedge(shape,i,k=>k,side)
  const buffers=[]
  const children=part.children.map(({geometry:g,userData,material})=>{
   const attrs={}
   for(const [name,attr] of Object.entries(g.attributes)){
    attrs[name]=[attr.array,attr.itemSize]
    buffers.push(attr.array.buffer)
   }
   const index=g.index.array
   buffers.push(index.buffer)
   g.computeBoundingSphere()
   return {attrs,index,material,userData,strips:g.userData.strips,radius:g.boundingSphere.radius,center:g.boundingSphere.center}
  })
  self.postMessage({seed,side,i,userData:part.userData,children},buffers)
 }
}

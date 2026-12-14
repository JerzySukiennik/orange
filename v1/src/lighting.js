import {T,V,clamp,random} from './math.js'
import {surface,vertex} from './shaders.js'
import {Setting} from './setting.js'

function canopy(){
 const c=document.createElement('canvas'),s=1024
 c.width=c.height=s
 const g=c.getContext('2d'),rng=random(17)
 g.fillStyle='white'
 g.fillRect(0,0,s,s)
 g.fillStyle='#353535'
 g.strokeStyle='#353535'
 g.lineCap='round'
 function leaf(x,y,r,l){
  g.save();g.translate(x,y);g.rotate(r)
  g.beginPath();g.moveTo(-2,0)
  g.bezierCurveTo(l*.43,-l*.35,l*.66,-l*.12,l,0)
  g.bezierCurveTo(l*.55,l*.32,l*.23,l*.23,-2,0)
  g.fill()
  g.restore()
 }
 function limb(x,y,r,l,depth){
  const u=x+l*Math.cos(r),v=y+l*Math.sin(r)
  g.lineWidth=depth*4
  g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
  if(depth>1){
   limb(u,v,r+.35+rng()*.42,l*.75,depth-1)
   limb(u,v,r-.2-rng()*.74,l*.71,depth-1)
  }
  for(let i=0;i<4;i++){
   const off=.23+i*.23
   leaf(x+(u-x)*off,y+(v-y)*off,r+(i%2?1:-1)*(.35+.74*rng()),70+rng()*114)
  }
 }
 limb(-42,88,.13,180,3)
 limb(160,-16,.99,141,2)
 limb(1090,930,-2.14,238,3)
 limb(965,1135,-2.71,188,2)
 limb(-61,541,.1,74,1)
 const d=document.createElement('canvas')
 d.width=d.height=s
 const b=d.getContext('2d')
 b.fillStyle='#ddd';b.fillRect(0,0,s,s)
 b.filter='blur(19px)'
 b.drawImage(c,0,0)
 const tex=new T.CanvasTexture(d)
 tex.flipY=false
 return tex
}

async function tile(name){
 const tex=await new T.TextureLoader().loadAsync('./assets/'+name+(name.includes('.')?'':'.png'))
 tex.flipY=false;tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.anisotropy=4
 return tex
}

export class Stage {
 constructor(canvas){
  this.canvas=canvas
  this.mobile=matchMedia('(pointer:coarse)').matches
  this.renderer=new T.WebGLRenderer({canvas,antialias:!this.mobile,alpha:false,stencil:false,powerPreference:'default'})
  this.scene=new T.Scene()
  this.scene.background=new T.Color(0xece7de)
  this.camera=new T.PerspectiveCamera(26,1,.08,44)
  this.ray=new T.Raycaster()
  this.mouse=new T.Vector2()
  this.right=new V(1,0,0)
  this.up=new V()
  this.eye=new V()
  this.focus=new V(0,.932,0)
  this.track=this.focus.clone()
  this.tools={}
  this.zoom=1
  this.zoomTarget=1
  this.frame=1
  this.frameTarget=1
  this.el=.426
  this.light=new T.OrthographicCamera(-5.83,5.83,5.83,-5.83,.1,20)
  const res=this.mobile?1280:1792
  this.target=new T.WebGLRenderTarget(res,res,{depthBuffer:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true})
  this.target.depthTexture=new T.DepthTexture(res,res,T.UnsignedIntType)
  this.interactive=new T.WebGLRenderTarget(1024,1024,{depthBuffer:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true})
  this.interactive.depthTexture=new T.DepthTexture(1024,1024,T.UnsignedIntType)
  this.light.layers.set(1)
  this.depth=new T.MeshBasicMaterial({side:T.DoubleSide,color:0xffffff})
  this.empty=new T.Color(0x000000)
  this.uniforms={
   sunInk:{value:this.target.texture},sunMap:{value:this.target.depthTexture},sunMatrix:{value:new T.Matrix4()},sun:{value:new V()},
   fruits:{value:Array.from({length:6},()=>new T.Vector4(0,0,0,0))},fruitCount:{value:0},viewSize:{value:new T.Vector2()},
   oak:{value:null},garden:{value:null},focal:{value:this.focus},
   action:{value:0},studio:{value:0},variant:{value:0},canopy:{value:canopy()},
   pulpPhoto:{value:null},zest:{value:null},grain:{value:null},cells:{value:null},sticker:{value:null},wetness:{value:0}
  }
  this.setLight(0)
  this.resize()
 }
 async start(){
  const [z,g,c,pulp,oak,garden]=await Promise.all(['zest','grain','vesicles','pulp.jpg','oak.webp','garden.webp'].map(tile))
  this.uniforms.oak.value=oak;this.uniforms.garden.value=garden
  pulp.flipY=false;pulp.anisotropy=4;this.uniforms.pulpPhoto.value=pulp
  this.uniforms.zest.value=z;this.uniforms.grain.value=g;this.uniforms.cells.value=c
  this.setting=new Setting(this)
 }
 material(key){
  if(this.tools[key])return this.tools[key]
  const transparent=['DROP','POOL','DEW','DUST','CONTACT','TUMBLER','WATER'].includes(key)
  const mat=new T.ShaderMaterial({uniforms:this.uniforms,vertexShader:vertex,fragmentShader:surface,
   defines:{['IS_'+key]:1},side:['DROP','DEW','SKIN','DUST'].includes(key)?T.FrontSide:T.DoubleSide,
   transparent,depthWrite:!transparent,forceSinglePass:true})
  mat.defaultAttributeValues.origin=[0,0,0]
  this.tools[key]=mat
  return mat
 }
 setLight(id){
  const dir=this.uniforms.sun.value
  if(id===1)dir.set(.46,1,.56)
  else if(id===2)dir.set(-.94,.85,-.54)
  else dir.set(-.86,1,-.38)
  dir.normalize()
  this.uniforms.studio.value=id
  if(this.setting)this.setting.dirty=true
  this.light.position.copy(dir).multiplyScalar(9.86)
  this.light.lookAt(0,0,0)
  this.light.updateMatrixWorld()
  this.uniforms.sunMatrix.value.multiplyMatrices(this.light.projectionMatrix,this.light.matrixWorldInverse)
 }
 resize(){
  const w=this.canvas.clientWidth,h=this.canvas.clientHeight
  this.w=w;this.h=h
  this.aspect=this.camera.aspect=w/h
  const dpr=clamp(Math.min(Math.max(2,window.devicePixelRatio||2),Math.sqrt((this.mobile?2580000:5700000)/(w*h))),1,2.8)
  this.full=dpr
  this.fast=Math.min(dpr,clamp(Math.sqrt((this.mobile?785000:1190000)/(w*h)),.86,this.mobile?1.61:1.22))
  this.dpr=0;this.quality(false)
  this.cameraUpdate()
 }
 get minZoom(){return clamp(Math.max(2.86,this.aspect*3.66)/10.63,.266,.62)}
 quality(action){
  const dpr=action?this.fast:this.full
  if(dpr!==this.dpr){
   this.dpr=dpr
   this.renderer.setDrawingBufferSize(this.w,this.h,dpr)
   this.uniforms.viewSize.value.set(this.w*dpr,this.h*dpr)
  }
  this.uniforms.action.value=action?1:0
 }
 async prepare(cluster,particles,contacts){
  const extra=new T.Group()
  const cap=cluster.wedges[0].children[0].geometry
  for(const name of ['CUT','FIBER','PITH','EDGE'])extra.add(new T.Mesh(cap,this.material(name)))
  this.scene.add(extra)
  contacts.setColorAt(0,new T.Color(0xffffff))
  const ready=Promise.all([
   this.renderer.compileAsync(this.setting.background,this.camera),
   this.renderer.compileAsync(this.scene,this.camera)
  ])
  const r=this.renderer
  for(const entry of Object.values(this.uniforms)){
   if(entry.value?.isTexture&&!entry.value.isRenderTargetTexture&&!entry.value.isDepthTexture)r.initTexture(entry.value)
  }
  await ready
  const samples=[particles.droplets,particles.zest,particles.pools,contacts]
  const parts=cluster.wedges[0].children.slice(0,2)
  for(const o of samples)o.count=1
  for(const o of parts)o.visible=true
  r.setScissor(0,0,2,2)
  r.setScissorTest(true)
  r.render(this.scene,this.camera)
  r.setScissorTest(false)
  for(const o of samples)o.count=0
  for(const o of parts)o.visible=false
  this.scene.remove(extra)
 }
 cameraUpdate(){
  const portrait=this.aspect<.93
  this.eye.set(0,Math.sin(this.el),Math.cos(this.el))
  this.up.crossVectors(this.eye,this.right)
  const h=Math.max(3.66,2.86/this.aspect,this.h<540?4.04:3.58)
  this.worldH=h*this.frame/this.zoom
  this.pixel=this.worldH/this.h
  const distance=8.75+Math.max(0,this.worldH-6.1)*.86
  this.camera.position.copy(this.focus).addScaledVector(this.eye,distance)
  this.camera.lookAt(this.focus)
  this.camera.fov=360/Math.PI*Math.atan(.5*this.worldH/distance)
  this.camera.setViewOffset(this.w,this.h,0,this.h*(portrait?.037:.033),this.w,this.h)
  this.camera.updateProjectionMatrix()
  this.camera.updateMatrixWorld()
  if(this.setting)this.setting.dirty=true
 }
 tick(dt){
  if(this.zoom===this.zoomTarget&&this.frame===this.frameTarget&&this.focus.equals(this.track))return false
  this.focus.lerp(this.track,1-Math.exp(-dt*8.6))
  if(this.focus.distanceToSquared(this.track)<.000003)this.focus.copy(this.track)
  this.zoom+=(this.zoomTarget-this.zoom)*(1-Math.exp(-dt*21))
  this.frame+=(this.frameTarget-this.frame)*(1-Math.exp(-dt*6))
  if(Math.abs(this.zoom-this.zoomTarget)<.0002)this.zoom=this.zoomTarget
  if(Math.abs(this.frame-this.frameTarget)<.0002)this.frame=this.frameTarget
  this.cameraUpdate()
  return true
 }
 point(x,y){
  this.mouse.set(x/this.w*2-1,1-y/this.h*2)
  this.ray.setFromCamera(this.mouse,this.camera)
  return this.ray.ray
 }
 onPlane(x,y,point,normal=this.eye,out=new V()){
  const ray=this.point(x,y)
  const d=normal.dot(ray.direction)
  if(Math.abs(d)<.0001)return out.copy(point)
  return ray.at((normal.dot(point)-normal.dot(ray.origin))/d,out)
 }
 project(p){
  const v=p.clone().project(this.camera)
  return {x:(1+v.x)*this.w*.5,y:(1-v.y)*this.h*.5}
 }
 draw(action=false){
  this.quality(action)
  const scene=this.scene,r=this.renderer
  const buffer=action?this.interactive:this.target
  this.uniforms.sunInk.value=buffer.texture
  this.uniforms.sunMap.value=buffer.depthTexture
  const bg=scene.background
  scene.background=this.empty
  r.setRenderTarget(buffer)
  scene.overrideMaterial=this.depth
  r.render(scene,this.light)
  scene.overrideMaterial=null
  scene.background=bg
  this.setting.paint()
  r.setRenderTarget(null)
  r.render(scene,this.camera)
 }
}

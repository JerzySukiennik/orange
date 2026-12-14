import {T,V,Q,PI,TAU,sin,cos,min,max,sqrt,exp,abs,atan2,clamp,smooth,mix,random,grid,mesh,geometry,Y} from './math.js'

import {lace} from './strands.js'

export const cultivars=[
 {name:'Valencia',id:'4014',height:.994,pith:.096,green:'#163d78'},
 {name:'Navel',id:'4012',height:.966,pith:.132,green:'#1b5236'},
 {name:'Moro',id:'4381',height:.948,pith:.107,green:'#47234f'}
]

export class Shape {
 constructor(type,seed){
  this.type=type
  this.seed=seed
  this.variety=cultivars[type]
  this.rng=random(seed)
  this.delta=this.rng()*TAU
  this.h=this.variety.height+(this.rng()-.5)*.045
  this.pith=this.variety.pith
  this.count=10
 }
 radius(n){
  const x=n.x,y=n.y,z=n.z,t=this.delta
  const p=atan2(x,z)
  const r=sqrt(x*x+z*z)
  const swell=.0105*sin(5*x+2*z+t)*cos(3*y+t)+.0081*cos(7*y-3*x+t)*sin(5*z+2*y)+.0032*cos(14*x+8*y+t)*cos(12*z+3*x)
  const wrinkles=(sin(p*8+2*r+t)*.008+cos(p*12-r*4)*.006+sin(p*19+r*6)*.003)*smooth(.015,.13,r)*exp(-r*r*10)
  const fold=(y>0?.079:this.type===1?.098:.048)*exp(-r*r*(y>0?52:141))
  const navel=(y<0?.019:.008)*exp(-((r-.112)**2)*477)
  const noise=.0014*sin(51*x+24*y)*sin(57*z-32*x+t)+.0017*cos(28*y+18*x)*cos(33*z+18*y+t)
  return 1+swell+wrinkles-fold+navel+noise+.012*sin(3*p+t)*r*r-.012*y
 }
 at(n,depth=0,out=new V()){
  const a=this.radius(n)-depth
  return out.set(n.x*a,n.y*a*this.h,n.z*a*.993)
 }
 innerDepth(n){
  return this.pith-.014+.008*sin(n.x*18+n.y*5)*cos(n.z*11+n.x*21)+.0023*sin(n.x*63+n.z*33)
 }
 boundary(i,t){
  const a=i/this.count*TAU
  return a+.026*sin(3*a+this.delta)+.022*cos(a*4+t*PI*1.6)+.012*sin(t*16+3*a+this.delta)+.045*sin(t*5+this.delta)
 }
 fleshPoint(index,u,t,r=1,offset=0){
  const theta=(t-.5)*PI
  const a=mix(this.boundary(index,t),this.boundary(index+1,t),u)
  const n=new V(sin(a)*cos(theta),sin(theta),cos(a)*cos(theta))
  const k=sin(u*PI)
  const edge=(1-Math.pow(max(0,k),.48))
  const depth=this.pith+.006+.026*edge-.005*k+.007*sin(t*19+index)*cos(a*13)+.0025*sin(a*79+t*33)*sin(t*57+a*11)-offset
  const q=this.at(n,depth)
  q.y*=1+.03*(1-r)*cos(theta)
  q.x*=r;q.z*=r
  return q
 }
}

export function wedge(shape,index,materials,half=0){
 const root=new T.Group()
 root.name='segment'
 const rng=random(shape.seed+83*index),rows=half?42:78
 const section=[]
 for(let j=0;j<=15;j++){
  const z=j/15
  section.push([.078+.852*z,.003+.42*Math.pow(1-z,13),.04+.63*Math.pow(z,7)])
 }
 for(let j=1;j<=6;j++){
  const a=(j/6)*PI*.5
  section.push([.93+.07*sin(a),.003+.088*(1-cos(a)),.63-.15*sin(a)])
 }
 for(let j=1;j<=16;j++){
  const k=j/16
  section.push([1,.091+.818*k,.48-.42*Math.pow(sin(PI*k),.44)])
 }
 const other=section.slice(0,21).reverse()
 for(const [r,u,edge] of other)section.push([r,1-u,edge])
 section.push([.078,.423,.04])
 const phase=rng()*12
 const geo=grid(section.length-1,rows,(v,t,j)=>{
  if(half)t=t*.5+(half>0?.5:0)
  let [r,u,edge]=section[j]
  const inner=1-r
  const shift=sin(t*25+index+r*4)*.003+sin(28*r+t*15+phase)*.002
  u=clamp(u+shift,.004,.996)
  const rr=r*(.995+.005*sin(PI*t))
  const pt=shape.fleshPoint(index,u,t*.997+.0015,rr)
  pt.rest=new V(r,.11+.37*smooth(.87,1,r)+.5*inner*inner,edge)
  return pt
 })
 const uv=geo.attributes.uv
 for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)+index*.151,uv.getY(j)*(half?.5:1)+(half>0?.5:0))
 const pulp=mesh(geo,materials('FLESH'),'wedge',index)
 const fibers=mesh(lace(shape,index,half),materials('STRAND'),'fiber',index)
 root.add(pulp,fibers)
 if(half){
  const aa=shape.boundary(index,.5),ab=shape.boundary(index+1,.5)
  const source=[[-.088,.177,1031,1062],[.171,.704,1044,1046],[.706,1.173,1045,1031],[1.176,1.704,1047,1040],[1.705,2.139,1049,1031],[2.143,2.421,1031,1050]]
  const which=[1,4,0,2,1,5,3,2,0,5][index]
  const [start,end,near,far]=source[which]
  const flip=index===3||index===4||index===8
  const cap=grid(34,42,(u,v)=>{
   const a=mix(aa,ab,u),n=new V(sin(a),0,cos(a))
   const r=(shape.radius(n)-shape.pith+.016)*v
   const xx=flip?1-u:u
   const theta=mix(start,end,xx)+.011*sin(v*(2.5+.11*index)+index)*sin(PI*xx)
   const z=mix(near,far,xx)*v*(.985+.016*sin(PI*xx+index*2))
   const px=(1194-cos(theta)*z)/2048
   const py=(151+sin(theta)*z)/1536
   const rough=(.0032*sin(v*36+a*7)*sin(23*u+v*7)*sin(v*PI)+.0018*sin(36*u+12*v))*smooth(.08,.38,v)
   const center=.009*(1-smooth(.02,.13,v))
   const pt=new V(n.x*r,-half*(.003+rough-center),n.z*r*.993)
   pt.rest=new V(px,py,index)
   return pt
  },half===-1)
  const coords=cap.attributes.uv
  for(let j=0;j<coords.count;j++){
   const x=coords.getX(j),v=coords.getY(j)
   const theta=(index+x)*TAU/shape.count
   coords.setXY(j,.5+.453*sin(theta)*v,.5+.453*cos(theta)*v)
  }
  root.add(mesh(cap,materials('CUT'),'wedge',index))
  if(shape.type===0&&(index===0||index===8)){
   const a=(aa+ab)*.5
   const seed=grid(16,12,(u,v)=>{
    const r=sin(v*PI)**.63*(.031-.015*v)
    const p=new V(cos(u*TAU)*r,-half*(.005+sin(u*TAU)*r*.44),.145+.141*v)
    p.applyAxisAngle(Y,a+.065)
    p.rest=new V().copy(p).normalize()
    return p
   })
   root.add(mesh(seed,materials('FIBER'),'wedge',index))
  }
 }
 root.userData={index,angle:shape.boundary(index,.5)+PI/shape.count}
 return root
}

function calyx(shape,mat){
 const root=new T.Group()
 const y=shape.at(Y).y
 const geo=grid(100,14,(u,v)=>{
  const a=TAU*u,t=(.5+.5*cos(a*5+.68))**3
  const r=(.091+t*.069+.006*sin(13*a))*v
  const n=new V(sin(a)*r,sqrt(1-r*r),cos(a)*r)
  return shape.at(n,-.005-(1-v)*.036-.005*sin(8*a)*sin(PI*v)-.006*t*v**3)
 })
 const ring=mesh(geo,mat('CALYX'),'stem')
 const stem=grid(30,13,(u,v)=>{
  const a=u*TAU
  const r=(.049-.023*smooth(0,.35,v)+.002*cos(6*a))*(1-smooth(.91,1,v))
  return new V(.043*v*v+sin(a)*r,y+.018+.131*v+.009*sin(2*a)*v**6,-v*.018+cos(a)*r)
 })
 const stalk=mesh(stem,mat('STEM'),'stem')
 root.add(ring,stalk)
 return root
}

export function foliage(shape,mat){
 const root=calyx(shape,mat),y=shape.at(Y).y
 const leaf=new T.Group()
 const blade=grid(80,26,(u,v)=>{
  const t=v*2-1,w=(sin(PI*u)**.85)*(.314+.038*sin(PI*2*u))+.003
  const edge=w*(1+.012*sin(81*u+v*1.7)*t*t+.013*cos(35*u+v))
  const fold=-abs(t)*(.084+.043*sin(5*u))+.029*t*t
  const twist=t*(.106*cos(u*4.4)+.153)
  const mid=.012*exp(-abs(t)*22)
  const x=.017+u*1.38-.01*sin(5*u)-t*edge*.106
  const dy=.104+.121*sin(PI*u*1.21)-.126*u*u
  const z=-.018-.086*u-.036*sin(u*PI)-t*edge*.89
  const rc=.004*sin(u*66-abs(t)*8)*abs(t)
  const h=dy+sin(PI*u)**.73*(fold+twist+rc+mid)
  return new V(x,y+h,z)
 })
 leaf.add(mesh(blade,mat('LEAF'),'leaf'))
 root.add(leaf)
 return {root,leaf}
}

export function labelMap(shape){
 const c=document.createElement('canvas'),s=768
 c.width=s;c.height=504
 const g=c.getContext('2d')
 g.translate(384,252)
 const ink=shape.variety.green
 const paper='#fff6d4'
 g.fillStyle=paper;g.fillRect(-384,-252,768,504)
 function oval(x,y,color,width=0){
  g.beginPath();g.ellipse(0,0,x,y,0,0,TAU)
  if(width){g.strokeStyle=color;g.lineWidth=width;g.stroke()}else{g.fillStyle=color;g.fill()}
 }
 oval(363,232,ink)
 oval(341,213,paper,4)
 g.fillStyle=paper;g.textAlign='center'
 g.font='italic 700 '+(shape.type?174:148)+'px Georgia, serif'
 g.fillText(shape.variety.name,0,53,600)
 g.font='bold 39px Arial, sans-serif'
 g.fillText('•   '+shape.variety.id+'   •',0,145)
 g.save();g.translate(0,-95)
 g.fillStyle='#ffba36'
 g.beginPath();g.arc(0,0,49,PI,TAU);g.fill()
 g.strokeStyle='#ffba36';g.lineCap='round';g.lineWidth=7
 for(let i=0;i<11;i++){
  const a=-PI+i*PI/10
  g.beginPath();g.moveTo(63*cos(a),63*sin(a));g.lineTo((i%2?78:90)*cos(a),(i%2?78:90)*sin(a));g.stroke()
 }
 g.restore()
 const tex=new T.CanvasTexture(c);tex.flipY=false;tex.anisotropy=4
 return tex
}

export function makeLabel(shape,mat){
 const n=new V(.443,.232,.857).normalize()
 const rot=new Q().setFromUnitVectors(new V(0,0,1),n).multiply(new Q().setFromAxisAngle(new V(0,0,1),-.51))
 const geo=grid(38,28,(u,v)=>{
  const a=2*u-1,b=1-2*v
  const x=a*sqrt(1-b*b*.5),y=b*sqrt(1-a*a*.5)
  const d=new V(x*.259,y*.164,sqrt(1-x*x*.0671-y*y*.0269)).applyQuaternion(rot)
  const lift=.006+.0014*sin(x*23+y*19)+.018*smooth(.69,1,x)*smooth(.06,.68,-y)
  return shape.at(d,-lift)
 },true)
 const uv=geo.attributes.uv
 for(let i=0;i<uv.count;i++){
  const a=uv.getX(i)*2-1,b=uv.getY(i)*2-1
  uv.setXY(i,.5+.5*a*sqrt(1-b*b*.5),.5+.5*b*sqrt(1-a*a*.5))
 }
 return {node:mesh(geo,mat('LABEL'),'label'),n}
}

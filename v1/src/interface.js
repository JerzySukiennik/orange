import {cultivars} from './fruit.js'
import {read,save} from './settings.js'

const paths={
 peel:'M4 13.8 7 11a2 2 0 0 1 2.8 0l1 1-4.9 5M3 19.8l1-6m1.9 3.2 1.8-7.8a1.8 1.8 0 0 1 1.2-1.3l4.8-1.6a1.7 1.7 0 0 1 1.2 3.2L12 10.8M5.5 21h5c1.4 0 2.4-.7 3.3-1.6l3.2-3.1a1.6 1.6 0 0 0-2.1-2.4l-2.6 1.8 1.1-1.9m1.1-11.2c4.2.3 7 3.1 7 7.3m-4.2-3.4 1.8 1.8',
 rotate:'M19.8 11.5a7.25 7.25 0 1 1-3.3-6.1l1.98 1.77M18.5 2.85v4.48h-4.4M2 21.3h20M12.4 11.5h.3',
 press:'M2 12h4.5M4 9.5 6.5 12 4 14.5M22 12h-4.5m2.5-2.5L17.5 12l2.5 2.5M15.5 12c0 5-1.55 9-3.5 9s-3.5-4-3.5-9 1.55-9 3.5-9 3.5 4 3.5 9Z',
 cut:'M14 9.5 19.62 3a1.63 1.63 0 0 1 2.29 2.28l-5.93 6.38m-2.27-2.5 3.17 3.4-5.65 5.3c-2.3 2.14-5.65 2.76-9.16 2.05L13.71 9.16Zm-9.5-2.7h5.14M6.77 3.9v5.12',
 mist:'M14.4 15.8a5.65 5.65 0 0 1-11.3 0c0-3.25 3.97-7.15 5.65-9.8 1.68 2.65 5.65 6.55 5.65 9.8ZM6 16.4c.11 1.15.93 2 2.01 2.23M21 7a3 3 0 0 1-6 0c0-1.7 2.15-4.04 3-5.4.85 1.36 3 3.7 3 5.4Z',
 eat:'M20.9 13c-2.3 0-4-1.7-4.3-3.7-2.93-.3-4.13-3.46-3.31-5.81A9 9 0 1 0 20.9 13ZM7.26 15.9c.7 1.04 1.74 1.67 2.87 1.94m7.97-13.8.15-.16m2.73 4.6-.13.1',
 down:'m5.5 9 6.5 6.5L18.5 9',
 undo:'M9.6 4 3.7 9.7l5.9 5.6M4 9.7h10.75c3.65 0 6 1.85 6 5.03 0 3.28-2.35 5.27-6 5.27h-2.4',
 reset:'M20.55 11a8.6 8.6 0 1 1-2.09-4.54L20 8M20 2.7V8h-5.25',
 sound:'M3 9h3.5l4.19-3.67c.86-.75 1.65-.45 1.65.65v12.1c0 1.07-.8 1.36-1.65.64L6.5 15H3V9Zm12.75-.25a4.5 4.5 0 0 1 0 6.5m2.9-9.42a8.55 8.55 0 0 1 0 12.34',
 mute:'M3 9h3.5l4.19-3.67c.86-.75 1.65-.45 1.65.65v12.1c0 1.07-.8 1.36-1.65.64L6.5 15H3V9Zm13.5.5 5 5m0-5-5 5',
 more:'M5 12h.05m6.93 0h.05M19 12h.05',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0Zm-5-10v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42',
 cloud:'M6.8 18.5a4.5 4.5 0 0 1-.7-8.94 6.15 6.15 0 0 1 12-.07 4.51 4.51 0 0 1-.9 9.01Z',
 moon:'M21 14a9.18 9.18 0 1 1-11-11 7.86 7.86 0 0 0 11 11Z',
 throw:'M16.5 16.4a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0ZM12 9V2m-3 3 3-3 3 3M4 16v-6m16 6v-6',
 broom:'m13.6 10 6.7-7.15M10.8 9.2l4.3 4.26c1.8 1.77 1.37 5.09.74 7.95H7.2c-2.16-1.09-4.05-3.13-4.7-5.23C6 15.7 7.18 13 8.3 10.52c.5-1.14 1.46-2.1 2.5-1.32Zm-3.17 3.2 8.86 4M8.8 21.3l1.2-2.6',
 help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-11.8-2.9a2.78 2.78 0 0 1 5.56.09c0 2.25-2.75 2.24-2.75 4.19M12 16.8v.1',
 full:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
 hand:'M5.8 11V6a1.6 1.6 0 1 1 3.2 0v5-7a1.6 1.6 0 1 1 3.2 0v7-6a1.6 1.6 0 1 1 3.2 0v6-3a1.6 1.6 0 1 1 3.2 0v6.6c0 8-8.9 9.6-12.5 4.7l-4-5.8c-1.06-1.63 1.16-3.15 2.52-1.74l1.18 1.34Z',
 back:'m15 5-7 7 7 7',plus:'M4 12h16M12 4v16',minus:'M4 12h16',tick:'m5 12 4.5 4.5L19 7'
}
function svg(name){
 return '<svg aria-hidden="true" fill="none" stroke="currentColor" stroke-width="'+(name==='more'?3.45:1.75)+'" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="'+paths[name]+'"/></svg>'
}
function seal(ink='currentColor',id=0){
 let out='<svg viewBox="0 0 42 46" fill="none" aria-hidden="true"><path fill="'+ink+'" d="M19.7 8.7C23.8.8 32-1.3 39.9 2c-3.8 6.1-12 8.4-17.4 7l10.7-5.4z"/><path d="M20 10C18 6 15 4 12 4" stroke="'+ink+'" stroke-width="2.1" stroke-linecap="round"/><circle cx="20" cy="27" r="17.8" stroke="'+ink+'" stroke-width="2.45"/>'
 for(let i=0;i<9;i++){
  out+='<path d="M19.1 23.8 15.8 15c-.8-2.4 7.9-3.6 8.4-.7l-2.45 9.25c-.3 1.1-2.34 1.2-2.65.25Z" transform="rotate('+40*i+' 20 27)" fill="'+ink+'" opacity="'+(id?(.83+.06*(i%3)):1)+'"/>'
 }
 return out+'</svg>'
}

const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]

export class Interface {
 constructor(game){
  this.game=game
  this.on=true;this.hints=read('hints')!=='off'
  this.mode='peel';this.message=''
  this.stage=$('#stage');this.toolButtons=all('[data-tool]')
  $('.emblem').innerHTML=seal()
  const notes=['Soczysty miąższ','Grubsza skórka','Bordowy miąższ']
  $('#variety-list').innerHTML=cultivars.map((v,i)=>'<button data-type="'+i+'">'+seal(['#ed8011','#d99210','#943826'][i],1)+'<span><b>'+v.name+'</b><small>'+notes[i]+'</small></span><i data-icon="tick"></i></button>').join('')
  for(const node of all('[data-icon]'))node.innerHTML=svg(node.dataset.icon)
  for(const node of this.toolButtons)node.onclick=()=>this.select(node.dataset.tool)
  for(const node of all('[data-open]'))node.onclick=()=>this.open(node.dataset.open)
  for(const node of all('[data-light]'))node.onclick=()=>this.light(Number(node.dataset.light))
  for(const node of all('[data-type]'))node.onclick=()=>{this.close();game.reset(Number(node.dataset.type))}
  this.light(Number(read('light'))||0)
  $('#hints').setAttribute('aria-pressed',String(this.hints))
  this.updateAudio()
  $('#sound').onclick=()=>{game.foley.toggle();this.updateAudio()}
  $('#reset').onclick=()=>game.reset()
  $('#undo').onclick=()=>game.undo()
  $('#manual').onclick=()=>this.open('help')
  $('#add').onclick=()=>{this.close();game.add()}
  $('#overview').onclick=()=>{this.close();game.zoom(game.stage.zoomTarget<.8?1:.1)}
  $('#throw').onclick=()=>{this.close();game.toss()}
  $('#sweep').onclick=$('#clean').onclick=()=>{this.close();game.sweep()}
  $('#birds').onclick=async()=>{
   const p=game.foley.field(!game.foley.birds)
   this.updateAudio()
   await p;this.updateAudio()
  }
  $('#hints').onclick=()=>{
   this.hints=!this.hints;save('hints',this.hints?'on':'off')
   $('#hints').setAttribute('aria-pressed',String(this.hints));this.update()
  }
  $('#full').hidden=!(document.fullscreenEnabled||document.webkitFullscreenEnabled)
  $('#full').onclick=async()=>{
   this.close()
   const doc=document.documentElement
   try{
    if(document.fullscreenElement||document.webkitFullscreenElement)await (document.exitFullscreen||document.webkitExitFullscreen).call(document)
    else await (doc.requestFullscreen||doc.webkitRequestFullscreen).call(doc)
   }catch{this.say('Pełny ekran jest niedostępny')}
  }
  $('#return').onclick=()=>this.hide()
  $('#minus').onclick=()=>game.zoom(game.stage.zoomTarget/1.26)
  $('#plus').onclick=()=>game.zoom(game.stage.zoomTarget*1.26)
  $('#zoom').onclick=()=>game.zoom(1)
  $('#find').onclick=()=>{game.active?.turnToPeel();this.clear();game.wake()}
  document.addEventListener('pointerdown',e=>{
   game.foley.unlock()
   if(this.opened&&!e.target.closest('.pop,[data-open]'))this.close()
  },true)
  window.addEventListener('keydown',e=>this.keys(e))
 }
 updateAudio(){
  const active=this.game.foley.active
  $('#birds').setAttribute('aria-pressed',String(this.game.foley.birds))
  const el=$('#sound')
  el.innerHTML=svg(active?'sound':'mute')
  el.dataset.tip=active?'Wycisz':'Włącz dźwięk'
  el.setAttribute('aria-label',el.dataset.tip)
  el.setAttribute('aria-pressed',String(active))
 }
 light(k){
  this.stage.classList.toggle('night',k===2)
  this.game.stage.setLight(k)
  save('light',k)
  for(const node of all('[data-light]'))node.setAttribute('aria-pressed',String(Number(node.dataset.light)===k))
  this.game.wake()
 }
 brand(k){
  const v=cultivars[k]
  document.title=v.name+' · Pomarańcza'
  this.stage.style.setProperty('--brand',v.green)
  $('#variety').textContent=v.name
  all('[data-type]').forEach((el,i)=>el.setAttribute('aria-pressed',String(k===i)))
 }
 open(id){
  const prev=this.opened
  this.close()
  if(prev===id)return
  this.opened=id
  $('#'+id).hidden=false
  for(const node of all('[data-open]'))node.setAttribute('aria-expanded',String(node.dataset.open===id))
 }
 close(){
  this.opened=''
  for(const node of all('.pop'))node.hidden=true
  for(const node of all('[data-open]'))node.setAttribute('aria-expanded','false')
 }
 hide(){
  this.close();this.on=!this.on;this.stage.classList.toggle('quiet',!this.on)
  $('#return').hidden=this.on
 }
 select(mode){
  this.close()
  if(this.game.touch?.drag)this.game.touch.cancel()
  this.mode=mode
  this.toolButtons.forEach((b,i)=>{
   b.setAttribute('aria-pressed',String(mode===b.dataset.tool))
   if(mode===b.dataset.tool)$('#selected').style.setProperty('--i',i)
  })
  this.clear()
  this.game.stage.canvas.style.cursor=mode==='cut'?'crosshair':['mist','eat'].includes(mode)?'pointer':'grab'
 }
 clear(){
  clearTimeout(this.timer);this.message='';this.update()
 }
 say(s,time=2300){
  clearTimeout(this.timer);this.message=s;this.update()
  this.timer=setTimeout(()=>this.clear(),time)
 }
 moving(yes){this.stage.classList.toggle('moving',yes)}
 update(){
  const game=this.game,cluster=game.active
  if(!cluster)return
  const unpeeled=cluster.rind.remaining>0
  const face=unpeeled&&cluster.skin<.85?cluster.frontLeft():1
  const scraps=game.table.items.some(i=>i.tag!=='wedge')||game.liquid.stains.length>0
  const some=game.clusters.some(c=>c.mount.visible),edible=game.table.items.some(i=>i.tag==='wedge')
  $('#clean').hidden=!scraps
  $('#sweep').disabled=!scraps
  $('#undo').disabled=!game.history.length
  $('#throw').disabled=!some
  $('#add').disabled=!game.capacity()
  $('#add').firstChild.nextSibling.textContent=game.capacity()?'Weź z miski ':'Taca jest pełna '
  const label=this.toolButtons[0].querySelector('span')
  label.textContent=unpeeled?'Obierz':'Rozdziel'
  const turn=this.mode==='peel'&&unpeeled&&face<.27
  const hints={
   peel:unpeeled?(cluster.skin>.96?'Złap skórkę i pociągnij':cluster.skin>.55?'Przesuń po tacy, żeby potoczyć owoc':'Pociągnij za pozostałą skórkę'):'Pociągnij cząstkę lub przytrzymaj, żeby złapać włókno',
   rotate:'Pchnij owoc lub przytrzymaj, żeby go podnieść',
   press:'Przytrzymaj owoc albo luźną cząstkę',
   mist:'Kliknij lub przesuń po owocu, żeby go spryskać',
   cut:!game.clusters.some(c=>game.canCut(c))?'Owoc jest już przekrojony':'Przeciągnij przez środek owocu',
   eat:'Dotknij odsłoniętej cząstki, żeby ją zjeść'
  }
  let text=hints[this.mode]
  if(turn)text=''
  if(!some)text=edible?'Złap cząstkę albo wybierz „Zjedz”':'Użyj ↻, żeby wziąć nową pomarańczę'
  if(matchMedia('(pointer:coarse)').matches)text=text.replace('Kliknij','Dotknij')
  const s=this.message||(this.hints?text:'')
  $('#find').hidden=!turn||!!this.message
  const el=$('#hint')
  if(el.textContent!==s){
   el.textContent=s;el.classList.remove('reveal')
   if(s){void el.offsetWidth;el.classList.add('reveal')}
  }
 }
 scale(z){
  $('#overview span').textContent=z<.8?'Wróć do owocu':'Pokaż tacę'
  $('#zoom').textContent=Number(z.toFixed(1)).toLocaleString('pl-PL')+'×'
  const minZoom=this.game.stage.minZoom
  $('#minus').disabled=z<minZoom+.002;$('#plus').disabled=z>2.96
 }
 cut(a,b){
  const svg=$('#gesture')
  svg.classList.toggle('active',!!a)
  if(!a)return
  const line=svg.querySelector('line'),p=svg.querySelector('circle')
  for(const d of ['x','y']){
   line.setAttribute(d+'1',a[d]);line.setAttribute(d+'2',b[d]);p.setAttribute('c'+d,b[d])
  }
 }
 keys(e){
  if(!this.game.started)return
  if(e.ctrlKey||e.metaKey||e.altKey){
   if((e.ctrlKey||e.metaKey)&&e.code==='KeyZ'){e.preventDefault();this.game.undo()}
   return
  }
  if(e.code==='Escape'){
   if(this.opened)this.close()
   else if(!this.on)this.hide()
   else if(this.game.touch.drag)this.game.touch.cancel()
   else this.select('peel')
   return
  }
  if(e.repeat&&!['Equal','Minus','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))return
  if(e.code==='Space'&&document.activeElement?.matches('button:focus-visible'))return
  const i=Number(e.key)-1
  if(this.toolButtons[i]){this.select(this.toolButtons[i].dataset.tool);return}
  switch(e.code){
   case 'KeyA':this.game.add();break
   case 'KeyR':this.game.reset();break
   case 'KeyZ':this.game.undo();break
   case 'KeyH':this.hide();break
   case 'KeyM':$('#sound').click();break
   case 'KeyC':this.game.sweep();break
   case 'Space':this.game.toss();break
   case 'Equal':$('#plus').click();break
   case 'Minus':$('#minus').click();break
   case 'KeyQ':$('#overview').click();break
   case 'Digit0':this.game.zoom(1);break
   case 'ArrowUp':case 'ArrowDown':case 'ArrowLeft':case 'ArrowRight':
    this.game.turn(e.code);break
   default:return
  }
  e.preventDefault()
 }
}

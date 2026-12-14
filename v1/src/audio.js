import {clamp} from './math.js'
import {read,save} from './settings.js'
export class Foley {
 constructor(){
  this.active=read('audio')!=='off'
  this.birds=read('birds')==='on'
  this.last={}
  this.voices=[]
  try{
   this.context=new (window.AudioContext||window.webkitAudioContext)()
   this.bus=this.context.createGain()
   this.bus.gain.value=this.active?.82:0
   this.bus.connect(this.context.destination)
   this.ambience=this.context.createGain()
   this.ambience.gain.value=0
   this.ambience.connect(this.bus)
   document.addEventListener('visibilitychange',()=>{
    if(document.hidden){this.motion(0);this.context.suspend().catch(()=>{})}
    else if(this.activated)this.unlock()
   })
   this.ready=Promise.all([
    fetch('./assets/audio/clips.json').then(r=>r.json()),
    fetch('./assets/audio/orchard.mp3').then(r=>r.arrayBuffer()).then(buf=>this.context.decodeAudioData(buf))
   ]).then(([clips,buf])=>{this.clips=clips;this.buf=buf}).catch(()=>{this.failed=true})
  }catch{this.failed=true}
 }
 unlock(){
  if(!this.context||!this.active)return
  this.activated=true
  if(this.context.state!=='running')this.context.resume().catch(()=>{})
  if(this.birds&&!this.garden)this.field(true)
 }
 async field(on){
  this.birds=on
  save('birds',on?'on':'off')
  const c=this.context
  if(!c)return
  if(on&&!this.active)this.toggle()
  if(on&&!this.garden){
   this.garden=fetch('./assets/audio/blackbird.mp3').then(r=>r.arrayBuffer()).then(buf=>c.decodeAudioData(buf))
   try{
    const voice=c.createBufferSource()
    voice.buffer=await this.garden
    voice.loop=true
    voice.connect(this.ambience)
    voice.start()
   }catch{this.garden=null;this.birds=false}
  }
  this.ambience.gain.setTargetAtTime(this.birds?.194:0,c.currentTime,.25)
 }
 motion(speed,x=0){
  if(!this.context||!this.buf)return
  const c=this.context,t=c.currentTime
  if(speed<.24||!this.active||document.hidden){
   if(this.rumble){
    const {gain,voice}=this.rumble
    gain.gain.setTargetAtTime(0,t,.029)
    voice.stop(t+.164)
    this.rumble=null
   }
   return
  }
  if(!this.rumble){
   const voice=c.createBufferSource(),gain=c.createGain(),pan=c.createStereoPanner()
   const [start,duration]=this.clips.roll[0]
   voice.buffer=this.buf;voice.loop=true
   voice.loopStart=start;voice.loopEnd=start+duration
   gain.gain.value=0
   const filter=c.createBiquadFilter()
   filter.type='lowpass';filter.frequency.value=913
   voice.connect(filter);filter.connect(gain);gain.connect(pan);pan.connect(this.bus)
   this.rumble={voice,gain,pan}
   voice.onended=()=>{voice.disconnect();filter.disconnect();gain.disconnect();pan.disconnect()}
   voice.start(t,start+Math.random()*.38)
  }
  const {voice,gain,pan}=this.rumble
  voice.playbackRate.setTargetAtTime(clamp(.58+speed*.192,.61,1.54),t,.064)
  gain.gain.setTargetAtTime(clamp((speed-.19)*.083,0,.352),t,.038)
  pan.pan.setTargetAtTime(clamp(x*.31,-.71,.71),t,.07)
 }
 toggle(){
  this.active=!this.active
  save('audio',this.active?'on':'off')
  this.unlock()
  if(this.bus)this.bus.gain.setTargetAtTime(this.active?.82:0,this.context.currentTime,.012)
  if(this.active)this.play('prick',.44,.95)
  else this.motion(0)
 }
 play(name,volume=.72,pitch=1,pan=0,cooldown=.055){
  if(!this.active||!this.buf)return
  const c=this.context,t=c.currentTime,choices=this.clips[name],prev=this.last[name]
  if(!choices||prev&&t-prev.t<cooldown)return
  let idx=Math.floor(Math.random()*choices.length)
  if(prev&&prev.idx===idx)idx=(idx+1)%choices.length
  this.last[name]={t,idx}
  const [offset,length]=choices[idx]
  const voice=c.createBufferSource(),gain=c.createGain(),panner=c.createStereoPanner()
  voice.buffer=this.buf
  voice.playbackRate.value=pitch*(.95+Math.random()*.1)
  gain.gain.value=volume
  panner.pan.value=clamp(pan*.42,-.75,.75)
  voice.connect(gain);gain.connect(panner);panner.connect(this.bus)
  while(this.voices.length>=2){
   const old=this.voices.shift()
   old.gain.gain.setTargetAtTime(0,t,.009)
   old.voice.stop(t+.045)
  }
  const item={voice,gain}
  this.voices.push(item)
  voice.onended=()=>{
   const at=this.voices.indexOf(item)
   if(at>=0)this.voices.splice(at,1)
   voice.disconnect();gain.disconnect();panner.disconnect()
  }
  voice.start(t,offset,length)
 }
}

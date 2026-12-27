import './maker.css'
import {analyse} from './analysis/index.js'
import {decode,channels,waveURL} from './recording.js'
import {loadSong,track,duration,tempo} from './song.js'
import {formats,exportVideo,supported} from './export.js'
const $=id=>document.getElementById(id)
const longest=600
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const wait=s=>s>90?'about '+Math.round(s/60)+' min left':s>8?'about '+Math.ceil(s/5)*5+' s left':'almost done'

export function maker({capture,transport,view,params}){
 const root=$('maker'),panel=$('makePanel'),status=$('makerStatus'),picker=$('songFile'),open=$('makeVideo')
 const choice={format:'reel',length:'30',from:'best',fps:30}
 let pcm=null,recut=null,edit=1,busy=false,link=null,abort=null,hideStatus
 root.hidden=params.has('clean')
 function say(text,sticky=false,problem=false){
  clearTimeout(hideStatus)
  status.textContent=text;status.hidden=!text;status.classList.toggle('problem',problem)
  if(text&&!sticky)hideStatus=setTimeout(()=>{status.hidden=true},problem?9000:4500)
 }

 // Your song
 async function use(file){
  if(busy||!file)return
  busy=true;root.classList.add('busy');transport.audio.pause();capture.hold(true)
  const title=file.name.replace(/\.[^.]+$/,'').replace(/[_]+/g,' ').trim()||'Your song'
  try{
   say('Opening '+title+'…',true)
   let sound
   try{sound=await decode(await file.arrayBuffer())}catch{throw Error('That file has no audio this browser can read. Try an MP3, WAV or M4A.')}
   if(sound.duration<4)throw Error('That clip is too short. Use at least 4 seconds of music.')
   let trimmed=false
   if(sound.duration>longest){
    const cut=new AudioBuffer({length:longest*sound.sampleRate,numberOfChannels:sound.numberOfChannels,sampleRate:sound.sampleRate})
    for(let c=0;c<sound.numberOfChannels;c++)cut.copyToChannel(sound.getChannelData(c).subarray(0,cut.length),c)
    sound=cut;trimmed=true
   }
   const [left,right]=channels(sound)
   let peak=0;for(let i=0;i<left.length;i+=7)peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]))
   if(peak<.002)throw Error('That file is silent.')
   const heard=await analyse(left,right,sound.sampleRate,title,u=>say('Listening to '+title+'… '+Math.round(100*u)+'%',true))
   loadSong(heard.track)
   transport.replace(waveURL(sound))
   pcm=sound;recut=heard.recut;edit=1
   $('recut').hidden=false;clearResult();describe()
   say(title+' is ready, '+Math.round(tempo)+' BPM.'+(trimmed?' Using the first 10 minutes.':''))
  }catch(error){console.error(error);say(error.message||'That song could not be loaded.',false,true)}
  finally{busy=false;root.classList.remove('busy');capture.hold(false)}
 }
 $('useSong').onclick=()=>{if(!busy)picker.click()}
 picker.onchange=()=>{use(picker.files[0]);picker.value=''}
 let depth=0
 const holdsFile=e=>[...e.dataTransfer?.types||[]].includes('Files')
 addEventListener('dragenter',e=>{if(holdsFile(e)){depth++;$('drop').hidden=false}})
 addEventListener('dragleave',e=>{if(holdsFile(e)&&--depth<=0){depth=0;$('drop').hidden=true}})
 addEventListener('dragover',e=>{if(holdsFile(e))e.preventDefault()})
 addEventListener('drop',e=>{if(!holdsFile(e))return;e.preventDefault();depth=0;$('drop').hidden=true;use(e.dataTransfer.files[0])})
 $('recut').onclick=()=>{
  loadSong(recut(++edit));clearResult()
  say('New camera cuts and colors, edit '+edit+'.')
 }

 // Your video
 function range(){
  const want=choice.length==='full'?duration:Math.min(duration,+choice.length)
  if(want>=duration-.05)return [0,duration]
  let start=transport.seconds
  // Start one bar ahead of the biggest moment, so that it lands early.
  if(choice.from==='best')start=(track.highlights?.[0]??0)-240/tempo
  return [Math.max(0,Math.min(start,duration-want)),want]
 }
 function describe(){
  const [start,seconds]=range(),{size}=formats[choice.format]
  $('makeRange').textContent=clock(start)+' to '+clock(start+seconds)+', '+size[0]+' × '+size[1]
  $('startRow').hidden=choice.length==='full'||+choice.length>=duration
 }
 function clearResult(){
  if(link)URL.revokeObjectURL(link)
  link=null;$('result').hidden=true;$('resultVideo').removeAttribute('src');$('options').hidden=false
 }
 for(const [id,f] of Object.entries(formats)){
  const b=document.createElement('button');b.type='button';b.value=id
  b.innerHTML='<i style="aspect-ratio:'+f.size.join('/')+'"></i><span>'+f.label+'</span><small>'+f.note+'</small>'
  $('formatRow').append(b)
 }
 for(const row of panel.querySelectorAll('[data-choice]')){
  const key=row.dataset.choice,buttons=[...row.querySelectorAll('button')]
  const paint=()=>buttons.forEach(b=>b.setAttribute('aria-pressed',b.value===String(choice[key])))
  for(const b of buttons)b.onclick=()=>{
   choice[key]=key==='fps'?+b.value:b.value;paint();describe()
   if(key==='format')capture.shape(formats[choice.format].size)
  }
  paint()
 }
 function show(on){
  if(busy)return
  panel.hidden=!on;open.setAttribute('aria-expanded',on)
  capture.shape(on?formats[choice.format].size:null)
  if(on){
   describe()
   if(!supported()){$('render').disabled=true;say('Making videos needs Chrome, Edge or a recent Safari.',false,true)}
  }else clearResult()
 }
 open.onclick=()=>show(panel.hidden)
 $('makeClose').onclick=()=>{show(false);open.focus({preventScroll:true})}
 transport.audio.addEventListener('seeked',()=>{if(!panel.hidden&&!busy)describe()})
 transport.audio.addEventListener('pause',()=>{if(!panel.hidden&&!busy)describe()})
 $('again').onclick=clearResult
 $('stop').onclick=()=>abort?.abort()
 async function master(){
  if(pcm)return pcm
  const sound=await decode(await (await fetch(transport.audio.src)).arrayBuffer())
  return pcm=sound
 }
 $('render').onclick=async()=>{
  if(busy)return
  const [start,seconds]=range(),{size}=formats[choice.format]
  busy=true;abort=new AbortController();transport.audio.pause()
  document.body.classList.add('exporting');$('options').hidden=true;$('working').hidden=false
  const progress=(u,left)=>{
   $('workBar').style.transform='scaleX('+u+')'
   $('workText').textContent=Math.floor(100*u)+'%'+(left===null?'':u>=1?', saving':', '+wait(left))
  }
  progress(0,null)
  try{
   const {blob,codec}=await exportVideo({capture,pcm:await master(),start,seconds,size,fps:choice.fps,progress,signal:abort.signal})
   link=URL.createObjectURL(blob)
   const name=track.title.replace(/[^\p{L}\p{N} _-]+/gu,'').trim().replace(/\s+/g,'-')+'-'+choice.format+(edit>1?'-edit'+edit:'')+'.mp4'
   $('resultVideo').src=link;$('save-video').href=link;$('save-video').download=name
   $('resultNote').textContent=(blob.size/1e6).toFixed(0)+' MB'+(codec==='avc'?'':'. This browser used '+codec.toUpperCase()+' video, which some apps refuse. Chrome on Mac or Windows makes H.264.')
   $('result').hidden=false
   $('save-video').click()
  }catch(error){
   $('options').hidden=false
   if(error.name!=='AbortError'){console.error(error);say(error.message||'The video could not be finished.',false,true)}
  }finally{
   busy=false;abort=null;document.body.classList.remove('exporting');$('working').hidden=true
   transport.seek(start)
  }
 }
 addEventListener('beforeunload',e=>{if(abort)e.preventDefault()})
 addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden&&!busy)show(false)})
 // Fade with the other controls while the song plays.
 let timer
 function wake(){
  root.classList.remove('idle');clearTimeout(timer)
  timer=setTimeout(()=>{if(panel.hidden&&!busy&&transport.playing)root.classList.add('idle')},2600)
 }
 for(const name of ['pointermove','pointerdown','keydown'])addEventListener(name,wake)
 transport.audio.addEventListener('play',wake)
 return {use,show,choice}
}

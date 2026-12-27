import {duration,tempo,track,onSong} from './song.js'

export let cues=[]
let fades=[]
const smooth=x=>x*x*(3-2*x)
const mix=(a,b,u)=>a+(b-a)*u
const clamp=x=>Math.max(0,Math.min(1,x))
function dimAt(t){
 const j=Math.min(fades.length-2,fades.findLastIndex(c=>c[0]<=t))
 const [start,a]=fades[j],[end,b]=fades[j+1]
 return mix(a,b,smooth(clamp((t-start)/(end-start))))
}
const rate=60
let envelope,phase
function prepare(){
 cues=track.cues;fades=track.fades
 const rad=2*Math.PI*tempo/(8*60)
 // Smooth the four measured stem levels over a phrase. Damp the fog
 // response more than the scanner movement to avoid pulsing on syllables.
 const activity=track.score.activity.map(([v,k,b,d])=>(.12*v+.16*k+.34*b+.38*d)/255)
 const envelope=[],phase=[0]
 for(let i=0;i<=Math.ceil(duration*rate);i++){
  const t=i/rate
  const index=Math.min(cues.length-2,cues.findLastIndex(c=>c[0]<=t))
  const a=cues[index],b=cues[index+1],span=b[0]-a[0]
  const f=smooth(clamp((t-a[0])/span))
  let total=0,weights=0
  for(let k=-30;k<=30;k++){
   const w=31-Math.abs(k)
   total+=w*activity[Math.min(activity.length-1,Math.max(0,Math.round(t*20)+k))]
   weights+=w
  }
  const level=total/weights
  const fog=mix(a[1],b[1],f)*(.81+.32*level)
  const speed=mix(a[3],b[3],f)*(.84+.26*level)
  // Finish each pair's fade at the scored attack. Short accents get a
  // shorter lead-in, even when the incoming and outgoing counts differ.
  const lead=Math.min(span,.22+.095*Math.abs(b[2]-a[2]))
  const pairs=mix(a[2],b[2],smooth(clamp(1-(b[0]-t)/lead)))
  envelope.push([fog,pairs,speed,dimAt(t)])
  // Integrate velocity once, so speed ramps never jump to a new angle.
  if(i)phase[i]=phase[i-1]+rad*(speed+envelope[i-1][2])/(2*rate)
 }
 return {envelope,phase}
}
onSong(()=>{({envelope,phase}=prepare())})
export function showAt(seconds){
 const x=clamp(seconds/duration)*duration*rate
 const i=Math.min(Math.floor(x),envelope.length-2),u=x-i
 const value=j=>mix(envelope[i][j],envelope[i+1][j],u)
 return {fog:value(0),pairs:value(1),speed:value(2),dim:value(3),phase:mix(phase[i],phase[i+1],u)}
}
// Start with one pair coming downstage. Next add the high crossover,
// then alternate outer and inner paths until both fans are open.
const order=[1,4,3,0,2,5]
export function beamLevel(pairs,j){
 return smooth(clamp(pairs-order[j]))
}

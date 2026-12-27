import demo from './demo.js'
// The current track. Modules that cache work per song register with onSong,
// which runs them now and again each time a new track is loaded.
export let track=demo,duration=demo.duration,tempo=demo.tempo,sections=demo.sections
let score=demo.score
const listeners=[]
export function onSong(fn){listeners.push(fn);fn(track)}
export function loadSong(next){
 // A new edit of the same recording keeps the poses that were worked out for it.
 const same=next.score===score
 track=next;score=next.score
 duration=next.duration;tempo=next.tempo;sections=next.sections
 for(const fn of listeners)fn(next,same)
}
const {min,max,exp}=Math
const clip=x=>min(1,max(0,x))
const smooth=x=>{x=clip(x);return x*x*(3-2*x)}
const windowed=(t,a,b,r=.12)=>smooth((t-a+r)/r)*smooth((b-t+r)/r)
const during=(list,t)=>{let sum=0;for(const [a,b,r] of list)sum+=windowed(t,a,b,r);return sum}
const hit=(t,c,w)=>exp(-((t-c)**2)/(2*w*w))
function sample(table,x,i){
 const u=min(table.length-1,max(0,x)),a=Math.floor(u),b=min(a+1,table.length-1)
 return (table[a][i]+(table[b][i]-table[a][i])*(u-a))/255
}
// Event times are in seconds. Stretch only the resting portion of a long gap.
function segment(track,t,kind){
 let lo=0,hi=track.length
 while(lo<hi){const mid=(lo+hi)>>1;if(track[mid][0]<=t)lo=mid+1;else hi=mid}
 const a=track[max(0,lo-1)],b=track[min(lo,track.length-1)]
 const age=lo?t-a[0]:10,wait=lo<track.length?b[0]-t:10
 const span=age+wait
 let u=age/span
 if(span>.39){
  const breakAt=[.58,.66,.48][kind]
  if(age<.19)u=age/.19*breakAt
  else if(wait<.19)u=1-wait/.19*(1-breakAt-.06)
  else u=breakAt+.06*smooth((age-.19)/(span-.38))
 }
 return {a,b,u,i:max(0,lo-1),age,wait,pulse:max((kind===2?a[2]:1)*hit(age,0,.088),(kind===2?b[2]:1)*hit(wait,0,.056)),rest:smooth((min(age,wait)-.22)/.35)}
}
export function songFrame(seconds){
 const t=max(0,min(duration,seconds))
 const beat=track.beat(t),m=track.moments
 const k=score.keys.map(track=>segment(track,t,0)),bass=segment(score.bass,t,1)
 const d=score.sticks.map(track=>segment(track,t,2))
 const activity=[0,1,2,3].map(i=>sample(score.activity,t*20,i))
 const chorus=during(m.chorus,t),solo=during(m.solo,t),bare=during(m.bare,t)
 const band=clip(.54*activity[3]+.29*activity[2]+.17*activity[1])
 const energy=activity.map((x,j)=>min(1.22,(.26+.4*band+.36*x+.19*chorus)*(1-.53*min(1,bare))+.22*x*min(1,bare)))
 const pop=m.pops.reduce((x,c)=>max(x,hit(t,c,.069)),0),drop=m.drops.reduce((x,c)=>max(x,hit(t,c+.11,.1)),0)
 const build=during(m.build,t)
 energy[0]=min(1.24,.38+.26*band+.35*activity[0]+.17*chorus+.12*build+.39*pop-.25*solo)
 energy[2]=min(1.22,energy[2]+.67*solo)
 energy[3]=min(1.23,energy[3]+.41*during(m.drums,t))
 const pulse=[sample(score.voice,(t+.028)*50,0),max(k[0].pulse,k[1].pulse),bass.pulse,max(d[0].pulse,d[1].pulse)]
 const width=sample(score.voice,(t+.03)*50,1)
 let response=0
 for(const [a,b,r] of m.answers)response=max(response,windowed(t,a,b,r))
 for(const [a,b,r] of m.group)response=max(response,windowed(t,a,b,r))
 const group=response
 const backing=[1,group,max(group,during(m.bassVoice,t)*.75),max(group,during(m.drumVoice,t)*.85)]
 // A flash that starts on the kick and falls away, for the lights.
 const near=score.kicks?.length?segment(score.kicks,t,1):null
 const kick=near&&near.age<1?near.a[1]*exp(-near.age/.13):0
 return {t,beat,k,kick,bass,d,activity,energy,pulse,width,backing,pop,drop,build,solo,chorus}
}
export function emphasis(pose,j,song,energy){
 const a=song.pulse[j],s=song.solo
 pose.rotation.x+=energy*([.019,.036,.043,.053][j]*a-(j===0?.073*song.build+.093*song.pop:0))
 pose.position.y+=energy*([2,-1.6,-2.1,-2.2][j]*a+(j===0?9*song.build+14*song.pop:0)+[17,13,12,10][j]*song.drop)
 pose.rotation.z+=energy*(j===3?.049*(song.d[0].pulse-song.d[1].pulse):j===2?-.031*s:.017*s)
}

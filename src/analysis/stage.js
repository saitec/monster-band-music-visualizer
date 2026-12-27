// Direct the show for an uploaded song: sections, light cues, house lights,
// colours, camera cuts and the band's big moments.
import {hopRate,percentile} from './dsp.js'
import {beatClock} from './beats.js'
import shots from '../demo-cuts.js'
const {max,min,round,floor,abs,sqrt,log10}=Math
const clamp=(x,a=0,b=1)=>max(a,min(b,x))
const mean=x=>x.reduce((a,b)=>a+b,0)/(x.length||1)
const zscore=x=>{const m=mean(x),d=sqrt(mean(x.map(v=>(v-m)**2)))||1;return x.map(v=>(v-m)/d)}
function random(seed){
 return ()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}
}

function downbeat(f,grid){
 const n=f.frames,low=[],turn=[]
 const around=(x,t)=>{const i=round(t*hopRate);let v=0;for(let k=max(0,i-3);k<=min(n-1,i+4);k++)v=max(v,x[k]);return v}
 const tones=(a,b)=>{const c=new Float32Array(12);for(let i=max(0,round(a*hopRate));i<min(n,b*hopRate);i++)for(let k=0;k<12;k++)c[k]+=f.chroma[i*12+k];const s=sqrt(c.reduce((x,v)=>x+v*v,0))||1;return c.map(v=>v/s)}
 for(let i=0;i<grid.length;i++){
  low.push(around(f.flux[0],grid[i])+.5*around(f.bass,grid[i])/(percentile(f.bass,.9)||1))
  if(!i||i===grid.length-1){turn.push(0);continue}
  const a=tones(grid[i-1],grid[i]),b=tones(grid[i],grid[i+1])
  turn.push(1-a.reduce((s,v,k)=>s+v*b[k],0))
 }
 const strong=zscore(low),change=zscore(turn),score=[0,1,2,3].map(p=>mean(strong.filter((_,i)=>i%4===p))+1.5*mean(change.filter((_,i)=>i%4===p)))
 return score.indexOf(max(...score))
}

function measureBars(f,score,grid,first,duration){
 const starts=[]
 for(let i=first;i<grid.length;i+=4)if(grid[i]>=0&&grid[i]<duration-.4)starts.push(grid[i])
 // Fold a short pickup into the first bar.
 const span=starts.length>1?starts[1]-starts[0]:duration
 if(!starts.length||starts[0]>span*.35)starts.unshift(0);else starts[0]=0
 const bars=starts.map((t,i)=>{
  const end=starts[i+1]??duration,a=floor(t*hopRate),b=max(a+1,min(f.frames,floor(end*hopRate)))
  let power=0;const chroma=new Float32Array(12),tone=new Float32Array(8),parts=[0,0,0,0]
  for(let k=a;k<b;k++){
   power+=f.rms[k]**2
   for(let c=0;c<12;c++)chroma[c]+=f.chroma[k*12+c]
   for(let c=0;c<f.B;c++)tone[floor(c*8/f.B)]+=f.all[k*f.B+c]
   const row=score.activity[min(score.activity.length-1,floor(k/5))]
   for(let j=0;j<4;j++)parts[j]+=row[j]/255/(b-a)
  }
  const size=sqrt(chroma.reduce((s,v)=>s+v*v,0))||1
  const hits=score.sticks.flat().filter(h=>h[0]>=t&&h[0]<end).length/(end-t)
  return {start:t,end,db:10*log10(power/(b-a)+1e-9),parts,hits,
   chroma:Array.from(chroma,v=>v/size),tone:Array.from(tone,v=>log10(v/(b-a)+1e-9))}
 })
 const db=bars.map(b=>b.db),top=percentile(db,.92),range=clamp(top-percentile(db,.1),4.5,15)
 for(const b of bars){
  const loud=clamp((b.db-top+range)/range)
  b.level=clamp(.58*loud+.24*b.parts[3]+.1*b.parts[2]+.12*min(1,b.hits/5))
 }
 return bars
}

function findSections(bars){
 const n=bars.length
 const columns=[...Array.from({length:8},(_,k)=>bars.map(b=>b.tone[k])),bars.map(b=>b.level),bars.map(b=>b.level)]
 for(let j=0;j<4;j++)columns.push(bars.map(b=>b.parts[j]*2))
 const table=[...columns.map(zscore),...Array.from({length:12},(_,k)=>zscore(bars.map(b=>b.chroma[k])).map(v=>v*.45))]
 const vector=(a,b)=>table.map(row=>mean(row.slice(max(0,a),min(n,b))))
 const change=bars.map((_,i)=>{
  if(i<2||i>n-2)return 0
  const wide=4,a=vector(i-wide,i),b=vector(i,i+wide),c=vector(i-1,i),d=vector(i,i+1)
  const gap=(p,q)=>sqrt(p.reduce((s,v,k)=>s+(v-q[k])**2,0))
  return gap(a,b)+.22*gap(c,d)
 })
 const marks=[0]
 // Walk forward, preferring phrases of four and eight bars.
 while(true){
  const from=marks.at(-1);let best=-1,top=0
  for(let i=from+4;i<=min(n-2,from+16);i++){
   const length=i-from,v=change[i]*(length%8===0?1.35:length%4===0?1.2:length%2===0?.95:.8)*(length>12?.92:1)
   if(v>top){top=v;best=i}
  }
  if(best<0||n-best<3)break
  marks.push(best)
 }
 const sections=marks.map((from,i)=>{
  const to=marks[i+1]??n,own=bars.slice(from,to)
  return {from,to,start:bars[from].start,end:bars[to-1].end,level:mean(own.map(b=>b.level)),parts:[0,1,2,3].map(j=>mean(own.map(b=>b.parts[j])))}
 })
 const levels=sections.map(s=>s.level),peak=max(...levels)
 // The loudest third or so of the song gets the full show.
 let cut=peak,covered=0
 for(const s of [...sections].sort((a,b)=>b.level-a.level)){
  if(covered>=.34*n||s.level<peak-.32)break
  covered+=s.to-s.from;cut=s.level
 }
 cut-=.02
 const count={}
 for(const [i,s] of sections.entries()){
  const next=sections[i+1],previous=sections[i-1]
  s.high=s.level>=cut-1e-6&&!(i===0&&next?.level>=s.level)
  s.kind=s.high?'Chorus':i===0?'Intro':i===sections.length-1&&s.level<peak*.66?'Outro':s.level<peak*.45?'Breakdown':'Verse'
  s.drop=s.high&&!!previous&&!previous.high&&s.level-bars[max(0,s.from-1)].level>.1
  s.previous=previous
 }
 for(const [i,s] of sections.entries())if(sections[i+1]?.high&&!s.high&&i&&s.kind==='Verse'&&bars[s.to-1].level>=bars[s.from].level-.03)s.kind='Build'
 for(const s of sections){
  count[s.kind]=(count[s.kind]||0)+1
  s.name=['Verse','Chorus'].includes(s.kind)?s.kind+' '+count[s.kind]:s.kind
 }
 return sections
}

function lighting(bars,sections,duration,rand){
 const cues=[],fades=[[0,0]]
 const cue=(t,fog,pairs,speed)=>{
  if(cues.length&&t-cues.at(-1)[0]<.3)cues.pop()
  cues.push([max(0,t),clamp(fog,.18,1.4),round(clamp(pairs,1,6)),clamp(speed,.22,2.15)])
 }
 const depth=(t,d)=>{
  // Let the house lights travel for at least a second between marks.
  while(fades.length>1&&t-fades.at(-1)[0]<1.05)fades.pop()
  fades.push([max(t,fades.at(-1)[0]+1.05),d])
 }
 for(const s of sections){
  const bar=s.high?1:2
  const base=s.high?.97:s.kind==='Breakdown'?.36:s.kind==='Intro'?.06:s.kind==='Build'?.3:.1+.35*s.level
  if(s.start>1.2){
   // Hold the last level until just before the change.
   if(!s.drop&&s.start-fades.at(-1)[0]>2.4)depth(s.start-1.25,fades.at(-1)[1])
   depth(s.start,base)
  }else fades[0][1]=s.kind==='Intro'?0:base
  for(let b=s.from;b<s.to;b+=bar){
   const L=mean(bars.slice(b,min(s.to,b+bar)).map(x=>x.level)),t=bars[b].start,step=(b-s.from)/bar
   if(s.high){
    const open=step%4===0?6:[6,5,6,4][floor(rand()*4)]
    cue(t,1.02+.32*L-(step%2?.12:0),open,1.45+.6*L-(step%2?.25:0))
   }else if(s.kind==='Build'){
    const u=(b-s.from)/max(1,s.to-s.from-1)
    cue(t,.45+.7*u,1+5*u,.62+1.25*u);if(b>s.from)depth(t,.3+.45*u)
   }else cue(t,.3+.62*L+(step%2?.06:0),1+3.6*L+(step%2&&L>.35?1:0),.36+1.0*L+(step%2?.1:0))
  }
  // Pull the lights back for the last two beats before a drop, then open.
  const next=sections[sections.indexOf(s)+1]
  if(next?.drop){
   const last=bars[s.to-1],hold=last.end-(last.end-last.start)*.5
   if(hold-cues.at(-1)[0]>.3)cue(hold,.72,1,.34)
   if(hold-1.5-fades.at(-1)[0]>1.1)depth(hold-1.5,fades.at(-1)[1])
   depth(hold-.2,.78)
  }
 }
 if(cues[0][0]>0)cues.unshift([0,...cues[0].slice(1)])
 while(cues.length>1&&duration-cues.at(-1)[0]<.5)cues.pop()
 cues.push([duration,.28,1,.21])
 while(fades.length>1&&duration-fades.at(-1)[0]<2.4)fades.pop()
 fades.push([max(fades.at(-1)[0]+.5,duration-2.2),fades.at(-1)[1]],[duration,0])
 return {cues,fades}
}

// Reuse the authored lens moves, grouped by subject.
const library={};for(const [,key,a,b] of shots)(library[key]??=[]).push([a,b])
function camera(bars,sections,score,duration,rand){
 const cuts=[],recent=[],used={}
 const usual=[0,1,2,3].map(j=>mean(bars.map(b=>b.parts[j]))+.08)
 const pick=key=>{
  const list=library[key];let i=floor(rand()*list.length)
  if(i===used[key])i=(i+1)%list.length
  used[key]=i;return list[i]
 }
 const attacks=[...score.sticks.flat(),...score.keys.flat()].map(r=>r[0]).filter(t=>t>=0).sort((a,b)=>a-b)
 const snap=t=>{let best=t,gap=.05;for(const a of attacks){if(a>t+.05)break;if(abs(a-t)<gap){gap=abs(a-t);best=a}}return best}
 const add=(t,key)=>{
  t=cuts.length?snap(t):0
  if(cuts.length&&t-cuts.at(-1)[0]<.75)return
  cuts.push([t,key,...pick(key)]);recent.push(key);if(recent.length>3)recent.shift()
 }
 const family=k=>({F:'V',L:'V',R:'V',P:'K',G:'B',T:'D'})[k]||k
 for(const [index,s] of sections.entries()){
  const seconds=(s.end-s.start)/(s.to-s.from)
  let hold=s.high?1:s.kind==='Build'?1:2
  if(seconds*hold<1.7)hold*=2
  if(seconds*hold>6.5)hold=max(1,hold/2)
  const last=index===sections.length-1
  for(let b=s.from;b<s.to;b+=hold){
   const t=bars[b].start,own=bars.slice(b,min(s.to,b+hold))
   if(b===s.from&&(index===0||s.high||rand()<.45)||last&&b+hold>=s.to){add(t,'W');continue}
   const parts=[0,1,2,3].map(j=>mean(own.map(x=>x.parts[j])))
   const options=[['V',0,1.12],['F',0,1.0],['L',0,.62],['R',0,.62],['K',1,.95],['P',1,.62],['B',2,.95],['G',2,.62],['D',3,1],['T',3,.7]]
   const weights=options.map(([key,j,w])=>{
    let v=w*(.25+parts[j])*clamp(parts[j]/usual[j],.45,1.9)
    if(family(recent.at(-1)||'')===family(key))v*=.05
    if(recent.includes(key))v*=.3
    if(j===0&&parts[0]<.18)v*=.3
    return v*v
   })
   options.push(['W']);weights.push(recent.includes('W')?0:.35*mean(weights)*options.length*.4)
   let r=rand()*weights.reduce((a,b)=>a+b,0),i=0
   while(i<weights.length-1&&(r-=weights[i])>0)i++
   const key=options[i][0];add(t,key)
   // Two quick answers inside the last bar of a build or a chorus.
   if(s.high&&hold===1&&b===s.to-1&&bars[b].end-t>1.8)add((t+bars[b].end)/2,family(key)==='D'?'F':'T')
  }
 }
 while(cuts.length>1&&duration-cuts.at(-1)[0]<1)cuts.pop()
 return cuts
}

function moments(bars,sections){
 const m={chorus:[],solo:[],bare:[],build:[],drums:[],answers:[],group:[],bassVoice:[],drumVoice:[],pops:[],drops:[]}
 for(const [i,s] of sections.entries()){
  if(s.high){
   m.chorus.push([s.start+.3,s.end-.2,.23])
   // The band answers the singer in the second half of each two-bar phrase.
   for(let b=s.from;b<s.to;b+=2){
    const mid=bars[b+1];if(mid&&b+1<s.to&&bars[b].parts[0]>.25)m.answers.push([mid.start+.05,mid.end-.05,.08])
   }
  }
  if(s.drop)m.drops.push(s.start)
  if(sections[i+1]?.high&&!s.high){
   const a=bars[max(s.from,s.to-2)].start
   if(s.end-a>1)m.build.push([a+.4,s.end-.35,.45])
  }
 }
 // One player carrying a passage on their own.
 for(let i=0;i<bars.length;i++){
  const {parts:p,start,end}=bars[i],quiet=j=>p[j]<.22
  const join=(list,row)=>{const last=list.at(-1);if(last&&start-last[1]<.5)last[1]=row[1];else list.push(row)}
  const row=()=>[start+.15,end-.05,.25]
  const count=p.filter(v=>v>.3).length
  if(count<=1)join(m.bare,row())
  if(p[2]>.5&&quiet(0)&&quiet(1))join(m.solo,row())
  if(p[3]>.5&&quiet(1)&&quiet(2))join(m.drums,row())
 }
 return m
}

export function direct({features:f,score,grid,bpm,duration,title},seed=1){
 const first=downbeat(f,grid),rand=random(seed*7919+round(duration*100))
 const bars=measureBars(f,score,grid,first,duration)
 const marks=findSections(bars)
 const beat=beatClock(grid,(8-first)%4)
 const colours=[1,2,3,4,5]
 for(let i=colours.length-1;i;i--){const j=floor(rand()*(i+1));[colours[i],colours[j]]=[colours[j],colours[i]]}
 let turn=0
 const palettes=marks.map((s,i)=>[s.start,s.high?0:colours[turn++%colours.length]])
 // Give the choruses their own colours too, after the signature pair.
 let chorus=0;marks.forEach((s,i)=>{if(s.high&&chorus++%2)palettes[i][1]=colours[(chorus+turn)%colours.length]})
 return {title,score,duration,tempo:bpm,beat,bars,
  sections:marks.map(s=>[s.start,s.name]),
  highlights:marks.filter(s=>s.high).sort((a,b)=>(b.level+(b.drop?.15:0))-(a.level+(a.drop?.15:0))).map(s=>s.start),
  moments:moments(bars,marks),...lighting(bars,marks,duration,rand),
  cuts:camera(bars,marks,score,duration,rand),palettes,reactive:1}
}

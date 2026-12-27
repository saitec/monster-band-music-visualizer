import {hopRate,blur,widest,peaks,percentile} from './dsp.js'
const {sqrt,max,min,round,floor,abs}=Math
const clamp=(x,a=0,b=1)=>max(a,min(b,x))

// Read the four players' parts from the features. The rows match src/score.js.
export function writeScore(f,duration){
 const {frames:n,B,all,mid,sustain,centers,flux,rms,chroma,pitch,bass}=f
 const voice=new Float32Array(n),keys=new Float32Array(n),drums=new Float32Array(n),width=new Float32Array(n),air=new Float32Array(n)
 for(let i=0;i<n;i++){
  let v=0,k=0,d=0,bright=0,body=0,hiss=0
  for(let b=0;b<B;b++){
   const hz=centers[b],p=all[i*B+b],c=mid[i*B+b],h=sustain[i*B+b]
   if(hz>230&&hz<3800){
    const sung=(c*.65+p*.35)*(.25+.75*h)
    v+=sung*(hz>420?1.35:.75)
    if(hz>1000)bright+=sung;else body+=sung
    k+=(p-c*.72)*h
   }
   if(hz>5500)hiss+=p
   d+=p*(1-h)*(hz<170||hz>1500?1:.45)
  }
  voice[i]=sqrt(v);keys[i]=sqrt(k);drums[i]=sqrt(d);air[i]=sqrt(hiss)
  width[i]=bright/(bright+body*.42+1e-9)
 }
 const loud=percentile(rms,.95)||1e-6
 // Relative level per part. A part that never rises above the mix stays quiet.
 const activity=[voice,keys,bass,drums].map((x,j)=>{
  const env=blur(widest(x,29),12),floorAt=percentile(env,.03)*.55
  const top=max(percentile(env,.93)-floorAt,loud*[.10,.08,.09,.07][j])
  return env.map(v=>clamp((v-floorAt)/top)**[.62,.8,.75,1][j])
 })
 // Mouth: fast syllables against the local level, closed below the backing.
 const vocal=blur(voice,1.1),nearby=blur(widest(vocal,45),6),valley=new Float32Array(n)
 for(let i=0;i<n;i++){let m=1e9;for(let j=max(0,i-28);j<=min(n-1,i+28);j++)if(vocal[j]<m)m=vocal[j];valley[i]=m}
 const low=blur(valley,8),wide=blur(width,2.2),w0=percentile(width,.1),w1=percentile(width,.92)
 const open=new Float32Array(n)
 for(let i=0;i<n;i++){
  const span=nearby[i]-low[i]*.8
  open[i]=clamp((vocal[i]-low[i]*.8)/(span*.74+loud*.02)-.08)*clamp(activity[0][i]*2-.3)
 }
 const jaw=blur(open,1.4),table=[]
 for(let t=0;t<=duration*50+1;t++){
  const i=min(n-1,2*t)
  table.push([round(255*jaw[i]),round(255*clamp((wide[i]-w0)/(w1-w0+1e-6)))])
 }
 // Drum attacks, sorted by sound then handed to the freer arm.
 const parts=[flux[0],flux[1],flux[2],flux[3]].map(x=>{
  const s=blur(x,.62),base=blur(x,30),out=new Float32Array(n)
  for(let i=0;i<n;i++)out[i]=max(0,s[i]-base[i])
  const top=percentile(out,.985)||1
  return out.map(v=>v/top)
 })
 const attack=new Float32Array(n)
 for(let i=0;i<n;i++)attack[i]=.42*parts[0][i]+.23*parts[1][i]+.29*parts[2][i]+.22*parts[3][i]
 const threshold=max(.24,percentile(attack,.9)*.55)
 const L=[],R=[],kicks=[],hits=peaks(attack,threshold,10)
 const punch=percentile(hits.map(i=>attack[i]),.9)||1
 for(const i of hits){
  if(activity[3][i]<.16)continue
  const near=z=>max(parts[z][i-1]??0,parts[z][i],parts[z][i+1]??0)
  const t=i/hopRate,kick=near(0)>.5,snare=near(2)>.42&&near(1)>.3
  const strength=round(100*clamp((attack[i]/punch)**.6))/100
  if(kick)kicks.push([t,strength])
  let arm,slot
  if(snare&&!kick)[arm,slot]=[0,0]
  else if(kick)[arm,slot]=[1,kicks.length%4===1?0:2]
  else [arm,slot]=[1,1]
  // Big accents and open tops go to the crash on the left.
  if(near(3)>1.1&&strength>.86&&(!L.length||t-L.at(-1)[0]>.32))[arm,slot]=[0,3]
  let track=arm?R:L
  if(track.length&&t-track.at(-1)[0]<.167){
   const other=arm?L:R
   if(!other.length||t-other.at(-1)[0]>.18){track=other;slot=kick?(track===L?2:2):snare?0:track===L?3:1}
   else if(track.at(-1)[2]>strength)continue
   else track.pop()
   if(track.length&&t-track.at(-1)[0]<.12)continue
  }
  track.push([t,slot,strength])
 }
 // Bass notes: attacks and pitch changes in the low register.
 const swell=blur(bass,1),rise=new Float32Array(n),steady=new Float32Array(n)
 for(let i=0;i<n;i++)steady[i]=round(pitch[i])
 for(let i=2;i<n-9;i++){
  const before=swell[max(0,i-4)],gain=max(0,swell[i+2]-before)/(loud*.35)
  let change=0
  if(i>6&&steady[i+3]===steady[i+7]&&steady[i-6]===steady[i-3]&&steady[i+3]!==steady[i-3])change=.32
  rise[i]=gain+change
 }
 const notes=[],bassLevel=loud*.055
 let previous
 for(const i of peaks(blur(rise,.8),.13,14)){
  if(max(...swell.subarray(i,i+8))<bassLevel||activity[2][i]<.14)continue
  const heard=Array.from(pitch.subarray(i+2,i+9)).sort((a,b)=>a-b)
  let p=round(heard[heard.length>>1])
  if(!Number.isFinite(p))continue
  while(p>54)p-=12
  while(p<31)p+=12
  const t=i/hopRate
  if(previous&&t-previous<.17)continue
  previous=t
  const string=clamp(round((p-33.5)/5),0,3),fret=clamp(p-(28+5*string),3,11)
  notes.push([t,string,fret,clamp(floor((fret-3)/2),0,2)])
 }
 // Chords: attacks in the sustained mid range, placed by their strongest pitch.
 const tone=new Float32Array(n),smooth=blur(keys,1.2)
 for(let i=3;i<n-3;i++){
  let turn=0,size=1e-6
  if(i>8&&i<n-8)for(let c=0;c<12;c++){
   const a=chroma[(i+5)*12+c],b=chroma[(i-6)*12+c];turn+=max(0,a-b);size+=a+b
  }
  tone[i]=max(0,smooth[i+2]-smooth[i-3])/(loud*.18)+.55*turn/size*clamp(activity[1][i]*2)
 }
 const hands=[[],[]],shape=blur(tone,.9)
 const kept=peaks(shape,max(.09,percentile(shape,.88)*.7),13)
 const spread=[0,0,1,1,2,3,3,4,4,5,5,6]
 kept.forEach((i,k)=>{
  if(activity[1][i]<.12)return
  let top=0
  for(let c=1;c<12;c++)if(chroma[min(n-1,i+4)*12+c]>chroma[min(n-1,i+4)*12+top])top=c
  const degree=spread[top],soft=activity[1][i]<.42
  for(let j=0;j<2;j++){
   if(soft&&(j+k)%2===0)continue
   const row=hands[j],t=i/hopRate
   if(row.length&&t-row.at(-1)[0]<.16)continue
   row.push([t,[5,22][j]+clamp(degree-3,-2,2),soft?[1,2,4][(degree+k+j)%3]:[5,3,6,5][(k+j)%4]])
  }
 })
 // The player rigs always need one event to rest on.
 if(!notes.length)notes.push([-20,1,5,1])
 for(const [x,rest] of [[L,[-20,0,0]],[R,[-20,0,0]],[hands[0],[-20,5,0]],[hands[1],[-20,22,0]]])if(!x.length)x.push(rest)
 const levels=[]
 for(let i=0;i<n;i+=5)levels.push(activity.map(a=>round(255*a[i])))
 return {duration,voice:table,sticks:[L,R],bass:notes,keys:hands,activity:levels,kicks}
}

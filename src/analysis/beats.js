import {hopRate,blur,percentile} from './dsp.js'
const {max,min,round,log2,exp,floor,abs}=Math

export function findTempo(onset){
 const n=onset.length,slow=blur(onset,50),x=blur(onset.map((v,i)=>max(0,v-slow[i])),1.2)
 const auto=lag=>{let sum=0;for(let i=lag;i<n;i++)sum+=x[i]*x[i-lag];return sum/max(1,n-lag)}
 const longest=min(n-1,840),table=new Float32Array(longest+2)
 for(let lag=20;lag<=longest;lag++)table[lag]=auto(lag)
 const at=lag=>{if(lag>longest)return 0;const i=floor(lag);return table[i]+(table[i+1]-table[i])*(lag-i)}
 let best=100,top=-1
 for(let bpm=60;bpm<=190;bpm+=.1){
  const lag=6000/bpm
  const score=(at(lag)+.7*at(2*lag)+.55*at(4*lag)+.35*at(8*lag)+.25*at(3*lag))*exp(-.5*(log2(bpm/112)/.62)**2)
  if(score>top){top=score;best=bpm}
 }
 return {bpm:best,strength:x}
}
// Best rigid grid near a tempo. One fit over the whole song cannot slip by
// half a beat when off-beat hats arrive partway through.
function rigidGrid(x,period){
 const n=x.length,count=floor(n/period),step=1/max(8,count)
 let best={score:-1}
 for(let p=period*.97;p<=period*1.03;p+=step)for(let phase=0;phase<p;phase++){
  let sum=0,k=0
  for(let t=phase;t<n;t+=p){sum+=x[round(t)]||0;k++}
  if(sum/k>best.score)best={score:sum/k,period:p,phase}
 }
 return best
}
// Dynamic programming beat tracker (Ellis 2007). Then fit the grid, keeping
// slow drift from live playing while removing jitter between single beats.
export function trackBeats(onset,duration,flux){
 const {bpm,strength:x}=findTempo(onset)
 const n=x.length,period=6000/bpm,scale=percentile(x,.95)||1
 const score=new Float32Array(n),back=new Int32Array(n).fill(-1)
 for(let i=0;i<n;i++){
  let top=0,from=-1
  for(let j=max(0,round(i-period*1.6));j<=i-period*.6;j++){
   const v=score[j]-22*Math.log((i-j)/period)**2
   if(v>top){top=v;from=j}
  }
  score[i]=min(3,x[i]/scale)+top;back[i]=from
 }
 let end=n-1
 for(let i=max(0,n-round(period*1.5));i<n;i++)if(score[i]>score[end])end=i
 const beats=[]
 for(let i=end;i>=0;i=back[i])beats.push(i/hopRate)
 beats.reverse()
 if(beats.length<8){
  beats.length=0
  for(let t=0;t<duration;t+=60/bpm)beats.push(t)
 }
 // Trimmed least squares line. A steady track uses the line itself.
 const rigid=rigidGrid(x,period),path=beats.reduce((s,t)=>s+(x[round(t*hopRate)]||0),0)/beats.length
 if(rigid.score>.72*path){
  beats.length=0
  for(let t=rigid.phase;t<n;t+=rigid.period)beats.push(t/hopRate)
 }
 const m=beats.length
 let use=beats.map((_,i)=>i),a=0,b=60/bpm
 for(let pass=0;pass<5;pass++){
  let sx=0,sy=0,xx=0,xy=0
  for(const i of use){sx+=i;sy+=beats[i];xx+=i*i;xy+=i*beats[i]}
  const c=use.length
  b=(c*xy-sx*sy)/(c*xx-sx*sx||1);a=(sy-b*sx)/c
  const error=beats.map((t,i)=>abs(t-a-b*i)),limit=max(.02,2*percentile(error,.5))
  use=beats.map((_,i)=>i).filter(i=>error[i]<=limit)
  if(use.length<8)break
 }
 const residual=beats.map((t,i)=>t-a-b*i),steady=percentile(residual.map(abs),.8)<.045
 const smooth=steady?new Float32Array(m):blur(residual,1.6)
 let grid=beats.map((_,i)=>a+b*i+smooth[i])
 // Off-beat hats can win the tracker. Kicks say which half is the beat.
 if(flux){
  const at=(x,t)=>{const i=round(t*hopRate);let v=0;for(let k=max(0,i-3);k<=i+3&&k<n;k++)v=max(v,x[k]);return v}
  const weight=grid=>grid.reduce((s,t)=>s+at(flux[0],t)+.35*at(flux[2],t),0)
  const half=grid.slice(1).map((t,i)=>(t+grid[i])/2)
  if(weight(half)/half.length>1.12*weight(grid)/grid.length)grid=half
 }
 const first=grid[1]-grid[0]
 while(grid[0]>0)grid.unshift(grid[0]-first)
 while(grid[0]+first<0)grid.shift()
 const last=grid.at(-1)-grid.at(-2)
 while(grid.at(-1)<duration+last)grid.push(grid.at(-1)+last)
 return {bpm:60/b,grid,steady}
}
// Monotone cubic interpolation. A straight segment per beat would kick the
// coat springs with a velocity step on every beat of a drifting song.
export function beatClock(grid,offset){
 const slope=i=>{
  const p=grid[max(0,i-1)],q=grid[min(grid.length-1,i+1)]
  return (min(grid.length-1,i+1)-max(0,i-1))/(q-p)
 }
 return t=>{
  const n=grid.length
  if(t<=grid[0])return offset+(t-grid[0])*slope(0)
  if(t>=grid[n-1])return offset+n-1+(t-grid[n-1])*slope(n-1)
  let lo=0,hi=n-1
  while(hi-lo>1){const mid=(lo+hi)>>1;if(grid[mid]<=t)lo=mid;else hi=mid}
  const h=grid[hi]-grid[lo],u=(t-grid[lo])/h
  return offset+lo+u*u*(3-2*u)+h*u*(1-u)*((1-u)*slope(lo)-u*slope(hi))
 }
}

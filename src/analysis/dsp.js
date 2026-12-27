// Turn a stereo recording into 10 ms feature frames. There is no neural stem
// separation here: stereo position, sustained versus percussive energy and
// frequency range stand in for the four stems, which runs in seconds locally.
export const hopRate=100
const {sqrt,log1p,log2,max,min,round,cos,sin,PI,ceil,floor}=Math

function fft(n){
 const bits=Math.log2(n),rev=new Uint32Array(n),c=new Float64Array(n/2),s=new Float64Array(n/2)
 for(let i=0;i<n;i++){let r=0;for(let b=0;b<bits;b++)r|=((i>>b)&1)<<(bits-1-b);rev[i]=r}
 for(let i=0;i<n/2;i++){c[i]=cos(2*PI*i/n);s[i]=-sin(2*PI*i/n)}
 return (re,im)=>{
  for(let i=0;i<n;i++){const j=rev[i];if(j>i){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
  for(let size=2;size<=n;size*=2){
   const half=size/2,step=n/size
   for(let i=0;i<n;i+=size)for(let j=0,k=0;j<half;j++,k+=step){
    const a=i+j,b=a+half,x=re[b]*c[k]-im[b]*s[k],y=re[b]*s[k]+im[b]*c[k]
    re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y
   }
  }
 }
}
const hann=n=>Float64Array.from({length:n},(_,i)=>.5-.5*cos(2*PI*(i+.5)/n))
export const percentile=(values,p)=>{
 const a=Float64Array.from(values).sort()
 return a.length?a[min(a.length-1,max(0,round(p*(a.length-1))))]:0
}
export function blur(x,sigma){
 const r=ceil(3*sigma),w=Float64Array.from({length:2*r+1},(_,j)=>Math.exp(-.5*((j-r)/sigma)**2))
 const total=w.reduce((a,b)=>a+b),n=x.length,out=new Float32Array(n)
 for(let i=0;i<n;i++){
  let sum=0
  for(let j=-r;j<=r;j++)sum+=w[j+r]*x[max(0,min(n-1,i+j))]
  out[i]=sum/total
 }
 return out
}
export function widest(x,size){
 const h=size>>1,n=x.length,out=new Float32Array(n)
 for(let i=0;i<n;i++){let m=0;for(let j=max(0,i-h);j<=min(n-1,i+h);j++)if(x[j]>m)m=x[j];out[i]=m}
 return out
}
const window=new Float32Array(21)
function median(n){
 for(let i=1;i<n;i++){const v=window[i];let j=i-1;while(j>=0&&window[j]>v){window[j+1]=window[j];j--}window[j+1]=v}
 return window[n>>1]
}
// Log-spaced bands from 40 Hz to 16 kHz, each at least one bin wide.
const bandCount=60
export async function features(left,right,rate,tick=async()=>{}){
 const size=2048,win=round(rate*.04),hop=rate/hopRate,frames=max(1,floor(left.length/hop))
 const transform=fft(size),shape=hann(win),scale=2/shape.reduce((a,b)=>a+b)
 const re=new Float64Array(size),im=new Float64Array(size)
 const hz=rate/size,edges=[max(2,round(60/hz))]
 while(edges.length<=bandCount){
  const target=60*(16000/60)**(edges.length/bandCount)
  edges.push(max(edges.at(-1)+1,round(target/hz)))
 }
 const centers=edges.slice(1).map((b,i)=>(b+edges[i])*.5*hz)
 const B=bandCount,all=new Float32Array(frames*B),mid=new Float32Array(frames*B)
 const zones=[[30,125],[150,600],[1800,6500],[6500,16000]].map(z=>z.map(f=>round(f/hz)))
 const flux=zones.map(()=>new Float32Array(frames)),onset=new Float32Array(frames),rms=new Float32Array(frames)
 const previous=new Float32Array(size/2)
 const chroma=new Float32Array(frames*12),note=Int8Array.from({length:size/2},(_,i)=>{const f=i*hz;return f<190||f>2600?-1:((round(69+12*log2(f/440))%12)+12)%12})
 for(let i=0;i<frames;i++){
  re.fill(0);im.fill(0)
  const at=round(i*hop-win/2)
  for(let k=max(0,-at),end=min(win,left.length-at);k<end;k++){re[k]=left[at+k]*shape[k];im[k]=right[at+k]*shape[k]}
  transform(re,im)
  let b=0,energy=0
  for(let k=1;k<edges[B];k++){
   const m=size-k
   const lr=.5*(re[k]+re[m]),li=.5*(im[k]-im[m]),rr=.5*(im[k]+im[m]),ri=-.5*(re[k]-re[m])
   const l2=lr*lr+li*li,r2=rr*rr+ri*ri,power=(l2+r2)*.5*scale*scale
   const similar=2*(lr*rr+li*ri)/(l2+r2+1e-12)
   const center=min(1,max(0,(similar-.55)/.4))
   if(k>=edges[0]){
    while(k>=edges[b+1])b++
    all[i*B+b]+=power;mid[i*B+b]+=power*center
   }
   energy+=power
   const value=log1p(sqrt(power)*300),rise=max(0,value-previous[k])
   previous[k]=value
   onset[i]+=rise
   for(let z=0;z<4;z++)if(k>=zones[z][0]&&k<zones[z][1])flux[z][i]+=rise/(zones[z][1]-zones[z][0])
   if(note[k]>=0)chroma[i*12+note[k]]+=sqrt(power)
  }
  onset[i]/=edges[B];rms[i]=sqrt(energy)
  if(i%600===599)await tick(.62*i/frames)
 }
 // Sustained energy is smooth over time, hits are smooth over frequency.
 const sustain=new Float32Array(frames*B)
 for(let i=0;i<frames;i++){
  for(let b=0;b<B;b++){
   let n=0
   for(let j=max(0,i-10);j<=min(frames-1,i+10);j++)window[n++]=all[j*B+b]
   const h=median(n);n=0
   for(let j=max(0,b-7);j<=min(B-1,b+7);j++)window[n++]=all[i*B+j]
   const p=median(n)
   sustain[i*B+b]=h*h/(h*h+p*p+1e-20)
  }
  if(i%500===499)await tick(.62+.23*i/frames)
 }
 // Low register at finer resolution for the bass line. 85 ms windows.
 const factor=round(rate/4800),low=new Float32Array(ceil(left.length/factor)),lowRate=rate/factor
 for(let i=0;i<low.length;i++){
  let sum=0,count=0
  for(let k=max(0,(i-1)*factor);k<min(left.length,(i+1)*factor);k++){const w=1-Math.abs(k-i*factor)/factor;sum+=w*(left[k]+right[k])*.5;count+=w}
  low[i]=sum/count
 }
 const lowWin=round(lowRate*.085),lowShape=hann(lowWin),lowScale=2/lowShape.reduce((a,b)=>a+b),lowHz=lowRate/size
 const pitch=new Float32Array(frames),bass=new Float32Array(frames),kick=new Float32Array(frames)
 const from=ceil(38/lowHz),to=floor(230/lowHz),spectrum=new Float32Array(size/2)
 for(let i=0;i<frames;i++){
  re.fill(0);im.fill(0)
  const at=round(i*lowRate/hopRate-lowWin/2)
  for(let k=max(0,-at),end=min(lowWin,low.length-at);k<end;k++)re[k]=low[at+k]*lowShape[k]
  transform(re,im)
  let sum=0
  for(let k=1;k<=to*3;k++)spectrum[k]=sqrt(re[k]*re[k]+im[k]*im[k])*lowScale
  let best=from,top=0
  for(let k=from;k<=to;k++){
   sum+=spectrum[k]**2
   const v=spectrum[k]+.6*spectrum[2*k]+.3*spectrum[3*k]
   if(v>top){top=v;best=k}
  }
  bass[i]=sqrt(sum);pitch[i]=69+12*log2(best*lowHz/440)
  for(let k=from;k<100/lowHz;k++)kick[i]=max(kick[i],spectrum[k])
  if(i%1500===1499)await tick(.85+.15*i/frames)
 }
 return {frames,B,all,mid,sustain,centers,flux,onset,rms,chroma,pitch,bass,kick}
}
export function peaks(x,height,distance){
 const found=[]
 for(let i=1;i<x.length-1;i++)if(x[i]>=height&&x[i]>x[i-1]&&x[i]>=x[i+1])found.push(i)
 found.sort((a,b)=>x[b]-x[a])
 const taken=new Uint8Array(x.length),kept=[]
 for(const i of found)if(!taken[i]){kept.push(i);taken.fill(1,max(0,i-distance+1),i+distance)}
 return kept.sort((a,b)=>a-b)
}

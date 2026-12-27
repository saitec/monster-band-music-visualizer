// The analyser has to play any recording. Check it on a synthetic groove with
// known timing, then run the show's own limits over the result.
import {testSong} from './site.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrthographicCamera} from 'three/webgpu'
import {analyse} from '../src/analysis/index.js'
import {loadSong,songFrame,duration} from '../src/song.js'
import {performanceRig} from '../src/performance.js'
import {showAt} from '../src/show.js'
import {compose} from '../src/director.js'
import {makeDynamics} from '../src/coat-motion.js'
const rate=48000
let seed=1;const noise=()=>{seed=Math.imul(seed,1664525)+1013904223|0;return seed/2**31}
// Four bars each: sparse, full, sparse, full. Kick on 1 and 3, snare on 2 and 4.
function groove(bpm,bars=24,offset=.31){
 const beat=60/bpm,n=Math.round((offset+bars*4*beat+.5)*rate),L=new Float32Array(n),R=new Float32Array(n)
 const add=(t,seconds,fn,pan=0)=>{const a=Math.round(t*rate);for(let i=0;i<seconds*rate&&a+i<n;i++){const v=fn(i/rate);L[a+i]+=v*(1-pan);R[a+i]+=v*(1+pan)}}
 for(let b=0;b<bars*4;b++){
  const t=offset+b*beat,full=b%64>=32
  if(b%2===0)add(t,.2,s=>.6*Math.sin(2*Math.PI*(50*s+4*(1-Math.exp(-s*40))))*Math.exp(-s*16))
  else if(full)add(t,.14,s=>(.32*noise()+.2*Math.sin(2*Math.PI*190*s))*Math.exp(-s*26))
  if(full)for(const h of [0,.5])add(t+h*beat,.04,s=>.09*noise()*Math.exp(-s*90),.3)
  const root=[55,65.4,49,58.3][(b>>2)%4]
  if(full)add(t,beat*.8,s=>.17*Math.sin(2*Math.PI*root*s)*Math.exp(-s*2))
  if(b%4===0)for(const k of [4,5,6])add(t,beat*3.6,s=>.05*Math.sin(2*Math.PI*root*k*s)*Math.exp(-s),k%2?.7:-.7)
 }
 return [L,R,offset]
}
const {scene}=await new GLTFLoader().parseAsync(fs.readFileSync('public/band.glb').buffer,'')
const names=new Map();scene.traverse(o=>{if(o.name&&!names.has(o.name))names.set(o.name,o)})
const get=n=>names.get(n),cam=new OrthographicCamera(-512,512,512,-512,2,9200),rig=performanceRig(get)
function check(track,label){
 loadSong(track)
 for(const list of [track.cues,track.fades,track.cuts]){
  assert.ok(list.flat(2).every(v=>typeof v==='string'||Number.isFinite(v)),label)
  for(let i=1;i<list.length;i++)assert.ok(list[i][0]>list[i-1][0],label+' marks out of order')
  assert.equal(list[0][0],0)
 }
 for(const row of [...track.score.sticks,...track.score.keys,track.score.bass])for(let i=1;i<row.length;i++)assert.ok(row[i][0]>row[i-1][0])
 let before,reach=0;const fur=makeDynamics()
 for(let t=0;t<duration;t+=1/30){
  const s=rig.at(t);reach=Math.max(reach,...Object.values(rig.arms).map(a=>a.error))
  assert.ok([...s.energy,...s.pulse,...s.backing,s.kick,s.beat].every(Number.isFinite),label)
  if(before)assert.ok(s.beat>before.beat,'Beat runs backwards')
  const l=showAt(t);assert.ok(l.dim>=0&&l.dim<=1&&l.pairs>=1&&l.pairs<=6&&(!before||Math.abs(l.dim-before.l.dim)<.05),label+' lights at '+t)
  compose(cam,get,t);assert.ok(Number.isFinite(cam.zoom)&&cam.zoom>.5)
  fur.update(s.beat,1,track.tempo,1,t);assert.ok(fur.vectors.every(v=>Number.isFinite(v.x+v.y+v.z)&&v.length()<200),label+' coat at '+t)
  before={beat:s.beat,l}
 }
 assert.ok(reach<30,label+' reach '+reach)
}
for(const bpm of [84,100,124,140]){
 const [L,R,offset]=groove(bpm),{track,recut}=await analyse(L,R,rate,'Test')
 assert.ok(Math.abs(track.tempo-bpm)<.4,bpm+' BPM read as '+track.tempo)
 const phase=track.beat(offset+16*60/bpm);assert.ok(Math.abs(phase-Math.round(phase))<.12,'Beat is off by '+(phase-Math.round(phase)))
 const kicks=track.score.kicks.map(k=>k[0]),expected=Array.from({length:48},(_,i)=>offset+i*120/bpm)
 const found=expected.filter(t=>kicks.some(k=>Math.abs(k-t)<.04)).length
 assert.ok(found>=44,bpm+' BPM found '+found+' of 48 kicks')
 const full=track.sections.length;assert.ok(full>1&&track.moments.chorus.length,'No contrast found')
 check(track,bpm+' BPM');assert.notDeepEqual(recut(2).cuts,track.cuts)
 console.log(bpm,'BPM read as',track.tempo.toFixed(2)+',',found+'/48 kicks,',track.cuts.length,'shots,',track.sections.map(s=>s[1]).join(', '))
}
// Off-beat hats that arrive halfway must not pull the tempo.
{
 const wav=testSong(120).buffer,x=Float32Array.from({length:wav.length-44},(_,i)=>wav.readInt16LE(44+(i>>1)*2)/32768)
 const {track}=await analyse(x,x,44100,'Late hats'),phase=track.beat(12)
 assert.ok(Math.abs(track.tempo-120)<.3,'Late hats read as '+track.tempo);assert.ok(Math.abs(phase-Math.round(phase))<.12)
}
// Awkward input: nearly silent, a held tone, very short, white noise.
const plain=(seconds,fn)=>{const x=Float32Array.from({length:seconds*rate},(_,i)=>fn(i/rate));return [x,x]}
for(const [name,pair] of [['Hush',plain(9,()=>.0003*noise())],['Tone',plain(12,t=>.3*Math.sin(2*Math.PI*220*t))],['Short',plain(4,t=>.4*noise()*Math.exp(-(t%.5)*20))],['Noise',plain(20,()=>.3*noise())]]){
 const {track}=await analyse(...pair,rate,name);check(track,name)
}
console.log('Quiet, constant, short and noisy recordings all play')
